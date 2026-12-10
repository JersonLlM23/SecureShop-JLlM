import { Logger, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import { json, urlencoded } from 'express';
import type {
  ErrorRequestHandler,
  NextFunction,
  Request,
  Response,
} from 'express';
import { AppModule } from './app.module.js';
import { requestIdMiddleware } from './common/middleware/request-id.middleware.js';
import { securityHeadersMiddleware } from './common/middleware/security-headers.middleware.js';
import { internalBlockMiddleware } from './common/middleware/internal-block.middleware.js';
import { createRateLimiter } from './common/middleware/rate-limit.middleware.js';
import { registerProxies } from './proxy/register-proxies.js';

const PAYLOAD_LIMIT = '256kb';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    /*
     * Desactivamos el body parser de Nest para controlar el
     * tamaño máximo en el perímetro y reenviar el cuerpo por proxy.
     */
    bodyParser: false,
  });

  const config = app.get(ConfigService);
  const nodeEnv = config.get<string>('NODE_ENV');
  const logger = new Logger('ApiGateway');

  app.disable('x-powered-by');

  /*
   * Confianza en proxy para obtener la IP real del cliente y
   * aplicar el rate limiting correctamente.
   */
  const trustProxy = config.get<string>('TRUST_PROXY');

  if (trustProxy) {
    app.set(
      'trust proxy',
      /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy,
    );
  }

  /*
   * Trazabilidad y cabeceras de seguridad.
   */
  app.use(requestIdMiddleware);
  app.use(securityHeadersMiddleware);

  /*
   * CORS restrictivo configurable.
   */
  const origins = config
    .getOrThrow<string>('CORS_ORIGINS')
    .split(',')
    .map((origin) => origin.trim());

  app.enableCors({
    origin: origins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Accept',
      'Authorization',
      'X-Request-Id',
    ],
    credentials: false,
    maxAge: 86400,
  });

  /*
   * Bloqueo perimetral de rutas internas antes de enrutar.
   */
  app.use(internalBlockMiddleware);

  /*
   * Rate limiting de superficie (las rutas proxeadas no pasan
   * por ThrottlerGuard). 100/min global + 10/min en login.
   */
  const ttl = Number(config.getOrThrow('RATE_LIMIT_TTL_MS'));

  app.use(
    createRateLimiter({
      name: 'global',
      windowMs: ttl,
      max: Number(config.getOrThrow('RATE_LIMIT_MAX')),
    }),
  );

  const loginLimiter = createRateLimiter({
    name: 'login',
    windowMs: ttl,
    max: Number(config.getOrThrow('LOGIN_RATE_LIMIT_MAX')),
  });

  app.use((req: Request, res: Response, next: NextFunction) =>
    req.path === '/api/v1/auth/login'
      ? loginLimiter(req, res, next)
      : next(),
  );

  /*
   * Límite de tamaño de payload.
   */
  app.use(json({ limit: PAYLOAD_LIMIT }));
  app.use(
    urlencoded({
      limit: PAYLOAD_LIMIT,
      extended: true,
    }),
  );

  /*
   * Proxies inversos hacia los microservicios.
   */
  registerProxies(app, config, logger);

  /*
   * Manejo de errores de Express (p. ej. payload demasiado grande).
   */
  const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
    if (res.headersSent) {
      next(err);
      return;
    }

    const status =
      typeof err?.status === 'number'
        ? err.status
        : typeof err?.statusCode === 'number'
          ? err.statusCode
          : 500;

    res.status(status).json({
      statusCode: status,
      message:
        status === 413
          ? 'Payload Too Large'
          : status >= 500
            ? 'Internal server error'
            : String(err?.message ?? 'Error'),
      timestamp: new Date().toISOString(),
    });
  };

  app.use(errorHandler);

  /*
   * /api/v1/...
   */
  app.setGlobalPrefix('api');

  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  /*
   * Swagger unificado: selector de las 3 especificaciones.
   */
  const enableSwagger = config.get<string>('ENABLE_SWAGGER') === 'true';

  if (nodeEnv !== 'production' || enableSwagger) {
    /*
     * Se pasa `undefined` como documento para que Swagger UI cargue
     * la spec exclusivamente desde `urls`. Un `OpenAPIObject` inline
     * sobreescribe la selección y oculta el desplegable superior.
     */
    SwaggerModule.setup('docs', app, undefined as any, {
      explorer: true,
      swaggerOptions: {
        urls: [
          { url: '/docs-json/users', name: 'User Service (ms-users)' },
          { url: '/docs-json/products', name: 'Product Service (ms-products)' },
          { url: '/docs-json/orders', name: 'Order Service (ms-orders)' },
        ],
        'urls.primaryName': 'User Service (ms-users)',
        queryConfigEnabled: true,
      },
      /*
       * Swagger UI solo conoce `urls.primaryName`; traducimos el
       * parámetro `?url=/docs-json/...` a la definición equivalente
       * antes de que se inicialice la UI.
       */
      customJsStr: `
        (function () {
          var definitions = {
            '/docs-json/users': 'User Service (ms-users)',
            '/docs-json/products': 'Product Service (ms-products)',
            '/docs-json/orders': 'Order Service (ms-orders)',
          };
          var params = new URLSearchParams(window.location.search);
          var target = params.get('url');
          if (target && definitions[target]) {
            params.delete('url');
            params.set('urls.primaryName', definitions[target]);
            window.history.replaceState(
              null,
              '',
              window.location.pathname + '?' + params.toString(),
            );
          }
        })();
      `,
    });
  }

  app.enableShutdownHooks();

  const port = config.get<number>('PORT') ?? 3000;

  await app.listen(port);

  console.log(`API Gateway: http://localhost:${port}/api/v1`);
  console.log(`Health:      http://localhost:${port}/api/v1/health`);

  if (nodeEnv !== 'production' || enableSwagger) {
    console.log(`Swagger:     http://localhost:${port}/docs`);
  }
}

await bootstrap();

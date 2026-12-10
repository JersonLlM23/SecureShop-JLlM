import type { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { RequestHandler } from 'express';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Socket } from 'node:net';
import { createProxyMiddleware, fixRequestBody } from 'http-proxy-middleware';

const USERS_PATHS = [
  '/api/v1/auth',
  '/api/v1/users',
  '/api/v1/roles',
  '/api/v1/user-roles',
  '/api/v1/modulos',
  '/api/v1/menus',
];

const PRODUCTS_PATHS = ['/api/v1/products', '/api/v1/categories'];

const ORDERS_PATHS = ['/api/v1/orders'];

const normalize = (url: string): string => url.replace(/\/+$/, '');

const matchesPrefix = (path: string, prefixes: string[]): boolean =>
  prefixes.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );

const onError = (
  err: Error,
  _req: IncomingMessage,
  res: ServerResponse<IncomingMessage> | Socket,
  logger: Logger,
): void => {
  logger.error(`Error de proxy: ${err.message}`);

  if ('headersSent' in res && res.headersSent) {
    res.end();
    return;
  }

  if ('writeHead' in res) {
    res.writeHead(502, {
      'Content-Type': 'application/json',
    });
  }

  res.end(
    JSON.stringify({
      statusCode: 502,
      message: 'Bad Gateway',
      timestamp: new Date().toISOString(),
    }),
  );
};

function buildProxy(
  prefixes: string[],
  target: string,
  logger: Logger,
): RequestHandler {
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    xfwd: true,
    proxyTimeout: 30_000,
    timeout: 30_000,
    pathFilter: (path: string) => matchesPrefix(path, prefixes),
    on: {
      proxyReq: fixRequestBody,
      proxyRes: (proxyRes: IncomingMessage) => {
        delete proxyRes.headers['x-powered-by'];
      },
      error: (
        err: Error,
        req: IncomingMessage,
        res: ServerResponse<IncomingMessage> | Socket,
      ) => onError(err, req, res, logger),
    },
  });
}

function buildDocsProxy(
  path: string,
  target: string,
  logger: Logger,
): RequestHandler {
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    pathFilter: path,
    pathRewrite: {
      [`^${path}$`]: '/docs-json',
    },
    on: {
      proxyRes: (proxyRes: IncomingMessage) => {
        delete proxyRes.headers['x-powered-by'];
      },
      error: (
        err: Error,
        req: IncomingMessage,
        res: ServerResponse<IncomingMessage> | Socket,
      ) => onError(err, req, res, logger),
    },
  });
}

/*
 * Registra los proxies inversos. Deben registrarse antes de que
 * Nest monte su router, de modo que las peticiones destinadas a
 * los microservicios se reenvíen sin pasar por la capa Nest.
 */
export function registerProxies(
  app: NestExpressApplication,
  config: ConfigService,
  logger: Logger,
): void {
  const usersUrl = normalize(
    config.getOrThrow<string>('USERS_SERVICE_URL'),
  );
  const productsUrl = normalize(
    config.getOrThrow<string>('PRODUCTS_SERVICE_URL'),
  );
  const ordersUrl = normalize(
    config.getOrThrow<string>('ORDERS_SERVICE_URL'),
  );

  app.use(buildProxy(USERS_PATHS, usersUrl, logger));
  app.use(buildProxy(PRODUCTS_PATHS, productsUrl, logger));
  app.use(buildProxy(ORDERS_PATHS, ordersUrl, logger));

  /*
   * Proxy de las especificaciones OpenAPI para el Swagger
   * unificado. Sin token, para que Swagger UI pueda cargarlas.
   */
  app.use(buildDocsProxy('/docs-json/users', usersUrl, logger));
  app.use(buildDocsProxy('/docs-json/products', productsUrl, logger));
  app.use(buildDocsProxy('/docs-json/orders', ordersUrl, logger));
}

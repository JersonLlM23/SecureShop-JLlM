import { ClassSerializerInterceptor, ValidationPipe, VersioningType, } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions/all-exceptions.filter.js';
async function bootstrap() {
    const app = await NestFactory.create(AppModule);
    const config = app.get(ConfigService);
    const nodeEnv = config.get('NODE_ENV');
    app.useSecurityHeaders();
    const trustProxy = config.get('TRUST_PROXY');
    if (trustProxy) {
        app.set('trust proxy', trustProxy);
    }
    const origins = config
        .getOrThrow('CORS_ORIGINS')
        .split(',')
        .map((origin) => origin.trim());
    app.enableCors({
        origin: origins,
        methods: ['GET', 'POST', 'PATCH', 'DELETE'],
        allowedHeaders: ['Content-Type', 'Accept', 'Authorization', 'X-Request-Id'],
        credentials: false,
        maxAge: 86400,
    });
    app.useGlobalPipes(new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        forbidUnknownValues: true,
        transform: true,
        validationError: {
            target: false,
            value: false,
        },
        disableErrorMessages: nodeEnv === 'production',
    }));
    app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));
    app.useGlobalFilters(new AllExceptionsFilter());
    app.setGlobalPrefix('api');
    app.enableVersioning({
        type: VersioningType.URI,
        defaultVersion: '1',
    });
    const enableSwagger = config.get('ENABLE_SWAGGER') === 'true';
    if (nodeEnv !== 'production' || enableSwagger) {
        const swaggerConfig = new DocumentBuilder()
            .setTitle('User Service')
            .setDescription('Microservicio de usuarios y roles')
            .setVersion('1.0')
            .addBearerAuth()
            .addApiKey({
            type: 'apiKey',
            name: 'x-internal-key',
            in: 'header',
        }, 'internal-api-key')
            .build();
        const document = SwaggerModule.createDocument(app, swaggerConfig);
        SwaggerModule.setup('docs', app, document);
    }
    app.enableShutdownHooks();
    const port = config.get('PORT') ?? 3001;
    await app.listen(port);
    console.log(`User Service: http://localhost:${port}/api/v1`);
    if (nodeEnv !== 'production' || enableSwagger) {
        console.log(`Swagger: http://localhost:${port}/docs`);
    }
    if (nodeEnv !== 'production') {
        console.log(`Login: http://localhost:${port}/api/v1/auth/login`);
        console.log(`Health: http://localhost:${port}/api/v1/health`);
    }
}
await bootstrap();
//# sourceMappingURL=main.js.map
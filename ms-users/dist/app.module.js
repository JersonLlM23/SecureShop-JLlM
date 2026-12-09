var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { envSchema } from './config/env.schema.js';
import { RolesModule } from './roles/roles.module.js';
import { ModulosModule } from './modulos/modulos.module.js';
import { MenusModule } from './menus/menus.module.js';
import { UserRolesModule } from './user-roles/user-roles.module.js';
import { UsersModule } from './users/users.module.js';
import { RequestIdMiddleware } from './common/middleware/request-id/request-id.middleware.js';
import { AuthModule } from './auth/auth.module.js';
import { JwtAuthGuard } from './auth/guards/jwt-auth/jwt-auth.guard.js';
import { RolesGuard } from './auth/guards/roles/roles.guard.js';
import { AppController } from './app.controller.js';
let AppModule = class AppModule {
    configure(consumer) {
        consumer.apply(RequestIdMiddleware).forRoutes('*');
    }
};
AppModule = __decorate([
    Module({
        imports: [
            ConfigModule.forRoot({
                isGlobal: true,
                cache: true,
                validate: (config) => {
                    const parsed = envSchema.safeParse(config);
                    if (!parsed.success) {
                        const issues = parsed.error.issues
                            .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
                            .join('; ');
                        throw new Error(`Variables de entorno inválidas: ${issues}`);
                    }
                    return parsed.data;
                },
            }),
            TypeOrmModule.forRootAsync({
                inject: [ConfigService],
                useFactory: (config) => ({
                    type: 'postgres',
                    host: config.getOrThrow('DB_HOST'),
                    port: Number(config.getOrThrow('DB_PORT')),
                    username: config.getOrThrow('DB_USERNAME'),
                    password: config.getOrThrow('DB_PASSWORD'),
                    database: config.getOrThrow('DB_DATABASE'),
                    autoLoadEntities: true,
                    synchronize: true,
                    retryAttempts: 5,
                    retryDelay: 2000,
                    logging: ['error'],
                    ssl: config.get('DB_SSL') === 'true'
                        ? {
                            rejectUnauthorized: true,
                        }
                        : false,
                    extra: {
                        max: 10,
                        connectionTimeoutMillis: 5000,
                        idleTimeoutMillis: 30000,
                    },
                }),
            }),
            ThrottlerModule.forRootAsync({
                inject: [ConfigService],
                useFactory: (config) => [
                    {
                        ttl: Number(config.getOrThrow('RATE_LIMIT_TTL_MS')),
                        limit: Number(config.getOrThrow('RATE_LIMIT_MAX')),
                        blockDuration: Number(config.getOrThrow('RATE_LIMIT_BLOCK_MS')),
                    },
                ],
            }),
            UsersModule,
            RolesModule,
            ModulosModule,
            MenusModule,
            UserRolesModule,
            AuthModule,
        ],
        controllers: [AppController],
        providers: [
            {
                provide: APP_GUARD,
                useClass: ThrottlerGuard,
            },
            {
                provide: APP_GUARD,
                useClass: JwtAuthGuard,
            },
            {
                provide: APP_GUARD,
                useClass: RolesGuard,
            },
        ],
    })
], AppModule);
export { AppModule };
//# sourceMappingURL=app.module.js.map
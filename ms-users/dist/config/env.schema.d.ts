import { z } from 'zod';
export declare const envSchema: z.ZodObject<{
    NODE_ENV: z.ZodDefault<z.ZodEnum<{
        development: "development";
        test: "test";
        production: "production";
    }>>;
    PORT: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    CORS_ORIGINS: z.ZodDefault<z.ZodString>;
    TRUST_PROXY: z.ZodOptional<z.ZodString>;
    DB_HOST: z.ZodString;
    DB_PORT: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    DB_USERNAME: z.ZodString;
    DB_PASSWORD: z.ZodString;
    DB_DATABASE: z.ZodString;
    DB_SSL: z.ZodDefault<z.ZodEnum<{
        true: "true";
        false: "false";
    }>>;
    RATE_LIMIT_TTL_MS: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    RATE_LIMIT_MAX: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    RATE_LIMIT_BLOCK_MS: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    JWT_SECRET: z.ZodString;
    JWT_EXPIRES_IN_SECONDS: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    JWT_ISSUER: z.ZodDefault<z.ZodString>;
    JWT_AUDIENCE: z.ZodDefault<z.ZodString>;
    INTERNAL_API_KEY: z.ZodString;
    ENABLE_SWAGGER: z.ZodDefault<z.ZodEnum<{
        true: "true";
        false: "false";
    }>>;
}, z.core.$strip>;

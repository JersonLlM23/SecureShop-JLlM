import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),

  PORT: z.coerce.number().int().min(1).max(65535).default(3000),

  CORS_ORIGINS: z.string().default('http://localhost:3000'),

  TRUST_PROXY: z.string().optional(),

  RATE_LIMIT_TTL_MS: z.coerce.number().int().positive().default(60000),

  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),

  LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),

  USERS_SERVICE_URL: z.string().url().default('http://ms-users:3001'),

  PRODUCTS_SERVICE_URL: z
    .string()
    .url()
    .default('http://ms-products:3002'),

  ORDERS_SERVICE_URL: z.string().url().default('http://ms-orders:3003'),

  ENABLE_SWAGGER: z.enum(['true', 'false']).default('true'),
});

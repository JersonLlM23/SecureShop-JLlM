import type { NextFunction, Request, Response } from 'express';

interface Bucket {
  count: number;
  resetAt: number;
}

interface RateLimitOptions {
  name: string;
  windowMs: number;
  max: number;
}

const store = new Map<string, Bucket>();

/*
 * Limpieza periódica para evitar crecimiento no acotado del mapa.
 */
const cleanup = setInterval(() => {
  const now = Date.now();

  for (const [key, bucket] of store) {
    if (bucket.resetAt <= now) {
      store.delete(key);
    }
  }
}, 60_000);

cleanup.unref();

/*
 * Limitador de ventana fija por IP para peticiones que se
 * reenvían por proxy (no pasan por el pipeline de Nest, por lo
 * que ThrottlerGuard no las cubre).
 */
export function createRateLimiter(options: RateLimitOptions) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip ?? req.socket.remoteAddress ?? 'unknown';

    const key = `${options.name}:${ip}`;

    const now = Date.now();

    let bucket = store.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = {
        count: 0,
        resetAt: now + options.windowMs,
      };

      store.set(key, bucket);
    }

    bucket.count += 1;

    if (bucket.count > options.max) {
      res.setHeader(
        'Retry-After',
        String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))),
      );

      res.status(429).json({
        statusCode: 429,
        message: 'Too Many Requests',
        timestamp: new Date().toISOString(),
      });

      return;
    }

    next();
  };
}

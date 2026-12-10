import type { NextFunction, Request, Response } from 'express';

const INTERNAL_ROUTE = /\/internal\//i;

/*
 * Bloqueo perimetral: ninguna petición externa puede alcanzar
 * endpoints internos de los microservicios (/internal/).
 */
export function internalBlockMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (INTERNAL_ROUTE.test(req.path)) {
    res.status(403).json({
      statusCode: 403,
      message: 'Acceso a rutas internas bloqueado por el API Gateway',
      timestamp: new Date().toISOString(),
      path: req.path,
    });
    return;
  }

  next();
}

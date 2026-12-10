import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';

type RequestWithId = Request & {
  requestId?: string;
};

/*
 * Trazabilidad: reutiliza X-Request-Id del cliente si es válido o
 * genera un UUID v4. El header se reenvía a los microservicios.
 */
export function requestIdMiddleware(
  req: RequestWithId,
  res: Response,
  next: NextFunction,
): void {
  const received = req.header('x-request-id');

  const isValid = received && /^[A-Za-z0-9._-]{1,64}$/.test(received);

  const requestId = isValid ? received : randomUUID();

  req.requestId = requestId;

  req.headers['x-request-id'] = requestId;

  res.setHeader('X-Request-Id', requestId);

  next();
}

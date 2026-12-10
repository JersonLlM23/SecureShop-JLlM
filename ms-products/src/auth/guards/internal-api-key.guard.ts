import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { timingSafeEqual } from 'node:crypto';

/**
 * Valida la comunicación interna servicio-a-servicio mediante
 * el header `x-internal-key` en tiempo constante.
 */
@Injectable()
export class InternalApiKeyGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const providedHeader = request.headers['x-internal-key'];

    if (typeof providedHeader !== 'string' || providedHeader.length === 0) {
      throw new UnauthorizedException('API key interna requerida');
    }

    const expectedKey = this.configService.getOrThrow<string>('INTERNAL_API_KEY');
    const providedBuffer = Buffer.from(providedHeader, 'utf8');
    const expectedBuffer = Buffer.from(expectedKey, 'utf8');

    if (
      providedBuffer.length !== expectedBuffer.length ||
      !timingSafeEqual(providedBuffer, expectedBuffer)
    ) {
      throw new UnauthorizedException('API key interna inválida');
    }

    return true;
  }
}

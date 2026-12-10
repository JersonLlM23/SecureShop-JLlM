import { Injectable, UnauthorizedException } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import { PassportStrategy } from '@nestjs/passport';

import { ExtractJwt, Strategy } from 'passport-jwt';
import { JwtPayload } from '../interfaces/jwt-payload/jwt-payload.interface.js';
import { AuthenticatedUser } from '../interfaces/authenticated-user/authenticated-user.interface.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(configService: ConfigService) {
    super({
      /*
       * Authorization:
       * Bearer eyJ...
       */
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),

      ignoreExpiration: false,

      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),

      issuer: configService.getOrThrow<string>('JWT_ISSUER'),

      audience: configService.getOrThrow<string>('JWT_AUDIENCE'),

      algorithms: ['HS256'],
    });
  }

  /*
   * Este microservicio NO consulta user_db.
   * La identidad y los roles provienen directamente
   * del payload del JWT firmado por ms-users.
   */
  validate(payload: JwtPayload): AuthenticatedUser {
    /*
     * Solamente aceptamos
     * access tokens.
     */
    if (payload.typ !== 'access' || !payload.sub) {
      throw new UnauthorizedException('Token inválido');
    }

    const roles = Array.isArray(payload.roles)
      ? [...new Set(payload.roles.map((role) => String(role).toUpperCase()))]
      : [];

    return {
      userId: payload.sub,

      username: payload.username,

      roles,
    };
  }
}

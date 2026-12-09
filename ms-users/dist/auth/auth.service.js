var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Injectable, UnauthorizedException, } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { UsersService } from '../users/users.service.js';
let AuthService = class AuthService {
    usersService;
    jwtService;
    configService;
    dummyHash = '';
    constructor(usersService, jwtService, configService) {
        this.usersService = usersService;
        this.jwtService = jwtService;
        this.configService = configService;
    }
    async onModuleInit() {
        this.dummyHash = await argon2.hash(randomBytes(32).toString('hex'), {
            type: argon2.argon2id,
        });
    }
    async login(dto) {
        const user = await this.usersService.findForAuthentication(dto.identifier);
        const hash = user?.passwordHash ?? this.dummyHash;
        const validPassword = await argon2.verify(hash, dto.password);
        if (!user || !validPassword) {
            throw new UnauthorizedException('Credenciales inválidas');
        }
        const currentUser = await this.usersService.findActiveWithRoles(user.id);
        const roles = [
            ...new Set(currentUser?.userRoles
                ?.filter((userRole) => userRole.estado && userRole.role?.estado)
                .map((userRole) => userRole.role.rol.toUpperCase()) ?? []),
        ];
        const payload = {
            sub: user.id,
            username: user.username,
            roles,
            tokenVersion: user.tokenVersion,
            typ: 'access',
        };
        const accessToken = await this.jwtService.signAsync(payload);
        return {
            accessToken,
            tokenType: 'Bearer',
            expiresIn: this.configService.get('JWT_EXPIRES_IN_SECONDS') ?? 900,
            user: {
                id: user.id,
                username: user.username,
                email: user.email,
                roles,
            },
        };
    }
    async logout(userId) {
        await this.usersService.incrementTokenVersion(userId);
    }
};
AuthService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [UsersService,
        JwtService,
        ConfigService])
], AuthService);
export { AuthService };
//# sourceMappingURL=auth.service.js.map
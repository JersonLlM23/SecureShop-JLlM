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
import { timingSafeEqual } from 'node:crypto';
let InternalApiKeyGuard = class InternalApiKeyGuard {
    configService;
    constructor(configService) {
        this.configService = configService;
    }
    canActivate(context) {
        const request = context.switchToHttp().getRequest();
        const providedHeader = request.headers['x-internal-key'];
        if (typeof providedHeader !== 'string' || providedHeader.length === 0) {
            throw new UnauthorizedException('API key interna requerida');
        }
        const expectedKey = this.configService.getOrThrow('INTERNAL_API_KEY');
        const providedBuffer = Buffer.from(providedHeader, 'utf8');
        const expectedBuffer = Buffer.from(expectedKey, 'utf8');
        if (providedBuffer.length !== expectedBuffer.length ||
            !timingSafeEqual(providedBuffer, expectedBuffer)) {
            throw new UnauthorizedException('API key interna inválida');
        }
        return true;
    }
};
InternalApiKeyGuard = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [ConfigService])
], InternalApiKeyGuard);
export { InternalApiKeyGuard };
//# sourceMappingURL=internal-api-key.guard.js.map
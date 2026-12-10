var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Req, } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user/current-user.decorator.js';
import { CreateUserRoleDto } from './dto/create-user-role.dto.js';
import { UserRolesService } from './user-roles.service.js';
import { Roles } from '../auth/decorators/roles/roles.decorator.js';
let UserRolesController = class UserRolesController {
    userRolesService;
    constructor(userRolesService) {
        this.userRolesService = userRolesService;
    }
    create(dto, user, request) {
        return this.userRolesService.create(dto, user.userId, request.requestId);
    }
    findByUser(userId) {
        return this.userRolesService.findByUser(userId);
    }
    async remove(userId, roleId, user, request) {
        await this.userRolesService.remove(userId, roleId, user.userId, request.requestId);
    }
};
__decorate([
    Post(),
    Roles('ADMIN'),
    Throttle({
        default: {
            limit: 20,
            ttl: 60_000,
        },
    }),
    __param(0, Body()),
    __param(1, CurrentUser()),
    __param(2, Req()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [CreateUserRoleDto, Object, Object]),
    __metadata("design:returntype", void 0)
], UserRolesController.prototype, "create", null);
__decorate([
    Get('user/:userId'),
    Roles('ADMIN', 'OPERADOR'),
    __param(0, Param('userId', new ParseUUIDPipe({
        version: '4',
    }))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], UserRolesController.prototype, "findByUser", null);
__decorate([
    Delete(':userId/:roleId'),
    Roles('ADMIN'),
    HttpCode(HttpStatus.NO_CONTENT),
    __param(0, Param('userId', new ParseUUIDPipe({
        version: '4',
    }))),
    __param(1, Param('roleId', new ParseUUIDPipe({
        version: '4',
    }))),
    __param(2, CurrentUser()),
    __param(3, Req()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object, Object]),
    __metadata("design:returntype", Promise)
], UserRolesController.prototype, "remove", null);
UserRolesController = __decorate([
    Controller('user-roles'),
    __metadata("design:paramtypes", [UserRolesService])
], UserRolesController);
export { UserRolesController };
//# sourceMappingURL=user-roles.controller.js.map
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
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards, } from '@nestjs/common';
import { ApiOperation, ApiSecurity } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../auth/decorators/public/public.decorator.js';
import { InternalApiKeyGuard } from '../auth/guards/internal-api-key.guard.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { PreviewUsernameDto } from './dto/preview-username.dto.js';
import { CurrentUser } from '../auth/decorators/current-user/current-user.decorator.js';
import { UsersService } from './users.service.js';
import { CedulaPipe } from '../common/pipes/cedula/cedula.pipe.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto/pagination-query.dto.js';
import { Roles } from '../auth/decorators/roles/roles.decorator.js';
let UsersController = class UsersController {
    usersService;
    constructor(usersService) {
        this.usersService = usersService;
    }
    create(dto) {
        return this.usersService.create(dto);
    }
    previewUsername({ nombres, apellidos }) {
        return this.usersService.previewUsername(nombres, apellidos);
    }
    findAll(pagination) {
        return this.usersService.findAll(pagination);
    }
    findByCedula(cedula) {
        return this.usersService.findByCedula(cedula);
    }
    async profile(user) {
        return { ...(await this.usersService.getProfile(user.userId)), roles: user.roles };
    }
    updateProfile(user, dto) {
        return this.usersService.updateProfile(user.userId, dto);
    }
    findInternalById(id) {
        return this.usersService.findInternalById(id);
    }
    findOne(id) {
        return this.usersService.findOne(id);
    }
    avatar(id) {
        return this.usersService.getAvatar(id);
    }
    update(id, dto) {
        return this.usersService.update(id, dto);
    }
    resetPassword(id, dto) {
        return this.usersService.resetPassword(id, dto);
    }
    async remove(id) {
        await this.usersService.remove(id);
    }
};
__decorate([
    Post(),
    Roles('ADMIN'),
    Throttle({
        default: {
            limit: 10,
            ttl: 60_000,
        },
    }),
    __param(0, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [CreateUserDto]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "create", null);
__decorate([
    Post('username-preview'),
    Roles('ADMIN'),
    HttpCode(HttpStatus.OK),
    __param(0, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [PreviewUsernameDto]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "previewUsername", null);
__decorate([
    Get(),
    Roles('ADMIN', 'OPERADOR'),
    __param(0, Query()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [PaginationQueryDto]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "findAll", null);
__decorate([
    Get('cedula/:cedula'),
    Roles('ADMIN', 'OPERADOR'),
    __param(0, Param('cedula', CedulaPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "findByCedula", null);
__decorate([
    Get('me'),
    __param(0, CurrentUser()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "profile", null);
__decorate([
    Patch('me'),
    __param(0, CurrentUser()),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, UpdateProfileDto]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "updateProfile", null);
__decorate([
    Public(),
    UseGuards(InternalApiKeyGuard),
    ApiSecurity('internal-api-key'),
    ApiOperation({
        summary: 'Validación interna de usuario activo para otros microservicios',
    }),
    Get('internal/:id'),
    __param(0, Param('id', new ParseUUIDPipe({
        version: '4',
    }))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "findInternalById", null);
__decorate([
    Get(':id'),
    Roles('ADMIN', 'OPERADOR'),
    __param(0, Param('id', new ParseUUIDPipe({
        version: '4',
    }))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "findOne", null);
__decorate([
    Get(':id/avatar'),
    Roles('ADMIN', 'OPERADOR'),
    __param(0, Param('id', new ParseUUIDPipe({ version: '4' }))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "avatar", null);
__decorate([
    Patch(':id'),
    Roles('ADMIN'),
    __param(0, Param('id', new ParseUUIDPipe({
        version: '4',
    }))),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, UpdateUserDto]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "update", null);
__decorate([
    Patch(':id/password'),
    Roles('ADMIN'),
    Throttle({ default: { limit: 10, ttl: 60_000 } }),
    HttpCode(HttpStatus.NO_CONTENT),
    __param(0, Param('id', new ParseUUIDPipe({ version: '4' }))),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, ResetPasswordDto]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "resetPassword", null);
__decorate([
    Delete(':id'),
    Roles('ADMIN'),
    HttpCode(HttpStatus.NO_CONTENT),
    __param(0, Param('id', new ParseUUIDPipe({
        version: '4',
    }))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "remove", null);
UsersController = __decorate([
    Controller('users'),
    __metadata("design:paramtypes", [UsersService])
], UsersController);
export { UsersController };
//# sourceMappingURL=users.controller.js.map
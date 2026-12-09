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
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles/roles.decorator.js';
import { CreateMenuDto, UpdateMenuDto } from './dto/menu.dto.js';
import { MenusService } from './menus.service.js';
let MenusController = class MenusController {
    menus;
    constructor(menus) {
        this.menus = menus;
    }
    findAll(moduloId) {
        return this.menus.findAll(moduloId);
    }
    findOne(moduloId, id) {
        return this.menus.findOne(moduloId, id);
    }
    create(moduloId, dto) {
        return this.menus.create(moduloId, dto);
    }
    update(moduloId, id, dto) {
        return this.menus.update(moduloId, id, dto);
    }
    remove(moduloId, id) {
        return this.menus.remove(moduloId, id);
    }
};
__decorate([
    Get(),
    Roles('ADMIN', 'OPERADOR'),
    __param(0, Param('moduloId', new ParseUUIDPipe({ version: '4' }))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], MenusController.prototype, "findAll", null);
__decorate([
    Get(':id'),
    Roles('ADMIN', 'OPERADOR'),
    __param(0, Param('moduloId', new ParseUUIDPipe({ version: '4' }))),
    __param(1, Param('id', new ParseUUIDPipe({ version: '4' }))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], MenusController.prototype, "findOne", null);
__decorate([
    Post(),
    Roles('ADMIN'),
    __param(0, Param('moduloId', new ParseUUIDPipe({ version: '4' }))),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, CreateMenuDto]),
    __metadata("design:returntype", void 0)
], MenusController.prototype, "create", null);
__decorate([
    Patch(':id'),
    Roles('ADMIN'),
    __param(0, Param('moduloId', new ParseUUIDPipe({ version: '4' }))),
    __param(1, Param('id', new ParseUUIDPipe({ version: '4' }))),
    __param(2, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, UpdateMenuDto]),
    __metadata("design:returntype", void 0)
], MenusController.prototype, "update", null);
__decorate([
    Delete(':id'),
    Roles('ADMIN'),
    HttpCode(HttpStatus.NO_CONTENT),
    __param(0, Param('moduloId', new ParseUUIDPipe({ version: '4' }))),
    __param(1, Param('id', new ParseUUIDPipe({ version: '4' }))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], MenusController.prototype, "remove", null);
MenusController = __decorate([
    ApiTags('Menús'),
    ApiBearerAuth(),
    Controller('modulos/:moduloId/menus'),
    __metadata("design:paramtypes", [MenusService])
], MenusController);
export { MenusController };
let MyMenusController = class MyMenusController {
    menus;
    constructor(menus) {
        this.menus = menus;
    }
    findMyMenus(user) {
        return this.menus.forRoles(user.roles);
    }
};
__decorate([
    Get('mis-roles'),
    __param(0, CurrentUser()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], MyMenusController.prototype, "findMyMenus", null);
MyMenusController = __decorate([
    ApiTags('Menús'),
    ApiBearerAuth(),
    Controller('menus'),
    __metadata("design:paramtypes", [MenusService])
], MyMenusController);
export { MyMenusController };
//# sourceMappingURL=menus.controller.js.map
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
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles/roles.decorator.js';
import { AssignModuloDto } from './dto/assign-modulo.dto.js';
import { RoleModulosService } from './role-modulos.service.js';
let RoleModulosController = class RoleModulosController {
    assignments;
    constructor(assignments) {
        this.assignments = assignments;
    }
    assign(roleId, dto) {
        return this.assignments.assign(roleId, dto.moduloId);
    }
    findByRole(roleId) {
        return this.assignments.findByRole(roleId);
    }
    remove(roleId, moduloId) {
        return this.assignments.remove(roleId, moduloId);
    }
};
__decorate([
    Post(),
    Roles('ADMIN'),
    __param(0, Param('roleId', new ParseUUIDPipe({ version: '4' }))),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, AssignModuloDto]),
    __metadata("design:returntype", void 0)
], RoleModulosController.prototype, "assign", null);
__decorate([
    Get(),
    Roles('ADMIN', 'OPERADOR'),
    __param(0, Param('roleId', new ParseUUIDPipe({ version: '4' }))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], RoleModulosController.prototype, "findByRole", null);
__decorate([
    Delete(':moduloId'),
    Roles('ADMIN'),
    HttpCode(HttpStatus.NO_CONTENT),
    __param(0, Param('roleId', new ParseUUIDPipe({ version: '4' }))),
    __param(1, Param('moduloId', new ParseUUIDPipe({ version: '4' }))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], RoleModulosController.prototype, "remove", null);
RoleModulosController = __decorate([
    ApiTags('Módulos por rol'),
    ApiBearerAuth(),
    Controller('roles/:roleId/modulos'),
    __metadata("design:paramtypes", [RoleModulosService])
], RoleModulosController);
export { RoleModulosController };
//# sourceMappingURL=role-modulos.controller.js.map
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
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles/roles.decorator.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto/pagination-query.dto.js';
import { CreateModuloDto } from './dto/create-modulo.dto.js';
import { UpdateModuloDto } from './dto/update-modulo.dto.js';
import { ModulosService } from './modulos.service.js';
let ModulosController = class ModulosController {
    modulos;
    constructor(modulos) {
        this.modulos = modulos;
    }
    create(dto) {
        return this.modulos.create(dto);
    }
    findAll(pagination) {
        return this.modulos.findAll(pagination);
    }
    findOne(id) {
        return this.modulos.findOne(id);
    }
    update(id, dto) {
        return this.modulos.update(id, dto);
    }
    remove(id) {
        return this.modulos.remove(id);
    }
};
__decorate([
    Post(),
    Roles('ADMIN'),
    __param(0, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [CreateModuloDto]),
    __metadata("design:returntype", void 0)
], ModulosController.prototype, "create", null);
__decorate([
    Get(),
    Roles('ADMIN', 'OPERADOR'),
    __param(0, Query()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [PaginationQueryDto]),
    __metadata("design:returntype", void 0)
], ModulosController.prototype, "findAll", null);
__decorate([
    Get(':id'),
    Roles('ADMIN', 'OPERADOR'),
    __param(0, Param('id', new ParseUUIDPipe({ version: '4' }))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ModulosController.prototype, "findOne", null);
__decorate([
    Patch(':id'),
    Roles('ADMIN'),
    __param(0, Param('id', new ParseUUIDPipe({ version: '4' }))),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, UpdateModuloDto]),
    __metadata("design:returntype", void 0)
], ModulosController.prototype, "update", null);
__decorate([
    Delete(':id'),
    Roles('ADMIN'),
    HttpCode(HttpStatus.NO_CONTENT),
    __param(0, Param('id', new ParseUUIDPipe({ version: '4' }))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ModulosController.prototype, "remove", null);
ModulosController = __decorate([
    ApiTags('Módulos'),
    ApiBearerAuth(),
    Controller('modulos'),
    __metadata("design:paramtypes", [ModulosService])
], ModulosController);
export { ModulosController };
//# sourceMappingURL=modulos.controller.js.map
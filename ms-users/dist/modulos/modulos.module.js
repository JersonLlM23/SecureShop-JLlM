var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RolesModule } from '../roles/roles.module.js';
import { Modulo } from './entities/modulo.entity.js';
import { RoleModulo } from './entities/role-modulo.entity.js';
import { ModulosController } from './modulos.controller.js';
import { ModulosService } from './modulos.service.js';
import { RoleModulosController } from './role-modulos.controller.js';
import { RoleModulosService } from './role-modulos.service.js';
let ModulosModule = class ModulosModule {
};
ModulosModule = __decorate([
    Module({
        imports: [TypeOrmModule.forFeature([Modulo, RoleModulo]), RolesModule],
        controllers: [ModulosController, RoleModulosController],
        providers: [ModulosService, RoleModulosService],
    })
], ModulosModule);
export { ModulosModule };
//# sourceMappingURL=modulos.module.js.map
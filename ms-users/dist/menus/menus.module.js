var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Modulo } from '../modulos/entities/modulo.entity.js';
import { RoleModulo } from '../modulos/entities/role-modulo.entity.js';
import { Menu } from './entities/menu.entity.js';
import { MenusController, MyMenusController } from './menus.controller.js';
import { MenusService } from './menus.service.js';
let MenusModule = class MenusModule {
};
MenusModule = __decorate([
    Module({
        imports: [TypeOrmModule.forFeature([Menu, Modulo, RoleModulo])],
        controllers: [MenusController, MyMenusController],
        providers: [MenusService],
    })
], MenusModule);
export { MenusModule };
//# sourceMappingURL=menus.module.js.map
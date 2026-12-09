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
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { Modulo } from '../modulos/entities/modulo.entity.js';
import { RoleModulo } from '../modulos/entities/role-modulo.entity.js';
import { Menu } from './entities/menu.entity.js';
function toTree(rows) {
    const byParent = new Map();
    for (const row of rows) {
        const siblings = byParent.get(row.padreId) ?? [];
        siblings.push(row);
        byParent.set(row.padreId, siblings);
    }
    function children(parentId) {
        return (byParent.get(parentId) ?? []).map(row => {
            const items = children(row.id);
            return {
                id: row.id,
                label: row.label,
                icon: row.icon ?? undefined,
                url: row.url ?? undefined,
                items: items.length ? items : undefined,
            };
        });
    }
    return children(null);
}
let MenusService = class MenusService {
    dataSource;
    menus;
    assignments;
    modulos;
    constructor(dataSource, menus, assignments, modulos) {
        this.dataSource = dataSource;
        this.menus = menus;
        this.assignments = assignments;
        this.modulos = modulos;
    }
    async findAll(moduloId) {
        if (!(await this.modulos.existsBy({ id: moduloId }))) {
            throw new NotFoundException('Módulo no encontrado');
        }
        return this.menus.find({
            where: { moduloId },
            order: { orden: 'ASC', label: 'ASC', id: 'ASC' },
        });
    }
    async findOne(moduloId, id, menus = this.menus) {
        const menu = await menus.createQueryBuilder('menu')
            .innerJoin('menu.modulo', 'modulo')
            .where('menu.moduloId = :moduloId AND menu.id = :id', { moduloId, id })
            .getOne();
        if (!menu)
            throw new NotFoundException('Menú no encontrado');
        return menu;
    }
    create(moduloId, dto) {
        return this.withModuleLock(moduloId, async (menus) => {
            await this.validateParent(menus, moduloId, dto.padreId);
            return menus.save(menus.create({ ...dto, moduloId }));
        });
    }
    update(moduloId, id, dto) {
        return this.withModuleLock(moduloId, async (menus) => {
            const menu = await this.findOne(moduloId, id, menus);
            if (dto.padreId !== undefined)
                await this.validateParent(menus, moduloId, dto.padreId, id);
            return menus.save(menus.merge(menu, dto));
        });
    }
    remove(moduloId, id) {
        return this.withModuleLock(moduloId, async (menus) => {
            await this.findOne(moduloId, id, menus);
            if (await menus.existsBy({ moduloId, padreId: id })) {
                throw new ConflictException('Retira o mueve los menús hijos antes de eliminar el padre');
            }
            await menus.delete({ moduloId, id });
        });
    }
    async forRoles(roles) {
        if (!roles.length)
            return [];
        const assignments = await this.assignments.createQueryBuilder('asignacion')
            .innerJoinAndSelect('asignacion.role', 'rol', 'rol.estado = TRUE AND rol.rol IN (:...roles)', { roles })
            .innerJoinAndSelect('asignacion.modulo', 'modulo', 'modulo.estado = TRUE')
            .orderBy('modulo.codigo', 'ASC')
            .getMany();
        const moduleIds = [...new Set(assignments.map(assignment => assignment.moduloId))];
        const rows = moduleIds.length ? await this.menus.find({
            where: { moduloId: In(moduleIds), estado: true },
            order: { orden: 'ASC', label: 'ASC', id: 'ASC' },
        }) : [];
        const rowsByModule = new Map();
        for (const row of rows) {
            const entries = rowsByModule.get(row.moduloId) ?? [];
            entries.push(row);
            rowsByModule.set(row.moduloId, entries);
        }
        const trees = new Map(moduleIds.map(id => [id, toTree(rowsByModule.get(id) ?? [])]));
        return roles.map(rol => {
            const modules = assignments.filter(assignment => assignment.role.rol === rol);
            return {
                rol,
                imagenUrl: modules.find(assignment => assignment.modulo.imagenUrl)?.modulo.imagenUrl ?? null,
                modulos: modules.map(({ modulo }) => ({ id: modulo.id, nombre: modulo.nombre })),
                items: modules.flatMap(assignment => trees.get(assignment.moduloId) ?? []),
            };
        });
    }
    withModuleLock(moduloId, action) {
        return this.dataSource.transaction(async (manager) => {
            const modulo = await manager.findOne(Modulo, {
                where: { id: moduloId },
                lock: { mode: 'pessimistic_write' },
            });
            if (!modulo)
                throw new NotFoundException('Módulo no encontrado');
            return action(manager.getRepository(Menu));
        });
    }
    async validateParent(menus, moduloId, padreId, menuId) {
        if (!padreId)
            return;
        const rows = await menus.findBy({ moduloId });
        const ancestors = new Map(rows.map(menu => [menu.id, menu.padreId]));
        const visited = new Set(menuId ? [menuId] : []);
        for (let current = padreId; current;) {
            if (visited.has(current))
                throw new BadRequestException('La jerarquía del menú no puede contener ciclos');
            const next = ancestors.get(current);
            if (next === undefined)
                throw new BadRequestException('El menú padre debe pertenecer al mismo módulo');
            visited.add(current);
            current = next;
        }
    }
};
MenusService = __decorate([
    Injectable(),
    __param(1, InjectRepository(Menu)),
    __param(2, InjectRepository(RoleModulo)),
    __param(3, InjectRepository(Modulo)),
    __metadata("design:paramtypes", [DataSource,
        Repository,
        Repository,
        Repository])
], MenusService);
export { MenusService };
//# sourceMappingURL=menus.service.js.map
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
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { RolesService } from '../roles/roles.service.js';
import { RoleModulo } from './entities/role-modulo.entity.js';
import { ModulosService } from './modulos.service.js';
let RoleModulosService = class RoleModulosService {
    assignments;
    roles;
    modulos;
    constructor(assignments, roles, modulos) {
        this.assignments = assignments;
        this.roles = roles;
        this.modulos = modulos;
    }
    async assign(roleId, moduloId) {
        const [, modulo] = await Promise.all([
            this.roles.findOne(roleId),
            this.modulos.findOne(moduloId),
        ]);
        const assignment = { roleId, moduloId, fechaAsignacion: new Date() };
        try {
            await this.assignments.insert(assignment);
        }
        catch (error) {
            if (error instanceof QueryFailedError && error.driverError.code === '23505') {
                throw new ConflictException('El rol ya tiene asignado este módulo');
            }
            throw error;
        }
        return { ...assignment, modulo };
    }
    async findByRole(roleId) {
        await this.roles.findOne(roleId);
        return this.assignments.createQueryBuilder('asignacion')
            .innerJoinAndSelect('asignacion.modulo', 'modulo')
            .where('asignacion.roleId = :roleId', { roleId })
            .orderBy('modulo.codigo', 'ASC')
            .getMany();
    }
    async remove(roleId, moduloId) {
        await this.roles.findOne(roleId);
        const result = await this.assignments.delete({ roleId, moduloId });
        if (!result.affected)
            throw new NotFoundException('El rol no tiene asignado este módulo');
    }
};
RoleModulosService = __decorate([
    Injectable(),
    __param(0, InjectRepository(RoleModulo)),
    __metadata("design:paramtypes", [Repository,
        RolesService,
        ModulosService])
], RoleModulosService);
export { RoleModulosService };
//# sourceMappingURL=role-modulos.service.js.map
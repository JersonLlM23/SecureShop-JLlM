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
import { IsNull, QueryFailedError, Repository } from 'typeorm';
import { Modulo } from './entities/modulo.entity.js';
let ModulosService = class ModulosService {
    modulos;
    constructor(modulos) {
        this.modulos = modulos;
    }
    async create(dto) {
        try {
            return await this.modulos.save(this.modulos.create(dto));
        }
        catch (error) {
            this.rethrowDuplicateCode(error);
        }
    }
    async findAll({ page, limit }) {
        const [data, total] = await this.modulos.findAndCount({
            skip: (page - 1) * limit,
            take: limit,
            order: { codigo: 'ASC' },
        });
        return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
    }
    async findOne(id) {
        const modulo = await this.modulos.findOneBy({ id });
        if (!modulo)
            throw new NotFoundException('Módulo no encontrado');
        return modulo;
    }
    async update(id, dto) {
        if (Object.values(dto).some(value => value !== undefined)) {
            try {
                await this.modulos.update({ id, fechaEliminacion: IsNull() }, dto);
            }
            catch (error) {
                this.rethrowDuplicateCode(error);
            }
        }
        return this.findOne(id);
    }
    async remove(id) {
        const result = await this.modulos.softDelete({ id, fechaEliminacion: IsNull() });
        if (!result.affected)
            throw new NotFoundException('Módulo no encontrado');
    }
    rethrowDuplicateCode(error) {
        if (error instanceof QueryFailedError && error.driverError.code === '23505') {
            throw new ConflictException('El código del módulo ya existe');
        }
        throw error;
    }
};
ModulosService = __decorate([
    Injectable(),
    __param(0, InjectRepository(Modulo)),
    __metadata("design:paramtypes", [Repository])
], ModulosService);
export { ModulosService };
//# sourceMappingURL=modulos.service.js.map
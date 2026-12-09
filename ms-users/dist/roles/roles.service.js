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
import { ConflictException, Injectable, NotFoundException, } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { Role } from './entities/role.entity.js';
let RolesService = class RolesService {
    rolesRepository;
    constructor(rolesRepository) {
        this.rolesRepository = rolesRepository;
    }
    async create(dto) {
        const role = this.rolesRepository.create(dto);
        try {
            return await this.rolesRepository.save(role);
        }
        catch (error) {
            if (error instanceof QueryFailedError &&
                error.driverError?.code === '23505') {
                throw new ConflictException('El rol ya existe');
            }
            throw error;
        }
    }
    async findAll(pagination) {
        const { page, limit } = pagination;
        const [data, total] = await this.rolesRepository.findAndCount({
            skip: (page - 1) * limit,
            take: limit,
            order: {
                rol: 'ASC',
            },
        });
        return {
            data,
            meta: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
    async findOne(id) {
        const role = await this.rolesRepository.findOneBy({
            id,
        });
        if (!role) {
            throw new NotFoundException('Rol no encontrado');
        }
        return role;
    }
    async exists(id) {
        return this.rolesRepository.exists({
            where: {
                id,
            },
        });
    }
    async update(id, dto) {
        const role = await this.findOne(id);
        Object.assign(role, dto);
        try {
            return await this.rolesRepository.save(role);
        }
        catch (error) {
            if (error instanceof QueryFailedError &&
                error.driverError?.code === '23505') {
                throw new ConflictException('El rol ya existe');
            }
            throw error;
        }
    }
    async remove(id) {
        const result = await this.rolesRepository.softDelete(id);
        if (!result.affected) {
            throw new NotFoundException('Rol no encontrado');
        }
    }
};
RolesService = __decorate([
    Injectable(),
    __param(0, InjectRepository(Role)),
    __metadata("design:paramtypes", [Repository])
], RolesService);
export { RolesService };
//# sourceMappingURL=roles.service.js.map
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
import { RolesService } from '../roles/roles.service.js';
import { UsersService } from '../users/users.service.js';
import { UserRole } from './entities/user-role.entity.js';
let UserRolesService = class UserRolesService {
    userRolesRepository;
    usersService;
    rolesService;
    constructor(userRolesRepository, usersService, rolesService) {
        this.userRolesRepository = userRolesRepository;
        this.usersService = usersService;
        this.rolesService = rolesService;
    }
    async create(dto) {
        const [userExists, roleExists] = await Promise.all([
            this.usersService.exists(dto.userId),
            this.rolesService.exists(dto.roleId),
        ]);
        if (!userExists) {
            throw new NotFoundException('Usuario no encontrado');
        }
        if (!roleExists) {
            throw new NotFoundException('Rol no encontrado');
        }
        const relation = this.userRolesRepository.create(dto);
        try {
            return await this.userRolesRepository.save(relation);
        }
        catch (error) {
            if (error instanceof QueryFailedError &&
                error.driverError?.code === '23505') {
                throw new ConflictException('El usuario ya posee este rol');
            }
            throw error;
        }
    }
    async findByUser(userId) {
        const exists = await this.usersService.exists(userId);
        if (!exists) {
            throw new NotFoundException('Usuario no encontrado');
        }
        return this.userRolesRepository.find({
            where: {
                userId,
            },
            relations: {
                role: true,
            },
            order: {
                fechaAsignacion: 'DESC',
            },
        });
    }
    async remove(userId, roleId) {
        const result = await this.userRolesRepository.delete({
            userId,
            roleId,
        });
        if (!result.affected) {
            throw new NotFoundException('La asignación usuario-rol no existe');
        }
    }
};
UserRolesService = __decorate([
    Injectable(),
    __param(0, InjectRepository(UserRole)),
    __metadata("design:paramtypes", [Repository,
        UsersService,
        RolesService])
], UserRolesService);
export { UserRolesService };
//# sourceMappingURL=user-roles.service.js.map
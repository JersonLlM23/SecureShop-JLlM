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
import { DataSource, QueryFailedError, Repository, } from 'typeorm';
import { RolesService } from '../roles/roles.service.js';
import { UsersService } from '../users/users.service.js';
import { RoleAuditLog, } from './entities/role-audit-log.entity.js';
import { UserRole } from './entities/user-role.entity.js';
const isUniqueViolation = (error) => error instanceof QueryFailedError &&
    error.driverError?.code === '23505';
let UserRolesService = class UserRolesService {
    userRolesRepository;
    dataSource;
    usersService;
    rolesService;
    constructor(userRolesRepository, dataSource, usersService, rolesService) {
        this.userRolesRepository = userRolesRepository;
        this.dataSource = dataSource;
        this.usersService = usersService;
        this.rolesService = rolesService;
    }
    async recordAudit(manager, input) {
        const repository = manager.getRepository(RoleAuditLog);
        await repository.save(repository.create({
            actorUserId: input.actorUserId,
            targetUserId: input.targetUserId,
            roleId: input.roleId,
            accion: input.accion,
            requestId: input.requestId ?? null,
        }));
    }
    async assertUserAndRole(userId, roleId) {
        const [userExists, roleExists] = await Promise.all([
            this.usersService.exists(userId),
            this.rolesService.exists(roleId),
        ]);
        if (!userExists) {
            throw new NotFoundException('Usuario no encontrado');
        }
        if (!roleExists) {
            throw new NotFoundException('Rol no encontrado');
        }
    }
    async create(dto, actorUserId, requestId) {
        await this.assertUserAndRole(dto.userId, dto.roleId);
        const relation = this.userRolesRepository.create(dto);
        try {
            return await this.dataSource.transaction(async (manager) => {
                const saved = await manager.save(relation);
                await this.recordAudit(manager, {
                    actorUserId,
                    targetUserId: dto.userId,
                    roleId: dto.roleId,
                    accion: 'ASSIGN',
                    requestId,
                });
                return saved;
            });
        }
        catch (error) {
            if (isUniqueViolation(error)) {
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
    async remove(userId, roleId, actorUserId, requestId) {
        await this.dataSource.transaction(async (manager) => {
            const result = await manager.delete(UserRole, {
                userId,
                roleId,
            });
            if (!result.affected) {
                throw new NotFoundException('La asignación usuario-rol no existe');
            }
            await this.recordAudit(manager, {
                actorUserId,
                targetUserId: userId,
                roleId,
                accion: 'REVOKE',
                requestId,
            });
        });
    }
};
UserRolesService = __decorate([
    Injectable(),
    __param(0, InjectRepository(UserRole)),
    __metadata("design:paramtypes", [Repository,
        DataSource,
        UsersService,
        RolesService])
], UserRolesService);
export { UserRolesService };
//# sourceMappingURL=user-roles.service.js.map
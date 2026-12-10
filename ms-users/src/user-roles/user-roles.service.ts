import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';

import {
  DataSource,
  EntityManager,
  QueryFailedError,
  Repository,
} from 'typeorm';

import { RolesService } from '../roles/roles.service.js';

import { UsersService } from '../users/users.service.js';

import { CreateUserRoleDto } from './dto/create-user-role.dto.js';

import {
  RoleAuditAction,
  RoleAuditLog,
} from './entities/role-audit-log.entity.js';

import { UserRole } from './entities/user-role.entity.js';

interface RoleAuditInput {
  actorUserId: string;
  targetUserId: string;
  roleId: string;
  accion: RoleAuditAction;
  requestId?: string;
}

const isUniqueViolation = (error: unknown): boolean =>
  error instanceof QueryFailedError &&
  (
    error.driverError as {
      code?: string;
    }
  )?.code === '23505';

@Injectable()
export class UserRolesService {
  constructor(
    @InjectRepository(UserRole)
    private readonly userRolesRepository: Repository<UserRole>,

    private readonly dataSource: DataSource,

    private readonly usersService: UsersService,

    private readonly rolesService: RolesService,
  ) {}

  /*
   * Auditoría append-only dentro de la misma transacción que el
   * cambio de rol: si el registro de auditoría falla, el cambio
   * también se revierte (fail-closed, CWE-223).
   */
  private async recordAudit(
    manager: EntityManager,
    input: RoleAuditInput,
  ): Promise<void> {
    const repository = manager.getRepository(RoleAuditLog);

    await repository.save(
      repository.create({
        actorUserId: input.actorUserId,
        targetUserId: input.targetUserId,
        roleId: input.roleId,
        accion: input.accion,
        requestId: input.requestId ?? null,
      }),
    );
  }

  private async assertUserAndRole(
    userId: string,
    roleId: string,
  ): Promise<void> {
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

  async create(
    dto: CreateUserRoleDto,
    actorUserId: string,
    requestId?: string,
  ) {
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
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('El usuario ya posee este rol');
      }

      throw error;
    }
  }

  async findByUser(userId: string) {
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

  async remove(
    userId: string,
    roleId: string,
    actorUserId: string,
    requestId?: string,
  ): Promise<void> {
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
}

import { DataSource, Repository } from 'typeorm';
import { RolesService } from '../roles/roles.service.js';
import { UsersService } from '../users/users.service.js';
import { CreateUserRoleDto } from './dto/create-user-role.dto.js';
import { UserRole } from './entities/user-role.entity.js';
export declare class UserRolesService {
    private readonly userRolesRepository;
    private readonly dataSource;
    private readonly usersService;
    private readonly rolesService;
    constructor(userRolesRepository: Repository<UserRole>, dataSource: DataSource, usersService: UsersService, rolesService: RolesService);
    private recordAudit;
    private assertUserAndRole;
    create(dto: CreateUserRoleDto, actorUserId: string, requestId?: string): Promise<UserRole>;
    findByUser(userId: string): Promise<UserRole[]>;
    remove(userId: string, roleId: string, actorUserId: string, requestId?: string): Promise<void>;
}

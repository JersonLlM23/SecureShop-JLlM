import { Repository } from 'typeorm';
import { RolesService } from '../roles/roles.service.js';
import { UsersService } from '../users/users.service.js';
import { CreateUserRoleDto } from './dto/create-user-role.dto.js';
import { UserRole } from './entities/user-role.entity.js';
export declare class UserRolesService {
    private readonly userRolesRepository;
    private readonly usersService;
    private readonly rolesService;
    constructor(userRolesRepository: Repository<UserRole>, usersService: UsersService, rolesService: RolesService);
    create(dto: CreateUserRoleDto): Promise<UserRole>;
    findByUser(userId: string): Promise<UserRole[]>;
    remove(userId: string, roleId: string): Promise<void>;
}

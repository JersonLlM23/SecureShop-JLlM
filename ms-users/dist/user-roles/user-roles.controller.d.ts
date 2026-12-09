import { CreateUserRoleDto } from './dto/create-user-role.dto.js';
import { UserRolesService } from './user-roles.service.js';
export declare class UserRolesController {
    private readonly userRolesService;
    constructor(userRolesService: UserRolesService);
    create(dto: CreateUserRoleDto): Promise<import("./entities/user-role.entity.js").UserRole>;
    findByUser(userId: string): Promise<import("./entities/user-role.entity.js").UserRole[]>;
    remove(userId: string, roleId: string): Promise<void>;
}

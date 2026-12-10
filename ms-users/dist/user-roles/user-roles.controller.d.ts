import { Request } from 'express';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user/authenticated-user.interface.js';
import { CreateUserRoleDto } from './dto/create-user-role.dto.js';
import { UserRolesService } from './user-roles.service.js';
type RequestWithId = Request & {
    requestId?: string;
};
export declare class UserRolesController {
    private readonly userRolesService;
    constructor(userRolesService: UserRolesService);
    create(dto: CreateUserRoleDto, user: AuthenticatedUser, request: RequestWithId): Promise<import("./entities/user-role.entity.js").UserRole>;
    findByUser(userId: string): Promise<import("./entities/user-role.entity.js").UserRole[]>;
    remove(userId: string, roleId: string, user: AuthenticatedUser, request: RequestWithId): Promise<void>;
}
export {};

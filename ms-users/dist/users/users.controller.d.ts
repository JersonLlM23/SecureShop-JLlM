import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { PreviewUsernameDto } from './dto/preview-username.dto.js';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user/authenticated-user.interface.js';
import { UsersService } from './users.service.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto/pagination-query.dto.js';
export declare class UsersController {
    private readonly usersService;
    constructor(usersService: UsersService);
    create(dto: CreateUserDto): Promise<import("./entities/user.entity.js").User>;
    previewUsername({ nombres, apellidos }: PreviewUsernameDto): Promise<{
        username: string;
    }>;
    findAll(pagination: PaginationQueryDto): Promise<{
        data: import("./entities/user.entity.js").User[];
        meta: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
        };
    }>;
    findByCedula(cedula: string): Promise<import("./entities/user.entity.js").User>;
    profile(user: AuthenticatedUser): Promise<{
        roles: string[];
        username: string;
        nombres: string;
        apellidos: string;
        email: string;
        telefono: string;
        fechaNacimiento: string;
        avatar: string | null;
    }>;
    updateProfile(user: AuthenticatedUser, dto: UpdateProfileDto): Promise<{
        username: string;
        nombres: string;
        apellidos: string;
        email: string;
        telefono: string;
        fechaNacimiento: string;
        avatar: string | null;
    }>;
    findInternalById(id: string): Promise<{
        id: string;
        username: string;
        email: string;
        estado: boolean;
        roles: string[];
    }>;
    findOne(id: string): Promise<import("./entities/user.entity.js").User>;
    avatar(id: string): Promise<{
        avatar: string | null;
    }>;
    update(id: string, dto: UpdateUserDto): Promise<import("./entities/user.entity.js").User>;
    resetPassword(id: string, dto: ResetPasswordDto): Promise<void>;
    remove(id: string): Promise<void>;
}

import { Repository } from 'typeorm';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { User } from './entities/user.entity.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto/pagination-query.dto.js';
export declare class UsersService {
    private readonly usersRepository;
    constructor(usersRepository: Repository<User>);
    create(dto: CreateUserDto): Promise<User>;
    previewUsername(nombres: string, apellidos: string): Promise<{
        username: string;
    }>;
    getProfile(id: string): Promise<{
        username: string;
        nombres: string;
        apellidos: string;
        email: string;
        telefono: string;
        fechaNacimiento: string;
        avatar: string | null;
    }>;
    getAvatar(id: string): Promise<{
        avatar: string | null;
    }>;
    updateProfile(id: string, dto: UpdateProfileDto): Promise<{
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
    findAll(pagination: PaginationQueryDto): Promise<{
        data: User[];
        meta: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
        };
    }>;
    findOne(id: string): Promise<User>;
    findByCedula(cedula: string): Promise<User>;
    exists(id: string): Promise<boolean>;
    update(id: string, dto: UpdateUserDto): Promise<User>;
    resetPassword(id: string, { password, confirmPassword }: ResetPasswordDto): Promise<void>;
    remove(id: string): Promise<void>;
    findForAuthentication(identifier: string): Promise<User | null>;
    findActiveWithRoles(id: string): Promise<User | null>;
    incrementTokenVersion(userId: string): Promise<void>;
}

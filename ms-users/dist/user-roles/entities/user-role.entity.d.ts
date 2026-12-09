import type { Relation } from 'typeorm';
import { User } from '../../users/entities/user.entity.js';
import { Role } from '../../roles/entities/role.entity.js';
export declare class UserRole {
    userId: string;
    roleId: string;
    user: Relation<User>;
    role: Relation<Role>;
    fechaAsignacion: Date;
    estado: boolean;
    version: number;
    fechaActualizacion: Date;
}

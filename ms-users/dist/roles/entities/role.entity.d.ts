import type { Relation } from 'typeorm';
import { UserRole } from '../../user-roles/entities/user-role.entity.js';
export declare class Role {
    id: string;
    rol: string;
    estado: boolean;
    version: number;
    fechaCreacion: Date;
    fechaActualizacion: Date;
    fechaEliminacion: Date | null;
    userRoles: Relation<UserRole[]>;
}

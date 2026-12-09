import type { Relation } from 'typeorm';
import { UserRole } from '../../user-roles/entities/user-role.entity.js';
export declare class User {
    id: string;
    cedula: string;
    nombres: string;
    apellidos: string;
    fechaNacimiento: string;
    username: string;
    email: string;
    telefono: string;
    avatar: string | null;
    passwordHash: string;
    estado: boolean;
    tokenVersion: number;
    version: number;
    fechaCreacion: Date;
    fechaActualizacion: Date;
    fechaEliminacion: Date | null;
    userRoles: Relation<UserRole[]>;
}

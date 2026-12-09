import type { Relation } from 'typeorm';
import { Role } from '../../roles/entities/role.entity.js';
import { Modulo } from './modulo.entity.js';
export declare class RoleModulo {
    roleId: string;
    moduloId: string;
    role: Relation<Role>;
    modulo: Relation<Modulo>;
    fechaAsignacion: Date;
}

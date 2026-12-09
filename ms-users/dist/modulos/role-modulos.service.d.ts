import { Repository } from 'typeorm';
import { RolesService } from '../roles/roles.service.js';
import { RoleModulo } from './entities/role-modulo.entity.js';
import { ModulosService } from './modulos.service.js';
export declare class RoleModulosService {
    private readonly assignments;
    private readonly roles;
    private readonly modulos;
    constructor(assignments: Repository<RoleModulo>, roles: RolesService, modulos: ModulosService);
    assign(roleId: string, moduloId: string): Promise<{
        modulo: import("./entities/modulo.entity.js").Modulo;
        roleId: string;
        moduloId: string;
        fechaAsignacion: Date;
    }>;
    findByRole(roleId: string): Promise<RoleModulo[]>;
    remove(roleId: string, moduloId: string): Promise<void>;
}

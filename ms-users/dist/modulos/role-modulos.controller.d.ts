import { AssignModuloDto } from './dto/assign-modulo.dto.js';
import { RoleModulosService } from './role-modulos.service.js';
export declare class RoleModulosController {
    private readonly assignments;
    constructor(assignments: RoleModulosService);
    assign(roleId: string, dto: AssignModuloDto): Promise<{
        modulo: import("./entities/modulo.entity.js").Modulo;
        roleId: string;
        moduloId: string;
        fechaAsignacion: Date;
    }>;
    findByRole(roleId: string): Promise<import("./entities/role-modulo.entity.js").RoleModulo[]>;
    remove(roleId: string, moduloId: string): Promise<void>;
}

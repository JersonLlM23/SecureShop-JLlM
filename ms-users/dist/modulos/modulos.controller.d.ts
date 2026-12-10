import { PaginationQueryDto } from '../common/dto/pagination-query.dto/pagination-query.dto.js';
import { CreateModuloDto } from './dto/create-modulo.dto.js';
import { UpdateModuloDto } from './dto/update-modulo.dto.js';
import { ModulosService } from './modulos.service.js';
export declare class ModulosController {
    private readonly modulos;
    constructor(modulos: ModulosService);
    create(dto: CreateModuloDto): Promise<import("./entities/modulo.entity.js").Modulo>;
    findAll(pagination: PaginationQueryDto): Promise<{
        data: import("./entities/modulo.entity.js").Modulo[];
        meta: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
        };
    }>;
    findOne(id: string): Promise<import("./entities/modulo.entity.js").Modulo>;
    update(id: string, dto: UpdateModuloDto): Promise<import("./entities/modulo.entity.js").Modulo>;
    remove(id: string): Promise<void>;
}

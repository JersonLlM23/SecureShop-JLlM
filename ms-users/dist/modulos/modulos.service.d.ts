import { Repository } from 'typeorm';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto/pagination-query.dto.js';
import { CreateModuloDto } from './dto/create-modulo.dto.js';
import { UpdateModuloDto } from './dto/update-modulo.dto.js';
import { Modulo } from './entities/modulo.entity.js';
export declare class ModulosService {
    private readonly modulos;
    constructor(modulos: Repository<Modulo>);
    create(dto: CreateModuloDto): Promise<Modulo>;
    findAll({ page, limit }: PaginationQueryDto): Promise<{
        data: Modulo[];
        meta: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
        };
    }>;
    findOne(id: string): Promise<Modulo>;
    update(id: string, dto: UpdateModuloDto): Promise<Modulo>;
    remove(id: string): Promise<void>;
    private rethrowDuplicateCode;
}

import { CreateRoleDto } from './dto/create-role.dto.js';
import { UpdateRoleDto } from './dto/update-role.dto.js';
import { RolesService } from './roles.service.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto/pagination-query.dto.js';
export declare class RolesController {
    private readonly rolesService;
    constructor(rolesService: RolesService);
    create(dto: CreateRoleDto): Promise<import("./entities/role.entity.js").Role>;
    findAll(pagination: PaginationQueryDto): Promise<{
        data: import("./entities/role.entity.js").Role[];
        meta: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
        };
    }>;
    findOne(id: string): Promise<import("./entities/role.entity.js").Role>;
    update(id: string, dto: UpdateRoleDto): Promise<import("./entities/role.entity.js").Role>;
    remove(id: string): Promise<void>;
}

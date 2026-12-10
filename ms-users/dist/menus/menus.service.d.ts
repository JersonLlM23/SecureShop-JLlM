import { DataSource, Repository } from 'typeorm';
import { Modulo } from '../modulos/entities/modulo.entity.js';
import { RoleModulo } from '../modulos/entities/role-modulo.entity.js';
import { CreateMenuDto, UpdateMenuDto } from './dto/menu.dto.js';
import { Menu } from './entities/menu.entity.js';
export interface MenuItem {
    id: string;
    label: string;
    icon?: string;
    url?: string;
    items?: MenuItem[];
}
export declare class MenusService {
    private readonly dataSource;
    private readonly menus;
    private readonly assignments;
    private readonly modulos;
    constructor(dataSource: DataSource, menus: Repository<Menu>, assignments: Repository<RoleModulo>, modulos: Repository<Modulo>);
    findAll(moduloId: string): Promise<Menu[]>;
    findOne(moduloId: string, id: string, menus?: Repository<Menu>): Promise<Menu>;
    create(moduloId: string, dto: CreateMenuDto): Promise<Menu>;
    update(moduloId: string, id: string, dto: UpdateMenuDto): Promise<Menu>;
    remove(moduloId: string, id: string): Promise<void>;
    forRoles(roles: string[]): Promise<{
        rol: string;
        imagenUrl: string | null;
        modulos: {
            id: string;
            nombre: string;
        }[];
        items: MenuItem[];
    }[]>;
    private withModuleLock;
    private validateParent;
}

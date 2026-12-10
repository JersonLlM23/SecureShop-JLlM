import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user/authenticated-user.interface.js';
import { CreateMenuDto, UpdateMenuDto } from './dto/menu.dto.js';
import { MenusService } from './menus.service.js';
export declare class MenusController {
    private readonly menus;
    constructor(menus: MenusService);
    findAll(moduloId: string): Promise<import("./entities/menu.entity.js").Menu[]>;
    findOne(moduloId: string, id: string): Promise<import("./entities/menu.entity.js").Menu>;
    create(moduloId: string, dto: CreateMenuDto): Promise<import("./entities/menu.entity.js").Menu>;
    update(moduloId: string, id: string, dto: UpdateMenuDto): Promise<import("./entities/menu.entity.js").Menu>;
    remove(moduloId: string, id: string): Promise<void>;
}
export declare class MyMenusController {
    private readonly menus;
    constructor(menus: MenusService);
    findMyMenus(user: AuthenticatedUser): Promise<{
        rol: string;
        imagenUrl: string | null;
        modulos: {
            id: string;
            nombre: string;
        }[];
        items: import("./menus.service.js").MenuItem[];
    }[]>;
}

import type { Relation } from 'typeorm';
import { Modulo } from '../../modulos/entities/modulo.entity.js';
export declare class Menu {
    id: string;
    moduloId: string;
    modulo: Relation<Modulo>;
    padreId: string | null;
    padre: Relation<Menu | null>;
    label: string;
    icon: string | null;
    url: string | null;
    orden: number;
    estado: boolean;
}

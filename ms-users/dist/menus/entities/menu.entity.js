var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Modulo } from '../../modulos/entities/modulo.entity.js';
let Menu = class Menu {
    id;
    moduloId;
    modulo;
    padreId;
    padre;
    label;
    icon;
    url;
    orden;
    estado;
};
__decorate([
    PrimaryGeneratedColumn('uuid'),
    __metadata("design:type", String)
], Menu.prototype, "id", void 0);
__decorate([
    Column({ name: 'modulo_id', type: 'uuid' }),
    __metadata("design:type", String)
], Menu.prototype, "moduloId", void 0);
__decorate([
    ManyToOne(() => Modulo, { nullable: false, onDelete: 'CASCADE' }),
    JoinColumn({ name: 'modulo_id' }),
    __metadata("design:type", Object)
], Menu.prototype, "modulo", void 0);
__decorate([
    Column({ name: 'padre_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], Menu.prototype, "padreId", void 0);
__decorate([
    ManyToOne(() => Menu, { nullable: true, onDelete: 'RESTRICT' }),
    JoinColumn({ name: 'padre_id' }),
    __metadata("design:type", Object)
], Menu.prototype, "padre", void 0);
__decorate([
    Column({ type: 'varchar', length: 100 }),
    __metadata("design:type", String)
], Menu.prototype, "label", void 0);
__decorate([
    Column({ type: 'varchar', length: 100, nullable: true }),
    __metadata("design:type", Object)
], Menu.prototype, "icon", void 0);
__decorate([
    Column({ type: 'varchar', length: 255, nullable: true }),
    __metadata("design:type", Object)
], Menu.prototype, "url", void 0);
__decorate([
    Column({ type: 'integer', default: 0 }),
    __metadata("design:type", Number)
], Menu.prototype, "orden", void 0);
__decorate([
    Column({ type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], Menu.prototype, "estado", void 0);
Menu = __decorate([
    Entity('menus'),
    Index('IDX_menus_modulo_padre', ['moduloId', 'padreId'])
], Menu);
export { Menu };
//# sourceMappingURL=menu.entity.js.map
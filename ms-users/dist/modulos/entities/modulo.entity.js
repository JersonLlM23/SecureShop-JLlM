var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Column, CreateDateColumn, DeleteDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn, VersionColumn, } from 'typeorm';
let Modulo = class Modulo {
    id;
    codigo;
    nombre;
    descripcion;
    imagenUrl;
    estado;
    version;
    fechaCreacion;
    fechaActualizacion;
    fechaEliminacion;
};
__decorate([
    PrimaryGeneratedColumn('uuid'),
    __metadata("design:type", String)
], Modulo.prototype, "id", void 0);
__decorate([
    Column({ type: 'varchar', length: 50 }),
    __metadata("design:type", String)
], Modulo.prototype, "codigo", void 0);
__decorate([
    Column({ type: 'varchar', length: 100 }),
    __metadata("design:type", String)
], Modulo.prototype, "nombre", void 0);
__decorate([
    Column({ type: 'varchar', length: 255, nullable: true }),
    __metadata("design:type", Object)
], Modulo.prototype, "descripcion", void 0);
__decorate([
    Column({ name: 'imagen_url', type: 'varchar', length: 1000, nullable: true }),
    __metadata("design:type", Object)
], Modulo.prototype, "imagenUrl", void 0);
__decorate([
    Column({ type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], Modulo.prototype, "estado", void 0);
__decorate([
    VersionColumn(),
    __metadata("design:type", Number)
], Modulo.prototype, "version", void 0);
__decorate([
    CreateDateColumn({ name: 'fecha_creacion' }),
    __metadata("design:type", Date)
], Modulo.prototype, "fechaCreacion", void 0);
__decorate([
    UpdateDateColumn({ name: 'fecha_actualizacion' }),
    __metadata("design:type", Date)
], Modulo.prototype, "fechaActualizacion", void 0);
__decorate([
    DeleteDateColumn({ name: 'fecha_eliminacion' }),
    __metadata("design:type", Object)
], Modulo.prototype, "fechaEliminacion", void 0);
Modulo = __decorate([
    Entity('modulos'),
    Index('UQ_modulos_codigo', ['codigo'], { unique: true })
], Modulo);
export { Modulo };
//# sourceMappingURL=modulo.entity.js.map
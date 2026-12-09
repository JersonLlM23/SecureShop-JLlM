var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Column, CreateDateColumn, DeleteDateColumn, Entity, Index, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn, VersionColumn, } from 'typeorm';
import { UserRole } from '../../user-roles/entities/user-role.entity.js';
let Role = class Role {
    id;
    rol;
    estado;
    version;
    fechaCreacion;
    fechaActualizacion;
    fechaEliminacion;
    userRoles;
};
__decorate([
    PrimaryGeneratedColumn('uuid'),
    __metadata("design:type", String)
], Role.prototype, "id", void 0);
__decorate([
    Column({
        type: 'varchar',
        length: 50,
    }),
    __metadata("design:type", String)
], Role.prototype, "rol", void 0);
__decorate([
    Column({
        type: 'boolean',
        default: true,
    }),
    __metadata("design:type", Boolean)
], Role.prototype, "estado", void 0);
__decorate([
    VersionColumn({
        name: 'version',
    }),
    __metadata("design:type", Number)
], Role.prototype, "version", void 0);
__decorate([
    CreateDateColumn({
        name: 'fecha_creacion',
        type: 'timestamp',
    }),
    __metadata("design:type", Date)
], Role.prototype, "fechaCreacion", void 0);
__decorate([
    UpdateDateColumn({
        name: 'fecha_actualizacion',
        type: 'timestamp',
    }),
    __metadata("design:type", Date)
], Role.prototype, "fechaActualizacion", void 0);
__decorate([
    DeleteDateColumn({
        name: 'fecha_eliminacion',
        type: 'timestamp',
        nullable: true,
    }),
    __metadata("design:type", Object)
], Role.prototype, "fechaEliminacion", void 0);
__decorate([
    OneToMany(() => UserRole, (userRole) => userRole.role),
    __metadata("design:type", Object)
], Role.prototype, "userRoles", void 0);
Role = __decorate([
    Entity({
        name: 'roles',
    }),
    Index('UQ_roles_rol', ['rol'], {
        unique: true,
    })
], Role);
export { Role };
//# sourceMappingURL=role.entity.js.map
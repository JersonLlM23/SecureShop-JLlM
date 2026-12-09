var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Exclude } from 'class-transformer';
import { Check, Column, CreateDateColumn, DeleteDateColumn, Entity, Index, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn, VersionColumn, } from 'typeorm';
import { UserRole } from '../../user-roles/entities/user-role.entity.js';
let User = class User {
    id;
    cedula;
    nombres;
    apellidos;
    fechaNacimiento;
    username;
    email;
    telefono;
    avatar;
    passwordHash;
    estado;
    tokenVersion;
    version;
    fechaCreacion;
    fechaActualizacion;
    fechaEliminacion;
    userRoles;
};
__decorate([
    PrimaryGeneratedColumn('uuid'),
    __metadata("design:type", String)
], User.prototype, "id", void 0);
__decorate([
    Column({
        type: 'varchar',
        length: 10,
    }),
    __metadata("design:type", String)
], User.prototype, "cedula", void 0);
__decorate([
    Column({
        type: 'varchar',
        length: 100,
    }),
    __metadata("design:type", String)
], User.prototype, "nombres", void 0);
__decorate([
    Column({
        type: 'varchar',
        length: 100,
    }),
    __metadata("design:type", String)
], User.prototype, "apellidos", void 0);
__decorate([
    Column({
        name: 'fecha_nacimiento',
        type: 'date',
    }),
    __metadata("design:type", String)
], User.prototype, "fechaNacimiento", void 0);
__decorate([
    Column({
        type: 'varchar',
        length: 50,
    }),
    __metadata("design:type", String)
], User.prototype, "username", void 0);
__decorate([
    Column({
        type: 'varchar',
        length: 150,
    }),
    __metadata("design:type", String)
], User.prototype, "email", void 0);
__decorate([
    Column({
        type: 'varchar',
        length: 10,
    }),
    __metadata("design:type", String)
], User.prototype, "telefono", void 0);
__decorate([
    Column({ type: 'text', nullable: true, select: false }),
    __metadata("design:type", Object)
], User.prototype, "avatar", void 0);
__decorate([
    Exclude(),
    Column({
        name: 'password',
        type: 'varchar',
        length: 255,
        select: false,
    }),
    __metadata("design:type", String)
], User.prototype, "passwordHash", void 0);
__decorate([
    Column({
        type: 'boolean',
        default: true,
    }),
    __metadata("design:type", Boolean)
], User.prototype, "estado", void 0);
__decorate([
    Column({
        name: 'token_version',
        type: 'integer',
        default: 0,
    }),
    __metadata("design:type", Number)
], User.prototype, "tokenVersion", void 0);
__decorate([
    VersionColumn({
        name: 'version',
    }),
    __metadata("design:type", Number)
], User.prototype, "version", void 0);
__decorate([
    CreateDateColumn({
        name: 'fecha_creacion',
        type: 'timestamp',
    }),
    __metadata("design:type", Date)
], User.prototype, "fechaCreacion", void 0);
__decorate([
    UpdateDateColumn({
        name: 'fecha_actualizacion',
        type: 'timestamp',
    }),
    __metadata("design:type", Date)
], User.prototype, "fechaActualizacion", void 0);
__decorate([
    DeleteDateColumn({
        name: 'fecha_eliminacion',
        type: 'timestamp',
        nullable: true,
    }),
    __metadata("design:type", Object)
], User.prototype, "fechaEliminacion", void 0);
__decorate([
    OneToMany(() => UserRole, (userRole) => userRole.user),
    __metadata("design:type", Object)
], User.prototype, "userRoles", void 0);
User = __decorate([
    Entity({
        name: 'users',
    }),
    Check('CHK_users_cedula', `"cedula" ~ '^[0-9]{10}$'`),
    Index('UQ_users_cedula', ['cedula'], {
        unique: true,
    }),
    Index('UQ_users_username', ['username'], {
        unique: true,
    }),
    Index('UQ_users_email', ['email'], {
        unique: true,
    }),
    Index('UQ_users_telefono', ['telefono'], {
        unique: true,
    }),
    Check('CHK_users_telefono', `"telefono" ~ '^[0-9]{10}$'`)
], User);
export { User };
//# sourceMappingURL=user.entity.js.map
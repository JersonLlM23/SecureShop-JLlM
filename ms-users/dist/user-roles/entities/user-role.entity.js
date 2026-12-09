var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, UpdateDateColumn, VersionColumn, } from 'typeorm';
import { User } from '../../users/entities/user.entity.js';
import { Role } from '../../roles/entities/role.entity.js';
let UserRole = class UserRole {
    userId;
    roleId;
    user;
    role;
    fechaAsignacion;
    estado;
    version;
    fechaActualizacion;
};
__decorate([
    PrimaryColumn({
        name: 'user_id',
        type: 'uuid',
    }),
    __metadata("design:type", String)
], UserRole.prototype, "userId", void 0);
__decorate([
    PrimaryColumn({
        name: 'role_id',
        type: 'uuid',
    }),
    __metadata("design:type", String)
], UserRole.prototype, "roleId", void 0);
__decorate([
    ManyToOne(() => User, (user) => user.userRoles, {
        nullable: false,
        onDelete: 'CASCADE',
    }),
    JoinColumn({
        name: 'user_id',
    }),
    __metadata("design:type", Object)
], UserRole.prototype, "user", void 0);
__decorate([
    ManyToOne(() => Role, (role) => role.userRoles, {
        nullable: false,
        onDelete: 'CASCADE',
    }),
    JoinColumn({
        name: 'role_id',
    }),
    __metadata("design:type", Object)
], UserRole.prototype, "role", void 0);
__decorate([
    CreateDateColumn({
        name: 'fecha_asignacion',
        type: 'timestamp',
    }),
    __metadata("design:type", Date)
], UserRole.prototype, "fechaAsignacion", void 0);
__decorate([
    Column({
        type: 'boolean',
        default: true,
    }),
    __metadata("design:type", Boolean)
], UserRole.prototype, "estado", void 0);
__decorate([
    VersionColumn({
        name: 'version',
    }),
    __metadata("design:type", Number)
], UserRole.prototype, "version", void 0);
__decorate([
    UpdateDateColumn({
        name: 'fecha_actualizacion',
        type: 'timestamp',
    }),
    __metadata("design:type", Date)
], UserRole.prototype, "fechaActualizacion", void 0);
UserRole = __decorate([
    Entity({
        name: 'user_roles',
    }),
    Index('IDX_user_roles_user', ['userId']),
    Index('IDX_user_roles_role', ['roleId'])
], UserRole);
export { UserRole };
//# sourceMappingURL=user-role.entity.js.map
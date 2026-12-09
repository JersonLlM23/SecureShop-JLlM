var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Role } from '../../roles/entities/role.entity.js';
import { Modulo } from './modulo.entity.js';
let RoleModulo = class RoleModulo {
    roleId;
    moduloId;
    role;
    modulo;
    fechaAsignacion;
};
__decorate([
    PrimaryColumn({ name: 'role_id', type: 'uuid' }),
    __metadata("design:type", String)
], RoleModulo.prototype, "roleId", void 0);
__decorate([
    PrimaryColumn({ name: 'modulo_id', type: 'uuid' }),
    __metadata("design:type", String)
], RoleModulo.prototype, "moduloId", void 0);
__decorate([
    ManyToOne(() => Role, { nullable: false, onDelete: 'CASCADE' }),
    JoinColumn({ name: 'role_id' }),
    __metadata("design:type", Object)
], RoleModulo.prototype, "role", void 0);
__decorate([
    ManyToOne(() => Modulo, { nullable: false, onDelete: 'CASCADE' }),
    JoinColumn({ name: 'modulo_id' }),
    __metadata("design:type", Object)
], RoleModulo.prototype, "modulo", void 0);
__decorate([
    CreateDateColumn({ name: 'fecha_asignacion' }),
    __metadata("design:type", Date)
], RoleModulo.prototype, "fechaAsignacion", void 0);
RoleModulo = __decorate([
    Entity('role_modulos'),
    Index('IDX_role_modulos_modulo', ['moduloId'])
], RoleModulo);
export { RoleModulo };
//# sourceMappingURL=role-modulo.entity.js.map
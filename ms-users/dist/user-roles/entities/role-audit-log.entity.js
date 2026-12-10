var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Check, Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, } from 'typeorm';
let RoleAuditLog = class RoleAuditLog {
    id;
    actorUserId;
    targetUserId;
    roleId;
    accion;
    requestId;
    fechaEvento;
};
__decorate([
    PrimaryGeneratedColumn('uuid'),
    __metadata("design:type", String)
], RoleAuditLog.prototype, "id", void 0);
__decorate([
    Column({
        name: 'actor_user_id',
        type: 'uuid',
    }),
    __metadata("design:type", String)
], RoleAuditLog.prototype, "actorUserId", void 0);
__decorate([
    Column({
        name: 'target_user_id',
        type: 'uuid',
    }),
    __metadata("design:type", String)
], RoleAuditLog.prototype, "targetUserId", void 0);
__decorate([
    Column({
        name: 'role_id',
        type: 'uuid',
    }),
    __metadata("design:type", String)
], RoleAuditLog.prototype, "roleId", void 0);
__decorate([
    Column({
        type: 'varchar',
        length: 10,
    }),
    __metadata("design:type", String)
], RoleAuditLog.prototype, "accion", void 0);
__decorate([
    Column({
        name: 'request_id',
        type: 'varchar',
        length: 100,
        nullable: true,
    }),
    __metadata("design:type", Object)
], RoleAuditLog.prototype, "requestId", void 0);
__decorate([
    CreateDateColumn({
        name: 'fecha_evento',
        type: 'timestamptz',
    }),
    __metadata("design:type", Date)
], RoleAuditLog.prototype, "fechaEvento", void 0);
RoleAuditLog = __decorate([
    Entity({
        name: 'role_audit_logs',
    }),
    Index('IDX_role_audit_logs_target_user_id', ['targetUserId']),
    Index('IDX_role_audit_logs_actor_user_id', ['actorUserId']),
    Check('CHK_role_audit_logs_accion', `"accion" IN ('ASSIGN', 'REVOKE')`)
], RoleAuditLog);
export { RoleAuditLog };
//# sourceMappingURL=role-audit-log.entity.js.map
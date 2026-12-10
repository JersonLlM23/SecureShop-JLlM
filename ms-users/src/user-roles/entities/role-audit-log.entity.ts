import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

export type RoleAuditAction = 'ASSIGN' | 'REVOKE';

/*
 * Tabla append-only para trazabilidad de asignación/revocación
 * de roles (CWE-223 / CWE-778). Registra quién otorga o retira
 * un rol a quién, evitando que un administrador borre rastros de
 * una elevación de privilegios temporal.
 */
@Entity({
  name: 'role_audit_logs',
})
@Index('IDX_role_audit_logs_target_user_id', ['targetUserId'])
@Index('IDX_role_audit_logs_actor_user_id', ['actorUserId'])
@Check(
  'CHK_role_audit_logs_accion',
  `"accion" IN ('ASSIGN', 'REVOKE')`,
)
export class RoleAuditLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'actor_user_id',
    type: 'uuid',
  })
  actorUserId!: string;

  @Column({
    name: 'target_user_id',
    type: 'uuid',
  })
  targetUserId!: string;

  @Column({
    name: 'role_id',
    type: 'uuid',
  })
  roleId!: string;

  @Column({
    type: 'varchar',
    length: 10,
  })
  accion!: RoleAuditAction;

  @Column({
    name: 'request_id',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  requestId!: string | null;

  @CreateDateColumn({
    name: 'fecha_evento',
    type: 'timestamptz',
  })
  fechaEvento!: Date;
}

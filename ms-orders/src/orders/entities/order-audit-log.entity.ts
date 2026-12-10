import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

/*
 * Tabla append-only para trazabilidad y no repudio (CWE-778).
 */
@Entity({
  name: 'order_audit_logs',
})
@Index('idx_order_audit_logs_order_id', ['orderId'])
export class OrderAuditLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'order_id',
    type: 'uuid',
  })
  orderId!: string;

  @Column({
    name: 'actor_user_id',
    type: 'uuid',
  })
  actorUserId!: string;

  @Column({
    type: 'varchar',
    length: 50,
  })
  accion!: string;

  @Column({
    name: 'estado_anterior',
    type: 'varchar',
    length: 20,
    nullable: true,
  })
  estadoAnterior!: string | null;

  @Column({
    name: 'estado_nuevo',
    type: 'varchar',
    length: 20,
    nullable: true,
  })
  estadoNuevo!: string | null;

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

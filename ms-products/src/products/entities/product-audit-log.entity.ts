import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

export type ProductAuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'STOCK_RESERVE';

/*
 * Tabla append-only para trazabilidad y no repudio
 * (CWE-223 / CWE-778).
 */
@Entity({
  name: 'product_audit_logs',
})
@Index('IDX_product_audit_logs_product_id', ['productId'])
@Check(
  'CHK_product_audit_logs_accion',
  `"accion" IN ('CREATE', 'UPDATE', 'DELETE', 'STOCK_RESERVE')`,
)
export class ProductAuditLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'product_id',
    type: 'uuid',
  })
  productId!: string;

  @Column({
    name: 'actor_user_id',
    type: 'uuid',
  })
  actorUserId!: string;

  @Column({
    type: 'varchar',
    length: 30,
  })
  accion!: ProductAuditAction;

  @Column({
    name: 'precio_anterior',
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
  })
  precioAnterior!: string | null;

  @Column({
    name: 'precio_nuevo',
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
  })
  precioNuevo!: string | null;

  @Column({
    name: 'stock_anterior',
    type: 'integer',
    nullable: true,
  })
  stockAnterior!: number | null;

  @Column({
    name: 'stock_nuevo',
    type: 'integer',
    nullable: true,
  })
  stockNuevo!: number | null;

  @Column({
    name: 'request_id',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  requestId!: string | null;

  @CreateDateColumn({
    name: 'fecha_evento',
    type: 'timestamp',
  })
  fechaEvento!: Date;
}

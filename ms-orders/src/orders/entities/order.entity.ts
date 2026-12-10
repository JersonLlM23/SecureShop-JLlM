import type { Relation } from 'typeorm';

import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { OrderItem } from './order-item.entity.js';

export type OrderEstado =
  | 'PENDIENTE'
  | 'APROBADA'
  | 'RECHAZADA'
  | 'CANCELADA';

@Entity({
  name: 'orders',
})
@Index('idx_orders_user_id', ['userId'])
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @Column({
    type: 'varchar',
    length: 20,
    default: 'PENDIENTE',
  })
  estado!: OrderEstado;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
  })
  total!: string;

  @Column({
    name: 'aprobado_por',
    type: 'uuid',
    nullable: true,
  })
  aprobadoPor!: string | null;

  @OneToMany(() => OrderItem, (item) => item.order, {
    cascade: true,
  })
  items!: Relation<OrderItem[]>;

  @CreateDateColumn({
    name: 'fecha_creacion',
    type: 'timestamptz',
  })
  fechaCreacion!: Date;

  @UpdateDateColumn({
    name: 'fecha_actualizacion',
    type: 'timestamptz',
  })
  fechaActualizacion!: Date;
}

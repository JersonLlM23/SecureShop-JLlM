import type { Relation } from 'typeorm';

import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

import { Order } from './order.entity.js';

@Entity({
  name: 'order_items',
})
@Index('idx_order_items_order_id', ['orderId'])
@Index('idx_order_items_product_id', ['productId'])
@Unique('uq_order_items_order_product', ['orderId', 'productId'])
export class OrderItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'order_id',
    type: 'uuid',
  })
  orderId!: string;

  @ManyToOne(() => Order, (order) => order.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'order_id',
  })
  order!: Relation<Order>;

  @Column({
    name: 'product_id',
    type: 'uuid',
  })
  productId!: string;

  @Column({
    type: 'int',
  })
  cantidad!: number;

  @Column({
    name: 'precio_unitario',
    type: 'numeric',
    precision: 12,
    scale: 2,
  })
  precioUnitario!: string;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
  })
  subtotal!: string;
}

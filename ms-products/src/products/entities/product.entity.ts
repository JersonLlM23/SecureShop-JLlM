import type { Relation } from 'typeorm';

import {
  Check,
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { Category } from '../../categories/entities/category.entity.js';

/*
 * Los nombres de tabla y columnas coinciden con la tabla
 * foránea fdw_products definida en order_db:
 *
 *   id, nombre, precio, stock, estado, fecha_eliminacion
 */
@Entity({
  name: 'products',
})
@Index('IDX_products_category_id', ['categoryId'])
@Check('CHK_products_precio', '"precio" > 0')
@Check('CHK_products_stock', '"stock" >= 0')
export class Product {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    type: 'varchar',
    length: 150,
  })
  nombre!: string;

  @Column({
    type: 'text',
    nullable: true,
  })
  descripcion!: string | null;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
  })
  precio!: string;

  @Column({
    type: 'integer',
    default: 0,
  })
  stock!: number;

  @Column({
    type: 'boolean',
    default: true,
  })
  estado!: boolean;

  @Column({
    name: 'category_id',
    type: 'uuid',
  })
  categoryId!: string;

  @ManyToOne(() => Category, (category) => category.products, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'category_id',
  })
  category!: Relation<Category>;

  @CreateDateColumn({
    name: 'fecha_creacion',
    type: 'timestamp',
  })
  fechaCreacion!: Date;

  @UpdateDateColumn({
    name: 'fecha_actualizacion',
    type: 'timestamp',
  })
  fechaActualizacion!: Date;

  @DeleteDateColumn({
    name: 'fecha_eliminacion',
    type: 'timestamp',
    nullable: true,
  })
  fechaEliminacion!: Date | null;
}

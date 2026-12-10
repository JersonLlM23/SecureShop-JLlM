import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';

import { Category } from '../categories/entities/category.entity.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { FindProductsQueryDto } from './dto/find-products-query.dto.js';
import { ReserveStockDto } from './dto/reserve-stock.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import {
  ProductAuditAction,
  ProductAuditLog,
} from './entities/product-audit-log.entity.js';
import { Product } from './entities/product.entity.js';

interface AuditInput {
  productId: string;
  actorUserId: string;
  accion: ProductAuditAction;
  precioAnterior?: string | null;
  precioNuevo?: string | null;
  stockAnterior?: number | null;
  stockNuevo?: number | null;
  requestId?: string | null;
}

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,

    @InjectRepository(ProductAuditLog)
    private readonly auditRepository: Repository<ProductAuditLog>,

    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,

    private readonly dataSource: DataSource,
  ) {}

  private async recordAudit(
    input: AuditInput,
    manager?: EntityManager,
  ): Promise<void> {
    const repository = manager
      ? manager.getRepository(ProductAuditLog)
      : this.auditRepository;

    const log = repository.create({
      productId: input.productId,
      actorUserId: input.actorUserId,
      accion: input.accion,
      precioAnterior: input.precioAnterior ?? null,
      precioNuevo: input.precioNuevo ?? null,
      stockAnterior: input.stockAnterior ?? null,
      stockNuevo: input.stockNuevo ?? null,
      requestId: input.requestId ?? null,
    });

    await repository.save(log);
  }

  private async assertCategoryExists(categoryId: string): Promise<void> {
    const category = await this.categoryRepository.findOne({
      where: {
        id: categoryId,
      },
    });

    if (!category) {
      throw new NotFoundException('Categoría no encontrada');
    }
  }

  async findAll(query: FindProductsQueryDto) {
    const { page, limit, categoryId } = query;

    const [data, total] = await this.productRepository.findAndCount({
      where: categoryId ? { categoryId } : {},
      relations: {
        category: true,
      },
      order: {
        fechaCreacion: 'DESC',
      },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string): Promise<Product> {
    const product = await this.productRepository.findOne({
      where: {
        id,
      },
      relations: {
        category: true,
      },
    });

    if (!product) {
      throw new NotFoundException('Producto no encontrado');
    }

    return product;
  }

  async create(
    dto: CreateProductDto,
    actorUserId: string,
    requestId?: string,
  ): Promise<Product> {
    await this.assertCategoryExists(dto.categoryId);

    const product = this.productRepository.create({
      nombre: dto.nombre,
      descripcion: dto.descripcion ?? null,
      precio: String(dto.precio),
      stock: dto.stock,
      estado: dto.estado ?? true,
      categoryId: dto.categoryId,
    });

    const saved = await this.productRepository.save(product);

    await this.recordAudit({
      productId: saved.id,
      actorUserId,
      accion: 'CREATE',
      precioNuevo: saved.precio,
      stockNuevo: saved.stock,
      requestId,
    });

    return saved;
  }

  async update(
    id: string,
    dto: UpdateProductDto,
    actorUserId: string,
    requestId?: string,
  ): Promise<Product> {
    const product = await this.findOne(id);

    const precioAnterior = product.precio;
    const stockAnterior = product.stock;

    if (dto.nombre !== undefined) {
      product.nombre = dto.nombre;
    }

    if (dto.descripcion !== undefined) {
      product.descripcion = dto.descripcion ?? null;
    }

    if (dto.precio !== undefined) {
      product.precio = String(dto.precio);
    }

    if (dto.stock !== undefined) {
      product.stock = dto.stock;
    }

    if (dto.estado !== undefined) {
      product.estado = dto.estado;
    }

    const saved = await this.productRepository.save(product);

    await this.recordAudit({
      productId: saved.id,
      actorUserId,
      accion: 'UPDATE',
      precioAnterior,
      precioNuevo: saved.precio,
      stockAnterior,
      stockNuevo: saved.stock,
      requestId,
    });

    return saved;
  }

  async remove(
    id: string,
    actorUserId: string,
    requestId?: string,
  ): Promise<void> {
    const product = await this.findOne(id);

    const result = await this.productRepository.softDelete(id);

    if (!result.affected) {
      throw new NotFoundException('Producto no encontrado');
    }

    await this.recordAudit({
      productId: product.id,
      actorUserId,
      accion: 'DELETE',
      precioAnterior: product.precio,
      stockAnterior: product.stock,
      requestId,
    });
  }

  async findInternalById(id: string) {
    const product = await this.productRepository.findOne({
      where: {
        id,
        estado: true,
      },
    });

    if (!product) {
      throw new NotFoundException('Producto no encontrado');
    }

    return {
      id: product.id,
      nombre: product.nombre,
      precio: product.precio,
      stock: product.stock,
      estado: product.estado,
    };
  }

  async reserveStock(
    id: string,
    dto: ReserveStockDto,
    actorUserId: string,
    requestId?: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const product = await manager.findOne(Product, {
        where: {
          id,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!product || !product.estado) {
        throw new NotFoundException('Producto no encontrado');
      }

      if (product.stock < dto.cantidad) {
        throw new ConflictException('Stock insuficiente');
      }

      const stockAnterior = product.stock;

      product.stock = stockAnterior - dto.cantidad;

      const saved = await manager.save(product);

      await this.recordAudit(
        {
          productId: saved.id,
          actorUserId,
          accion: 'STOCK_RESERVE',
          stockAnterior,
          stockNuevo: saved.stock,
          requestId,
        },
        manager,
      );

      return {
        id: saved.id,
        stock: saved.stock,
      };
    });
  }

  /*
   * Compensación de una reserva previa (por ejemplo, cuando
   * ms-orders falla al crear la orden después de reservar).
   */
  async releaseStock(
    id: string,
    dto: ReserveStockDto,
    actorUserId: string,
    requestId?: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const product = await manager.findOne(Product, {
        where: {
          id,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!product) {
        throw new NotFoundException('Producto no encontrado');
      }

      const stockAnterior = product.stock;

      product.stock = stockAnterior + dto.cantidad;

      const saved = await manager.save(product);

      await this.recordAudit(
        {
          productId: saved.id,
          actorUserId,
          accion: 'UPDATE',
          stockAnterior,
          stockNuevo: saved.stock,
          requestId,
        },
        manager,
      );

      return {
        id: saved.id,
        stock: saved.stock,
      };
    });
  }
}

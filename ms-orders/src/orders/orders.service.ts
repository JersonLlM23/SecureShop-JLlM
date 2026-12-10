import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';

import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user/authenticated-user.interface.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import { InternalClientsService } from '../integrations/internal-clients.service.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto.js';
import { OrderAuditLog } from './entities/order-audit-log.entity.js';
import { OrderItem } from './entities/order-item.entity.js';
import { Order } from './entities/order.entity.js';
import { OrdersEventsService } from './orders-events.service.js';

interface AuditInput {
  orderId: string;
  actorUserId: string;
  accion: string;
  estadoAnterior?: string | null;
  estadoNuevo?: string | null;
  requestId?: string | null;
}

interface PricedItem {
  productId: string;
  cantidad: number;
  precioUnitario: string;
  subtotal: string;
}

const toCents = (value: string | number): number =>
  Math.round(Number(value) * 100);

const formatCents = (cents: number): string => (cents / 100).toFixed(2);

const hasRole = (user: AuthenticatedUser, role: string): boolean =>
  (user.roles ?? []).some((current) => current.toUpperCase() === role);

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,

    private readonly dataSource: DataSource,

    private readonly clients: InternalClientsService,

    private readonly events: OrdersEventsService,
  ) {}

  private async recordAudit(
    manager: EntityManager,
    input: AuditInput,
  ): Promise<void> {
    const repository = manager.getRepository(OrderAuditLog);

    const log = repository.create({
      orderId: input.orderId,
      actorUserId: input.actorUserId,
      accion: input.accion,
      estadoAnterior: input.estadoAnterior ?? null,
      estadoNuevo: input.estadoNuevo ?? null,
      requestId: input.requestId ?? null,
    });

    await repository.save(log);
  }

  private async compensateReservations(
    reserved: { productId: string; cantidad: number }[],
    requestId?: string,
  ): Promise<void> {
    for (const item of [...reserved].reverse()) {
      try {
        await this.clients.releaseProductStock(
          item.productId,
          item.cantidad,
          requestId,
        );
      } catch (error: unknown) {
        this.logger.error(
          `No se pudo revertir reserva de ${item.productId}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }
  }

  async create(
    dto: CreateOrderDto,
    user: AuthenticatedUser,
    requestId?: string,
  ): Promise<Order> {
    /*
     * 1. El usuario sale exclusivamente del JWT.
     * 2. Validación de usuario activo contra ms-users.
     */
    await this.clients.validateActiveUser(user.userId, requestId);

    /*
     * 3. Agrupar ítems duplicados y consultar precio real
     *    de BD contra ms-products.
     */
    const grouped = new Map<string, number>();

    for (const item of dto.items) {
      grouped.set(
        item.productId,
        (grouped.get(item.productId) ?? 0) + item.cantidad,
      );
    }

    const pricedItems: PricedItem[] = [];
    let totalCents = 0;

    for (const [productId, cantidad] of grouped) {
      const product = await this.clients.getProductDetails(
        productId,
        requestId,
      );

      if (product.estado === false) {
        throw new BadRequestException(`Producto ${productId} no disponible`);
      }

      if (product.stock < cantidad) {
        throw new ConflictException(
          'Stock insuficiente para uno o más productos',
        );
      }

      const precioCents = toCents(product.precio);
      const subtotalCents = precioCents * cantidad;

      totalCents += subtotalCents;

      pricedItems.push({
        productId,
        cantidad,
        precioUnitario: formatCents(precioCents),
        subtotal: formatCents(subtotalCents),
      });
    }

    const total = formatCents(totalCents);

    /*
     * 4. Persistir la orden + ítems dentro de una transacción y
     *    reservar stock. El insert de la orden dispara los
     *    triggers FDW (usuario y producto). La reserva ocurre
     *    después del insert para que el trigger de stock valide
     *    contra el stock aún no decrementado.
     */
    const reserved: { productId: string; cantidad: number }[] = [];
    let orderId = '';

    try {
      await this.dataSource.transaction(async (manager) => {
        const order = manager.create(Order, {
          userId: user.userId,
          estado: 'PENDIENTE',
          total,
          aprobadoPor: null,
        });

        order.items = pricedItems.map((item) =>
          manager.create(OrderItem, {
            productId: item.productId,
            cantidad: item.cantidad,
            precioUnitario: item.precioUnitario,
            subtotal: item.subtotal,
          }),
        );

        const saved = await manager.save(order);

        orderId = saved.id;

        await this.recordAudit(manager, {
          orderId: saved.id,
          actorUserId: user.userId,
          accion: 'ORDEN_CREADA',
          estadoAnterior: null,
          estadoNuevo: 'PENDIENTE',
          requestId,
        });

        for (const item of pricedItems) {
          await this.clients.reserveProductStock(
            item.productId,
            item.cantidad,
            requestId,
          );

          reserved.push({
            productId: item.productId,
            cantidad: item.cantidad,
          });
        }
      });
    } catch (error: unknown) {
      await this.compensateReservations(reserved, requestId);

      throw error;
    }

    /*
     * 5. Notificación en tiempo real.
     */
    this.events.emit({
      tipo: 'ORDEN_CREADA',
      orderId,
      estado: 'PENDIENTE',
      userId: user.userId,
    });

    return this.findOrderEntity(orderId);
  }

  async findAll(user: AuthenticatedUser, pagination: PaginationQueryDto) {
    const { page, limit } = pagination;

    const isOperador = hasRole(user, 'OPERADOR');

    const [data, total] = await this.orderRepository.findAndCount({
      where: isOperador ? {} : { userId: user.userId },
      relations: {
        items: true,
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

  async findOne(id: string, user: AuthenticatedUser): Promise<Order> {
    const order = await this.orderRepository.findOne({
      where: {
        id,
      },
      relations: {
        items: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Orden no encontrada');
    }

    if (!hasRole(user, 'OPERADOR') && order.userId !== user.userId) {
      throw new ForbiddenException('No tiene acceso a esta orden');
    }

    return order;
  }

  async updateStatus(
    id: string,
    dto: UpdateOrderStatusDto,
    user: AuthenticatedUser,
    requestId?: string,
  ): Promise<Order> {
    const order = await this.orderRepository.findOne({
      where: {
        id,
      },
    });

    if (!order) {
      throw new NotFoundException('Orden no encontrada');
    }

    /*
     * Separation of Duties: un operador no puede aprobar ni
     * rechazar sus propias órdenes aunque posea también el rol
     * CLIENTE (CWE-269 / CWE-284).
     */
    if (order.userId === user.userId) {
      throw new ForbiddenException(
        'Conflicto de intereses: un operador no puede aprobar ni rechazar sus propias órdenes (Separation of Duties)',
      );
    }

    if (order.estado !== 'PENDIENTE') {
      throw new ConflictException(
        'La orden ya fue procesada (solo se pueden gestionar órdenes PENDIENTE)',
      );
    }

    const estadoAnterior = order.estado;

    order.estado = dto.estado;
    order.aprobadoPor = user.userId;

    await this.dataSource.transaction(async (manager) => {
      await manager.save(order);

      await this.recordAudit(manager, {
        orderId: order.id,
        actorUserId: user.userId,
        accion: `ORDEN_${dto.estado}`,
        estadoAnterior,
        estadoNuevo: dto.estado,
        requestId,
      });
    });

    this.events.emit({
      tipo: 'ORDEN_ACTUALIZADA',
      orderId: order.id,
      estado: dto.estado,
      userId: order.userId,
    });

    return this.findOrderEntity(order.id);
  }

  private async findOrderEntity(id: string): Promise<Order> {
    const order = await this.orderRepository.findOne({
      where: {
        id,
      },
      relations: {
        items: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Orden no encontrada');
    }

    return order;
  }
}

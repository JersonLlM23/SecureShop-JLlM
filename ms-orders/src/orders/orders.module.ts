import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { InternalClientsService } from '../integrations/internal-clients.service.js';
import { OrderAuditLog } from './entities/order-audit-log.entity.js';
import { OrderItem } from './entities/order-item.entity.js';
import { Order } from './entities/order.entity.js';
import { OrdersEventsService } from './orders-events.service.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Order, OrderItem, OrderAuditLog]),
    AuthModule,
  ],
  controllers: [OrdersController],
  providers: [OrdersService, OrdersEventsService, InternalClientsService],
  exports: [OrdersService],
})
export class OrdersModule {}

import 'reflect-metadata';

import { ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { OrdersService } from './orders.service.js';

const PRODUCT_A = '00000000-0000-4000-8000-000000000001';
const USER_ID = '00000000-0000-4000-8000-0000000000aa';
const ATTACKER_ID = '00000000-0000-4000-8000-0000000000ff';

const CLIENT_USER = {
  userId: USER_ID,
  username: 'nataly',
  roles: ['CLIENTE'],
};

function createService() {
  const manager = {
    create: vi.fn((_entity: unknown, data: Record<string, unknown>) => ({
      ...data,
    })),
    save: vi.fn(async (entity: Record<string, unknown>) => ({
      id: 'order-1',
      ...entity,
    })),
    getRepository: vi.fn(() => ({
      create: vi.fn((data: Record<string, unknown>) => data),
      save: vi.fn(async () => undefined),
    })),
  };

  const dataSource = {
    transaction: vi.fn(async (callback: (m: unknown) => unknown) =>
      callback(manager),
    ),
  };

  const orderRepository = {
    findOne: vi.fn(async () => ({
      id: 'order-1',
      userId: USER_ID,
      estado: 'PENDIENTE',
      total: '0.00',
      items: [],
    })),
  };

  const clients = {
    validateActiveUser: vi.fn(async () => ({})),
    getProductDetails: vi.fn(async () => ({
      precio: '10.10',
      stock: 100,
      estado: true,
    })),
    reserveProductStock: vi.fn(async () => ({})),
    releaseProductStock: vi.fn(async () => undefined),
  };

  const events = {
    emit: vi.fn(),
  };

  const service = new OrdersService(
    orderRepository as never,
    dataSource as never,
    clients as never,
    events as never,
  );

  return { service, manager, dataSource, orderRepository, clients, events };
}

describe('OrdersService.create (Shift Left)', () => {
  it('agrupa items duplicados y calcula el total con aritmética decimal exacta', async () => {
    const { service, manager, clients } = createService();

    const dto = {
      items: [
        { productId: PRODUCT_A, cantidad: 1 },
        { productId: PRODUCT_A, cantidad: 2 },
      ],
    };

    await service.create(dto, CLIENT_USER, 'req-1');

    const savedOrder = manager.save.mock.calls[0][0] as {
      total: string;
      items: Array<{ cantidad: number; subtotal: string }>;
    };

    expect(savedOrder.total).toBe('30.30');
    expect(savedOrder.items).toHaveLength(1);
    expect(savedOrder.items[0].cantidad).toBe(3);
    expect(savedOrder.items[0].subtotal).toBe('30.30');
    expect(clients.getProductDetails).toHaveBeenCalledTimes(1);
    expect(clients.reserveProductStock).toHaveBeenCalledTimes(1);
  });

  it('usa el userId del JWT e ignora un userId enviado por el cliente (anti-suplantación)', async () => {
    const { service, manager } = createService();

    const dto = {
      items: [{ productId: PRODUCT_A, cantidad: 1 }],
      userId: ATTACKER_ID,
    } as unknown as { items: { productId: string; cantidad: number }[] };

    await service.create(dto, CLIENT_USER);

    const savedOrder = manager.save.mock.calls[0][0] as { userId: string };

    expect(savedOrder.userId).toBe(USER_ID);
    expect(savedOrder.userId).not.toBe(ATTACKER_ID);
  });

  it('rechaza items sin stock suficiente antes de persistir la orden', async () => {
    const { service, manager, clients } = createService();

    clients.getProductDetails.mockResolvedValueOnce({
      precio: '5.00',
      stock: 1,
      estado: true,
    });

    await expect(
      service.create(
        { items: [{ productId: PRODUCT_A, cantidad: 5 }] },
        CLIENT_USER,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(manager.save).not.toHaveBeenCalled();
  });
});

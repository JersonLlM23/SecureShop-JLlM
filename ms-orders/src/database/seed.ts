import { INestApplicationContext, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { AppModule } from '../app.module.js';

const logger = new Logger('OrdersSeed');

async function wait(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function postJson(url: string, body: unknown, token?: string): Promise<{ status: number; json: any }> {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  return { status: response.status, json: await response.json().catch(() => null) };
}

export async function seedOrders(app: INestApplicationContext): Promise<void> {
  const dataSource = app.get(DataSource);
  const config = app.get(ConfigService);
  const usersUrl = config.getOrThrow<string>('USERS_SERVICE_URL').replace(/\/$/, '');
  const productsUrl = config.getOrThrow<string>('PRODUCTS_SERVICE_URL').replace(/\/$/, '');

  const count = await dataSource.query('SELECT count(*)::int AS count FROM public.orders');
  if (Number(count[0]?.count ?? 0) > 0) {
    logger.log('Órdenes existentes: seed omitido (idempotencia).');
    return;
  }

  let natalyToken = '';
  let operadorToken = '';
  let productId = '';

  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      const nataly = await postJson(`${usersUrl}/auth/login`, {
        identifier: 'nataly',
        password: 'ClienteSeguro2026!',
      });
      const operador = await postJson(`${usersUrl}/auth/login`, {
        identifier: 'operador',
        password: 'OperadorSeguro2026!',
      });
      const products = await fetch(`${productsUrl}/products?limit=10`, {
        headers: { accept: 'application/json' },
      });

      if (nataly.status === 200 && operador.status === 200 && products.ok) {
        natalyToken = nataly.json.accessToken;
        operadorToken = operador.json.accessToken;
        const productsJson = await products.json();
        productId = productsJson?.data?.[0]?.id;
      }
      if (natalyToken && operadorToken && productId) break;
    } catch (error) {
      logger.warn(`Dependencia aún no disponible (intento ${attempt}/5): ${error instanceof Error ? error.message : String(error)}`);
    }
    await wait(1000);
  }

  if (!natalyToken || !operadorToken || !productId) {
    logger.warn('Seed de órdenes omitido: dependencias o datos base no disponibles.');
    return;
  }

  const gatewayUrl = config.get<string>('ORDERS_SERVICE_URL') ?? 'http://localhost:3003/api/v1';
  const pendiente = await postJson(
    `${gatewayUrl}/orders`,
    { items: [{ productId, cantidad: 1 }] },
    natalyToken,
  );

  if (pendiente.status !== 201 || !pendiente.json?.id) {
    logger.warn(`No se pudo crear la orden PENDIENTE: HTTP ${pendiente.status}`);
    return;
  }

  const aprobada = await postJson(
    `${gatewayUrl}/orders`,
    { items: [{ productId, cantidad: 1 }] },
    natalyToken,
  );

  if (aprobada.status !== 201 || !aprobada.json?.id) {
    logger.warn(`No se pudo crear la orden APROBADA: HTTP ${aprobada.status}`);
    return;
  }

  const approval = await fetch(`${gatewayUrl}/orders/${aprobada.json.id}/status`, {
    method: 'PATCH',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${operadorToken}`,
    },
    body: JSON.stringify({ estado: 'APROBADA' }),
  });

  if (!approval.ok) {
    logger.warn(`No se pudo aprobar la segunda orden: HTTP ${approval.status}`);
  } else {
    logger.log('Seed de órdenes completado: PENDIENTE y APROBADA con ítems y auditoría.');
  }
}

async function standalone(): Promise<void> {
  const app = await NestFactory.create(AppModule, { logger: ['log', 'error', 'warn'] });
  const config = app.get(ConfigService);
  try {
    await app.listen(3003);
    await seedOrders(app);
  } finally {
    await app.close();
  }
}

if (process.argv[1]?.endsWith('/seed.js') || process.argv[1]?.endsWith('/seed.ts')) {
  standalone().catch((error) => {
    logger.error(error instanceof Error ? error.stack : String(error));
    process.exitCode = 1;
  });
}

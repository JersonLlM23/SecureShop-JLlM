import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface ServiceHealth {
  status: 'ok' | 'down';
  httpStatus?: number;
}

const normalize = (url: string): string => url.replace(/\/+$/, '');

@Controller()
export class AppController {
  constructor(private readonly configService: ConfigService) {}

  @Get('health')
  async health() {
    const targets: { name: string; url: string }[] = [
      {
        name: 'users',
        url: `${normalize(
          this.configService.getOrThrow<string>('USERS_SERVICE_URL'),
        )}/api/v1/health`,
      },
      {
        name: 'products',
        url: `${normalize(
          this.configService.getOrThrow<string>('PRODUCTS_SERVICE_URL'),
        )}/api/v1/health`,
      },
      {
        name: 'orders',
        url: `${normalize(
          this.configService.getOrThrow<string>('ORDERS_SERVICE_URL'),
        )}/api/v1/health`,
      },
    ];

    const results = await Promise.all(
      targets.map(async (target) => {
        try {
          const response = await fetch(target.url, {
            signal: AbortSignal.timeout(3000),
          });

          const serviceHealth: ServiceHealth = {
            status: response.ok ? 'ok' : 'down',
            httpStatus: response.status,
          };

          return { service: target.name, ...serviceHealth };
        } catch {
          const serviceHealth: ServiceHealth = {
            status: 'down',
          };

          return { service: target.name, ...serviceHealth };
        }
      }),
    );

    const overall = results.every((result) => result.status === 'ok')
      ? 'ok'
      : 'degraded';

    return {
      status: overall,
      service: 'api-gateway',
      timestamp: new Date().toISOString(),
      services: results,
    };
  }
}

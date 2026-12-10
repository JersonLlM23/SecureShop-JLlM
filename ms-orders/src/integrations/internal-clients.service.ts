import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface ActiveUser {
  id: string;
  username: string;
  email: string;
  estado: boolean;
  roles: string[];
}

export interface ProductDetails {
  id: string;
  nombre: string;
  precio: string;
  stock: number;
  estado: boolean;
}

export interface ReserveStockResult {
  id: string;
  stock: number;
}

const REQUEST_TIMEOUT_MS = 5000;

@Injectable()
export class InternalClientsService {
  private readonly logger = new Logger(InternalClientsService.name);

  constructor(private readonly configService: ConfigService) {}

  private get usersUrl(): string {
    return this.configService.getOrThrow<string>('USERS_SERVICE_URL');
  }

  private get productsUrl(): string {
    return this.configService.getOrThrow<string>('PRODUCTS_SERVICE_URL');
  }

  private buildHeaders(requestId?: string): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'x-internal-key': this.configService.getOrThrow<string>('INTERNAL_API_KEY'),
    };

    if (requestId) {
      headers['x-request-id'] = requestId;
    }

    return headers;
  }

  private async request(
    url: string,
    init: RequestInit,
  ): Promise<Response> {
    try {
      return await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error: unknown) {
      this.logger.error(
        `Fallo de comunicación con ${url}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );

      throw new ServiceUnavailableException(
        'No se pudo contactar a un servicio interno',
      );
    }
  }

  async validateActiveUser(
    userId: string,
    requestId?: string,
  ): Promise<ActiveUser> {
    const response = await this.request(
      `${this.usersUrl}/users/internal/${encodeURIComponent(userId)}`,
      {
        method: 'GET',
        headers: this.buildHeaders(requestId),
      },
    );

    if (response.status === 404) {
      throw new ForbiddenException('El usuario no existe o está inactivo');
    }

    if (!response.ok) {
      throw new ServiceUnavailableException(
        'No se pudo validar el usuario autenticado',
      );
    }

    const user = (await response.json()) as ActiveUser;

    if (user.estado === false) {
      throw new ForbiddenException('El usuario no existe o está inactivo');
    }

    return user;
  }

  async getProductDetails(
    productId: string,
    requestId?: string,
  ): Promise<ProductDetails> {
    const response = await this.request(
      `${this.productsUrl}/products/internal/${encodeURIComponent(productId)}`,
      {
        method: 'GET',
        headers: this.buildHeaders(requestId),
      },
    );

    if (response.status === 404) {
      throw new BadRequestException(`Producto ${productId} no disponible`);
    }

    if (!response.ok) {
      throw new ServiceUnavailableException(
        'No se pudo consultar el producto',
      );
    }

    const product = (await response.json()) as ProductDetails;

    if (product.estado === false) {
      throw new BadRequestException(`Producto ${productId} no disponible`);
    }

    return product;
  }

  async reserveProductStock(
    productId: string,
    cantidad: number,
    requestId?: string,
  ): Promise<ReserveStockResult> {
    const response = await this.request(
      `${this.productsUrl}/products/internal/${encodeURIComponent(
        productId,
      )}/reserve-stock`,
      {
        method: 'PATCH',
        headers: {
          ...this.buildHeaders(requestId),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ cantidad }),
      },
    );

    if (response.status === 409) {
      throw new ConflictException(
        'Stock insuficiente para uno o más productos',
      );
    }

    if (response.status === 404) {
      throw new BadRequestException(`Producto ${productId} no disponible`);
    }

    if (!response.ok) {
      throw new ServiceUnavailableException(
        'No se pudo reservar el stock del producto',
      );
    }

    return (await response.json()) as ReserveStockResult;
  }

  /*
   * Compensación: revierte una reserva de stock ya aplicada
   * cuando el resto del flujo de creación de la orden falla.
   */
  async releaseProductStock(
    productId: string,
    cantidad: number,
    requestId?: string,
  ): Promise<void> {
    const response = await this.request(
      `${this.productsUrl}/products/internal/${encodeURIComponent(
        productId,
      )}/release-stock`,
      {
        method: 'PATCH',
        headers: {
          ...this.buildHeaders(requestId),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ cantidad }),
      },
    );

    if (!response.ok) {
      throw new ServiceUnavailableException(
        'No se pudo revertir la reserva de stock',
      );
    }
  }
}

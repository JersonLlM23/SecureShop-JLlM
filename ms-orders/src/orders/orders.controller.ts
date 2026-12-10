import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  Sse,
  UnauthorizedException,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { Observable, map } from 'rxjs';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user/current-user.decorator.js';
import { Public } from '../auth/decorators/public/public.decorator.js';
import { Roles } from '../auth/decorators/roles/roles.decorator.js';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user/authenticated-user.interface.js';
import type { JwtPayload } from '../auth/interfaces/jwt-payload/jwt-payload.interface.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto.js';
import { OrdersEventsService } from './orders-events.service.js';
import { OrdersService } from './orders.service.js';

type RequestWithId = Request & {
  requestId?: string;
};

@ApiTags('orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly events: OrdersEventsService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private assertAuthenticated(
    token: string | undefined,
    authorization: string | undefined,
  ): void {
    const headerToken = authorization?.startsWith('Bearer ')
      ? authorization.slice('Bearer '.length).trim()
      : undefined;

    const rawToken = token?.trim() || headerToken;

    if (!rawToken) {
      throw new UnauthorizedException('Token requerido');
    }

    try {
      const payload = this.jwtService.verify<JwtPayload>(rawToken, {
        algorithms: ['HS256'],
        issuer: this.configService.getOrThrow<string>('JWT_ISSUER'),
        audience: this.configService.getOrThrow<string>('JWT_AUDIENCE'),
      });

      if (payload.typ !== 'access') {
        throw new Error('Tipo de token inválido');
      }
    } catch {
      throw new UnauthorizedException('Token inválido');
    }
  }

  /*
   * SSE: EventSource no permite enviar cabeceras Authorization,
   * por eso se acepta el token también vía query (?token=).
   */
  @Public()
  @Sse('events/stream')
  @ApiQuery({
    name: 'token',
    required: false,
    description: 'JWT de acceso cuando no se usa la cabecera Authorization',
  })
  @ApiOperation({
    summary: 'Stream SSE de órdenes creadas o actualizadas',
  })
  stream(
    @Query('token') token: string | undefined,
    @Headers('authorization') authorization: string | undefined,
  ): Observable<{ data: string }> {
    this.assertAuthenticated(token, authorization);

    return this.events.stream$.pipe(
      map((event) => ({
        data: JSON.stringify(event),
      })),
    );
  }

  @Get()
  @Roles('CLIENTE', 'OPERADOR')
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() pagination: PaginationQueryDto,
  ) {
    return this.ordersService.findAll(user, pagination);
  }

  @Post()
  @Roles('CLIENTE')
  @Throttle({
    default: {
      limit: 20,
      ttl: 60_000,
    },
  })
  create(
    @Body()
    dto: CreateOrderDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: RequestWithId,
  ) {
    return this.ordersService.create(dto, user, request.requestId);
  }

  @Get(':id')
  @Roles('CLIENTE', 'OPERADOR')
  findOne(
    @Param(
      'id',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ordersService.findOne(id, user);
  }

  @Patch(':id/status')
  @Roles('OPERADOR')
  updateStatus(
    @Param(
      'id',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    id: string,
    @Body()
    dto: UpdateOrderStatusDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: RequestWithId,
  ) {
    return this.ordersService.updateStatus(id, dto, user, request.requestId);
  }
}

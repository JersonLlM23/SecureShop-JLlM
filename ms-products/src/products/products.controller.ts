import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user/current-user.decorator.js';
import { Public } from '../auth/decorators/public/public.decorator.js';
import { Roles } from '../auth/decorators/roles/roles.decorator.js';
import { InternalApiKeyGuard } from '../auth/guards/internal-api-key.guard.js';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user/authenticated-user.interface.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { FindProductsQueryDto } from './dto/find-products-query.dto.js';
import { ReserveStockDto } from './dto/reserve-stock.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { ProductsService } from './products.service.js';

type RequestWithId = Request & {
  requestId?: string;
};

/*
 * Actor técnico para operaciones internas sin usuario humano
 * (por ejemplo, reserva de stock solicitada por ms-orders).
 */
const SYSTEM_ACTOR_ID = '00000000-0000-4000-8000-000000000000';
const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const resolveActor = (actorHeader: string | undefined): string =>
  actorHeader && UUID_V4_REGEX.test(actorHeader)
    ? actorHeader
    : SYSTEM_ACTOR_ID;

@ApiTags('products')
@ApiBearerAuth()
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  findAll(
    @Query()
    query: FindProductsQueryDto,
  ) {
    return this.productsService.findAll(query);
  }

  @Post()
  @Roles('OPERADOR')
  @Throttle({
    default: {
      limit: 20,
      ttl: 60_000,
    },
  })
  create(
    @Body()
    dto: CreateProductDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: RequestWithId,
  ) {
    return this.productsService.create(dto, user.userId, request.requestId);
  }

  @Public()
  @UseGuards(InternalApiKeyGuard)
  @ApiSecurity('internal-api-key')
  @ApiOperation({
    summary: 'Consulta interna de producto activo para ms-orders',
  })
  @Get('internal/:id')
  findInternalById(
    @Param(
      'id',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    id: string,
  ) {
    return this.productsService.findInternalById(id);
  }

  @Public()
  @UseGuards(InternalApiKeyGuard)
  @ApiSecurity('internal-api-key')
  @ApiOperation({
    summary: 'Reserva atómica de stock solicitada por ms-orders',
  })
  @ApiHeader({
    name: 'x-actor-user-id',
    required: false,
    description:
      'UUID del usuario que origina la reserva. Si se omite se usa un actor técnico.',
  })
  @Patch('internal/:id/reserve-stock')
  reserveStock(
    @Param(
      'id',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    id: string,
    @Body()
    dto: ReserveStockDto,
    @Headers('x-actor-user-id') actorHeader: string | undefined,
    @Req() request: RequestWithId,
  ) {
    return this.productsService.reserveStock(
      id,
      dto,
      resolveActor(actorHeader),
      request.requestId,
    );
  }

  @Public()
  @UseGuards(InternalApiKeyGuard)
  @ApiSecurity('internal-api-key')
  @ApiOperation({
    summary: 'Reversión de una reserva de stock (compensación de ms-orders)',
  })
  @ApiHeader({
    name: 'x-actor-user-id',
    required: false,
    description:
      'UUID del usuario que origina la reversión. Si se omite se usa un actor técnico.',
  })
  @Patch('internal/:id/release-stock')
  releaseStock(
    @Param(
      'id',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    id: string,
    @Body()
    dto: ReserveStockDto,
    @Headers('x-actor-user-id') actorHeader: string | undefined,
    @Req() request: RequestWithId,
  ) {
    return this.productsService.releaseStock(
      id,
      dto,
      resolveActor(actorHeader),
      request.requestId,
    );
  }

  @Get(':id')
  findOne(
    @Param(
      'id',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    id: string,
  ) {
    return this.productsService.findOne(id);
  }

  @Patch(':id')
  @Roles('OPERADOR')
  update(
    @Param(
      'id',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    id: string,
    @Body()
    dto: UpdateProductDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: RequestWithId,
  ) {
    return this.productsService.update(id, dto, user.userId, request.requestId);
  }

  @Delete(':id')
  @Roles('OPERADOR')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param(
      'id',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: RequestWithId,
  ): Promise<void> {
    await this.productsService.remove(id, user.userId, request.requestId);
  }
}

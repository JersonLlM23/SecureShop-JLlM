import { Type } from 'class-transformer';

import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateOrderItemDto {
  @IsUUID('4')
  productId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  cantidad!: number;
}

export class CreateOrderDto {
  /*
   * El cliente SOLO puede enviar items.
   * userId, precio, total y estado son prohibidos por
   * forbidNonWhitelisted: true (CWE-20).
   */
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({
    each: true,
  })
  @Type(() => CreateOrderItemDto)
  items!: CreateOrderItemDto[];
}

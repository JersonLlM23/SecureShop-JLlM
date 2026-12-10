import { Type } from 'class-transformer';

import { IsInt, Min } from 'class-validator';

export class ReserveStockDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  cantidad!: number;
}

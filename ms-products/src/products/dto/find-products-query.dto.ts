import { IsOptional, IsUUID } from 'class-validator';

import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

export class FindProductsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID('4')
  categoryId?: string;
}

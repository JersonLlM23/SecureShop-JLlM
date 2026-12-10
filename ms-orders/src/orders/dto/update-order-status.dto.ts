import { IsIn } from 'class-validator';

export class UpdateOrderStatusDto {
  @IsIn(['APROBADA', 'RECHAZADA'])
  estado!: 'APROBADA' | 'RECHAZADA';
}

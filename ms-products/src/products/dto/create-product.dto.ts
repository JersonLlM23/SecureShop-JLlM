import { Transform } from 'class-transformer';

import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  Min,
} from 'class-validator';

const sanitizeText = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') {
    return value;
  }

  return value
    .replace(/[\p{Cc}]/gu, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
};

export class CreateProductDto {
  @Transform(sanitizeText)
  @IsString()
  @Length(1, 150)
  nombre!: string;

  @IsOptional()
  @Transform(sanitizeText)
  @IsString()
  @MaxLength(2000)
  descripcion?: string | null;

  @IsNumber({
    maxDecimalPlaces: 2,
  })
  @IsPositive()
  precio!: number;

  @IsNumber({
    maxDecimalPlaces: 0,
  })
  @Min(0)
  stock!: number;

  @IsOptional()
  @IsBoolean()
  estado?: boolean;

  @IsUUID('4')
  categoryId!: string;
}

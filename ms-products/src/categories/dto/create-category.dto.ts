import { Transform } from 'class-transformer';

import {
  IsBoolean,
  IsOptional,
  IsString,
  Length,
  MaxLength,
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

export class CreateCategoryDto {
  @Transform(sanitizeText)
  @IsString()
  @Length(1, 100)
  nombre!: string;

  @IsOptional()
  @Transform(sanitizeText)
  @IsString()
  @MaxLength(2000)
  descripcion?: string | null;

  @IsOptional()
  @IsBoolean()
  estado?: boolean;
}

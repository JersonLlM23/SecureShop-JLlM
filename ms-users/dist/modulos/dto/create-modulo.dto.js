var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
export class CreateModuloDto {
    codigo;
    nombre;
    descripcion;
    imagenUrl;
    estado;
}
__decorate([
    ApiProperty({ example: 'INVENTARIO' }),
    Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value),
    IsString(),
    Matches(/^[A-Z0-9_]+$/),
    MinLength(2),
    MaxLength(50),
    __metadata("design:type", String)
], CreateModuloDto.prototype, "codigo", void 0);
__decorate([
    ApiProperty({ example: 'Inventario' }),
    Transform(({ value }) => typeof value === 'string' ? value.trim() : value),
    IsString(),
    MinLength(2),
    MaxLength(100),
    __metadata("design:type", String)
], CreateModuloDto.prototype, "nombre", void 0);
__decorate([
    ApiPropertyOptional({ type: String, nullable: true, example: 'Gestión de existencias' }),
    IsOptional(),
    IsString(),
    MaxLength(255),
    __metadata("design:type", Object)
], CreateModuloDto.prototype, "descripcion", void 0);
__decorate([
    ApiPropertyOptional({ type: String, nullable: true, example: '/imagenes/inventario.png' }),
    IsOptional(),
    Matches(/^(?:\/(?![\/\\])[^\\\s]*|https:\/\/[^\/\\\s]+[^\\\s]*)$/i),
    MaxLength(1000),
    __metadata("design:type", Object)
], CreateModuloDto.prototype, "imagenUrl", void 0);
__decorate([
    ApiPropertyOptional({ default: true }),
    ValidateIf((_, value) => value !== undefined),
    IsBoolean(),
    __metadata("design:type", Boolean)
], CreateModuloDto.prototype, "estado", void 0);
//# sourceMappingURL=create-modulo.dto.js.map
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';
export class CreateMenuDto {
    label;
    icon;
    url;
    padreId;
    orden;
    estado;
}
__decorate([
    ApiProperty({ example: 'New' }),
    Transform(({ value }) => typeof value === 'string' ? value.trim() : value),
    IsString(),
    MinLength(1),
    MaxLength(100),
    __metadata("design:type", String)
], CreateMenuDto.prototype, "label", void 0);
__decorate([
    ApiPropertyOptional({ type: String, nullable: true, example: 'pi pi-fw pi-plus' }),
    IsOptional(),
    Matches(/^pi(?: pi-[a-z0-9-]+)+$/),
    MaxLength(100),
    __metadata("design:type", Object)
], CreateMenuDto.prototype, "icon", void 0);
__decorate([
    ApiPropertyOptional({ type: String, nullable: true, example: '/inventario' }),
    IsOptional(),
    Matches(/^\/(?![\/\\])[^\\\s]*$/),
    MaxLength(255),
    __metadata("design:type", Object)
], CreateMenuDto.prototype, "url", void 0);
__decorate([
    ApiPropertyOptional({ type: String, format: 'uuid', nullable: true }),
    IsOptional(),
    IsUUID('4'),
    __metadata("design:type", Object)
], CreateMenuDto.prototype, "padreId", void 0);
__decorate([
    ApiPropertyOptional({ default: 0 }),
    ValidateIf((_, value) => value !== undefined),
    IsInt(),
    Min(0),
    Max(2147483647),
    __metadata("design:type", Number)
], CreateMenuDto.prototype, "orden", void 0);
__decorate([
    ApiPropertyOptional({ default: true }),
    ValidateIf((_, value) => value !== undefined),
    IsBoolean(),
    __metadata("design:type", Boolean)
], CreateMenuDto.prototype, "estado", void 0);
export class UpdateMenuDto extends PartialType(CreateMenuDto, { skipNullProperties: false }) {
}
//# sourceMappingURL=menu.dto.js.map
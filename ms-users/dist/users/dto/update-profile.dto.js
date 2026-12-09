var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { PartialType, PickType } from '@nestjs/mapped-types';
import { IsOptional, Matches, MaxLength } from 'class-validator';
import { CreateUserDto } from './create-user.dto.js';
export class UpdateProfileDto extends PartialType(PickType(CreateUserDto, ['nombres', 'apellidos', 'email', 'telefono', 'fechaNacimiento']), { skipNullProperties: false }) {
    avatar;
}
__decorate([
    IsOptional(),
    MaxLength(65536),
    Matches(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/),
    __metadata("design:type", Object)
], UpdateProfileDto.prototype, "avatar", void 0);
//# sourceMappingURL=update-profile.dto.js.map
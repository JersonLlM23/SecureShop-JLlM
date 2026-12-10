import { CreateUserDto } from './create-user.dto.js';
declare const UpdateProfileDto_base: import("@nestjs/mapped-types").MappedType<Partial<Pick<CreateUserDto, "email" | "telefono" | "nombres" | "apellidos" | "fechaNacimiento">>>;
export declare class UpdateProfileDto extends UpdateProfileDto_base {
    avatar?: string | null;
}
export {};

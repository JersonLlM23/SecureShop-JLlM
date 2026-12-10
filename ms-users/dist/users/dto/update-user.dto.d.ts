import { CreateUserDto } from './create-user.dto.js';
declare const UpdateUserDto_base: import("@nestjs/mapped-types").MappedType<Partial<Omit<CreateUserDto, "cedula" | "roleId">>>;
export declare class UpdateUserDto extends UpdateUserDto_base {
    username?: string;
}
export {};

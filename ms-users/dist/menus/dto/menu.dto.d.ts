export declare class CreateMenuDto {
    label: string;
    icon?: string | null;
    url?: string | null;
    padreId?: string | null;
    orden?: number;
    estado?: boolean;
}
declare const UpdateMenuDto_base: import("@nestjs/common").Type<Partial<CreateMenuDto>>;
export declare class UpdateMenuDto extends UpdateMenuDto_base {
}
export {};

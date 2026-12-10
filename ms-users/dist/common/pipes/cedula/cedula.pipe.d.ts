import { ArgumentMetadata, PipeTransform } from '@nestjs/common';
export declare class CedulaPipe implements PipeTransform<string, string> {
    transform(value: string, _metadata: ArgumentMetadata): string;
}

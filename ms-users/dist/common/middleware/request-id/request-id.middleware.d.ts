import { NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
type RequestWithId = Request & {
    requestId?: string;
};
export declare class RequestIdMiddleware implements NestMiddleware {
    use(req: RequestWithId, res: Response, next: NextFunction): void;
}
export {};

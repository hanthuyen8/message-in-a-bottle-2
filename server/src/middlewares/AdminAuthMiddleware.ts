import {NextFunction, Request, Response} from 'express';
import {ErrorCode} from './ApiResponse';

export class AdminAuthMiddleware {
    constructor(private readonly adminPassword: string) {
    }

    authenticateAdmin = (req: Request, res: Response, next: NextFunction): void => {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.sendForbiddenError(ErrorCode.UNAUTHORIZED, 'Missing or invalid authorization header');
        }

        const providedPassword = authHeader.substring(7); // Remove 'Bearer ' prefix

        if (providedPassword !== this.adminPassword) {
            return res.sendForbiddenError(ErrorCode.UNAUTHORIZED, 'Missing or invalid authorization header');
        }

        next();
    };
}
import {NextFunction, Request, Response} from 'express';
import {ErrorCode} from './ApiResponse';
import {Services} from '../services/ServicesInitializer';
import {IRateLimitService} from '../services';

export class RateLimitMiddleware {
    private readonly rateLimitService: IRateLimitService;

    constructor(services: Services) {
        this.rateLimitService = services.rateLimitService;
    }

    checkRegistrationLimit = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        const forwardedIp = req.headers['x-forwarded-for'];
        let ipAddress = req.ip;
        if (forwardedIp) {
            ipAddress = forwardedIp.toString().split(',')[0];
        }
        if (!ipAddress) {
            return res.sendClientError(
                ErrorCode.MISSING_REQUIRED_FIELD,
                "Missing data."
            );
        }

        const isAllowedR = await this.rateLimitService.checkRegistrationLimit(ipAddress);
        if (isAllowedR.isErr()) {
            return res.sendServerError(ErrorCode.INTERNAL_ERROR);
        }
        const isAllowed = isAllowedR.value;

        if (!isAllowed) {
            return res.sendClientError(
                ErrorCode.RATE_LIMIT_EXCEEDED,
                "Something went wrong, please try again later."
            );
        }

        await this.rateLimitService.incrementRegistrationCount(ipAddress);

        next();
    };
}
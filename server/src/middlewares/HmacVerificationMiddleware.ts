import {NextFunction, Request, Response} from 'express';
import crypto, {createHmac} from 'crypto';
import {ErrorCode} from './ApiResponse';
import {IUserControllerService} from "../services";
import {DataNotFoundError} from "../types/Errors";

export class HmacVerificationMiddleware {

    constructor(
        private readonly secret: string,
        private readonly userControllerService: IUserControllerService,
    ) {
    }

    verifyRegisterSignature = (req: Request, res: Response, next: NextFunction): void => {
        const signature = req.validatedHeaders?.signature;
        const timestamp = req.validatedHeaders?.timestamp;

        if (!signature || !timestamp) {
            return res.sendForbiddenError(
                ErrorCode.MISSING_REQUIRED_FIELD,
                "Missing data"
            );
        }

        const expectedSignature = generateSignature(
            this.secret,
            {
                timestamp: timestamp,
                body: req.bodyStr,
            }
        );

        if (!timingSafeEqual(signature, expectedSignature)) {
            return res.sendForbiddenError(
                ErrorCode.INVALID_REQUEST_DATA,
                "Invalid data"
            );
        }

        next();
    };

    verifyWriteRequestSignature = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        const headers = req.validatedHeaders;
        const bodyStr = req.bodyStr;

        if (!headers || !bodyStr || !headers.username || !headers.signature) {
            return res.sendForbiddenError(
                ErrorCode.MISSING_REQUIRED_FIELD,
                "Missing data"
            );
        }

        const userR = await this.userControllerService.getUserByUsername(headers.username);
        if (userR.isErr()) {
            if (userR.error instanceof DataNotFoundError) {
                return res.sendForbiddenError(
                    ErrorCode.USER_NOT_FOUND,
                    "User not found"
                );
            }
            return res.sendForbiddenError(
                ErrorCode.INVALID_REQUEST_DATA,
                "Invalid data"
            );
        }

        const user = userR.value;

        const expectedSignature = generateSignature(
            user.clientSecret,
            {
                userName: headers.username,
                timestamp: headers.timestamp,
                body: bodyStr
            }
        );

        if (!timingSafeEqual(headers.signature, expectedSignature)) {
            return res.sendForbiddenError(
                ErrorCode.INVALID_REQUEST_DATA,
                "Invalid data."
            );
        }

        req.user = user;

        next();
    }
}

function generateSignature(secret: string, option: {
    userName?: string, timestamp?: string, body?: string
}): string {
    const userName = option.userName || '0';
    const timestamp = option.timestamp || '0';
    const body = option.body || '{}';
    const bodyBase64 = Buffer.from(body, 'utf-8').toString('base64');

    const signatureData = userName + timestamp + bodyBase64;

    return createHmac('sha256', secret)
        .update(signatureData)
        .digest('hex');
}

function timingSafeEqual(a: string, b: string): boolean {
    if (a.length !== b.length) {
        return false;
    }

    const bufferA = Buffer.from(a);
    const bufferB = Buffer.from(b);

    return crypto.timingSafeEqual(bufferA, bufferB);
}
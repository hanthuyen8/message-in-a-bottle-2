import {NextFunction, Request, Response} from 'express';
import crypto, {createHmac} from 'crypto';
import {ErrorCode} from './ApiResponse';
import {IUserControllerService} from "../services";
import {DataNotFoundError} from "../types/Errors";
import {err, ok, Result} from 'neverthrow';

export class SSEAuthMiddleware {

    constructor(
        private readonly userControllerService: IUserControllerService,
    ) {
    }

    verifySSEAuth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        // Try to get auth data from query params first (for SSE), then headers
        const signature = req.query.s as string || req.validatedHeaders?.signature;
        const username = req.query.u as string || req.validatedHeaders?.username;
        const timestamp = req.query.t as string || req.validatedHeaders?.timestamp;
        const bodyStr = req.bodyStr || '{}'; // SSE GET requests have empty body

        if (!signature || !username || !timestamp) {
            return res.sendForbiddenError(
                ErrorCode.MISSING_REQUIRED_FIELD,
                "Missing authentication data"
            );
        }

        const userR = await this.userControllerService.getUserByUsername(username);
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

        const expectedSignatureResult = generateSignature(
            user.clientSecret,
            {
                userName: username,
                timestamp: timestamp,
                body: bodyStr
            }
        );

        if (expectedSignatureResult.isErr()) {
            return res.sendForbiddenError(
                ErrorCode.INVALID_REQUEST_DATA,
                "Invalid signature"
            );
        }

        const compareResult = timingSafeEqual(signature, expectedSignatureResult.value);
        if (compareResult.isErr() || !compareResult.value) {
            return res.sendForbiddenError(
                ErrorCode.INVALID_REQUEST_DATA,
                "Invalid signature"
            );
        }

        req.user = user;
        next();
    }
}

function generateSignature(secret: string, option: {
    userName?: string, timestamp?: string, body?: string
}): Result<string, string> {
    if (!secret) {
        return err('Invalid secret provided');
    }

    try {
        const userName = option.userName || '0';
        const timestamp = option.timestamp || '0';
        const body = option.body || '{}';
        const bodyBase64 = Buffer.from(body, 'utf-8').toString('base64');

        const signatureData = userName + timestamp + bodyBase64;

        const signature = createHmac('sha256', secret)
            .update(signatureData)
            .digest('hex');

        return ok(signature);
    } catch (error) {
        return err('Failed to generate signature');
    }
}

function timingSafeEqual(a: string, b: string): Result<boolean, string> {
    if (a.length !== b.length) {
        return ok(false);
    }

    try {
        const bufferA = Buffer.from(a);
        const bufferB = Buffer.from(b);

        return ok(crypto.timingSafeEqual(bufferA, bufferB));
    } catch (error) {
        return err('Failed to compare signatures');
    }
}
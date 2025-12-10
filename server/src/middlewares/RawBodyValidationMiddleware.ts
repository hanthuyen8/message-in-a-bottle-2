import {NextFunction, Request, Response} from 'express';
import getRawBody from 'raw-body';
import {ErrorCode} from './ApiResponse';
import ILogger from '../services/ILogger';
import {User} from "../models/User";

// Extend Express Request interface to include validated data
declare global {
    namespace Express {
        interface Request {
            validatedHeaders?: ValidatedHeaders;
            bodyStr?: string; // Store raw body string for logging if needed
            user?: User
        }
    }
}

// Validated headers structure
interface ValidatedHeaders {
    username?: string;
    ipAddress?: string;
    signature?: string;
    timestamp?: string;
}

// Configuration constants
const MAX_BODY_SIZE = 5 * 1024; // 5KB limit
const MAX_HEADER_LENGTH = 1024; // 1KB per header
const MAX_USERNAME_LENGTH = 36; // Max username length
const MAX_SIGNATURE_LENGTH = 128; // Max HMAC signature length

// Header names
const X_USERNAME_HEADER = 'x-username';
const X_SIGNATURE_HEADER = 'x-signature';
const X_TIMESTAMP_HEADER = 'x-timestamp';

/**
 * Raw body validation middleware that inspects request content BEFORE body-parser
 * Detects suspicious patterns and malicious input at the text level
 */
export class RawBodyValidationMiddleware {

    private readonly logger: ILogger;

    constructor(logger: ILogger) {
        this.logger = logger.clone('[SECURITY]');
    }

    /**
     * Main validation middleware function
     */
    validate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            // Skip validation for GET requests and health checks
            if (req.method === 'GET' || req.path === '/' || req.path === '/health') {
                return next();
            }

            // Validate headers first
            const headerValidation = this.validateHeaders(req);
            if (!headerValidation.isValid) {
                this.logger.error(`Header validation failed: ${headerValidation.error} (IP: ${req.ip})`);
                return res.sendClientError(ErrorCode.INVALID_REQUEST_DATA, 'Bad request');
            }

            // Store validated headers
            req.validatedHeaders = headerValidation.validatedHeaders;

            // For POST requests, validate raw body and parse JSON
            if (req.method === 'POST') {
                const bodyValidation = await this.validateRawBody(req);
                if (!bodyValidation.isValid) {
                    this.logger.error(`Body validation failed: ${bodyValidation.error} (IP: ${req.ip})`);
                    return res.sendClientError(ErrorCode.INVALID_REQUEST_DATA, 'Bad request');
                }

                req.body = bodyValidation.parsedBody;
                req.bodyStr = bodyValidation.bodyStr;
            }

            next();
        } catch (error) {
            // Log security validation errors
            this.logger.error(`Raw body validation error: ${error}`);
            return res.sendServerError(ErrorCode.INTERNAL_ERROR, 'Security validation failed');
        }
    };

    /**
     * Validate request headers for suspicious content
     */
    private validateHeaders(req: Request): {
        isValid: boolean;
        error?: string;
        validatedHeaders?: ValidatedHeaders;
    } {
        const validatedHeaders: ValidatedHeaders = {};

        // Check X-Username header
        const username = req.headers[X_USERNAME_HEADER] as string;
        if (username !== undefined) {
            if (username.length > MAX_USERNAME_LENGTH) {
                return {isValid: false, error: 'X-Username header too long'};
            }
            // Primary security: Character restriction prevents all SQL injection vectors
            // Blocks: quotes, semicolons, spaces, operators, special characters
            if (!/^[a-zA-Z0-9_-]*$/.test(username)) {
                return {isValid: false, error: 'X-Username contains invalid characters'};
            }
            validatedHeaders.username = username.trim();
        }

        // Check X-Signature header (should be hex only)
        const signature = req.headers[X_SIGNATURE_HEADER] as string;
        if (signature !== undefined) {
            if (signature.length > MAX_SIGNATURE_LENGTH) {
                return {isValid: false, error: 'X-Signature header too long'};
            }
            if (!/^[a-fA-F0-9]*$/.test(signature)) {
                return {isValid: false, error: 'X-Signature contains non-hex characters'};
            }
            validatedHeaders.signature = signature.trim();
        }

        // Check X-Timestamp header (should be numeric only)
        const timestamp = req.headers[X_TIMESTAMP_HEADER] as string;
        if (timestamp !== undefined) {
            if (!/^\d+$/.test(timestamp)) {
                return {isValid: false, error: 'X-Timestamp contains non-numeric characters'};
            }
            validatedHeaders.timestamp = timestamp.trim();
        }

        validatedHeaders.ipAddress = req.ip || req.socket.remoteAddress;

        return {isValid: true, validatedHeaders};
    }

    /**
     * Validate raw request body before JSON parsing
     */
    private async validateRawBody(req: Request): Promise<{
        isValid: boolean;
        error?: string;
        bodyStr?: string;
        parsedBody?: any;
    }> {
        try {
            // Get raw body as string, with size limit
            const rawBody = await getRawBody(req, {
                limit: MAX_BODY_SIZE,
                encoding: 'utf8'
            }) as string;

            // Parse JSON directly - let JSON.parse handle validation
            let parsedBody: any;
            try {
                parsedBody = JSON.parse(rawBody);
            } catch (jsonError) {
                return {isValid: false, error: 'Invalid JSON format'};
            }

            return {isValid: true, bodyStr: rawBody, parsedBody};
        } catch (error: any) {
            if (error.type === 'entity.too.large') {
                return {isValid: false, error: 'Request body too large'};
            }
            return {isValid: false, error: 'Failed to read request body'};
        }
    }
}
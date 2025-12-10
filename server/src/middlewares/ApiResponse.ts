import {NextFunction, Request, Response} from 'express';
import {ApiError} from "../types/Errors";

export const ErrorStatusCode = {
    ClientError: 400,
    Auth: 401,
    ServerError: 500
};

export enum ErrorCode {
    // Client Errors (400)
    INVALID_REQUEST_DATA = 'INVALID_REQUEST_DATA',
    MISSING_REQUIRED_FIELD = 'MISSING_REQUIRED_FIELD',
    RATE_LIMIT_EXCEEDED = 'SOMETHING_WENT_WRONG',

    // Authentication Errors (403)
    USER_NOT_FOUND = 'USER_NOT_FOUND',
    UNAUTHORIZED = 'UNAUTHORIZED',

    // Server Errors (500)
    INTERNAL_ERROR = 'INTERNAL_ERROR',
}

export interface SuccessResponse<T> {
    data: T;
}

export interface ErrorResponse {
    error: {
        code: string;
        message: string;
    };
}

// Extension for Express Response
declare module 'express-serve-static-core' {
    interface Response {
        sendSuccess<T>(data: T): void;

        sendApiError(error: ApiError): void;

        sendClientError(code: ErrorCode, message: string): void;

        sendForbiddenError(code: ErrorCode, message: string): void;

        sendServerError(code?: ErrorCode, message?: string): void;
    }
}

export function extendApiResponse(req: Request, res: Response, next: NextFunction): void {
    res.sendSuccess = function <T>(data: T): void {
        res.status(200).json({
            data
        } as SuccessResponse<T>);
    };

    res.sendApiError = function (err: ApiError): void {
        // censored server error message: "Server error"
        let msg = err.message;
        if (err.statusCode === ErrorStatusCode.ServerError) {
            msg = 'Server error';
        }
        res.status(err.statusCode).json({
            error: {
                code: err.errorCode,
                message: msg,
            }
        } as ErrorResponse);
    }

    res.sendClientError = function (code: ErrorCode, message: string): void {
        res.status(ErrorStatusCode.ClientError).json({
            error: {
                code,
                message
            }
        } as ErrorResponse);
    };

    res.sendForbiddenError = function (code: ErrorCode, message: string): void {
        res.status(ErrorStatusCode.Auth).json({
            error: {
                code,
                message
            }
        } as ErrorResponse);
    };

    res.sendServerError = function (code?: ErrorCode, message?: string): void {
        res.status(ErrorStatusCode.ServerError).json({
            error: {
                code,
                message
            }
        } as ErrorResponse);
    };

    next();
}
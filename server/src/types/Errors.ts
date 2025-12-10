import {ErrorCode, ErrorStatusCode} from "../middlewares/ApiResponse";

export abstract class ApiError extends Error {
    public abstract get statusCode(): number;

    public abstract get errorCode(): string;
}

export class DatabaseError extends ApiError {
    public get statusCode(): number {
        return ErrorStatusCode.ServerError;
    }

    public get errorCode(): string {
        return ErrorCode.INTERNAL_ERROR;
    }

    constructor(message: unknown) {
        if (typeof message === 'string') {
            super(message);
        } else if (message instanceof Error) {
            super(message.message);
        } else {
            super('Database operation failed');
        }
    }
}

export class InitializationError extends ApiError {
    public get statusCode(): number {
        return ErrorStatusCode.ServerError;
    }

    public get errorCode(): string {
        return ErrorCode.INTERNAL_ERROR;
    }
}

export class InputValidationError extends ApiError {
    public get statusCode(): number {
        return ErrorStatusCode.ClientError;
    }

    public get errorCode(): string {
        return ErrorCode.INVALID_REQUEST_DATA;
    }

    constructor(message: string) {
        super(message);
    }
}

export class DataNotFoundError extends ApiError {
    public get statusCode(): number {
        return ErrorStatusCode.ClientError;
    }

    public get errorCode(): string {
        return ErrorCode.INVALID_REQUEST_DATA;
    }

    constructor(message: string) {
        super(message);
    }
}
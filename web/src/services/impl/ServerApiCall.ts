import type {ICryptoService} from "../ICryptoService.ts";
import type ILogger from "../ILogger.ts";
import type IStorageService from "../IStorageService.ts";
import {ApiHeaders, ApiResponse, IServerApiCall, RegisterResult} from "./IServerApiCall.ts";
import {sleep} from "../../utils/time.ts";

const STORAGE_KEY_CLIENT_ID = 'client-id';

const REGISTER_SECRET = 'a7d9f8e7b2c5d4e3f2a1b' + '0c9d8e7f6a5b4c3d2e1f0a9' + 'b8c7d6e5f4a3b2c1d0e8';

type StorageClientIdType = {
    username: string;
    userFp: string;
};

export class ServerApiCall implements IServerApiCall{
    private clientId: string | null = null;
    private clientSecret: string | null = null;

    constructor(
        private readonly logger: ILogger,
        private readonly storage: IStorageService,
        private readonly cryptoService: ICryptoService,
        private readonly apiHost: string,
    ) {
    }

    async initialize(): Promise<void> {
        const clientData = await this.storage.getObject<StorageClientIdType>(STORAGE_KEY_CLIENT_ID);
        if (clientData) {
            this.clientId = clientData.username;
            this.clientSecret = clientData.userFp;
        }
        await this.testIdentity();
    }



    async register(): Promise<ApiResponse<RegisterResult>> {
        try {
            const body = JSON.stringify({
                device: 'web'
            });
            const response = await fetch(`${this.apiHost}/api/register`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(await this.getHeaders(REGISTER_SECRET, false, body))
                },
                body: body
            });

            const result = await this.parseResponse<RegisterResult>(response);

            if (result.success && result.data) {
                // Store credentials
                await this.storage.setObject(STORAGE_KEY_CLIENT_ID, {
                    username: result.data.username,
                    userFp: result.data.clientSecret
                } satisfies StorageClientIdType);

                this.clientId = result.data.username;
                this.clientSecret = result.data.clientSecret;

                return {
                    success: true,
                    data: result.data
                };
            }

            this.logger.warn(`Registration failed: ${result.error?.message}`);
            return {
                success: false,
                error: {
                    code: result.error?.code || 'REGISTRATION_FAILED',
                    message: result.error?.message || 'Registration failed'
                }
            };

        } catch (error) {
            this.logger.warn(`Registration error: ${error}`);
            return {
                success: false,
                error: {
                    code: 'REGISTRATION_ERROR',
                    message: error instanceof Error ? error.message : 'An error occurred during registration'
                }
            };
        }
    }

    async get<T>(type: string, payload?: object): Promise<ApiResponse<T>> {
        if (!this.clientId || !this.clientSecret) {
            return {
                success: false,
                error: {
                    code: 'NOT_AUTHENTICATED',
                    message: 'Not authenticated. Please register first.'
                }
            };
        }

        try {
            const body = JSON.stringify({type, payload: payload || {}});
            const response = await fetch(`${this.apiHost}/api/read`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(await this.getHeaders(this.clientSecret, true, body))
                },
                body
            });

            return await this.parseResponse<T>(response);
        } catch (error) {
            this.logger.error(`Read API error: ${error}`);
            return {
                success: false,
                error: {
                    code: 'API_READ_ERROR',
                    message: error instanceof Error ? error.message : 'An error occurred while reading data'
                }
            };
        }
    }

    async post<T>(path: string, payload?: object): Promise<ApiResponse<T>> {
        if (!this.clientId || !this.clientSecret) {
            return {
                success: false,
                error: {
                    code: 'NOT_AUTHENTICATED',
                    message: 'Not authenticated. Please register first.'
                }
            };
        }

        try {
            const body = JSON.stringify(payload || {});
            const response = await fetch(`${this.apiHost}/api/${path}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(await this.getHeaders(this.clientSecret, true, body))
                },
                body
            });

            return await this.parseResponse<T>(response);
        } catch (error) {
            this.logger.error(`Write API error: ${error}`);
            return {
                success: false,
                error: {
                    code: 'API_WRITE_ERROR',
                    message: error instanceof Error ? error.message : 'An error occurred while writing data'
                }
            };
        }
    }

    isAuthenticated(): boolean {
        return this.clientId !== null;
    }

    getClientId(): string | null {
        return this.clientId;
    }

    getClientSecret(): string | null {
        return this.clientSecret;
    }

    async getAuthHeaders(): Promise<ApiHeaders> {
        if (!this.clientSecret) {
            throw new Error('Not authenticated');
        }
        return this.getHeaders(this.clientSecret, true, '{}');
    }

    async sign(payload: string): Promise<ApiHeaders> {
        if (!this.clientSecret) {
            throw new Error('Not authenticated');
        }
        return this.getHeaders(this.clientSecret, true, payload);
    }

    async waitToAuthenticated(): Promise<void> {
        while (this.clientSecret == null) {
            await sleep(100);
        }
    }

    // ---

    private async generateSignature(secret: string, timestamp: string, body: string): Promise<string> {
        const username = this.clientId || '0';
        const timestampValue = timestamp || '0';
        const bodyValue = body || '{}';
        const bodyBase64 = Buffer.from(bodyValue, 'utf-8').toString('base64');

        const signatureData = username + timestampValue + bodyBase64;

        return this.cryptoService.createHmacSha256(signatureData, secret);
    }

    private async getHeaders(secret: string, includeAuth: boolean = true, body: string): Promise<ApiHeaders> {
        const now = Date.now().toString();
        const headers: ApiHeaders = {
            'x-timestamp': now,
            'x-signature': await this.generateSignature(secret, now, body)
        };

        if (includeAuth && this.clientId) {
            headers['x-username'] = this.clientId;
        }

        return headers;
    }

    /* Đề phòng trường hợp database bị xoá, hãy clear client data khi user not found */
    private async testIdentity() {
        if (!this.isAuthenticated()) {
            return;
        }

        const body = '{}';
        const response = await fetch(`${this.apiHost}/api/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(await this.getHeaders(this.clientSecret!, true, body))
            },
            body: body
        });
        const result = await this.parseResponse<boolean>(response);
        if (!result.success) {
            if (result.error?.code === 'USER_NOT_FOUND') {
                this.logger.warn(`Identity test failed, clearing client data: ${result.error?.message}`);
                this.clientId = null;
                this.clientSecret = null;
                await this.register();
            }
        } else {
            this.logger.log(`Identity test successful`);
        }
    }

    private async parseResponse<T>(response: Response): Promise<ApiResponse<T>> {
        const contentType = response.headers.get('content-type');

        if (!contentType || !contentType.includes('application/json')) {
            return {
                success: false,
                error: {
                    code: 'INVALID_RESPONSE',
                    message: 'Invalid response format'
                }
            };
        }

        const data = await response.json();

        if (response.status === 200) {
            return {
                success: true,
                data: data.data as T
            };
        }

        // Handle error responses
        let errorCode = 'UNKNOWN_ERROR';
        let errorMessage = 'An unknown error occurred';

        if (response.status === 400) {
            errorCode = 'CLIENT_ERROR';
            errorMessage = 'Invalid request';
        } else if (response.status === 401) {
            errorCode = 'AUTH_ERROR';
            errorMessage = 'Authentication required';
        } else if (response.status === 500) {
            errorCode = 'SERVER_ERROR';
            errorMessage = 'Unexpected server error';
        }

        if (data.error) {
            errorCode = data.error.code || errorCode;
            errorMessage = data.error.message || errorMessage;
        }

        return {
            success: false,
            error: {
                code: errorCode,
                message: errorMessage
            }
        };
    }
}

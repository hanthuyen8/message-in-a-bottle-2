export interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: {
        code: string;
        message: string;
    };
}

export interface ApiHeaders {
    'x-signature': string;
    'x-timestamp': string;
    'x-username'?: string;
}

export interface RegisterResult {
    username: string;
    clientSecret: string;
    createdAt: string;
}

export interface IServerApiCall {
    register(): Promise<ApiResponse<RegisterResult>>

    get<T>(type: string, payload?: object): Promise<ApiResponse<T>>

    post<T>(path: string, payload?: object): Promise<ApiResponse<T>>

    isAuthenticated(): boolean

    getClientId(): string | null

    getClientSecret(): string | null

    getAuthHeaders(): Promise<ApiHeaders>

    /* must authenticate */
    sign(payload: string): Promise<ApiHeaders>

    waitToAuthenticated(): Promise<void>
}
export interface ICryptoService {
    createHmacSha256(data: string, secret: string): Promise<string>;
}
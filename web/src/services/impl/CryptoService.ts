import type {ICryptoService} from "../ICryptoService.ts";
import sha256 from 'js-sha256';

export default class CryptoService implements ICryptoService {
    async createHmacSha256(data: string, secret: string): Promise<string> {
        if (crypto.subtle) {
            return this.nativeHmac(data, secret, crypto.subtle);
        } else {
            return this.fallbackHmac(data, secret);
        }
    }
    
    private async nativeHmac(data: string, secret: string, subtle: SubtleCrypto): Promise<string> {
        const encoder = new TextEncoder();
        const keyData = encoder.encode(secret);
        const messageData = encoder.encode(data);
        
        const key = await subtle.importKey(
            'raw',
            keyData,
            { name: 'HMAC', hash: 'SHA-256' },
            false,
            ['sign']
        );
        
        const signature = await subtle.sign('HMAC', key, messageData);
        const hashArray = Array.from(new Uint8Array(signature));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }
    
    private async fallbackHmac(data: string, secret: string): Promise<string> {
        // Use js-sha256 library for reliable HMAC implementation
        // @ts-expect-error - js-sha256 types don't include hmac function
        return sha256.hmac(secret, data);
    }
}
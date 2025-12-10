/**
 * @param text can be: ascii, utf-8, utf-16, utf-32
 */
export function stringToBase64(text: string): string {
    return Buffer.from(text).toString('base64');
}

/**
 * @return could be: ascii, utf-8, utf-16, utf-32
 */
export function base64ToString(base64: string): string {
    return byteArrayToString(base64ToByteArray(base64));
}

/**
 * @param base64 must be a valid base64 string
 */
export function base64ToByteArray(base64: string): Uint8Array {
    return new Uint8Array(Buffer.from(base64, 'base64'));
}

/**
 * @param text can be: ascii, utf-8, utf-16, utf-32
 */
export function stringToByteArray(text: string): Uint8Array {
    return new TextEncoder().encode(text);
}

/**
 * @return could be: ascii, utf-8, utf-16, utf-32
 */
export function byteArrayToString(bytes: Uint8Array): string {
    return new TextDecoder().decode(bytes);
}

/**
 * @return only base64 string
 */
export function byteArrayToBase64(bytes: Uint8Array): string {
    return Buffer.from(bytes).toString('base64');
}
import {base64ToByteArray, byteArrayToBase64, byteArrayToString, stringToByteArray} from './String';
import {err, ok, Result} from "neverthrow";
import {InitializationError} from "../types/Errors";

/**
 * Encrypts content using XOR operation with the provided key, then converts to base64
 * @param content The string content to encrypt
 * @param xorKey The XOR key to use for encryption (0-255)
 * @returns Base64 encoded encrypted content
 */
export function encryptContent(content: string, xorKey: number): string {
    if (xorKey < 0 || xorKey > 255) {
        throw new Error('XOR key must be between 0 and 255');
    }

    // Convert string to byte array (UTF-8)
    const bytes = stringToByteArray(content);

    // XOR each byte with the key
    const encryptedBytes = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) {
        encryptedBytes[i] = bytes[i] ^ xorKey;
    }

    // Convert to base64 for storage
    return byteArrayToBase64(encryptedBytes);
}

/**
 * Decrypts base64 encoded content by XOR operation with the provided key
 * @param encryptedContent Base64 encoded encrypted content
 * @param xorKey The XOR key used for encryption (0-255)
 * @returns Decrypted string content
 */
export function decryptContent(encryptedContent: string, xorKey: number): string {
    if (xorKey < 0 || xorKey > 255) {
        throw new Error('XOR key must be between 0 and 255');
    }

    // Decode base64 to byte array
    const encryptedBytes = base64ToByteArray(encryptedContent);

    // XOR each byte with the key (XOR is reversible)
    const decryptedBytes = new Uint8Array(encryptedBytes.length);
    for (let i = 0; i < encryptedBytes.length; i++) {
        decryptedBytes[i] = encryptedBytes[i] ^ xorKey;
    }

    // Convert back to UTF-8 string
    return byteArrayToString(decryptedBytes);
}

/**
 * Encrypts content using XOR operation with a string key, then converts to base64
 * @param content The string content to encrypt
 * @param stringKey The string key to use for encryption (minimum 32 bytes)
 * @returns Base64 encoded encrypted content
 */
export function encryptWithStringKey(content: string, stringKey: string): Result<string, InitializationError> {
    if (stringKey.length < 16) {
        return err(new InitializationError('String key length must be at least 16'));
    }

    // Convert string to byte array (UTF-8)
    const contentBytes = stringToByteArray(content);
    const keyBytes = stringToByteArray(stringKey);

    // XOR each byte with the corresponding key byte (repeating key)
    const encryptedBytes = new Uint8Array(contentBytes.length);
    for (let i = 0; i < contentBytes.length; i++) {
        encryptedBytes[i] = contentBytes[i] ^ keyBytes[i % keyBytes.length];
    }

    // Convert to base64 for storage
    return ok(byteArrayToBase64(encryptedBytes));
}

/**
 * Decrypts base64 encoded content by XOR operation with a string key
 * @param encryptedContent Base64 encoded encrypted content
 * @param stringKey The string key used for encryption (minimum 32 bytes)
 * @returns Decrypted string content
 */
export function decryptWithStringKey(encryptedContent: string, stringKey: string): Result<string, InitializationError> {
    if (stringKey.length < 16) {
        return err(new InitializationError('String key length must be at least 16'));
    }

    // Decode base64 to byte array
    const encryptedBytes = base64ToByteArray(encryptedContent);
    const keyBytes = stringToByteArray(stringKey);

    // XOR each byte with the corresponding key byte (XOR is reversible)
    const decryptedBytes = new Uint8Array(encryptedBytes.length);
    for (let i = 0; i < encryptedBytes.length; i++) {
        decryptedBytes[i] = encryptedBytes[i] ^ keyBytes[i % keyBytes.length];
    }

    // Convert back to UTF-8 string
    return ok(byteArrayToString(decryptedBytes));
}
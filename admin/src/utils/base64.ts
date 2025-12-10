/**
 * Base64 encoding utilities for API communication
 * Cross-platform implementation that works on iOS, Android, and Web
 */


/**
 * Encodes a UTF-8 string to base64
 * Handles Unicode characters and emojis properly
 * Works on all React Native platforms (iOS, Android, Web)
 * @param text The text to encode
 * @returns Base64 encoded string
 */
export const encodeToBase64 = (text: string): string => {
  const bytes = new TextEncoder().encode(text);
  const binString = String.fromCharCode(...bytes);
  return btoa(binString);
};

/**
 * Decodes a base64 string to UTF-8
 * @param base64Text The base64 encoded text
 * @returns Decoded UTF-8 string
 */
export const decodeFromBase64 = (base64Text: string): string => {
  const binString = atob(base64Text);
  const bytes = Uint8Array.from(binString, (m) => m.charCodeAt(0));
  return new TextDecoder().decode(bytes);
};
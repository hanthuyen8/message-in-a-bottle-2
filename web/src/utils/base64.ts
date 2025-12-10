export function encodeBase64(text: string): string {
    const bytes = new TextEncoder().encode(text);
    const binString = String.fromCharCode(...bytes);
    return btoa(binString);
}

export function decodeBase64(base64Text: string): string {
    const binString = atob(base64Text);
    const bytes = Uint8Array.from(binString, (m) => m.charCodeAt(0));
    return new TextDecoder().decode(bytes);
}
import crypto, {createHmac} from 'crypto';

export const SignatureService = {
    generateSignature,
    timingSafeEqual
};

function generateSignature(secret: string, option: {
    userName?: string, timestamp?: string, body?: string
}): string {
    const userName = option.userName || '0';
    const timestamp = option.timestamp || '0';
    const body = option.body || '{}';
    const bodyBase64 = Buffer.from(body, 'utf-8').toString('base64');

    const signatureData = userName + timestamp + bodyBase64;

    return createHmac('sha256', secret)
        .update(signatureData)
        .digest('hex');
}

function timingSafeEqual(a: string, b: string): boolean {
    if (a.length !== b.length) {
        return false;
    }

    const bufferA = Buffer.from(a);
    const bufferB = Buffer.from(b);

    return crypto.timingSafeEqual(bufferA, bufferB);
}
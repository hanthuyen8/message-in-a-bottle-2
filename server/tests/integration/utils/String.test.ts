import { describe, it, expect } from 'vitest';
import { base64ToString, stringToBase64 } from '../../../src/utils/String';

describe('base64ToString function error handling', () => {
    
    describe('Valid base64 cases', () => {
        it('should decode valid base64 strings correctly', () => {
            const testString = 'Hello, World! 🌍';
            const base64 = stringToBase64(testString);
            const decoded = base64ToString(base64);
            expect(decoded).toBe(testString);
        });

        it('should handle empty string', () => {
            const base64 = stringToBase64('');
            const decoded = base64ToString(base64);
            expect(decoded).toBe('');
        });

        it('should handle unicode characters', () => {
            const testString = 'こんにちは 안녕하세요 🎉';
            const base64 = stringToBase64(testString);
            const decoded = base64ToString(base64);
            expect(decoded).toBe(testString);
        });

        it('should handle long strings', () => {
            const testString = 'A'.repeat(10000);
            const base64 = stringToBase64(testString);
            const decoded = base64ToString(base64);
            expect(decoded).toBe(testString);
        });
    });

    describe('Invalid base64 format cases', () => {
        it('should handle strings with invalid base64 characters', () => {
            expect(() => base64ToString('Hello@#$%^&*()!')).not.toThrow();
            // Note: Buffer.from() is forgiving with invalid base64
        });

        it('should handle strings with spaces', () => {
            expect(() => base64ToString('SGVs bG8g V29y bGQ=')).not.toThrow();
        });

        it('should handle strings with invalid padding', () => {
            expect(() => base64ToString('SGVsbG8gV29ybGQ')).not.toThrow(); // Missing padding
            expect(() => base64ToString('SGVsbG8gV29ybGQ==')).not.toThrow(); // Correct padding
            expect(() => base64ToString('SGVsbG8gV29ybGQ===')).not.toThrow(); // Too much padding
        });

        it('should handle completely random strings', () => {
            expect(() => base64ToString('this is not base64 at all!')).not.toThrow();
            expect(() => base64ToString('random123!@#$%^&*()')).not.toThrow();
        });

        it('should handle strings with newlines and special chars', () => {
            expect(() => base64ToString('test\nwith\nnewlines')).not.toThrow();
            expect(() => base64ToString('test\twith\ttabs')).not.toThrow();
        });
    });

    describe('Edge cases', () => {
        it('should handle empty string', () => {
            expect(() => base64ToString('')).not.toThrow();
            const result = base64ToString('');
            expect(result).toBe('');
        });

        it('should handle single character', () => {
            expect(() => base64ToString('A')).not.toThrow();
        });

        it('should handle very long invalid strings', () => {
            const longInvalidString = 'invalid'.repeat(10000);
            expect(() => base64ToString(longInvalidString)).not.toThrow();
        });
    });

    describe('Type error cases', () => {
        it('should throw for null input', () => {
            expect(() => base64ToString(null as any)).toThrow();
        });

        it('should throw for undefined input', () => {
            expect(() => base64ToString(undefined as any)).toThrow();
        });

        it('should throw for number input', () => {
            expect(() => base64ToString(123 as any)).toThrow();
        });

        it('should throw for object input', () => {
            expect(() => base64ToString({} as any)).toThrow();
        });
    });

    describe('Potentially problematic base64 sequences', () => {
        it('should handle base64 that might decode to invalid UTF-8', () => {
            // Create some bytes that might not be valid UTF-8
            const invalidUtf8Bytes = new Uint8Array([0xFF, 0xFE, 0xFD]);
            const base64 = Buffer.from(invalidUtf8Bytes).toString('base64');
            
            // TextDecoder should handle this gracefully (replacement characters)
            expect(() => base64ToString(base64)).not.toThrow();
            const result = base64ToString(base64);
            expect(typeof result).toBe('string');
        });

        it('should handle base64 with mixed valid/invalid sequences', () => {
            // Mix of valid and potentially problematic bytes
            const mixedBytes = new Uint8Array([0x48, 0x65, 0x6C, 0x6C, 0x6F, 0xFF, 0xFE]);
            const base64 = Buffer.from(mixedBytes).toString('base64');
            
            expect(() => base64ToString(base64)).not.toThrow();
        });
    });

    describe('Performance and memory tests', () => {
        it('should handle very large base64 strings', () => {
            const largeString = 'A'.repeat(100000);
            const base64 = stringToBase64(largeString);
            
            expect(() => base64ToString(base64)).not.toThrow();
            const decoded = base64ToString(base64);
            expect(decoded).toBe(largeString);
        });
    });

    describe('Real-world base64 examples', () => {
        it('should handle typical message content', () => {
            const messages = [
                'Hello, this is a test message!',
                'Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?',
                'Multiline\nmessage\nwith\nbreaks',
                'Unicode: 🎉 💖 ⭐ 🌈',
                ''
            ];

            messages.forEach(msg => {
                const base64 = stringToBase64(msg);
                expect(() => base64ToString(base64)).not.toThrow();
                const decoded = base64ToString(base64);
                expect(decoded).toBe(msg);
            });
        });

        it('should handle real base64 samples', () => {
            const realBase64Samples = [
                'SGVsbG8gV29ybGQ=', // "Hello World"
                'VGhpcyBpcyBhIHRlc3Q=', // "This is a test"
                '8J+OqSDwn5ix8J+MiA==', // Emojis
                '', // Empty
                'QQ==', // "A"
            ];

            realBase64Samples.forEach(sample => {
                expect(() => base64ToString(sample)).not.toThrow();
            });
        });
    });
});
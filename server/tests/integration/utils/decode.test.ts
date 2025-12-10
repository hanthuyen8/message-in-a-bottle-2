import {beforeAll, describe, it} from "vitest";
import {ServiceTestSetup} from "../helpers/service-test-setup";
import {decryptContent, encryptContent} from "../../../src/utils/Encryption";

let xorKey: number;

describe('Message decode test', () => {
    beforeAll(async () => {
        // Validate test environment
        ServiceTestSetup.validateTestEnvironment();

        xorKey = parseInt(process.env.XOR_KEY!, 10);

        console.log('✅ Message decode test environment initialized');
    });

    it('decode multiple messages', () => {
        const messages = [
            'dNaNlFoX8ZZZF1XWjZZZGRd8X/SDWVAXVV7WjYhDF1XWjZZZF0NF1o2UXhdGQlYXVVZYF1lfXvSdQhdUX0JO1oywWRda1oysXhdUX170nVoXWVBfXtaMsFoX86bxh9aMlFQXVPSVQhdV1o2WWRdZ9IReGRdh9JcXXF/0g1lQF1Ve1o2IQxdV1o2WWRfzptaMulQX86ZUF1vWjKpeF1/WjKReF/Om9JZHF1n0l04XXF/0g1lQGQ==',
            'dNaMphdb9J1ZF1lf9J4Z',

        ];
        messages.forEach(msg => {
            console.log(decryptContent(msg, xorKey));
        });
    });

    it('decode single message', () => {
        const msg = 'x6iShxdYXBdfVk4XW9aNmFoX9J4=';
        console.log(decryptContent(msg, xorKey));
    });

    it('encode ', () => {
        const msg = 'Thèm bún luộc quá ToT';
        console.log(encryptContent(msg, xorKey));
    });
});

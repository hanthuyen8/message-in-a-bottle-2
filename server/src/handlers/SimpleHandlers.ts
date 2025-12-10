import {Request, Response} from "express";
import {ILogger, IRedisDatabase} from "../services";
import {sleep} from "../utils/Time";

export default class SimpleHandlers {
    constructor(
        private readonly redis: IRedisDatabase,
        private readonly logger: ILogger,
    ) {
    }

    healthCheck = (req: Request, res: Response) => {
        res.status(200).send('OK');
    }

    testRedis = async (req: Request, res: Response) => {
        try {
            for (let i = 0; i < 100; i++) {
                const valResult = await this.redis.fields.get('HELLO');
                if (valResult.isErr()) {
                    this.logger.error(`Redis error: ${valResult.error.message}`);
                    res.status(500).send(`Error testing Redis: ${valResult.error.message}`);
                    return;
                }
                const val = valResult.value;
                await sleep(1000);
                this.logger.info(`Test Redis: ${i + 1} - Value: ${val}`);
            }
        } catch (error) {
            this.logger.error(error);
            res.status(500).send(`Error testing Redis: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    echoTest = (req: Request, res: Response) => {
        const echoData = {
            validatedHeaders: req.validatedHeaders || null,
            parsedBody: req.body || null,
            headers: {
                'x-username': req.headers['x-username'] || null,
                'x-device': req.headers['x-device'] || null,
                'x-signature': req.headers['x-signature'] || null,
                'x-timestamp': req.headers['x-timestamp'] || null
            }
        };
        
        res.sendSuccess(echoData);
    }
}
import {Request, Response} from "express";
import IEventService from "../services/IEventService";
import ILogger from "../services/ILogger";
import {ErrorCode} from "../middlewares/ApiResponse";

export default class EventHandler {
    private readonly eventService: IEventService;
    private readonly logger: ILogger;

    constructor(eventService: IEventService, logger: ILogger) {
        this.eventService = eventService;
        this.logger = logger;
    }

    streamEvents = async (req: Request, res: Response): Promise<void> => {
        if (!req.user) {
            return res.sendForbiddenError(ErrorCode.UNAUTHORIZED, 'Unauthorized access');
        }

        const userId = req.user.username;
        
        // Set SSE headers AFTER authentication succeeds
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        
        try {
            const connectResult = this.eventService.connect(userId, res);
            
            if (connectResult.isErr()) {
                if (connectResult.error === ErrorCode.RATE_LIMIT_EXCEEDED) {
                    return res.sendClientError(ErrorCode.RATE_LIMIT_EXCEEDED, 'Too many active SSE connections');
                }
                return res.sendServerError();
            }

            req.on('close', () => {
                this.logger.info(`SSE connection closed by client for user ${userId}`);
            });

        } catch (error) {
            this.logger.error(`Error establishing SSE connection for user ${userId}`);
            return res.sendServerError();
        }
    }
}
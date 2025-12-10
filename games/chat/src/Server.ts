import express, {Request, Response} from "express";
import * as http from "http";
import {AddressInfo} from "net";
import helmet from "helmet";
import {ChatService} from "./services/ChatService";
import envConfig from "./config/EnvConfig";
import {RedisDataOperations} from "./services/RedisDataOperations";
import redisService from "./services/RedisService";
import {UserService} from "./services/UserService";
import {ChatWebSocketService} from "./services/ChatWebSocketService";

let chatService: ChatWebSocketService | undefined = undefined;

const app = express();
app.disable('x-powered-by');
app.use(express.json());

app.get(`/`, healthCheck);

app.use(helmet());

const restApiServer = http.createServer(app).listen(
    envConfig.port,
    '0.0.0.0',
    async () => {
        const address = restApiServer.address() as AddressInfo;
        console.info(`Server started at http://${address.address}:${address.port}`);

        const redisClient = await redisService.createAndConnectClient('general');
        const redis = new RedisDataOperations(redisClient);

        const userService = new UserService(redis);
        chatService = new ChatWebSocketService(new ChatService(userService, redis));
        chatService.start(restApiServer);
    }
);

async function gracefulShutdown(signal: string) {
    console.info(`Received ${signal}. Shutting down gracefully...`);

    // Stop WebSocket services
    chatService?.stop();

    // Stop accepting new connections
    restApiServer.close((err) => {
        if (err) {
            console.error(`Error closing server: ${err}`);
        } else {
            console.info('HTTP server closed');
        }

        process.exit(0);
    });

    // Force exit after 10 seconds if graceful shutdown fails
    setTimeout(() => {
        console.error('Forced shutdown due to timeout');
        process.exit(1);
    }, 10000);
}

// Listen for shutdown signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions and unhandled rejections
process.on('uncaughtException', (err) => {
    console.error(`Uncaught Exception: ${err.message}`);
    gracefulShutdown('uncaughtException').catch(() => process.exit(1));
});

process.on('unhandledRejection', (reason) => {
    console.error(`Unhandled Rejection: ${reason}`);
    gracefulShutdown('unhandledRejection').catch(() => process.exit(1));
});

function healthCheck(req: Request, res: Response) {
    res.status(200).send('OK');
}
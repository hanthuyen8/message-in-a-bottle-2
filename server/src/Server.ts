import express from "express";
import * as http from "http";
import {AddressInfo} from "net";
import helmet from "helmet";
import {servicesInitialize, servicesShutdown} from "./services/ServicesInitializer"
import {extendApiResponse} from "./middlewares/ApiResponse";
import {HmacVerificationMiddleware} from "./middlewares/HmacVerificationMiddleware";
import {RateLimitMiddleware} from "./middlewares/RateLimitMiddleware";
import {RawBodyValidationMiddleware} from "./middlewares/RawBodyValidationMiddleware";
import GameHandler from "./handlers/GameHandler";
import SimpleHandlers from "./handlers/SimpleHandlers";
import AdminHandler from "./handlers/AdminHandler";
import EventHandler from "./handlers/EventHandler";
import {useCorsMiddleware} from "./middlewares/CorsMiddleware";
import {AdminAuthMiddleware} from "./middlewares/AdminAuthMiddleware";
import {SSEAuthMiddleware} from "./middlewares/SSEAuthMiddleware";

const servicesR = await servicesInitialize();
if (servicesR.isErr()) {
    console.error('Failed to initialize services:', servicesR.error);
    process.exit(1);
}

const services = servicesR.value;
const gameHandler = new GameHandler(services);
const simpleHandlers = new SimpleHandlers(services.redis, services.logger);
const adminHandler = new AdminHandler(services.adminMessagesService, services.feedbackService, services.eventService, services.replyService);
const eventHandler = new EventHandler(services.eventService, services.logger);
const logger = services.logger;
const envConfig = services.envConfig;

// Initialize middlewares
const signatureMW = new HmacVerificationMiddleware(services.envConfig.secret, services.userControllerService);
const sseAuthMW = new SSEAuthMiddleware(services.userControllerService);
const rateLimitMW = new RateLimitMiddleware(services);
const bodyValidationMW = new RawBodyValidationMiddleware(services.logger);
const adminAuthMW = new AdminAuthMiddleware(services.envConfig.adminPassword);

const app = express();
app.disable('x-powered-by');
app.use(useCorsMiddleware);
app.use(extendApiResponse);
app.use(bodyValidationMW.validate);

const apiRouter = express.Router();

// app.use(rateLimit({
//     windowMs: 5 * 60 * 1000, // 5 minutes
//     limit: 100, // limit each IP to 100 requests per windowMs
//     validate: {
//         xForwardedForHeader: false
//     }
// }));

apiRouter.get(`/`, simpleHandlers.healthCheck);
apiRouter.get(`/health`, simpleHandlers.healthCheck);
apiRouter.post('/test', simpleHandlers.echoTest);
apiRouter.post('/register',
    signatureMW.verifyRegisterSignature,
    rateLimitMW.checkRegistrationLimit,
    gameHandler.register
);
apiRouter.post('/login', signatureMW.verifyWriteRequestSignature, gameHandler.login);
// deprecated endpoints
apiRouter.post('/send-to-sea', signatureMW.verifyWriteRequestSignature, gameHandler.writeMessage); // post new mesage
// deprecated endpoints
apiRouter.post('/new-bottle', signatureMW.verifyWriteRequestSignature, gameHandler.newBottle); // post new bottle with seal
// deprecated endpoints
apiRouter.post('/walk-the-beach', signatureMW.verifyWriteRequestSignature, gameHandler.tryGetRandomMessage); // get random message
apiRouter.post('/bottle/next', signatureMW.verifyWriteRequestSignature, gameHandler.tryGetNextBottle); // get next bottle without bloom filter write
apiRouter.post('/bottle/next-with-rewards', signatureMW.verifyWriteRequestSignature, gameHandler.tryGetNextBottleWithRewards); // get next bottle with shell rewards
apiRouter.post('/bottle/opened', signatureMW.verifyWriteRequestSignature, gameHandler.bottleOpened); // mark bottle as opened (bloom filter write)
// deprecated endpoints
apiRouter.post('/send-reply', signatureMW.verifyWriteRequestSignature, gameHandler.sendReply); // reply to message
// deprecated endpoints
apiRouter.post('/send-feedback', signatureMW.verifyWriteRequestSignature, gameHandler.createFeedback);

// New base64 endpoints
apiRouter.post('/bottle/new', signatureMW.verifyWriteRequestSignature, gameHandler.newBottleBase64);
apiRouter.post('/bottle/reply', signatureMW.verifyWriteRequestSignature, gameHandler.sendReplyBase64);
apiRouter.post('/feedback/new', signatureMW.verifyWriteRequestSignature, gameHandler.createFeedbackBase64);

// New feedback endpoints
apiRouter.post('/feedback/create', signatureMW.verifyWriteRequestSignature, gameHandler.createFeedback);
apiRouter.post('/feedback/has-reply', signatureMW.verifyWriteRequestSignature, gameHandler.getFeedbackHasReply);
apiRouter.post('/feedback/get-all', signatureMW.verifyWriteRequestSignature, gameHandler.getAllFeedback);
apiRouter.post('/feedback/mark-read', signatureMW.verifyWriteRequestSignature, gameHandler.markFeedbackAsRead);
apiRouter.post('/inventory/get', signatureMW.verifyWriteRequestSignature, gameHandler.getUserInventory);
apiRouter.post('/bottle/like', signatureMW.verifyWriteRequestSignature, gameHandler.likeBottle);
apiRouter.get('/events/stream', sseAuthMW.verifySSEAuth, eventHandler.streamEvents); // SSE endpoint

// Email subscription endpoints
apiRouter.post('/subscribe/subscribe', signatureMW.verifyWriteRequestSignature, gameHandler.subscribeToEmails);
apiRouter.post('/subscribe/unsubscribe', signatureMW.verifyWriteRequestSignature, gameHandler.unsubscribeFromEmails);
apiRouter.get('/subscribe/unsubscribe', gameHandler.unsubscribeByToken);

// Admin routes
/*
*  Example: curl -H "Authorization: Bearer YOUR_ADMIN_PASSWORD" "http://localhost:8334/api/admin/messages?page=1&limit=1"
*/
apiRouter.get('/admin/messages', adminAuthMW.authenticateAdmin, adminHandler.getMessages);
apiRouter.get('/admin/replies', adminAuthMW.authenticateAdmin, adminHandler.getAllReplies);
apiRouter.get('/admin/statistics', adminAuthMW.authenticateAdmin, adminHandler.getStatistics);
apiRouter.post('/admin/messages/classify', adminAuthMW.authenticateAdmin, adminHandler.classifyMessage);
apiRouter.post('/admin/messages/content', adminAuthMW.authenticateAdmin, adminHandler.updateMessageContent);
apiRouter.post('/admin/messages/delete', adminAuthMW.authenticateAdmin, adminHandler.deleteMessage);
apiRouter.get('/admin/messages/:id/replies', adminAuthMW.authenticateAdmin, adminHandler.getRepliesForMessage);
apiRouter.post('/admin/replies/content', adminAuthMW.authenticateAdmin, adminHandler.updateReplyContent);
apiRouter.post('/admin/replies/delete', adminAuthMW.authenticateAdmin, adminHandler.deleteReply);
apiRouter.get('/admin/feedback', adminAuthMW.authenticateAdmin, adminHandler.getFeedback);
apiRouter.post('/admin/feedback/:id/reply', adminAuthMW.authenticateAdmin, adminHandler.replyToFeedback);
apiRouter.get('/admin/messages/:id', adminAuthMW.authenticateAdmin, adminHandler.getMessageById);
apiRouter.post('/admin/messages/:id/reply', adminAuthMW.authenticateAdmin, adminHandler.replyToMessage);
apiRouter.get('/admin/online-users', adminAuthMW.authenticateAdmin, adminHandler.getOnlineUsersCount);

app.use(`/api`, apiRouter);
app.get(`/`, simpleHandlers.healthCheck);
app.get(`/health`, simpleHandlers.healthCheck);
app.get(`/test`, simpleHandlers.testRedis);

app.use(helmet());

const restApiServer = http.createServer(app).listen(
    envConfig.port,
    '0.0.0.0',
    () => {
        const address = restApiServer.address() as AddressInfo;
        logger.info(`Server started at http://${address.address}:${address.port}`);
    }
);

async function gracefulShutdown(signal: string) {
    logger.info(`Received ${signal}. Shutting down gracefully...`);

    // Clean up services first (including SSE connections)
    await servicesShutdown();

    // Stop accepting new connections
    restApiServer.close((err) => {
        if (err) {
            logger.error(`Error closing server: ${err}`);
        } else {
            logger.info('HTTP server closed');
        }

        process.exit(0);
    });

    // Force exit after 10 seconds if graceful shutdown fails
    setTimeout(() => {
        logger.error('Forced shutdown due to timeout');
        process.exit(1);
    }, 10000);
}

// Listen for shutdown signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions and unhandled rejections
process.on('uncaughtException', (err) => {
    logger.error(`Uncaught Exception: ${err.message}`);
    gracefulShutdown('uncaughtException').catch(() => process.exit(1));
});

process.on('unhandledRejection', (reason) => {
    logger.error(`Unhandled Rejection: ${reason}`);
    gracefulShutdown('unhandledRejection').catch(() => process.exit(1));
});
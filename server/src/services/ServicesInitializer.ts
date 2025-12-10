import {ToadScheduler} from "toad-scheduler";
import {AppStage} from "./AppStage";
import envConfig from "./EnvConfig";
import ConsoleLogger from "./impl/loggers/ConsoleLogger";
import DatabaseManager from "./impl/DatabaseManager";
import RedisDatabase from "./impl/RedisDatabase";
import UserRegisterService from "./impl/UserRegisterService";
import RateLimitService from "./impl/RateLimitService";
import {
    IBloomFilterService,
    IDatabaseManager,
    IFeedbackService,
    ILogger,
    IMessagePoolService,
    IRandomMessageService,
    IRateLimitService,
    IRedisDatabase,
    IUserControllerService,
    IUserRegisterService,
    IWriteMessageService
} from "./index";
import IReplyService from "./IReplyService";
import IAdminMessagesService from "./IAdminMessagesService";
import IBottleService from "./IBottleService";
import IEventService from "./IEventService";
import IInventoryService from "./IInventoryService";
import ILikeService from "./ILikeService";
import IEmailSubscribeService from "./IEmailSubscribeService";
import UserControllerService from "./impl/UserControllerService";
import {err, ok, Result} from "neverthrow";
import {InitializationError} from "../types/Errors";
import WriteMessageService from "./impl/WriteMessageService";
import AdminMessagesService from "./impl/AdminMessagesService";
import BloomFilterService from "./impl/BloomFilterService";
import MessagePoolService from "./impl/MessagePoolService";
import RandomMessageService from "./impl/RandomMessageService";
import ReplyService from "./impl/ReplyService";
import FeedbackService from "./impl/FeedbackService";
import BottleService from "./impl/BottleService";
import EventService from "./impl/EventService";
import InventoryService from "./impl/InventoryService";
import LikeService from "./impl/LikeService";
import EmailSubscribeService from "./impl/EmailSubscribeService";

export type Services = {
    appStage: AppStage;
    logger: ILogger;
    envConfig: typeof envConfig;
    database: IDatabaseManager;
    redis: IRedisDatabase;
    scheduler: ToadScheduler;
    userRegisterService: IUserRegisterService;
    rateLimitService: IRateLimitService;
    userControllerService: IUserControllerService;
    writeMessageService: IWriteMessageService;
    adminMessagesService: IAdminMessagesService;
    bloomFilterService: IBloomFilterService;
    messagePoolService: IMessagePoolService;
    replyService: IReplyService;
    randomMessageService: IRandomMessageService;
    feedbackService: IFeedbackService;
    bottleService: IBottleService;
    eventService: IEventService;
    inventoryService: IInventoryService;
    likeService: ILikeService;
    emailSubscribeService: IEmailSubscribeService;
}

let services: Services;

export async function servicesInitialize(): Promise<Result<Services, InitializationError>> {
    if (services) {
        return ok(services);
    }
    const isProduction = envConfig.isProduction;
    const isCloud = envConfig.isCloud;
    const ipWhiteList = envConfig.ipWhiteList;
    const appStage: AppStage = isProduction ? 'prod' : isCloud ? 'test' : 'local';

    const logger = new ConsoleLogger('[D]');

    const database = new DatabaseManager(envConfig.postgresConnectionString, logger);
    const redis = new RedisDatabase(logger, envConfig.redisConnectionString);
    const scheduler = new ToadScheduler();
    const userRegisterService = new UserRegisterService(database, logger);
    const rateLimitService = new RateLimitService(redis, logger, ipWhiteList);
    const userControllerService = new UserControllerService(database, redis, logger);
    const writeMessageService = new WriteMessageService(database, logger, envConfig.xorKey);
    const adminMessagesService = new AdminMessagesService(database, logger);
    const bloomFilterService = new BloomFilterService(database, logger);
    const messagePoolService = new MessagePoolService(redis, logger);
    const replyService = new ReplyService(database, logger, envConfig.xorKey, envConfig.secret);
    const inventoryService = new InventoryService(database, redis, logger);
    const likeService = new LikeService(database, inventoryService, logger);
    const randomMessageService = new RandomMessageService(database, logger, bloomFilterService, messagePoolService, replyService, envConfig.xorKey);
    const feedbackService = new FeedbackService(database, logger, redis);
    const bottleService = new BottleService(database, logger, redis, bloomFilterService, messagePoolService, replyService, envConfig.xorKey);
    const eventService = new EventService(logger);
    const emailSubscribeService = new EmailSubscribeService(database, logger, redis, envConfig.resendApiToken, envConfig.xorStringKey);

    if (!(await database.testConnection())) return err(new InitializationError(`Database connection test failed`));
    if (!(await redis.testConnection())) return err(new InitializationError(`Redis connection test failed`));

    services = {
        appStage,
        logger,
        envConfig,
        database,
        redis,
        scheduler,
        userRegisterService,
        rateLimitService,
        userControllerService,
        writeMessageService,
        adminMessagesService,
        bloomFilterService,
        messagePoolService,
        replyService,
        randomMessageService,
        feedbackService,
        bottleService,
        eventService,
        inventoryService,
        likeService,
        emailSubscribeService,
    }

    return ok(services);
}

export async function servicesShutdown(): Promise<void> {
    if (!services) {
        return;
    }

    services.logger.info('Shutting down services...');
    services.userControllerService.destroy();
    services.inventoryService.destroy();
    services.scheduler.stop();
    services.eventService.cleanup();
    services.logger.info('Services shutdown complete');
}
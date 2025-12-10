import {ConsoleLogger} from "./impl/Logger.ts";
import CryptoService from "./impl/CryptoService.ts";
import StorageService from "./impl/StorageService.ts";
import {ServerApiCall} from "./impl/ServerApiCall.ts";
import type ILogger from "./ILogger.ts";
import ServerService from "./impl/ServerService.ts";
import type IServerService from "./IServerService.ts";
import InventoryStorageService from "./impl/InventoryStorageService.ts";
import type IInventoryStorageService from "./IInventoryStorageService.ts";
import SettingStorageService from "./impl/SettingStorageService.ts";
import type ISettingStorageService from "./ISettingStorageService.ts";
import SubscriptionService from "./impl/SubscriptionService.ts";
import type ISubscriptionService from "./ISubscriptionService.ts";
import SSEClient from "./impl/SSEClient.ts";
import type ISSEService from "./ISSEService.ts";
import ToastManager from "./impl/ToastManager.ts";
import type IToastService from "./IToastService.ts";
import VersionService from "./impl/VersionService.ts";
import type IVersionService from "./IVersionService.ts";
import {EventHandlerService} from "./impl/EventHandlerService.ts";
import {ChatService} from "./impl/ChatService.ts";
import type IChatService from "./IChatService.ts";
import {EnvConfig} from "./EnvConfig.ts";

const logger = new ConsoleLogger();
const cryptoService = new CryptoService();
const storage = new StorageService();
const serverApiCall = new ServerApiCall(logger, storage, cryptoService, EnvConfig.apiHost());
const inventoryStorageService = new InventoryStorageService(logger);
const settingStorageService = new SettingStorageService(logger, storage);
const subscriptionService = new SubscriptionService(logger, serverApiCall, storage);
const toastService = new ToastManager();
const versionService = new VersionService(logger, toastService);
const serverService = new ServerService(logger, serverApiCall);
const sseService = new SSEClient(
    logger,
    EnvConfig.apiHost(),
    async () => {
        const headers = await serverApiCall.getAuthHeaders();
        return {
            'x-signature': headers['x-signature'],
            'x-username': headers['x-username'] || '',
            'x-timestamp': headers['x-timestamp']
        };
    }
);
const chatService = new ChatService(logger, serverApiCall);
const eventHandlerService = new EventHandlerService(logger, sseService, toastService, serverService);

let initialized = false;

async function initialize(): Promise<void> {
    if (initialized) return;
    initialized = true;
    try {
        // Set up auth success callback to connect SSE
        serverService.setOnAuthSuccessCallback(async () => {
            logger.log("Authentication successful, connecting SSE...");
            await sseService.connect();
        });

        await Promise.all([
            serverService.initialize(),
            inventoryStorageService.initialize(),
            settingStorageService.initialize(),
            subscriptionService.initialize(),
            toastService.initialize(),
            sseService.initialize(),
            versionService.initialize(),
            chatService.initialize(),
        ]);
    } catch (e) {
        logger.errors("Failed to initialize services", e);
    }
}
initialize().then();

type Services = {
    initialize: () => Promise<void>;
    logger: ILogger;
    cryptoService: CryptoService;
    serverService: IServerService;
    inventoryStorageService: IInventoryStorageService;
    settingStorageService: ISettingStorageService;
    subscriptionService: ISubscriptionService;
    sseService: ISSEService;
    toastService: IToastService;
    versionService: IVersionService;
    chatService: IChatService;
    eventHandlerService: EventHandlerService;
};

const services: Services = {
    initialize: initialize,
    logger: logger,
    cryptoService: cryptoService,
    serverService: serverService,
    inventoryStorageService: inventoryStorageService,
    settingStorageService: settingStorageService,
    subscriptionService: subscriptionService,
    sseService: sseService,
    toastService: toastService,
    versionService: versionService,
    chatService: chatService,
    eventHandlerService: eventHandlerService,
};

if (window) {
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-expect-error
    window.services = services; // Debugging purposes
}

// HMR cleanup for development
if (import.meta.hot) {
    import.meta.hot.dispose(() => {
        // Disconnect SSE to prevent connection accumulation
        sseService.disconnect();

        // Disconnect chat service
        chatService.disconnect();
        chatService.removeAllListeners();

        // Stop version checking
        versionService.stopPeriodicCheck();

        // Clean up other services if needed
        eventHandlerService.setupEventHandlers = () => {};

        // Reset initialization flag for next hot reload
        initialized = false;

        logger.log('Services cleaned up for HMR');
    });
}

export default services;

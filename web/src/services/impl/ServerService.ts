import {ServerApiCall} from "./ServerApiCall.ts";
import ILogger from "../ILogger.ts";
import IServerService, {
    ResData, WalkResultWithRewards, InventoryData, InputReply, InputLikeBottle, FeedbackWithReply,
    LikeBottleResult
} from "../IServerService.ts";
import {encodeBase64} from "../../utils/base64.ts";

export default class ServerService implements IServerService {
    private onAuthSuccessCallback?: () => void;
    private onFeedbackLoadCallback?: (feedback: FeedbackWithReply[]) => void;
    private onInventoryLoadCallback?: (inventory: InventoryData) => void;

    constructor(
        private readonly logger: ILogger,
        private readonly serverApiCall: ServerApiCall,
    ) {
    }

    setOnAuthSuccessCallback(callback: () => void): void {
        this.onAuthSuccessCallback = callback;
    }

    setOnFeedbackLoadCallback(callback: (feedback: FeedbackWithReply[]) => void): void {
        this.onFeedbackLoadCallback = callback;
    }

    setOnInventoryLoadCallback(callback: (inventory: InventoryData) => void): void {
        this.onInventoryLoadCallback = callback;
    }

    async initialize(): Promise<void> {
        await this.serverApiCall.initialize();

        if (!this.serverApiCall.isAuthenticated()) {
            this.logger.log("No user credentials found, registering new user...");
            await this.serverApiCall.register();
            this.logger.log("User registration complete");
        }

        // Call auth success callback after successful authentication
        if (this.serverApiCall.isAuthenticated()) {
            this.onAuthSuccessCallback?.();

            (async () => {
                await this.loadInventoryData();
                await this.loadFeedbackData();
            })().then();
        }
    }

    async writeMessage(content: string, seal: 'normal' | 'steel' = 'normal'): Promise<ResData<void>> {
        if (!this.serverApiCall.isAuthenticated()) {
            return sendFail(`Not authenticated, please register first.`);
        }
        const response = await this.serverApiCall.post('bottle/new', {
            content: encodeBase64(content),
            seal: seal,
        });
        if (!response.success) {
            return sendFail(response.error?.message || response.error?.code || 'Unknown error');
        }
        return sendSuccess(undefined);
    }

    async getNextBottleWithRewards(): Promise<ResData<WalkResultWithRewards>> {
        if (!this.serverApiCall.isAuthenticated()) {
            return sendFail(`Not authenticated, please register first.`);
        }
        const response = await this.serverApiCall.post('bottle/next-with-rewards');
        if (!response.success) {
            return sendFail(response.error?.message || response.error?.code || 'Unknown error');
        }
        return sendSuccess(response.data as WalkResultWithRewards);
    }

    async getInventory(): Promise<ResData<InventoryData>> {
        if (!this.serverApiCall.isAuthenticated()) {
            return sendFail(`Not authenticated, please register first.`);
        }
        const response = await this.serverApiCall.post('inventory/get');
        if (!response.success) {
            return sendFail(response.error?.message || response.error?.code || 'Unknown error');
        }
        return sendSuccess(response.data as InventoryData);
    }

    async markBottleOpened(bottleId: number): Promise<ResData<void>> {
        if (!this.serverApiCall.isAuthenticated()) {
            return sendFail(`Not authenticated, please register first.`);
        }
        const response = await this.serverApiCall.post('bottle/opened', { bottleId });
        if (!response.success) {
            return sendFail(response.error?.message || response.error?.code || 'Unknown error');
        }
        return sendSuccess(undefined);
    }

    async sendReply(input: InputReply): Promise<ResData<void>> {
        if (!this.serverApiCall.isAuthenticated()) {
            return sendFail(`Not authenticated, please register first.`);
        }
        const encodedInput = {
            ...input,
            content: encodeBase64(input.content)
        };
        const response = await this.serverApiCall.post('bottle/reply', encodedInput);
        if (!response.success) {
            return sendFail(response.error?.message || response.error?.code || 'Unknown error');
        }
        return sendSuccess(undefined);
    }

    async likeBottle(input: InputLikeBottle): Promise<ResData<LikeBottleResult>> {
        if (!this.serverApiCall.isAuthenticated()) {
            return sendFail(`Not authenticated, please register first.`);
        }
        const response = await this.serverApiCall.post('bottle/like', input);
        if (!response.success) {
            return sendFail(response.error?.message || response.error?.code || 'Unknown error');
        }
        return sendSuccess(response.data as LikeBottleResult);
    }

    async sendFeedback(content: string): Promise<ResData<void>> {
        if (!this.serverApiCall.isAuthenticated()) {
            return sendFail(`Not authenticated, please register first.`);
        }
        const response = await this.serverApiCall.post('feedback/new', {
            content: encodeBase64(content),
        });
        if (!response.success) {
            return sendFail(response.error?.message || response.error?.code || 'Unknown error');
        }
        return sendSuccess(undefined);
    }


    async getFeedbackHasReply(): Promise<ResData<FeedbackWithReply[]>> {
        if (!this.serverApiCall.isAuthenticated()) {
            return sendFail(`Not authenticated, please register first.`);
        }
        const response = await this.serverApiCall.post('feedback/has-reply');
        if (!response.success) {
            return sendFail(response.error?.message || response.error?.code || 'Unknown error');
        }
        return sendSuccess(response.data as FeedbackWithReply[]);
    }

    async getAllFeedback(): Promise<ResData<FeedbackWithReply[]>> {
        if (!this.serverApiCall.isAuthenticated()) {
            return sendFail(`Not authenticated, please register first.`);
        }
        const response = await this.serverApiCall.post('feedback/get-all');
        if (!response.success) {
            return sendFail(response.error?.message || response.error?.code || 'Unknown error');
        }
        return sendSuccess(response.data as FeedbackWithReply[]);
    }

    async markFeedbackAsRead(feedbackId: number): Promise<ResData<void>> {
        if (!this.serverApiCall.isAuthenticated()) {
            return sendFail(`Not authenticated, please register first.`);
        }
        const response = await this.serverApiCall.post('feedback/mark-read', {
            feedbackId: feedbackId,
        });
        if (!response.success) {
            return sendFail(response.error?.message || response.error?.code || 'Unknown error');
        }
        return sendSuccess(undefined);
    }

    private async loadFeedbackData(): Promise<void> {
        try {
            const result = await this.getAllFeedback();
            if (result.success) {
                this.onFeedbackLoadCallback?.(result.data);
            }
        } catch (error) {
            this.logger.error(`Failed to load feedback data: ${error}`);
        }
    }

    private async loadInventoryData(): Promise<void> {
        try {
            const result = await this.getInventory();
            if (result.success) {
                this.onInventoryLoadCallback?.(result.data);
            }
        } catch (error) {
            this.logger.error(`Failed to load inventory data: ${error}`);
        }
    }

    destroy(): void {
        // this.serverApiCall.destroy();
        this.logger.log("ServerService destroyed");
    }
}

function sendFail<T>(err: string): ResData<T> {
    return {
        success: false,
        error: err,
        data: undefined as T,
    };
}

function sendSuccess<T>(data: T): ResData<T> {
    return {
        success: true,
        error: '',
        data: data,
    };
}
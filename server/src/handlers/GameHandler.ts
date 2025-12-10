import {Request, Response} from "express";
import {Services} from "../services/ServicesInitializer";
import {IUserRegisterService, IWriteMessageService, IFeedbackService, IEmailSubscribeService} from "../services";
import IRandomMessageService from "../services/IRandomMessageService";
import IReplyService from "../services/IReplyService";
import IBottleService from "../services/IBottleService";
import IEventService from "../services/IEventService";
import IInventoryService from "../services/IInventoryService";
import ILikeService from "../services/ILikeService";
import {ItemTypes} from "../models/Inventory";
import {InputRegister, InputWriteMessage, InputNewBottle, InputReply, InputFeedback, InputMarkReadFeedback, SchemaRegister, SchemaValidate, SchemaWriteMessage, SchemaNewBottle, SchemaReply, SchemaFeedback, SchemaMarkReadFeedback, InputNewBottleBase64, InputReplyBase64, InputFeedbackBase64, SchemaNewBottleBase64, SchemaReplyBase64, SchemaFeedbackBase64, InputLikeBottle, SchemaLikeBottle, InputEmailSubscribe, SchemaSubscribe} from "./types/BodyTypes";
import {base64ToString} from "../utils/String";
import {ErrorCode} from "../middlewares/ApiResponse";
import {InputValidationError} from "../types/Errors";

export default class GameHandler {
    private readonly userRegisterService: IUserRegisterService;
    private readonly writeMessageService: IWriteMessageService;
    private readonly randomMessageService: IRandomMessageService;
    private readonly replyService: IReplyService;
    private readonly feedbackService: IFeedbackService;
    private readonly bottleService: IBottleService;
    private readonly eventService: IEventService;
    private readonly inventoryService: IInventoryService;
    private readonly likeService: ILikeService;
    private readonly emailSubscribeService: IEmailSubscribeService;

    constructor(services: Services) {
        this.userRegisterService = services.userRegisterService;
        this.writeMessageService = services.writeMessageService;
        this.randomMessageService = services.randomMessageService;
        this.replyService = services.replyService;
        this.feedbackService = services.feedbackService;
        this.bottleService = services.bottleService;
        this.eventService = services.eventService;
        this.inventoryService = services.inventoryService;
        this.likeService = services.likeService;
        this.emailSubscribeService = services.emailSubscribeService;
    }

    register = async (req: Request, res: Response): Promise<void> => {
        const forwardedIp = req.headers['x-forwarded-for'];
        let ipAddress = req.ip;
        if (forwardedIp) {
            ipAddress = forwardedIp.toString().split(',')[0];
        }
        const inputR = SchemaValidate<InputRegister>(SchemaRegister, req.body);
        if (inputR.isErr()) {
            return res.sendApiError(inputR.error);
        }
        const registerResultR = await this.userRegisterService.registerUser(ipAddress, inputR.value.device);
        if (registerResultR.isErr()) {
            return res.sendApiError(registerResultR.error);
        }
        return res.sendSuccess(registerResultR.value);
    }

    login = async (req: Request, res: Response): Promise<void> => {
        if (req.user) {
            return res.sendSuccess(true);
        } else {
            return res.sendForbiddenError(ErrorCode.UNAUTHORIZED, 'Unauthorized access');
        }
    }

    writeMessage = async (req: Request, res: Response): Promise<void> => {
        const inputR = SchemaValidate<InputWriteMessage>(SchemaWriteMessage, req.body);
        if (inputR.isErr()) {
            return res.sendApiError(inputR.error);
        }
        const outputR = await this.writeMessageService.writeMessage(req.user!.uid, inputR.value.content);
        if (outputR.isErr()) {
            return res.sendApiError(outputR.error);
        }
        
        this.eventService.emit({
            type: 'bottle:floating',
            data: {},
            broadcast: true,
            excludeUsername: req.user!.username
        });
        
        return res.sendSuccess(true);
    }

    newBottle = async (req: Request, res: Response): Promise<void> => {
        const inputR = SchemaValidate<InputNewBottle>(SchemaNewBottle, req.body);
        if (inputR.isErr()) {
            return res.sendApiError(inputR.error);
        }
        const outputR = await this.writeMessageService.writeMessage(req.user!.uid, inputR.value.content, inputR.value.seal);
        if (outputR.isErr()) {
            return res.sendApiError(outputR.error);
        }
        
        this.eventService.emit({
            type: 'bottle:floating',
            data: {},
            broadcast: true,
            excludeUsername: req.user!.username
        });
        
        return res.sendSuccess(true);
    }

    tryGetRandomMessage = async (req: Request, res: Response): Promise<void> => {
        // no input needed
        const outputR = await this.randomMessageService.getRandomMessage(req.user!.uid);
        if (outputR.isErr()) {
            return res.sendApiError(outputR.error);
        }
        const message = outputR.value;
        if (!message) {
            // can be null if no message found
            return res.sendSuccess(null);
        }
        
        this.eventService.emit({
            type: 'bottle:picked',
            data: {},
            broadcast: true,
            excludeUsername: req.user!.username
        });
        
        return res.sendSuccess(message);
    }

    sendReply = async (req: Request, res: Response): Promise<void> => {
        const inputR = SchemaValidate<InputReply>(SchemaReply, req.body);
        if (inputR.isErr()) {
            return res.sendApiError(inputR.error);
        }

        const { messageId, content, replyCount, proofKey } = inputR.value;

        const replyR = await this.replyService.sendReply(
            req.user!.uid,
            messageId,
            content,
            replyCount,
            proofKey
        );

        if (replyR.isErr()) {
            return res.sendApiError(replyR.error);
        }

        this.eventService.emit({
            type: 'bottle:floating',
            data: {},
            broadcast: true,
            excludeUsername: req.user!.username
        });

        return res.sendSuccess(true);
    }

    createFeedback = async (req: Request, res: Response): Promise<void> => {
        const inputR = SchemaValidate<InputFeedback>(SchemaFeedback, req.body);
        if (inputR.isErr()) {
            return res.sendApiError(inputR.error);
        }

        const feedbackR = await this.feedbackService.sendFeedback(
            req.user!.uid,
            inputR.value.content
        );

        if (feedbackR.isErr()) {
            return res.sendApiError(feedbackR.error);
        }

        return res.sendSuccess(true);
    }

    getFeedbackHasReply = async (req: Request, res: Response): Promise<void> => {
        const feedbackR = await this.feedbackService.getFeedbackWithUnreadReplies(req.user!.uid);
        
        if (feedbackR.isErr()) {
            return res.sendApiError(feedbackR.error);
        }

        return res.sendSuccess(feedbackR.value);
    }

    getAllFeedback = async (req: Request, res: Response): Promise<void> => {
        const feedbackR = await this.feedbackService.getUserFeedbackWithReplies(req.user!.uid);
        
        if (feedbackR.isErr()) {
            return res.sendApiError(feedbackR.error);
        }

        return res.sendSuccess(feedbackR.value);
    }

    markFeedbackAsRead = async (req: Request, res: Response): Promise<void> => {
        const inputR = SchemaValidate<InputMarkReadFeedback>(SchemaMarkReadFeedback, req.body);
        if (inputR.isErr()) {
            return res.sendApiError(inputR.error);
        }

        const markReadR = await this.feedbackService.markFeedbackAsRead(
            req.user!.uid,
            inputR.value.feedbackId
        );

        if (markReadR.isErr()) {
            return res.sendApiError(markReadR.error);
        }

        return res.sendSuccess(true);
    }

    tryGetNextBottle = async (req: Request, res: Response): Promise<void> => {
        // no input needed
        const outputR = await this.bottleService.tryGetNextBottle(req.user!.uid);
        if (outputR.isErr()) {
            return res.sendApiError(outputR.error);
        }
        const message = outputR.value.message;
        if (!message) {
            // can be null if no message found
            return res.sendSuccess(null);
        }

        this.eventService.emit({
            type: 'bottle:picked',
            data: {},
            broadcast: true,
            excludeUsername: req.user!.username
        });

        return res.sendSuccess(message);
    }

    tryGetNextBottleWithRewards = async (req: Request, res: Response): Promise<void> => {
        // no input needed
        const outputR = await this.bottleService.tryGetNextBottle(req.user!.uid);
        if (outputR.isErr()) {
            return res.sendApiError(outputR.error);
        }

        const result = outputR.value;
        let gifts: Record<ItemTypes, number> | undefined = undefined;

        // Determine shell rewards based on null reason
        if (result.nullReason) {
            let shellReward = 0;
            switch (result.nullReason) {
                case 'random_chance':
                    // Award 1-2 shells randomly for the 5% random chance
                    shellReward = Math.floor(Math.random() * 2) + 1; // 1 or 2 shells
                    break;
                case 'message_deleted':
                case 'empty_pool':
                    // Award 1 shell for rate limit and empty pool
                    shellReward = 1;
                    break;
                case 'rate_limit':
                    // No reward for technical failures
                    shellReward = 0;
                    break;
                default:
                    shellReward = 0;
            }

            if (shellReward > 0) {
                const addItemR = await this.inventoryService.addItem(req.user!.uid, 'shell', shellReward);
                if (addItemR.isOk()) {
                    gifts = { shell: shellReward };
                }
                // If inventory update fails, continue without gifts but don't fail the request
            }
        }

        // Emit bottle picked event if we got a message
        if (result.message) {
            this.eventService.emit({
                type: 'bottle:picked',
                data: {},
                broadcast: true,
                excludeUsername: req.user!.username
            });
        }

        return res.sendSuccess({
            message: result.message,
            gifts: gifts
        });
    }

    bottleOpened = async (req: Request, res: Response): Promise<void> => {
        // no input needed
        const outputR = await this.bottleService.bottleOpened(req.user!.uid);
        if (outputR.isErr()) {
            return res.sendApiError(outputR.error);
        }
        return res.sendSuccess(true);
    }

    // Base64 encoded content methods
    newBottleBase64 = async (req: Request, res: Response): Promise<void> => {
        const inputR = SchemaValidate<InputNewBottleBase64>(SchemaNewBottleBase64, req.body);
        if (inputR.isErr()) {
            return res.sendApiError(inputR.error);
        }

        const decodedContent = base64ToString(inputR.value.content);

        const outputR = await this.writeMessageService.writeMessage(req.user!.uid, decodedContent, inputR.value.seal);
        if (outputR.isErr()) {
            return res.sendApiError(outputR.error);
        }
        
        this.eventService.emit({
            type: 'bottle:floating',
            data: {},
            broadcast: true,
            excludeUsername: req.user!.username
        });
        
        return res.sendSuccess(true);
    }

    sendReplyBase64 = async (req: Request, res: Response): Promise<void> => {
        const inputR = SchemaValidate<InputReplyBase64>(SchemaReplyBase64, req.body);
        if (inputR.isErr()) {
            return res.sendApiError(inputR.error);
        }

        const decodedContent = base64ToString(inputR.value.content);

        if (decodedContent === 'ad-test') {
            // Admin dùng để test client, sẽ không ghi nhận reply này
            return res.sendSuccess(true);
        }

        const { messageId, replyCount, proofKey } = inputR.value;

        const replyR = await this.replyService.sendReply(
            req.user!.uid,
            messageId,
            decodedContent,
            replyCount,
            proofKey
        );

        if (replyR.isErr()) {
            return res.sendApiError(replyR.error);
        }

        this.eventService.emit({
            type: 'bottle:floating',
            data: {},
            broadcast: true,
            excludeUsername: req.user!.username
        });

        return res.sendSuccess(true);
    }

    createFeedbackBase64 = async (req: Request, res: Response): Promise<void> => {
        const inputR = SchemaValidate<InputFeedbackBase64>(SchemaFeedbackBase64, req.body);
        if (inputR.isErr()) {
            return res.sendApiError(inputR.error);
        }

        const decodedContent = base64ToString(inputR.value.content);

        const feedbackR = await this.feedbackService.sendFeedback(
            req.user!.uid,
            decodedContent
        );

        if (feedbackR.isErr()) {
            return res.sendApiError(feedbackR.error);
        }

        return res.sendSuccess(true);
    }

    getUserInventory = async (req: Request, res: Response): Promise<void> => {
        const inventoryR = await this.inventoryService.getUserInventory(req.user!.uid);
        
        if (inventoryR.isErr()) {
            return res.sendApiError(inventoryR.error);
        }

        const items = inventoryR.value.items;
        return res.sendSuccess(items);
    }

    likeBottle = async (req: Request, res: Response): Promise<void> => {
        const inputR = SchemaValidate<InputLikeBottle>(SchemaLikeBottle, req.body);
        if (inputR.isErr()) {
            return res.sendApiError(inputR.error);
        }

        const likeR = await this.likeService.likeTargets(req.user!.uid, inputR.value);
        if (likeR.isErr()) {
            return res.sendApiError(likeR.error);
        }

        return res.sendSuccess(likeR.value);
    }

    subscribeToEmails = async (req: Request, res: Response): Promise<void> => {
        const inputR = SchemaValidate<InputEmailSubscribe>(SchemaSubscribe, req.body);
        if (inputR.isErr()) {
            return res.sendApiError(inputR.error);
        }

        const subscribeR = await this.emailSubscribeService.subscribe(
            req.user!.uid,
            inputR.value.email,
            inputR.value.language
        );

        if (subscribeR.isErr()) {
            return res.sendApiError(subscribeR.error);
        }

        return res.sendSuccess(true);
    }

    unsubscribeFromEmails = async (req: Request, res: Response): Promise<void> => {
        const unsubscribeR = await this.emailSubscribeService.unsubscribeByUid(req.user!.uid);

        if (unsubscribeR.isErr()) {
            return res.sendApiError(unsubscribeR.error);
        }

        return res.sendSuccess(true);
    }

    unsubscribeByToken = async (req: Request, res: Response): Promise<void> => {
        const token = req.query.token as string;

        if (!token) {
            return res.sendApiError(new InputValidationError('Token is required'));
        }

        const unsubscribeR = await this.emailSubscribeService.unsubscribeByToken(token);

        if (unsubscribeR.isErr()) {
            return res.sendApiError(unsubscribeR.error);
        }

        return res.sendSuccess({ message: 'Successfully unsubscribed from email notifications' });
    }
};
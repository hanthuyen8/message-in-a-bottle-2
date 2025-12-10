import {Request, Response} from "express";
import IAdminMessagesService from "../services/IAdminMessagesService";
import IFeedbackService from "../services/IFeedbackService";
import IEventService from "../services/IEventService";
import IReplyService from "../services/IReplyService";
import {InputValidationError} from "../types/Errors";
import {
    InputClassifyMessage,
    InputDeleteMessage,
    InputDeleteReply,
    SchemaClassifyMessage,
    SchemaDeleteMessage,
    SchemaDeleteReply,
    SchemaValidate,
    InputAdminReplyBase64,
    InputAdminFeedbackReplyBase64,
    InputUpdateMessageContentBase64,
    InputUpdateReplyContentBase64,
    SchemaAdminReplyBase64,
    SchemaAdminFeedbackReplyBase64,
    SchemaUpdateMessageContentBase64,
    SchemaUpdateReplyContentBase64
} from "./types/BodyTypes";
import {base64ToString} from "../utils/String";

export default class AdminHandler {
    constructor(
        private readonly adminMessagesService: IAdminMessagesService,
        private readonly feedbackService: IFeedbackService,
        private readonly eventService: IEventService,
        private readonly replyService: IReplyService
    ) {
    }

    getMessages = async (req: Request, res: Response): Promise<void> => {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 20;

        // Validate pagination parameters
        if (page < 1 || limit < 1 || limit > 100) {
            return res.sendApiError(new InputValidationError(`Page must be >= 1, limit must be between 1 and 100`));
        }

        const messagesR = await this.adminMessagesService.getMessages(page, limit);

        if (messagesR.isErr()) {
            return res.sendApiError(messagesR.error);
        }

        return res.sendSuccess(messagesR.value);
    };

    getAllReplies = async (req: Request, res: Response): Promise<void> => {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 20;

        // Validate pagination parameters
        if (page < 1 || limit < 1 || limit > 100) {
            return res.sendApiError(new InputValidationError(`Page must be >= 1, limit must be between 1 and 100`));
        }

        const repliesR = await this.adminMessagesService.getAllReplies(page, limit);

        if (repliesR.isErr()) {
            return res.sendApiError(repliesR.error);
        }

        return res.sendSuccess(repliesR.value);
    };

    classifyMessage = async (req: Request, res: Response): Promise<void> => {
        const inputR = SchemaValidate<InputClassifyMessage>(SchemaClassifyMessage, req.body);
        if (inputR.isErr()) {
            return res.sendApiError(inputR.error);
        }

        const result = await this.adminMessagesService.classifyMessage(inputR.value.id, inputR.value.tag);

        if (result.isErr()) {
            return res.sendApiError(result.error);
        }

        return res.sendSuccess({ message: `Message classified as ${inputR.value.tag}` });
    };

    deleteMessage = async (req: Request, res: Response): Promise<void> => {
        const inputR = SchemaValidate<InputDeleteMessage>(SchemaDeleteMessage, req.body);
        if (inputR.isErr()) {
            return res.sendApiError(inputR.error);
        }

        const result = await this.adminMessagesService.deleteMessage(inputR.value.id);

        if (result.isErr()) {
            return res.sendApiError(result.error);
        }

        return res.sendSuccess({ message: 'Message deleted successfully' });
    };

    updateMessageContent = async (req: Request, res: Response): Promise<void> => {
        const inputR = SchemaValidate<InputUpdateMessageContentBase64>(SchemaUpdateMessageContentBase64, req.body);
        if (inputR.isErr()) {
            return res.sendApiError(inputR.error);
        }

        const decodedContent = base64ToString(inputR.value.content);

        const result = await this.adminMessagesService.updateMessageContent(inputR.value.id, decodedContent);

        if (result.isErr()) {
            return res.sendApiError(result.error);
        }

        return res.sendSuccess({ message: 'Message content updated successfully' });
    };

    getStatistics = async (req: Request, res: Response): Promise<void> => {
        const result = await this.adminMessagesService.getStatistics();

        if (result.isErr()) {
            return res.sendApiError(result.error);
        }

        return res.sendSuccess(result.value);
    };

    getRepliesForMessage = async (req: Request, res: Response): Promise<void> => {
        const messageId = parseInt(req.params.id);
        
        if (!messageId || messageId < 1) {
            return res.sendApiError(new InputValidationError('Invalid message ID'));
        }

        const result = await this.adminMessagesService.getRepliesForMessage(messageId);

        if (result.isErr()) {
            return res.sendApiError(result.error);
        }

        return res.sendSuccess(result.value);
    };

    updateReplyContent = async (req: Request, res: Response): Promise<void> => {
        const inputR = SchemaValidate<InputUpdateReplyContentBase64>(SchemaUpdateReplyContentBase64, req.body);
        if (inputR.isErr()) {
            return res.sendApiError(inputR.error);
        }

        const decodedContent = base64ToString(inputR.value.content);

        const result = await this.adminMessagesService.updateReplyContent(inputR.value.id, decodedContent);

        if (result.isErr()) {
            return res.sendApiError(result.error);
        }

        return res.sendSuccess({ message: 'Reply content updated successfully' });
    };

    deleteReply = async (req: Request, res: Response): Promise<void> => {
        const inputR = SchemaValidate<InputDeleteReply>(SchemaDeleteReply, req.body);
        if (inputR.isErr()) {
            return res.sendApiError(inputR.error);
        }

        const result = await this.adminMessagesService.deleteReply(inputR.value.id);

        if (result.isErr()) {
            return res.sendApiError(result.error);
        }

        return res.sendSuccess({ message: 'Reply deleted successfully' });
    };

    getFeedback = async (req: Request, res: Response): Promise<void> => {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 20;

        // Validate pagination parameters
        if (page < 1 || limit < 1 || limit > 100) {
            return res.sendApiError(new InputValidationError(`Page must be >= 1, limit must be between 1 and 100`));
        }

        const feedbackR = await this.feedbackService.getFeedback(page, limit);

        if (feedbackR.isErr()) {
            return res.sendApiError(feedbackR.error);
        }

        return res.sendSuccess(feedbackR.value);
    };

    getMessageById = async (req: Request, res: Response): Promise<void> => {
        const messageId = parseInt(req.params.id);
        
        if (!messageId || messageId < 1) {
            return res.sendApiError(new InputValidationError('Invalid message ID'));
        }

        const result = await this.adminMessagesService.getMessageById(messageId);

        if (result.isErr()) {
            return res.sendApiError(result.error);
        }

        return res.sendSuccess(result.value);
    };

    replyToMessage = async (req: Request, res: Response): Promise<void> => {
        const messageId = parseInt(req.params.id);
        
        if (!messageId || messageId < 1) {
            return res.sendApiError(new InputValidationError('Invalid message ID'));
        }

        const inputR = SchemaValidate<InputAdminReplyBase64>(SchemaAdminReplyBase64, req.body);
        if (inputR.isErr()) {
            return res.sendApiError(inputR.error);
        }

        const decodedContent = base64ToString(inputR.value.content);

        const replyR = await this.replyService.sendAdminReply(
            messageId,
            decodedContent
        );

        if (replyR.isErr()) {
            return res.sendApiError(replyR.error);
        }

        this.eventService.emit({
            type: 'bottle:floating',
            data: {},
            broadcast: true
        });

        return res.sendSuccess(replyR.value);
    };

    replyToFeedback = async (req: Request, res: Response): Promise<void> => {
        const feedbackId = parseInt(req.params.id);
        
        if (!feedbackId || feedbackId < 1) {
            return res.sendApiError(new InputValidationError('Invalid feedback ID'));
        }

        const inputR = SchemaValidate<InputAdminFeedbackReplyBase64>(SchemaAdminFeedbackReplyBase64, req.body);
        if (inputR.isErr()) {
            return res.sendApiError(inputR.error);
        }

        const decodedContent = base64ToString(inputR.value.content);

        const replyR = await this.feedbackService.replyToFeedback(
            feedbackId,
            decodedContent
        );

        if (replyR.isErr()) {
            return res.sendApiError(replyR.error);
        }

        // Emit feedback reply event so user gets real-time notification
        this.eventService.emit({
            type: 'mailbox:new',
            data: {},
            username: replyR.value.username,
            broadcast: false,
        });

        return res.sendSuccess({ message: 'Feedback reply sent successfully' });
    };

    getOnlineUsersCount = async (_req: Request, res: Response): Promise<void> => {
        const stats = this.eventService.getOnlineUsersCount();
        return res.sendSuccess(stats);
    };
}
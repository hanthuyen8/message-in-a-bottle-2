import joi, {ObjectSchema} from 'joi';
import {InputValidationError} from "../../types/Errors";
import {err, ok} from "neverthrow";
import {MAX_MESSAGE_LENGTH, MIN_MESSAGE_LENGTH} from "../../utils/Constants";

export type InputRegister = {
    device: string;
};

export const SchemaRegister = joi.object({
    device: joi.string().max(50).required(),
});

export const SchemaRename = joi.object({
    nickname: joi.string().max(50).required(),
});

export type InputWriteMessage = {
    username: string;
    content: string;
};

export type InputNewBottle = {
    content: string;
    seal: 'normal' | 'steel';
};

export const SchemaWriteMessage = joi.object({
    content: joi.string().min(MIN_MESSAGE_LENGTH).max(MAX_MESSAGE_LENGTH).required(),
});

export const SchemaNewBottle = joi.object({
    content: joi.string().min(MIN_MESSAGE_LENGTH).max(MAX_MESSAGE_LENGTH).required(),
    seal: joi.string().valid('normal', 'steel').required(),
});

export const SchemaSubscribe = joi.object({
    email: joi.string().email().required(),
    language: joi.string().valid('en', 'vi').default('en')
});

export type InputEmailSubscribe = {
    email: string;
    language: string;
};

export type InputClassifyMessage = {
    id: number;
    tag: string;
};

export const SchemaClassifyMessage = joi.object({
    id: joi.number().integer().positive().required(),
    tag: joi.string().max(100).required(),
});

export type InputLikeBottle = {
    message?: {
        messageId: number;
        shell: number;
    };
    replies?: {
        replyId: number;
        shell: number;
    }[];
};

export const SchemaLikeBottle = joi.object({
    message: joi.object({
        messageId: joi.number().integer().positive().required(),
        shell: joi.number().integer().min(1).max(1000).required()
    }).optional(),
    replies: joi.array().items(
        joi.object({
            replyId: joi.number().integer().positive().required(),
            shell: joi.number().integer().min(1).max(1000).required()
        })
    ).optional()
}).or('message', 'replies');

export type InputUpdateMessageContent = {
    id: number;
    content: string;
};

export const SchemaUpdateMessageContent = joi.object({
    id: joi.number().integer().positive().required(),
    content: joi.string().min(MIN_MESSAGE_LENGTH).max(MAX_MESSAGE_LENGTH).required(),
});

export type InputDeleteMessage = {
    id: number;
};

export const SchemaDeleteMessage = joi.object({
    id: joi.number().integer().positive().required(),
});

export type InputReply = {
    messageId: number;
    content: string;
    replyCount: number;
    proofKey: string;
};

export const SchemaReply = joi.object({
    messageId: joi.number().integer().positive().required(),
    content: joi.string().min(MIN_MESSAGE_LENGTH).max(MAX_MESSAGE_LENGTH).required(),
    replyCount: joi.number().integer().min(0).max(20).required(), // Sanity check
    proofKey: joi.string().min(16).max(64).required(), // HMAC hex string
});

export type InputUpdateReplyContent = {
    id: number;
    content: string;
};

export const SchemaUpdateReplyContent = joi.object({
    id: joi.number().integer().positive().required(),
    content: joi.string().min(MIN_MESSAGE_LENGTH).max(MAX_MESSAGE_LENGTH).required(),
});

export type InputDeleteReply = {
    id: number;
};

export const SchemaDeleteReply = joi.object({
    id: joi.number().integer().positive().required(),
});

export type InputAdminReply = {
    content: string;
};

export const SchemaAdminReply = joi.object({
    content: joi.string().min(MIN_MESSAGE_LENGTH).max(MAX_MESSAGE_LENGTH).required(),
});

export type InputFeedback = {
    content: string;
};

export const SchemaFeedback = joi.object({
    content: joi.string().min(1).max(2000).required(),
});

// Base64 encoded versions
export type InputNewBottleBase64 = {
    content: string; // base64 encoded
    seal: 'normal' | 'steel';
};

export const SchemaNewBottleBase64 = joi.object({
    content: joi.string().base64().required(),
    seal: joi.string().valid('normal', 'steel').required(),
});

export type InputReplyBase64 = {
    messageId: number;
    content: string; // base64 encoded
    replyCount: number;
    proofKey: string;
};

export const SchemaReplyBase64 = joi.object({
    messageId: joi.number().integer().positive().required(),
    content: joi.string().base64().required(),
    replyCount: joi.number().integer().min(0).max(20).required(),
    proofKey: joi.string().min(16).max(64).required(),
});

export type InputFeedbackBase64 = {
    content: string; // base64 encoded
};

export const SchemaFeedbackBase64 = joi.object({
    content: joi.string().base64().required(),
});

export type InputAdminReplyBase64 = {
    content: string; // base64 encoded
};

export const SchemaAdminReplyBase64 = joi.object({
    content: joi.string().base64().required(),
});

export type InputAdminFeedbackReplyBase64 = {
    content: string; // base64 encoded
};

export const SchemaAdminFeedbackReplyBase64 = joi.object({
    content: joi.string().base64().required(),
});

export type InputUpdateMessageContentBase64 = {
    id: number;
    content: string; // base64 encoded
};

export const SchemaUpdateMessageContentBase64 = joi.object({
    id: joi.number().integer().positive().required(),
    content: joi.string().base64().required(),
});

export type InputUpdateReplyContentBase64 = {
    id: number;
    content: string; // base64 encoded
};

export const SchemaUpdateReplyContentBase64 = joi.object({
    id: joi.number().integer().positive().required(),
    content: joi.string().base64().required(),
});

export type InputMarkReadFeedback = {
    feedbackId: number;
};

export const SchemaMarkReadFeedback = joi.object({
    feedbackId: joi.number().integer().min(1).required(),
});

export type InputAdminFeedbackReply = {
    content: string;
};

export const SchemaAdminFeedbackReply = joi.object({
    content: joi.string().min(MIN_MESSAGE_LENGTH).max(MAX_MESSAGE_LENGTH).required(),
});

export function SchemaValidate<T>(schema: ObjectSchema<any>, body: any) {
    try {
        const result = schema.validate(body);
        if (result.error) {
            return err(new InputValidationError(result.error.message));
        }
        return ok(result.value as T);
    } catch (e) {
        return err(new InputValidationError(e.message));
    }
}
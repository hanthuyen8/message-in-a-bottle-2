import { Result } from 'neverthrow';
import { ApiError } from '../types/Errors';

export interface LikeTarget {
    message?: {
        messageId: number;
        shell: number;
    };
    replies?: {
        replyId: number;
        shell: number;
    }[];
}

export interface LikeResult {
    message?: {
        messageId: number;
        shellsSpent: number;
        newLikeCount: number;
    };
    replies?: {
        replyId: number;
        shellsSpent: number;
        newLikeCount: number;
    }[];
    totalShellsSpent: number;
}

export default interface ILikeService {
    likeTargets(uid: number, targets: LikeTarget): Promise<Result<LikeResult, ApiError>>;
    destroy(): void;
}
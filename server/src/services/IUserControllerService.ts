import { Result } from 'neverthrow';
import { User } from '../models/User';
import { ApiError } from '../types/Errors';

/**
 * Service for managing and retrieving User instances with caching.
 */
export default interface IUserControllerService {
    /**
     * Get user by username (for external API requests)
     * Triggers user_login() which updates last_login_at and logs access
     */
    getUserByUsername(username: string): Promise<Result<User, ApiError>>;

    /**
     * Get user by uid (for internal API usage)
     */
    getCachedUserByUid(uid: number): Promise<Result<User, ApiError>>;

    /**
     * Clean up resources (timers, cache, etc.)
     */
    destroy(): void;
}
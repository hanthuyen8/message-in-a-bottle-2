/**
 * Centralized Redis key definitions
 * 
 * This file contains all Redis key patterns used throughout the application
 * to prevent key conflicts and ensure consistent naming conventions.
 */

const PREFIX = 'miab';

const RedisKeys = {
    RATE_LIMIT: {
        REGISTRATION: `${PREFIX}:rate_limit:register`
    },
    FEEDBACK: {
        USERS_HASH: `${PREFIX}:feedback:users`,
        ADMIN_HASH: `${PREFIX}:feedback:admin`,
        ADMIN_PATTERN: `${PREFIX}:feedback:admin`,
    },
    MESSAGE_POOL: `${PREFIX}:message_pool`,
    BOTTLE_PENDING: `${PREFIX}:bottle:pending`,
    INVENTORY: `${PREFIX}:inventory`,
    EMAIL_SUBSCRIPTION: `${PREFIX}:email_subscription`,
    USER_INFO: {
        BY_NAME: `${PREFIX}:user:username`,
        BY_UID: `${PREFIX}:user:uid`,
    }
};

// export class RedisKeys {
//     static readonly RATE_LIMIT = {
//         REGISTRATION: `${PREFIX}:rate_limit:register`,
//     } as const;
//
//     static readonly FEEDBACK = {
//         USERS_HASH: `${PREFIX}:feedback:users`,
//         ADMIN_HASH: `${PREFIX}:feedback:admin`,
//         ADMIN_PATTERN: `${PREFIX}:feedback:admin`,
//     } as const;
//
//     static MESSAGE_POOL = `${PREFIX}:message_pool` as const;
//     static readonly BOTTLE_PENDING = `${PREFIX}:bottle:pending` as const;
//
//     static readonly INVENTORY = `${PREFIX}:inventory` as const;
//
//     static readonly EMAIL_SUBSCRIPTION = `${PREFIX}:email_subscription` as const;
//
// }

export default RedisKeys;
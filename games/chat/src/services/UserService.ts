import {IRedisDataOperations} from "../interfaces/IRedisDataOperations";
import {RedisKeys} from "../config/RedisKeys";
import {User} from "../core/ChatTypes";

export class UserService {
    constructor(
        private readonly redis: IRedisDataOperations,
    ) {
    }

    async getUserInfoByUserName(username: string): Promise<User | undefined> {
        try {
            const json = await this.redis.hashGet(RedisKeys.UserInfo.ByName, username);
            if (!json) return undefined;
            const user: User = JSON.parse(json);
            if (!user || !user.uid) return undefined;
            return user;
        } catch {
            return undefined;
        }
    }
}
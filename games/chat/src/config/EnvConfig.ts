import 'dotenv/config'
import {bool, cleanEnv, num, port, str, url} from "envalid";

const env = cleanEnv(process.env, {
    IS_CLOUD: bool({default: false}),
    IS_PROD: bool({default: false}),
    PORT: port({default: 8333}),

    ALLOWED_DOMAINS: str(),

    LOG_NAME: str({default: undefined}),
    LOG_REMOTE_HOST: str({default: undefined}),

    REDIS_CONNECTION_STRING: url(),
    POSTGRES_CONNECTION_STRING: url(),
    
    SECRET: str({desc: '64 hex characters for HMAC signing'}),
    ADMIN_PASSWORD: str({desc: '16 character password for admin endpoints'}),
    XOR_STRING_KEY: str({desc: 'String key for email encryption (minimum 32 bytes)'}),
});

const envConfig = {
    isProduction: env.IS_PROD,
    isCloud: env.IS_CLOUD,
    port: env.PORT,

    allowedDomains: env.ALLOWED_DOMAINS.split(',').map(domain => domain.trim()),

    logName: env.LOG_NAME,
    logRemoteHost: env.LOG_REMOTE_HOST,

    postgresConnectionString: env.POSTGRES_CONNECTION_STRING,
    redisConnectionString: env.REDIS_CONNECTION_STRING,
    
    secret: env.SECRET,
    adminPassword: env.ADMIN_PASSWORD,
    xorStringKey: env.XOR_STRING_KEY,
};

export default envConfig;
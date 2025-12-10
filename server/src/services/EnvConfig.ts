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
    XOR_KEY: num({desc: 'XOR key for message content encryption'}),
    XOR_STRING_KEY: str({desc: 'String key for email encryption (minimum 32 bytes)'}),
    RESEND_API_TOKEN: str({desc: 'Resend API token for sending emails'}),

    IP_WHITE_LIST: str({default: '127.0.0.1'})
});

const envConfig = {
    isProduction: env.IS_PROD,
    isCloud: env.IS_CLOUD,
    port: env.PORT,

    allowedDomains: env.ALLOWED_DOMAINS.split(',').map(domain => domain.trim()).filter(e => e != ''),

    logName: env.LOG_NAME,
    logRemoteHost: env.LOG_REMOTE_HOST,

    postgresConnectionString: env.POSTGRES_CONNECTION_STRING,
    redisConnectionString: env.REDIS_CONNECTION_STRING,
    
    secret: env.SECRET,
    adminPassword: env.ADMIN_PASSWORD,
    xorKey: env.XOR_KEY,
    xorStringKey: env.XOR_STRING_KEY,
    resendApiToken: env.RESEND_API_TOKEN,

    ipWhiteList: env.IP_WHITE_LIST.split(',').map(e => e.trim()).filter(e => e != ''),
};

export default envConfig;
CREATE TABLE user_account (
    uid         SERIAL PRIMARY KEY,
    username    VARCHAR(36) NOT NULL UNIQUE,
    nick_name   VARCHAR(50),
    email       VARCHAR(255),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ip_address  VARCHAR(45),
    device_info VARCHAR(50),
    client_secret     VARCHAR(64) NOT NULL
);

CREATE INDEX idx_user_account_uuid ON user_account (username);

CREATE TYPE seal_type AS ENUM ('normal', 'steel');

CREATE TABLE user_message (
    id         SERIAL PRIMARY KEY,
    uid        INTEGER NOT NULL REFERENCES user_account (uid) ON DELETE CASCADE,
    content    TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    rand_value FLOAT NOT NULL DEFAULT RANDOM(),
    tags       VARCHAR(50)[],
    seal       seal_type
);

CREATE INDEX idx_user_message_uid ON user_message (uid);
CREATE INDEX idx_user_message_rand_value ON user_message (rand_value);

CREATE TABLE user_message_reply (
    id          SERIAL PRIMARY KEY,
    uid         INTEGER NOT NULL REFERENCES user_account (uid) ON DELETE CASCADE,
    message_id  INTEGER NOT NULL REFERENCES user_message (id) ON DELETE CASCADE,
    content     TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    score       INTEGER DEFAULT 0
);

CREATE INDEX idx_user_message_reply_message_id ON user_message_reply (message_id);
CREATE INDEX idx_user_message_reply_uid ON user_message_reply (uid);
CREATE INDEX idx_user_message_reply_created_at ON user_message_reply (created_at DESC);

CREATE TABLE daily_quote (
    id     SERIAL PRIMARY KEY,
    quote  TEXT NOT NULL,
    author VARCHAR(100) NOT NULL DEFAULT 'Unknown',
    tags   VARCHAR(50)[]
);

CREATE INDEX idx_daily_quote_tags ON daily_quote (tags);

CREATE TABLE user_bloom_filters (
    user_id INTEGER PRIMARY KEY REFERENCES user_account (uid) ON DELETE CASCADE,
    bloom_data BYTEA,
    message_count INTEGER DEFAULT 0,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_user_bloom_filters_user_id ON user_bloom_filters (user_id);

CREATE TABLE user_feedback (
    id          SERIAL PRIMARY KEY,
    uid         INTEGER NOT NULL REFERENCES user_account (uid) ON DELETE CASCADE,
    message     TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reply       TEXT,
    reply_at    TIMESTAMPTZ,
    read_at     TIMESTAMPTZ
);

CREATE INDEX idx_user_feedback_uid ON user_feedback (uid);
CREATE INDEX idx_user_feedback_created_at ON user_feedback (created_at DESC);

CREATE TABLE user_inventory (
    uid         INTEGER NOT NULL REFERENCES user_account (uid) ON DELETE CASCADE,
    item_type   VARCHAR(50) NOT NULL,
    quantity    INTEGER NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (uid, item_type)
);

CREATE INDEX idx_user_inventory_uid ON user_inventory (uid);
CREATE INDEX idx_user_inventory_updated_at ON user_inventory (updated_at DESC);

CREATE TABLE user_email_subscribe (
    uid INTEGER PRIMARY KEY REFERENCES user_account (uid) ON DELETE CASCADE,
    unsubscribe_token UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    active BOOLEAN DEFAULT TRUE,
    language VARCHAR(10) DEFAULT 'en',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_user_email_subscribe_token ON user_email_subscribe (unsubscribe_token);
CREATE INDEX idx_user_email_subscribe_created_at ON user_email_subscribe (created_at DESC);
-- Migration: Add email subscription system
-- This migration adds email field to user_account and creates user_email_subscribe table

-- Add email column to user_account table (nullable, encrypted)
ALTER TABLE user_account
ADD COLUMN email VARCHAR(255);

-- Create user_email_subscribe table
CREATE TABLE user_email_subscribe (
    uid INTEGER PRIMARY KEY REFERENCES user_account (uid) ON DELETE CASCADE,
    unsubscribe_token UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    active BOOLEAN DEFAULT TRUE,
    language VARCHAR(10) DEFAULT 'en',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Add indexes for performance
CREATE INDEX idx_user_email_subscribe_token ON user_email_subscribe (unsubscribe_token);
CREATE INDEX idx_user_email_subscribe_created_at ON user_email_subscribe (created_at DESC);
CREATE INDEX idx_user_email_subscribe_active ON user_email_subscribe (active) WHERE active = TRUE;

-- Add constraint for language validation
-- ALTER TABLE user_email_subscribe ADD CONSTRAINT chk_language CHECK (language IN ('en', 'vi'));

-- Add comment for email field clarification
COMMENT ON TABLE user_email_subscribe IS 'Email subscription preferences and unsubscribe tokens';
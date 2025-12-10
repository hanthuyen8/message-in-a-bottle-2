-- Migration: Add likes system
-- This migration adds like functionality to messages and replies

-- Add likes column to user_message table
ALTER TABLE user_message 
ADD COLUMN likes INTEGER NOT NULL DEFAULT 0;

-- Add likes column to user_message_reply table  
ALTER TABLE user_message_reply
ADD COLUMN likes INTEGER NOT NULL DEFAULT 0;

-- Create user_like_history table for logging likes
CREATE TABLE user_like_history (
    id SERIAL PRIMARY KEY,
    uid INTEGER NOT NULL REFERENCES user_account (uid) ON DELETE CASCADE,
    target_type VARCHAR(10) NOT NULL CHECK (target_type IN ('message', 'reply')),
    target_id INTEGER NOT NULL,
    shells_spent INTEGER NOT NULL CHECK (shells_spent > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Add indexes for performance
CREATE INDEX idx_user_like_history_uid_created ON user_like_history (uid, created_at DESC);
CREATE INDEX idx_user_like_history_target ON user_like_history (target_type, target_id);
CREATE INDEX idx_user_message_likes ON user_message (likes DESC);
CREATE INDEX idx_user_message_reply_likes ON user_message_reply (likes DESC);

-- Add constraints to prevent negative likes
ALTER TABLE user_message ADD CONSTRAINT chk_user_message_likes_positive CHECK (likes >= 0);
ALTER TABLE user_message_reply ADD CONSTRAINT chk_user_message_reply_likes_positive CHECK (likes >= 0);
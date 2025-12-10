-- Migration script to add feedback reply columns to existing user_feedback table
-- Run this on existing databases to add the new columns

ALTER TABLE user_feedback 
ADD COLUMN reply TEXT,
ADD COLUMN reply_at TIMESTAMPTZ,
ADD COLUMN read_at TIMESTAMPTZ;

-- Add an index for querying unread replies
CREATE INDEX idx_user_feedback_unread_replies ON user_feedback (uid) WHERE reply IS NOT NULL AND read_at IS NULL;
-- Migration: Add seal column to user_message table
-- Run this script to add the seal functionality to existing database

-- Create the seal_type enum if it doesn't exist
DO $$ BEGIN
    CREATE TYPE seal_type AS ENUM ('normal', 'steel');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Add the seal column to user_message table
ALTER TABLE user_message 
ADD COLUMN IF NOT EXISTS seal seal_type;

-- Set default value for existing records (they should be treated as 'normal')
UPDATE user_message 
SET seal = 'normal' 
WHERE seal IS NULL;
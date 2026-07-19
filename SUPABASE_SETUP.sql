-- CampSec Supabase Database Setup Script
-- Run this in your Supabase SQL Editor to initialize all required tables and indexes.

-- 1. Campaign Tags (Management for outreach sets)
CREATE TABLE IF NOT EXISTS campaign_tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT UNIQUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Seed default tags
INSERT INTO campaign_tags (name) 
VALUES 
    ('Product'), 
    ('Newsletter'), 
    ('Lifecycle'), 
    ('Win-back'), 
    ('Metric Campaign')
ON CONFLICT (name) DO NOTHING;

-- 2. SMTP Settings (Profiles)
CREATE TABLE IF NOT EXISTS smtp_settings (
    id TEXT PRIMARY KEY, -- usually 'primary' or 'profile-timestamp'
    gmail_address TEXT NOT NULL,
    app_password TEXT,
    sender_name TEXT,
    sender_avatar TEXT,
    host TEXT DEFAULT 'smtp.gmail.com',
    port INTEGER DEFAULT 587,
    is_verified BOOLEAN DEFAULT false,
    last_verified TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Email Templates
CREATE TABLE IF NOT EXISTS templates (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    subject TEXT,
    body TEXT,
    last_used TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Campaigns (Records of outreach)
CREATE TABLE IF NOT EXISTS campaigns (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    subject TEXT,
    status TEXT DEFAULT 'draft',
    recipients TEXT[] DEFAULT '{}',
    tag TEXT REFERENCES campaign_tags(name) ON UPDATE CASCADE ON DELETE SET NULL,
    open_rate INTEGER DEFAULT 0,
    click_rate INTEGER DEFAULT 0,
    sent_count INTEGER DEFAULT 0,
    total_recipients INTEGER DEFAULT 0,
    template_id TEXT,
    "scheduledAt" TIMESTAMPTZ,
    timestamp TIMESTAMPTZ DEFAULT now()
);

-- 5. Send Logs (Telemetry & Audit)
CREATE TABLE IF NOT EXISTS logs (
    id TEXT PRIMARY KEY,
    recipient TEXT,
    subject TEXT,
    campaign_name TEXT,
    status TEXT,
    error TEXT,
    timestamp TIMESTAMPTZ DEFAULT now(),
    sender TEXT
);

-- 5b. Validation Logs (Email status verification history)
CREATE TABLE IF NOT EXISTS validation_logs (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    "isValid" BOOLEAN DEFAULT false,
    "mxRecords" JSONB,
    error TEXT,
    details TEXT,
    timestamp TIMESTAMPTZ DEFAULT now(),
    user_email TEXT
);

-- 5c. Notifications (System alerts and company replies history)
CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'info', -- 'info', 'reply', 'success', 'alert'
    "isRead" BOOLEAN DEFAULT false,
    "recipientEmail" TEXT,
    timestamp TIMESTAMPTZ DEFAULT now()
);

-- 6. Authentication Tokens
CREATE TABLE IF NOT EXISTS auth_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL,
    token TEXT NOT NULL,
    "isUsed" BOOLEAN DEFAULT false,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 7. User Sessions
CREATE TABLE IF NOT EXISTS sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 7b. User-specific API Credentials
CREATE TABLE IF NOT EXISTS user_api_keys (
    email TEXT PRIMARY KEY,
    mailboxlayer_key TEXT,
    emailawesome_key TEXT,
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- INDEXES for performance
CREATE INDEX IF NOT EXISTS idx_campaigns_tag ON campaigns(tag);
CREATE INDEX IF NOT EXISTS idx_logs_timestamp ON logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_auth_tokens_email ON auth_tokens(email);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions("expiresAt");

-- 8. MAINTENANCE & RESET SNIPPETS (Run these manually if needed)
/*
-- [SOFT RESET] Reset campaign tags to factory defaults
TRUNCATE TABLE campaign_tags CASCADE;
INSERT INTO campaign_tags (name) VALUES ('Product'), ('Newsletter'), ('Lifecycle'), ('Win-back'), ('Metric Campaign');

-- [HARD WIPE] Clear ALL historical data (Campaigns, Logs, Tags)
TRUNCATE TABLE logs CASCADE;
TRUNCATE TABLE campaigns CASCADE;
TRUNCATE TABLE campaign_tags CASCADE;

-- [FULL SYSTEM RESET] Clear everything including SMTP and sessions (Requires login again)
TRUNCATE TABLE sessions CASCADE;
TRUNCATE TABLE auth_tokens CASCADE;
TRUNCATE TABLE smtp_settings CASCADE;
*/

-- Index for performance optimization on validation logs
CREATE INDEX IF NOT EXISTS idx_validation_logs_timestamp ON validation_logs(timestamp DESC);

-- Index for performance optimization on notifications
CREATE INDEX IF NOT EXISTS idx_notifications_timestamp ON notifications(timestamp DESC);

-- Enable RLS (Optional - recommended for production)
-- ALTER TABLE campaign_tags ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE smtp_settings ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE templates ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE logs ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE auth_tokens ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE validation_logs ENABLE ROW LEVEL SECURITY;

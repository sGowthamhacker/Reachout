-- ============================================================================
-- CampSec Dedicated Tables for Added Users (Zero Overlap With Admin Tables)
-- ============================================================================
-- Creates completely separate Supabase tables (user_*) for every Added User
-- added under Settings -> Authorized Login Emails -> Added Users.
--
-- Admin's existing tables (smtp_settings, templates, campaigns, campaign_tags,
-- logs, validation_logs, api_usage, notifications) remain 100% untouched
-- and strictly for Admin use — never mixed or collapsed with added users.
-- ============================================================================

-- 1. Added User Workspaces Registry
CREATE TABLE IF NOT EXISTS public.user_workspaces (
    user_email TEXT PRIMARY KEY,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Added Users SMTP Settings (Separate from Admin smtp_settings)
CREATE TABLE IF NOT EXISTS public.user_smtp_settings (
    id TEXT PRIMARY KEY,
    user_email TEXT NOT NULL,
    "gmailAddress" TEXT NOT NULL,
    "appPassword" TEXT,
    "senderName" TEXT,
    "senderAvatar" TEXT,
    host TEXT DEFAULT 'smtp.gmail.com',
    port INTEGER DEFAULT 587,
    "isVerified" BOOLEAN DEFAULT false,
    "lastVerified" TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Added Users Email Templates (Separate from Admin templates)
CREATE TABLE IF NOT EXISTS public.user_templates (
    id TEXT PRIMARY KEY,
    user_email TEXT NOT NULL,
    name TEXT NOT NULL,
    subject TEXT,
    body TEXT,
    category TEXT,
    "createdAt" TIMESTAMPTZ DEFAULT now()
);

-- 4. Added Users Campaigns (Separate from Admin campaigns)
CREATE TABLE IF NOT EXISTS public.user_campaigns (
    id TEXT PRIMARY KEY,
    user_email TEXT NOT NULL,
    name TEXT NOT NULL,
    subject TEXT,
    body TEXT,
    "templateId" TEXT,
    status TEXT DEFAULT 'draft',
    recipients TEXT[] DEFAULT '{}',
    tag TEXT,
    "openRate" INTEGER DEFAULT 0,
    "clickRate" INTEGER DEFAULT 0,
    "sentCount" INTEGER DEFAULT 0,
    "totalRecipients" INTEGER DEFAULT 0,
    timestamp TIMESTAMPTZ DEFAULT now(),
    "scheduledAt" TIMESTAMPTZ
);

-- 5. Added Users Campaign Tags / Outreach Sets (Separate from Admin campaign_tags)
CREATE TABLE IF NOT EXISTS public.user_campaign_tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_email TEXT NOT NULL,
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE (user_email, name)
);

-- 6. Added Users Send & Audit Logs (Separate from Admin logs)
CREATE TABLE IF NOT EXISTS public.user_logs (
    id TEXT PRIMARY KEY,
    user_email TEXT NOT NULL,
    recipient TEXT,
    subject TEXT,
    "campaignName" TEXT,
    status TEXT,
    timestamp TIMESTAMPTZ DEFAULT now(),
    error TEXT,
    launch_id TEXT,
    "campaignId" TEXT,
    sender TEXT
);

-- 7. Added Users Validation Logs (Separate from Admin validation_logs)
CREATE TABLE IF NOT EXISTS public.user_validation_logs (
    id TEXT PRIMARY KEY,
    user_email TEXT NOT NULL,
    email TEXT NOT NULL,
    "isValid" BOOLEAN DEFAULT false,
    "mxRecords" JSONB,
    error TEXT,
    details TEXT,
    timestamp TIMESTAMPTZ DEFAULT now(),
    provider TEXT
);

-- 8. Added Users API Usage Logs (Separate from Admin api_usage)
CREATE TABLE IF NOT EXISTS public.user_api_usage (
    id TEXT PRIMARY KEY,
    user_email TEXT NOT NULL,
    email TEXT,
    type TEXT,
    provider TEXT,
    timestamp TIMESTAMPTZ DEFAULT now(),
    details TEXT
);

-- 9. Added Users Notifications (Separate from Admin notifications)
CREATE TABLE IF NOT EXISTS public.user_notifications (
    id TEXT PRIMARY KEY,
    user_email TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'info',
    "isRead" BOOLEAN DEFAULT false,
    "recipientEmail" TEXT,
    timestamp TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- Indexes for fast per-user queries
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_user_smtp_settings_email ON public.user_smtp_settings(user_email);
CREATE INDEX IF NOT EXISTS idx_user_templates_email ON public.user_templates(user_email);
CREATE INDEX IF NOT EXISTS idx_user_campaigns_email ON public.user_campaigns(user_email);
CREATE INDEX IF NOT EXISTS idx_user_campaign_tags_email ON public.user_campaign_tags(user_email);
CREATE INDEX IF NOT EXISTS idx_user_logs_email ON public.user_logs(user_email);
CREATE INDEX IF NOT EXISTS idx_user_logs_timestamp ON public.user_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_user_validation_logs_email ON public.user_validation_logs(user_email);
CREATE INDEX IF NOT EXISTS idx_user_validation_logs_timestamp ON public.user_validation_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_user_api_usage_email ON public.user_api_usage(user_email);
CREATE INDEX IF NOT EXISTS idx_user_notifications_email ON public.user_notifications(user_email);

-- ============================================================================
-- Non-destructive seed/migration for any existing Added Users
-- ============================================================================
INSERT INTO public.user_workspaces (user_email, status)
SELECT LOWER(TRIM(email)), 'active'
FROM public.allowed_emails
ON CONFLICT (user_email) DO NOTHING;

INSERT INTO public.user_smtp_settings (id, user_email, "gmailAddress", "appPassword", "senderName", "senderAvatar", host, port, "isVerified", "lastVerified")
SELECT
    s.id::text,
    COALESCE(NULLIF(LOWER(TRIM(s.user_email)), ''), LOWER(TRIM(s.id::text))),
    s."gmailAddress",
    s."appPassword",
    s."senderName",
    s."senderAvatar",
    s.host,
    COALESCE(s.port::integer, 587),
    COALESCE(s."isVerified"::boolean, false),
    NULLIF(TRIM(s."lastVerified"::text), '')::timestamptz
FROM public.smtp_settings s
INNER JOIN public.allowed_emails a
    ON COALESCE(NULLIF(LOWER(TRIM(s.user_email)), ''), LOWER(TRIM(s.id::text))) = LOWER(TRIM(a.email))
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_logs (id, user_email, recipient, subject, "campaignName", status, timestamp, error, launch_id, "campaignId", sender)
SELECT
    l.id::text,
    COALESCE(NULLIF(LOWER(TRIM(l.user_email)), ''), LOWER(TRIM(l.sender))),
    l.recipient,
    l.subject,
    l."campaignName",
    l.status,
    COALESCE(NULLIF(TRIM(l.timestamp::text), '')::timestamptz, now()),
    l.error,
    l.launch_id,
    l."campaignId",
    l.sender
FROM public.logs l
INNER JOIN public.allowed_emails a
    ON COALESCE(NULLIF(LOWER(TRIM(l.user_email)), ''), LOWER(TRIM(l.sender))) = LOWER(TRIM(a.email))
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_validation_logs (id, user_email, email, "isValid", "mxRecords", error, details, timestamp, provider)
SELECT
    v.id::text,
    LOWER(TRIM(v.user_email)),
    v.email,
    v."isValid"::boolean,
    to_jsonb(v."mxRecords"),
    v.error,
    v.details,
    COALESCE(NULLIF(TRIM(v.timestamp::text), '')::timestamptz, now()),
    v.provider
FROM public.validation_logs v
INNER JOIN public.allowed_emails a ON LOWER(TRIM(v.user_email)) = LOWER(TRIM(a.email))
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- Row Level Security policies
-- ============================================================================
DO $$
DECLARE
    tbl TEXT;
    user_tables TEXT[] := ARRAY[
        'user_workspaces',
        'user_smtp_settings',
        'user_templates',
        'user_campaigns',
        'user_campaign_tags',
        'user_logs',
        'user_validation_logs',
        'user_api_usage',
        'user_notifications'
    ];
BEGIN
    FOREACH tbl IN ARRAY user_tables LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('DROP POLICY IF EXISTS "Enable all operations on %s" ON public.%I', tbl, tbl);
        EXECUTE format('CREATE POLICY "Enable all operations on %s" ON public.%I FOR ALL USING (true) WITH CHECK (true)', tbl, tbl);
    END LOOP;
END $$;

-- ============================================================================
-- Enable Realtime for Added User tables
-- ============================================================================
DO $$
DECLARE
    tbl TEXT;
    user_tables TEXT[] := ARRAY[
        'user_workspaces',
        'user_smtp_settings',
        'user_templates',
        'user_campaigns',
        'user_campaign_tags',
        'user_logs',
        'user_validation_logs',
        'user_api_usage',
        'user_notifications'
    ];
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        FOREACH tbl IN ARRAY user_tables LOOP
            IF NOT EXISTS (
                SELECT 1 FROM pg_publication_rel pr
                JOIN pg_publication p ON p.oid = pr.prpubid
                JOIN pg_class c ON c.oid = pr.prrelid
                WHERE p.pubname = 'supabase_realtime' AND c.relname = tbl
            ) THEN
                EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
            END IF;
        END LOOP;
    END IF;
END $$;

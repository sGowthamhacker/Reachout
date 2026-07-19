-- ====================================================================
-- SUPABASE / POSTGRESQL INITIALIZATION & REALTIME SCHEMA SETUP SCRIPT
-- ====================================================================
-- This script creates the core database tables required by the CampSec Outreach SaaS portal,
-- configures safe Row Level Security (RLS) access rules, and registers tables for Realtime
-- updates using condition checks to avoid duplicate publication membership errors (Code 42710).
--
-- Directives: Copy and execute this script inside your Supabase SQL Editor.
-- ====================================================================

-- 1. SETUP SMTP_SETTINGS TABLE
CREATE TABLE IF NOT EXISTS public.smtp_settings (
    id TEXT PRIMARY KEY DEFAULT 'primary',
    "gmailAddress" TEXT NOT NULL,
    "appPassword" TEXT,
    "senderName" TEXT DEFAULT 'Admin',
    "senderAvatar" TEXT DEFAULT '',
    host TEXT DEFAULT 'smtp.gmail.com',
    port INTEGER DEFAULT 587,
    "lastVerified" TIMESTAMPTZ
);

-- 2. SETUP TEMPLATES TABLE
CREATE TABLE IF NOT EXISTS public.templates (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    category TEXT,
    "createdAt" TIMESTAMPTZ DEFAULT NOW()
);

-- 3. SETUP CAMPAIGNS TABLE
CREATE TABLE IF NOT EXISTS public.campaigns (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    subject TEXT,
    "templateId" TEXT,
    status TEXT DEFAULT 'draft',
    recipients TEXT[] DEFAULT '{}',
    tag TEXT DEFAULT 'Product',
    "openRate" NUMERIC DEFAULT 0,
    "clickRate" NUMERIC DEFAULT 0,
    "sentCount" INTEGER DEFAULT 0,
    "totalRecipients" INTEGER DEFAULT 0,
    "scheduledAt" TIMESTAMPTZ,
    timestamp TIMESTAMPTZ DEFAULT NOW()
);

-- 4. SETUP LOGS TABLE
CREATE TABLE IF NOT EXISTS public.logs (
    id TEXT PRIMARY KEY,
    recipient TEXT NOT NULL,
    subject TEXT,
    "campaignId" TEXT,
    "campaignName" TEXT,
    status TEXT DEFAULT 'pending',
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    error TEXT,
    sender TEXT
);

-- 5. SETUP AUTH_TOKENS TABLE
CREATE TABLE IF NOT EXISTS public.auth_tokens (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    email TEXT NOT NULL,
    token TEXT NOT NULL,
    "isUsed" BOOLEAN DEFAULT false,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "createdAt" TIMESTAMPTZ DEFAULT NOW()
);

-- 6. SETUP SESSIONS TABLE
CREATE TABLE IF NOT EXISTS public.sessions (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    email TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ DEFAULT NOW(),
    "expiresAt" TIMESTAMPTZ NOT NULL
);

-- --------------------------------------------------------------------
-- ENABLE ROW LEVEL SECURITY (RLS)
-- --------------------------------------------------------------------
ALTER TABLE public.smtp_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;

-- --------------------------------------------------------------------
-- SETUP PERMISSIVE CLIENT DATA POLICIES (Allow React clients list/mod access)
-- --------------------------------------------------------------------
DROP POLICY IF EXISTS "Enable read access for all" ON public.smtp_settings;
DROP POLICY IF EXISTS "Enable insert/update/delete for all" ON public.smtp_settings;
CREATE POLICY "Enable read access for all" ON public.smtp_settings FOR SELECT USING (true);
CREATE POLICY "Enable insert/update/delete for all" ON public.smtp_settings FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Enable read access for all" ON public.templates;
DROP POLICY IF EXISTS "Enable insert/update/delete for all" ON public.templates;
CREATE POLICY "Enable read access for all" ON public.templates FOR SELECT USING (true);
CREATE POLICY "Enable insert/update/delete for all" ON public.templates FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Enable read access for all" ON public.campaigns;
DROP POLICY IF EXISTS "Enable insert/update/delete for all" ON public.campaigns;
CREATE POLICY "Enable read access for all" ON public.campaigns FOR SELECT USING (true);
CREATE POLICY "Enable insert/update/delete for all" ON public.campaigns FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Enable read access for all" ON public.logs;
DROP POLICY IF EXISTS "Enable insert/update/delete for all" ON public.logs;
CREATE POLICY "Enable read access for all" ON public.logs FOR SELECT USING (true);
CREATE POLICY "Enable insert/update/delete for all" ON public.logs FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Enable read access for all" ON public.auth_tokens;
DROP POLICY IF EXISTS "Enable insert/update/delete for all" ON public.auth_tokens;
CREATE POLICY "Enable read access for all" ON public.auth_tokens FOR SELECT USING (true);
CREATE POLICY "Enable insert/update/delete for all" ON public.auth_tokens FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Enable read access for all" ON public.sessions;
DROP POLICY IF EXISTS "Enable insert/update/delete for all" ON public.sessions;
CREATE POLICY "Enable read access for all" ON public.sessions FOR SELECT USING (true);
CREATE POLICY "Enable insert/update/delete for all" ON public.sessions FOR ALL USING (true) WITH CHECK (true);

-- --------------------------------------------------------------------
-- SAFE REALTIME PUBLICATION CONFIGURATION (Avoids Error 42710)
-- --------------------------------------------------------------------
-- This dynamic SQL block ensures that the 'supabase_realtime' publication exists,
-- and checks if each table is already a member before attempting to register it.
-- This guarantees the transaction executes flawlessly without throwing 42710.
-- --------------------------------------------------------------------
DO $$
BEGIN
    -- Ensure the publication exists
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime'
    ) THEN
        CREATE PUBLICATION supabase_realtime;
    END IF;

    -- Add 'smtp_settings' if not already registered
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_rel pr
        JOIN pg_publication p ON p.oid = pr.prpubid
        JOIN pg_class c ON c.oid = pr.prrelid
        WHERE p.pubname = 'supabase_realtime' AND c.relname = 'smtp_settings'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.smtp_settings;
    END IF;

    -- Add 'templates' if not already registered
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_rel pr
        JOIN pg_publication p ON p.oid = pr.prpubid
        JOIN pg_class c ON c.oid = pr.prrelid
        WHERE p.pubname = 'supabase_realtime' AND c.relname = 'templates'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.templates;
    END IF;

    -- Add 'campaigns' if not already registered
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_rel pr
        JOIN pg_publication p ON p.oid = pr.prpubid
        JOIN pg_class c ON c.oid = pr.prrelid
        WHERE p.pubname = 'supabase_realtime' AND c.relname = 'campaigns'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.campaigns;
    END IF;

    -- Add 'logs' if not already registered
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_rel pr
        JOIN pg_publication p ON p.oid = pr.prpubid
        JOIN pg_class c ON c.oid = pr.prrelid
        WHERE p.pubname = 'supabase_realtime' AND c.relname = 'logs'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.logs;
    END IF;

    -- Add 'auth_tokens' if not already registered
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_rel pr
        JOIN pg_publication p ON p.oid = pr.prpubid
        JOIN pg_class c ON c.oid = pr.prrelid
        WHERE p.pubname = 'supabase_realtime' AND c.relname = 'auth_tokens'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.auth_tokens;
    END IF;

    -- Add 'sessions' if not already registered
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_rel pr
        JOIN pg_publication p ON p.oid = pr.prpubid
        JOIN pg_class c ON c.oid = pr.prrelid
        WHERE p.pubname = 'supabase_realtime' AND c.relname = 'sessions'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.sessions;
    END IF;
END $$;

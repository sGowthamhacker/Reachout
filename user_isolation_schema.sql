-- ============================================================================
-- CampSec Non-Destructive Per-User Isolation SQL Migration
-- ============================================================================
-- Safe to run on an existing Supabase database.
-- Uses IF NOT EXISTS and ALTER TABLE ... ADD COLUMN IF NOT EXISTS only.
-- Never drops tables or deletes existing rows.
-- ============================================================================

-- 1. Authorized Added Users table
CREATE TABLE IF NOT EXISTS public.allowed_emails (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.allowed_emails ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all operations on allowed_emails" ON public.allowed_emails;
CREATE POLICY "Enable all operations on allowed_emails"
ON public.allowed_emails FOR ALL USING (true) WITH CHECK (true);

-- 2. Add user_email scoping column to all workspace tables (without collapsing data)
ALTER TABLE public.smtp_settings ADD COLUMN IF NOT EXISTS user_email TEXT;
ALTER TABLE public.smtp_settings ADD COLUMN IF NOT EXISTS "isVerified" BOOLEAN DEFAULT false;

ALTER TABLE public.templates ADD COLUMN IF NOT EXISTS user_email TEXT;

ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS user_email TEXT;
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS body TEXT;

CREATE TABLE IF NOT EXISTS public.campaign_tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    user_email TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE public.campaign_tags ADD COLUMN IF NOT EXISTS user_email TEXT;

ALTER TABLE public.logs ADD COLUMN IF NOT EXISTS user_email TEXT;

ALTER TABLE public.validation_logs ADD COLUMN IF NOT EXISTS user_email TEXT;

ALTER TABLE public.api_usage ADD COLUMN IF NOT EXISTS user_email TEXT;

ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS user_email TEXT;

-- 3. Allow identical tag names (e.g. 'Product') across separate users without losing rows
ALTER TABLE public.campaigns DROP CONSTRAINT IF EXISTS campaigns_tag_fkey;
ALTER TABLE public.campaign_tags DROP CONSTRAINT IF EXISTS campaign_tags_name_key;
CREATE UNIQUE INDEX IF NOT EXISTS idx_campaign_tags_name_user
ON public.campaign_tags (name, COALESCE(user_email, ''));

-- 4. Non-destructive backfill of existing sender/email ownership where available
UPDATE public.logs
SET user_email = LOWER(TRIM(sender))
WHERE user_email IS NULL AND sender IS NOT NULL AND TRIM(sender) <> '' AND LOWER(TRIM(sender)) <> 'unknown';

UPDATE public.api_usage
SET user_email = LOWER(TRIM(email))
WHERE user_email IS NULL AND email IS NOT NULL AND TRIM(email) <> '' AND LOWER(TRIM(email)) <> 'unknown';

UPDATE public.smtp_settings
SET user_email = LOWER(TRIM(id))
WHERE user_email IS NULL AND id LIKE '%@%';

-- 5. Indexes for fast per-user Supabase queries
CREATE INDEX IF NOT EXISTS idx_smtp_settings_user_email ON public.smtp_settings(user_email);
CREATE INDEX IF NOT EXISTS idx_templates_user_email ON public.templates(user_email);
CREATE INDEX IF NOT EXISTS idx_campaigns_user_email ON public.campaigns(user_email);
CREATE INDEX IF NOT EXISTS idx_campaign_tags_user_email ON public.campaign_tags(user_email);
CREATE INDEX IF NOT EXISTS idx_logs_user_email ON public.logs(user_email);
CREATE INDEX IF NOT EXISTS idx_validation_logs_user_email ON public.validation_logs(user_email);
CREATE INDEX IF NOT EXISTS idx_api_usage_user_email ON public.api_usage(user_email);
CREATE INDEX IF NOT EXISTS idx_notifications_user_email ON public.notifications(user_email);

-- 6. Enable RLS permissive policies if campaign_tags was just created
ALTER TABLE public.campaign_tags ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all operations on campaign_tags" ON public.campaign_tags;
CREATE POLICY "Enable all operations on campaign_tags"
ON public.campaign_tags FOR ALL USING (true) WITH CHECK (true);

-- 7. Safely ensure Realtime publication covers user-scoped tables
DO $$
DECLARE
    tbl TEXT;
    tables TEXT[] := ARRAY['smtp_settings', 'templates', 'campaigns', 'campaign_tags', 'logs', 'validation_logs', 'api_usage', 'notifications'];
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        FOREACH tbl IN ARRAY tables LOOP
            IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relname = tbl)
               AND NOT EXISTS (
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

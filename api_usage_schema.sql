-- ========================================================================
-- API USAGE DATABASE SCHEMA & DYNAMIC PUBLICATION CONFIGURATION
-- ========================================================================
-- Run this complete, copy-pasteable script in your Supabase SQL Editor.
-- It will:
--  1. Create the persistent `api_usage` table.
--  2. Configure permissive Row Level Security (RLS) policies.
--  3. Safe-migrate/backfill any existing logs to avoid any historical data loss.
--  4. SAFELY register all tables to the `supabase_realtime` publication,
--     guaranteeing you NEVER encounter the duplicate publication member error 42710!
-- ========================================================================

-- 1. Create api_usage table if it doesn't exist
CREATE TABLE IF NOT EXISTS public.api_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL,
    type TEXT NOT NULL, -- 'send' or 'validation'
    provider TEXT NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    details TEXT -- Stringified JSON metadata
);

-- 2. Enable Row Level Security (RLS) on api_usage
ALTER TABLE public.api_usage ENABLE ROW LEVEL SECURITY;

-- 3. Create permissive policy for all operations on api_usage
DROP POLICY IF EXISTS "Enable all operations for all users on api_usage" ON public.api_usage;
CREATE POLICY "Enable all operations for all users on api_usage"
ON public.api_usage
FOR ALL
USING (true)
WITH CHECK (true);

-- 4. Backfill existing send logs into api_usage safely
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'logs' AND schemaname = 'public') THEN
        INSERT INTO public.api_usage (id, email, type, provider, timestamp, details)
        SELECT 
            (CASE WHEN id ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN id::uuid ELSE gen_random_uuid() END) as id,
            COALESCE(recipient, 'unknown') as email,
            'send' as type,
            'Nodemailer' as provider,
            COALESCE(timestamp::timestamptz, now()) as timestamp,
            json_build_object('recipient', recipient, 'campaignId', "campaignId", 'status', status)::text as details
        FROM public.logs
        ON CONFLICT DO NOTHING;
    END IF;
END $$;

-- 5. Backfill existing validation logs into api_usage safely
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'validation_logs' AND schemaname = 'public') THEN
        INSERT INTO public.api_usage (id, email, type, provider, timestamp, details)
        SELECT 
            (CASE WHEN id ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN id::uuid ELSE gen_random_uuid() END) as id,
            COALESCE(email, 'unknown') as email,
            'validation' as type,
            COALESCE(provider, 'EmailAwesome API') as provider,
            COALESCE(timestamp::timestamptz, now()) as timestamp,
            json_build_object('email', email, 'isValid', "isValid")::text as details
        FROM public.validation_logs
        ON CONFLICT DO NOTHING;
    END IF;
END $$;

-- 6. Dynamic PL/pgSQL block to register all tables to 'supabase_realtime' publication SAFELY.
-- This block checks if each table is already a member before adding it, avoiding ERROR 42710!
DO $$
DECLARE
    pub_exists boolean;
    table_names text[] := ARRAY['smtp_settings', 'templates', 'campaigns', 'logs', 'validation_logs', 'notifications', 'api_usage'];
    tname text;
BEGIN
    -- Check if 'supabase_realtime' publication exists, create if not
    SELECT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') INTO pub_exists;
    IF NOT pub_exists THEN
        CREATE PUBLICATION supabase_realtime;
    END IF;

    -- Add each table to publication if it exists and is not already registered
    FOREACH tname IN ARRAY table_names LOOP
        -- Only attempt if table actually exists in the 'public' schema
        IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = tname) THEN
            -- Check if already member of publication
            IF NOT EXISTS (
                SELECT 1 FROM pg_publication_rel pr
                JOIN pg_publication p ON p.oid = pr.prpubid
                JOIN pg_class c ON c.oid = pr.prrelid
                JOIN pg_namespace n ON n.oid = c.relnamespace
                WHERE p.pubname = 'supabase_realtime' 
                  AND n.nspname = 'public' 
                  AND c.relname = tname
            ) THEN
                EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tname);
            END IF;
        END IF;
    END LOOP;
END $$;

-- ========================================================================
-- API USAGE DATABASE SCHEMA
-- ========================================================================
-- Run this complete, copy-pasteable script in your Supabase SQL Editor.
-- This script creates the core `api_usage` table and configures Row Level
-- Security (RLS) policies cleanly without any DO $$ blocks, avoiding syntax
-- errors in naive SQL query runners.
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

-- 4. OPTIONAL: Register the api_usage table to the 'supabase_realtime' publication.
-- (Run this line separately if your Supabase setup supports real-time updates)
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.api_usage;


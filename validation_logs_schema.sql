-- SQL schema for validation_logs table
-- Run this query in your Supabase SQL Editor to create the table

CREATE TABLE IF NOT EXISTS public.validation_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL,
    "isValid" BOOLEAN NOT NULL DEFAULT false,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    "mxRecords" JSONB,
    error TEXT,
    details TEXT,
    user_email TEXT
);

-- Enable RLS and create policies
ALTER TABLE public.validation_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Enable all operations for all users" ON public.validation_logs;

CREATE POLICY "Enable all operations for all users"
ON public.validation_logs
AS PERMISSIVE FOR ALL
USING (true)
WITH CHECK (true);

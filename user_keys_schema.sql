-- SQL schema for user_api_keys table
-- Run this query in your Supabase SQL Editor to create the table

CREATE TABLE IF NOT EXISTS public.user_api_keys (
    email TEXT PRIMARY KEY,
    mailboxlayer_key TEXT,
    emailawesome_key TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.user_api_keys ENABLE ROW LEVEL SECURITY;

-- Create policy to allow read/write access for all operations
DROP POLICY IF EXISTS "Enable all operations for all users on user_api_keys" ON public.user_api_keys;
CREATE POLICY "Enable all operations for all users on user_api_keys"
ON public.user_api_keys
FOR ALL
USING (true)
WITH CHECK (true);

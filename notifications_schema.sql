-- SQL schema for notifications table
-- Run this query in your Supabase SQL Editor to create the table and enable real-time replication

CREATE TABLE IF NOT EXISTS public.notifications (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'info', -- 'info', 'reply', 'success', 'alert'
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "recipientEmail" TEXT,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- If you already have the notifications table, run this to add the new field:
-- ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS "recipientEmail" TEXT;

-- Index for timestamp query optimization
CREATE INDEX IF NOT EXISTS idx_notifications_timestamp ON public.notifications(timestamp DESC);

-- Enable RLS and create public permissive policies
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Enable all operations for all users"
ON public.notifications
AS PERMISSIVE FOR ALL
USING (true)
WITH CHECK (true);

-- Enable real-time updates for notifications table
-- You can also do this in the Supabase Dashboard: Database -> Replication -> public -> Source -> Toggle on 'notifications'
alter publication supabase_realtime add table public.notifications;

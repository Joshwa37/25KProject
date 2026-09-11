-- ═══════════════════════════════════════════════════════════════════════════
-- MIGRATION: 0010_campaign_end_notification.sql
-- Campaign End Idempotent Notification & Lifecycle Tracking
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS campaign_end_notification_sent BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS campaign_end_notification_sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS campaign_end_notification_status VARCHAR(20) DEFAULT 'unsent',
  ADD COLUMN IF NOT EXISTS campaign_end_notification_claimed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS campaign_end_notification_attempts INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS campaign_end_notification_last_error TEXT;

CREATE INDEX IF NOT EXISTS idx_campaigns_status_deadline
  ON public.campaigns (status, deadline);

CREATE INDEX IF NOT EXISTS idx_campaigns_notification_status
  ON public.campaigns (deadline, status, campaign_end_notification_status);

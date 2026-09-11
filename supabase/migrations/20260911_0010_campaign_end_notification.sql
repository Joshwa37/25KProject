-- ---------------------------------------------------------------------------
-- Campaign End Notification & Payout Eligibility Idempotency
--
-- Adds tracking columns to guarantee that a campaign's deadline-reached
-- notification email is triggered exactly ONCE upon funding completion.
-- ---------------------------------------------------------------------------

ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS campaign_end_notification_sent BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS campaign_end_notification_sent_at TIMESTAMPTZ;

-- Fast index for scanning active campaigns by deadline
CREATE INDEX IF NOT EXISTS idx_campaigns_status_deadline
  ON public.campaigns (status, deadline)
  WHERE status IN ('Funding Live', 'Approved');

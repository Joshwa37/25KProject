-- ═══════════════════════════════════════════════════════════════════════════
-- Campaign Payouts & Accumulated Commission Ledger
--
-- Implements the withdrawal/payout lifecycle for completed campaigns:
--   * Dedicated ledger table for creator withdrawal requests
--   * Captures 1% platform commission calculated on accumulated gross funds at payout time
--   * Snapshots creator bank destination coordinates for immutable audit trail
--   * Full admin review, approval, and UTR/bank transfer reference tracking
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.campaign_payouts (
  id                         UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  campaign_id                UUID REFERENCES public.campaigns(id) ON DELETE RESTRICT NOT NULL,
  creator_id                 UUID REFERENCES public.profiles(id) ON DELETE RESTRICT NOT NULL,

  -- Financial Breakdown (in whole units, e.g. 40000.00)
  gross_amount               NUMERIC(12,2) NOT NULL,
  platform_commission_rate   NUMERIC(4,2) NOT NULL DEFAULT 1.00,
  platform_commission_amount NUMERIC(12,2) NOT NULL,
  gateway_processing_fees    NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  net_payout_amount          NUMERIC(12,2) NOT NULL,
  currency                   TEXT NOT NULL DEFAULT 'INR',
  invoice_number             TEXT,
  fee_breakdown              JSONB,

  -- Bank Destination Snapshot (copied at request time for immutable audit history)
  payout_bank_name           TEXT NOT NULL,
  payout_account_holder      TEXT NOT NULL,
  payout_account_number      TEXT NOT NULL,
  payout_sort_code           TEXT,
  payout_ifsc_code           TEXT,
  payout_country_code        TEXT NOT NULL DEFAULT 'IN',

  -- Status: pending -> approved -> in_transit -> paid | rejected
  status                     TEXT NOT NULL DEFAULT 'pending',

  -- Timestamps & Audit
  requested_at               TIMESTAMPTZ DEFAULT now(),
  reviewed_by                UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at                TIMESTAMPTZ,
  paid_at                    TIMESTAMPTZ,
  bank_transfer_reference    TEXT, -- Bank UTR, BACS reference or transaction ID
  admin_notes                TEXT,

  created_at                 TIMESTAMPTZ DEFAULT now(),
  updated_at                 TIMESTAMPTZ DEFAULT now()
);

-- Ensure idempotency if table already created in prior run
ALTER TABLE public.campaign_payouts ADD COLUMN IF NOT EXISTS invoice_number TEXT;
ALTER TABLE public.campaign_payouts ADD COLUMN IF NOT EXISTS fee_breakdown JSONB;

-- Index for fast lookup by campaign and creator
CREATE INDEX IF NOT EXISTS idx_campaign_payouts_campaign ON public.campaign_payouts (campaign_id);
CREATE INDEX IF NOT EXISTS idx_campaign_payouts_creator ON public.campaign_payouts (creator_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_campaign_payouts_status ON public.campaign_payouts (status);

-- Status constraint
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaign_payouts_status_check') THEN
    ALTER TABLE public.campaign_payouts
      ADD CONSTRAINT campaign_payouts_status_check
      CHECK (status IN ('pending', 'approved', 'in_transit', 'paid', 'rejected'));
  END IF;
END $$;

-- Row Level Security
ALTER TABLE public.campaign_payouts ENABLE ROW LEVEL SECURITY;

-- Creators can read their own payout history
DROP POLICY IF EXISTS "Creators read own payouts" ON public.campaign_payouts;
CREATE POLICY "Creators read own payouts"
  ON public.campaign_payouts FOR SELECT
  USING (auth.uid() = creator_id);

-- Only backend service role (which bypasses RLS) can insert and update payouts
REVOKE INSERT, UPDATE, DELETE ON public.campaign_payouts FROM anon, authenticated;

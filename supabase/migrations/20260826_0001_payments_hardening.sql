-- ═══════════════════════════════════════════════════════════════════════════
-- Payments hardening
--
-- Makes donation crediting atomic and exactly-once, adds event-level webhook
-- idempotency, and gives memberships a real ledger.
--
-- Safe to run more than once: every statement is guarded.
-- Apply with:  supabase db push       (or paste into the Supabase SQL editor)
-- ═══════════════════════════════════════════════════════════════════════════


-- ── 1. Exactly-once ledger rows ────────────────────────────────────────────
-- The Stripe Checkout Session id is our idempotency key for a donation. A unique
-- index turns a double credit into error 23505, which the backend treats as
-- "already recorded" instead of writing a second row.
--
-- If this fails, you already have duplicate rows. Find them with:
--   SELECT gateway_order_id, count(*) FROM public.payments
--   WHERE gateway_order_id IS NOT NULL
--   GROUP BY 1 HAVING count(*) > 1;
CREATE UNIQUE INDEX IF NOT EXISTS payments_gateway_order_id_key
  ON public.payments (gateway_order_id)
  WHERE gateway_order_id IS NOT NULL;


-- ── 2. Atomic campaign funding ─────────────────────────────────────────────
-- Replaces the read-modify-write the backend used to do in JavaScript. Doing the
-- addition inside a single UPDATE means Postgres locks the row, so two donations
-- confirming at the same instant can no longer overwrite each other. Arithmetic
-- stays in NUMERIC, so there is no floating-point drift on money.
CREATE OR REPLACE FUNCTION public.increment_campaign_funding(
  p_campaign_id UUID,
  p_amount      NUMERIC,
  p_backers     INTEGER DEFAULT 1
)
RETURNS TABLE (raised_amount NUMERIC, backers_count INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.campaigns c
     SET raised_amount = GREATEST(0::NUMERIC, COALESCE(c.raised_amount, 0) + p_amount),
         backers_count = GREATEST(0, COALESCE(c.backers_count, 0) + p_backers)
   WHERE c.id = p_campaign_id
  RETURNING c.raised_amount, c.backers_count
      INTO raised_amount, backers_count;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Campaign % not found', p_campaign_id;
  END IF;

  RETURN NEXT;
END;
$$;

-- Only the backend's service role may move funding totals. Never the browser.
REVOKE ALL ON FUNCTION public.increment_campaign_funding(UUID, NUMERIC, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.increment_campaign_funding(UUID, NUMERIC, INTEGER) FROM anon;
REVOKE ALL ON FUNCTION public.increment_campaign_funding(UUID, NUMERIC, INTEGER) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.increment_campaign_funding(UUID, NUMERIC, INTEGER) TO service_role;


-- ── 3. Webhook event idempotency ───────────────────────────────────────────
-- Stripe retries deliveries. Keying the audit table on the Stripe event id lets
-- the backend detect a replay and acknowledge it without reprocessing.
ALTER TABLE public.payment_webhooks
  ADD COLUMN IF NOT EXISTS event_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS payment_webhooks_event_id_key
  ON public.payment_webhooks (event_id)
  WHERE event_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_payment_webhooks_received
  ON public.payment_webhooks (received_at DESC);


-- ── 4. Membership ledger ───────────────────────────────────────────────────
-- Until now a paid membership left no trace beyond profiles.is_subscribed, so
-- there was no receipt, no renewal date and nothing to audit or refund against.
CREATE TABLE IF NOT EXISTS public.membership_payments (
  id                         UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id                    UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,

  tier                       TEXT NOT NULL,
  amount                     NUMERIC(12,2) NOT NULL,
  currency                   TEXT NOT NULL DEFAULT 'INR',

  payment_gateway            TEXT NOT NULL DEFAULT 'stripe',
  stripe_checkout_session_id TEXT UNIQUE,
  stripe_payment_intent_id   TEXT,
  stripe_subscription_id     TEXT,   -- reserved for recurring billing

  status                     TEXT NOT NULL DEFAULT 'succeeded',
  period_start               TIMESTAMPTZ DEFAULT now(),
  period_end                 TIMESTAMPTZ,

  created_at                 TIMESTAMPTZ DEFAULT now(),
  updated_at                 TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.membership_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members read own membership payments" ON public.membership_payments;
CREATE POLICY "Members read own membership payments"
  ON public.membership_payments FOR SELECT
  USING (auth.uid() = user_id);
-- Writes are service-role only (the webhook), which bypasses RLS.

CREATE INDEX IF NOT EXISTS idx_membership_payments_user
  ON public.membership_payments (user_id, created_at DESC);


-- ── 5. Indexes the dashboards actually need ────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_payments_creator      ON public.payments (creator_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_donor        ON public.payments (donor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_campaign     ON public.payments (campaign_id);
CREATE INDEX IF NOT EXISTS idx_payments_intent       ON public.payments (gateway_payment_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_creator     ON public.campaigns (creator_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_txn_intent    ON public.payment_transactions (gateway_payment_id);


-- ── 6. Status vocabularies, enforced ───────────────────────────────────────
-- These were free text, so a typo silently created a status no code understood.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_status_check') THEN
    ALTER TABLE public.payments
      ADD CONSTRAINT payments_status_check
      CHECK (status IN ('pending','processing','success','failed','refunded','cancelled'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payment_transactions_status_check') THEN
    ALTER TABLE public.payment_transactions
      ADD CONSTRAINT payment_transactions_status_check
      CHECK (status IN ('pending','authorized','captured','completed','failed','refunded','cancelled'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaigns_status_check') THEN
    ALTER TABLE public.campaigns
      ADD CONSTRAINT campaigns_status_check
      CHECK (status IN ('Pre-Production','Development','Funding Live','Completed','Closed'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaigns_amounts_nonnegative') THEN
    ALTER TABLE public.campaigns
      ADD CONSTRAINT campaigns_amounts_nonnegative
      CHECK (COALESCE(goal_amount,0) >= 0 AND COALESCE(raised_amount,0) >= 0 AND COALESCE(backers_count,0) >= 0);
  END IF;
END $$;

-- ═══════════════════════════════════════════════════════════════════════════
-- ARISHU FILMS — CONSOLIDATED PRODUCTION MIGRATION
--
-- This script safely applies all pending production-readiness migrations:
--   0001 — Payments hardening, idempotency, atomic campaign funding, membership ledger
--   0002 — Row-Level Security (RLS) hardening, admin_users table, donor privacy
--   0003 — WhatsApp OTP guess counter & rate-limiting index
--   0004 — Membership subscription tracking on profiles
--   0005 — Campaign review lifecycle, audit table, self-review prevention
--   0007 — UK payout details (sort_code, country_code)
--
-- Note: Migration 0006 (cleanup of legacy simulated data and settled Razorpay txns)
-- has already been executed on the live database.
--
-- Instructions:
-- Paste and execute this entire script into your Supabase SQL Editor:
-- https://supabase.com/dashboard/project/acsixfdoysbnuypyzypt/sql/new
-- ═══════════════════════════════════════════════════════════════════════════


-- ── 1. PAYMENTS HARDENING & ATOMIC FUNDING ───────────────────────────────────

-- Unique Stripe session index for payment idempotency
CREATE UNIQUE INDEX IF NOT EXISTS payments_gateway_order_id_key
  ON public.payments (gateway_order_id)
  WHERE gateway_order_id IS NOT NULL;

-- Atomic campaign funding RPC function (concurrency-safe)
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

REVOKE ALL ON FUNCTION public.increment_campaign_funding(UUID, NUMERIC, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.increment_campaign_funding(UUID, NUMERIC, INTEGER) FROM anon;
REVOKE ALL ON FUNCTION public.increment_campaign_funding(UUID, NUMERIC, INTEGER) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.increment_campaign_funding(UUID, NUMERIC, INTEGER) TO service_role;

-- Webhook event idempotency
ALTER TABLE public.payment_webhooks
  ADD COLUMN IF NOT EXISTS event_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS payment_webhooks_event_id_key
  ON public.payment_webhooks (event_id)
  WHERE event_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_payment_webhooks_received
  ON public.payment_webhooks (received_at DESC);


-- ── 2. MEMBERSHIP PAYMENTS LEDGER ────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.membership_payments (
  id                         UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id                    UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  tier                       TEXT NOT NULL,
  amount                     NUMERIC(12,2) NOT NULL,
  currency                   TEXT NOT NULL DEFAULT 'INR',
  payment_gateway            TEXT NOT NULL DEFAULT 'stripe',
  stripe_checkout_session_id TEXT UNIQUE,
  stripe_payment_intent_id   TEXT,
  stripe_subscription_id     TEXT,
  stripe_invoice_id          TEXT,
  status                     TEXT NOT NULL DEFAULT 'succeeded',
  period_start               TIMESTAMPTZ DEFAULT now(),
  period_end                 TIMESTAMPTZ,
  created_at                 TIMESTAMPTZ DEFAULT now(),
  updated_at                 TIMESTAMPTZ DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS membership_payments_invoice_key
  ON public.membership_payments (stripe_invoice_id)
  WHERE stripe_invoice_id IS NOT NULL;

ALTER TABLE public.membership_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members read own membership payments" ON public.membership_payments;
CREATE POLICY "Members read own membership payments"
  ON public.membership_payments FOR SELECT
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_membership_payments_user
  ON public.membership_payments (user_id, created_at DESC);


-- ── 3. PERFORMANCE INDEXES & CONSTRAINTS ─────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_payments_creator   ON public.payments (creator_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_donor     ON public.payments (donor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_campaign  ON public.payments (campaign_id);
CREATE INDEX IF NOT EXISTS idx_payments_intent    ON public.payments (gateway_payment_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_creator  ON public.campaigns (creator_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_txn_intent ON public.payment_transactions (gateway_payment_id);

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

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaigns_amounts_nonnegative') THEN
    ALTER TABLE public.campaigns
      ADD CONSTRAINT campaigns_amounts_nonnegative
      CHECK (COALESCE(goal_amount,0) >= 0 AND COALESCE(raised_amount,0) >= 0 AND COALESCE(backers_count,0) >= 0);
  END IF;
END $$;


-- ── 4. ADMIN USERS TABLE & AUTHORIZATION ──────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id    UUID REFERENCES public.profiles(id) ON DELETE CASCADE PRIMARY KEY,
  note       TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
-- No browser policies: Only backend service_role accesses admin_users

-- Seed founder/admin record


-- ── 5. RLS & PRIVILEGE HARDENING ─────────────────────────────────────────────

-- Profiles: Restrict browser updates so users cannot grant themselves subscriptions
REVOKE UPDATE ON public.profiles FROM anon, authenticated;
GRANT  UPDATE (full_name, role, bio, project_name) ON public.profiles TO authenticated;

REVOKE INSERT ON public.profiles FROM anon, authenticated;
GRANT  INSERT (id, full_name, email, phone, role, bio, project_name) ON public.profiles TO authenticated;

DROP POLICY IF EXISTS "Users can update own profile." ON public.profiles;
CREATE POLICY "Users can update own profile."
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Campaigns: Funding totals can only be updated by service_role via RPC
REVOKE UPDATE ON public.campaigns FROM anon, authenticated;
GRANT  UPDATE (
  title, description, long_description, cover_image_url, project_type,
  genre, status, location, goal_amount, days_left, deadline
) ON public.campaigns TO authenticated;

REVOKE INSERT ON public.campaigns FROM anon, authenticated;
GRANT  INSERT (
  creator_id, title, description, long_description, cover_image_url,
  project_type, genre, status, location, goal_amount, days_left, deadline
) ON public.campaigns TO authenticated;

DROP POLICY IF EXISTS "Creator update campaign" ON public.campaigns;
CREATE POLICY "Creator update campaign"
  ON public.campaigns FOR UPDATE
  USING (auth.uid() = creator_id)
  WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Public read payments" ON public.payments;
DROP POLICY IF EXISTS "Public read successful payments" ON public.payments;
CREATE POLICY "Public read successful payments"
  ON public.payments FOR SELECT
  USING (status = 'success');

DROP POLICY IF EXISTS "Donors read own payments" ON public.payments;
CREATE POLICY "Donors read own payments"
  ON public.payments FOR SELECT
  USING (auth.uid() = donor_id);

DROP POLICY IF EXISTS "Creators read payments for their campaigns" ON public.payments;
CREATE POLICY "Creators read payments for their campaigns"
  ON public.payments FOR SELECT
  USING (auth.uid() = creator_id);

-- Restrict anon users to only safe, non-sensitive columns (donor_email and donor_phone remain private)
REVOKE SELECT ON public.payments FROM anon;
GRANT SELECT (id, campaign_id, creator_id, donor_name, amount, currency, supporter_message, anonymous, status, created_at) ON public.payments TO anon;

REVOKE INSERT, UPDATE, DELETE ON public.payments FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.payment_transactions FROM anon, authenticated;

-- Public Supporter Wall (curated projection with security_invoker = true to satisfy Supabase security linter)
CREATE OR REPLACE VIEW public.campaign_supporters
WITH (security_invoker = true) AS
  SELECT
    p.id,
    p.campaign_id,
    CASE WHEN p.anonymous THEN 'Anonymous' ELSE p.donor_name END AS supporter_name,
    p.amount,
    p.currency,
    p.supporter_message,
    p.created_at
  FROM public.payments p
  WHERE p.status = 'success';

GRANT SELECT ON public.campaign_supporters TO anon, authenticated;


-- ── 6. WHATSAPP OTP HARDENING ────────────────────────────────────────────────

ALTER TABLE public.whatsapp_otps
  ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS whatsapp_otps_phone_created_at_idx
  ON public.whatsapp_otps (phone, created_at DESC);


-- ── 7. PROFILES RECURRING SUBSCRIPTION FIELDS ────────────────────────────────

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS stripe_customer_id      TEXT,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id  TEXT,
  ADD COLUMN IF NOT EXISTS subscription_status     TEXT,
  ADD COLUMN IF NOT EXISTS subscription_tier       TEXT,
  ADD COLUMN IF NOT EXISTS subscription_period_end TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_profiles_stripe_subscription
  ON public.profiles (stripe_subscription_id)
  WHERE stripe_subscription_id IS NOT NULL;

REVOKE UPDATE (
  stripe_customer_id,
  stripe_subscription_id,
  subscription_status,
  subscription_tier,
  subscription_period_end
) ON public.profiles FROM authenticated;

UPDATE public.profiles
   SET subscription_status = 'legacy_one_time'
 WHERE is_subscribed = true
   AND subscription_status IS NULL;


-- ── 8. CAMPAIGN REVIEW LIFECYCLE ─────────────────────────────────────────────

ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reviewed_at  TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reviewed_by  UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS review_note  TEXT;

ALTER TABLE public.campaigns DROP CONSTRAINT IF EXISTS campaigns_status_check;
ALTER TABLE public.campaigns
  ADD CONSTRAINT campaigns_status_check CHECK (status IN (
    'Draft',
    'Submitted',
    'Under Review',
    'Approved',
    'Rejected',
    'Funding Live',
    'Funded',
    'Closed'
  ));

-- Trigger: Creators can only transition campaigns to Draft or Submitted
CREATE OR REPLACE FUNCTION public.enforce_campaign_status_transition()
RETURNS TRIGGER AS $$
DECLARE
  is_service BOOLEAN;
BEGIN
  is_service := (current_setting('request.jwt.claim.role', true) = 'service_role')
             OR (current_setting('role', true) = 'service_role');

  IF is_service THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     AND NEW.status NOT IN ('Draft', 'Submitted') THEN
    RAISE EXCEPTION
      'Campaign status % can only be set by a platform reviewer. Submit the campaign for review instead.',
      NEW.status;
  END IF;

  IF NEW.status = 'Submitted' AND OLD.status IS DISTINCT FROM 'Submitted' THEN
    NEW.submitted_at := now();
  END IF;

  NEW.reviewed_at := OLD.reviewed_at;
  NEW.reviewed_by := OLD.reviewed_by;
  NEW.review_note := OLD.review_note;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS campaigns_status_transition ON public.campaigns;
CREATE TRIGGER campaigns_status_transition
  BEFORE UPDATE ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION public.enforce_campaign_status_transition();

-- Trigger: New campaigns start as Draft
CREATE OR REPLACE FUNCTION public.enforce_campaign_insert_status()
RETURNS TRIGGER AS $$
DECLARE
  is_service BOOLEAN;
BEGIN
  is_service := (current_setting('request.jwt.claim.role', true) = 'service_role')
             OR (current_setting('role', true) = 'service_role');

  IF NOT is_service AND NEW.status NOT IN ('Draft', 'Submitted') THEN
    NEW.status := 'Draft';
  END IF;

  IF NOT is_service THEN
    NEW.raised_amount := 0;
    NEW.backers_count := 0;
  END IF;

  IF NEW.status = 'Submitted' THEN
    NEW.submitted_at := now();
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS campaigns_insert_status ON public.campaigns;
CREATE TRIGGER campaigns_insert_status
  BEFORE INSERT ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION public.enforce_campaign_insert_status();

-- Only approved/live campaigns visible publicly
DROP POLICY IF EXISTS "Public read campaigns" ON public.campaigns;
DROP POLICY IF EXISTS "Public read reviewed campaigns" ON public.campaigns;
CREATE POLICY "Public read reviewed campaigns"
  ON public.campaigns FOR SELECT
  USING (
    status IN ('Approved', 'Funding Live', 'Funded', 'Closed')
    OR auth.uid() = creator_id
  );

-- Campaign Reviews audit table
CREATE TABLE IF NOT EXISTS public.campaign_reviews (
  id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  campaign_id  UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  reviewer_id  UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  from_status  TEXT,
  to_status    TEXT NOT NULL,
  note         TEXT,
  created_at   TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.campaign_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Creators read own campaign reviews" ON public.campaign_reviews;
CREATE POLICY "Creators read own campaign reviews"
  ON public.campaign_reviews FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.campaigns c
     WHERE c.id = campaign_reviews.campaign_id
       AND c.creator_id = auth.uid()
  ));

CREATE INDEX IF NOT EXISTS idx_campaign_reviews_campaign
  ON public.campaign_reviews (campaign_id, created_at DESC);

-- Self-review prevention trigger
CREATE OR REPLACE FUNCTION public.forbid_self_review()
RETURNS TRIGGER AS $$
DECLARE
  owner_id UUID;
BEGIN
  SELECT creator_id INTO owner_id FROM public.campaigns WHERE id = NEW.campaign_id;
  IF NEW.reviewer_id IS NOT NULL AND NEW.reviewer_id = owner_id THEN
    RAISE EXCEPTION 'A creator cannot review their own campaign.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS campaign_reviews_no_self_review ON public.campaign_reviews;
CREATE TRIGGER campaign_reviews_no_self_review
  BEFORE INSERT ON public.campaign_reviews
  FOR EACH ROW EXECUTE FUNCTION public.forbid_self_review();


-- ── 9. UK PAYOUT DETAILS ─────────────────────────────────────────────────────

ALTER TABLE public.actor_payout_details
  ADD COLUMN IF NOT EXISTS sort_code TEXT,
  ADD COLUMN IF NOT EXISTS country_code TEXT NOT NULL DEFAULT 'GB';

ALTER TABLE public.actor_payout_details
  ALTER COLUMN ifsc_code DROP NOT NULL;

UPDATE public.actor_payout_details
   SET country_code = 'IN'
 WHERE ifsc_code IS NOT NULL
   AND btrim(ifsc_code) <> ''
   AND country_code = 'GB';

ALTER TABLE public.actor_payout_details
  DROP CONSTRAINT IF EXISTS actor_payout_details_scheme_fields;

ALTER TABLE public.actor_payout_details
  ADD CONSTRAINT actor_payout_details_scheme_fields CHECK (
    (country_code = 'GB'
      AND sort_code ~ '^[0-9]{6}$'
      AND account_number ~ '^[0-9]{8}$')
    OR
    (country_code = 'IN'
      AND ifsc_code IS NOT NULL
      AND btrim(ifsc_code) <> '')
  );

-- ── 10. CAMPAIGN PAYOUTS & ACCUMULATED COMMISSION LEDGER ─────────────────────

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

CREATE INDEX IF NOT EXISTS idx_campaign_payouts_campaign ON public.campaign_payouts (campaign_id);
CREATE INDEX IF NOT EXISTS idx_campaign_payouts_creator ON public.campaign_payouts (creator_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_campaign_payouts_status ON public.campaign_payouts (status);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaign_payouts_status_check') THEN
    ALTER TABLE public.campaign_payouts
      ADD CONSTRAINT campaign_payouts_status_check
      CHECK (status IN ('pending', 'approved', 'in_transit', 'paid', 'rejected'));
  END IF;
END $$;

ALTER TABLE public.campaign_payouts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Creators read own payouts" ON public.campaign_payouts;
CREATE POLICY "Creators read own payouts"
  ON public.campaign_payouts FOR SELECT
  USING (auth.uid() = creator_id);

REVOKE INSERT, UPDATE, DELETE ON public.campaign_payouts FROM anon, authenticated;

-- ── 8. STANDARD CAMPAIGN ACCOUNTING CURRENCY (USD) ──────────────────────────
ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'USD';

UPDATE public.campaigns
   SET currency = 'USD'
 WHERE currency IS NULL OR currency = '';

ALTER TABLE public.payment_transactions
  ADD COLUMN IF NOT EXISTS accounting_amount NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS accounting_currency TEXT DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC(12,6) DEFAULT 1.0,
  ADD COLUMN IF NOT EXISTS refunded_amount NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS refunded_accounting_amount NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS stripe_payment_intent_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_charge_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_balance_transaction_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_exchange_rate NUMERIC(12,6),
  ADD COLUMN IF NOT EXISTS stripe_fee NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS stripe_settlement_currency TEXT,
  ADD COLUMN IF NOT EXISTS stripe_settlement_amount NUMERIC(12,2);

UPDATE public.payment_transactions
   SET accounting_amount = amount,
       accounting_currency = COALESCE(currency, 'USD'),
       exchange_rate = 1.0,
       refunded_amount = 0,
       refunded_accounting_amount = 0
 WHERE accounting_amount IS NULL;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS accounting_amount NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS accounting_currency TEXT DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC(12,6) DEFAULT 1.0,
  ADD COLUMN IF NOT EXISTS refunded_amount NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS refunded_accounting_amount NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS stripe_payment_intent_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_charge_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_balance_transaction_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_exchange_rate NUMERIC(12,6),
  ADD COLUMN IF NOT EXISTS stripe_fee NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS stripe_settlement_currency TEXT,
  ADD COLUMN IF NOT EXISTS stripe_settlement_amount NUMERIC(12,2);

UPDATE public.payments
   SET accounting_amount = amount,
       accounting_currency = COALESCE(currency, 'USD'),
       exchange_rate = 1.0,
       refunded_amount = 0,
       refunded_accounting_amount = 0
 WHERE accounting_amount IS NULL;

ALTER TABLE public.campaign_payouts
  ADD COLUMN IF NOT EXISTS disbursement_currency TEXT DEFAULT 'USD';

GRANT SELECT (currency) ON public.campaigns TO anon, authenticated;
GRANT SELECT (accounting_amount, accounting_currency, exchange_rate, refunded_amount, refunded_accounting_amount, stripe_exchange_rate, stripe_fee, stripe_settlement_currency, stripe_settlement_amount) ON public.payments TO anon, authenticated;

-- ── 11. CAMPAIGN END NOTIFICATION & PAYOUT ELIGIBILITY IDEMPOTENCY ───────────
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

-- ── 12. STRIPE CONNECT STANDARD ACCOUNT & AUTOMATED PAYOUTS ───────────────────
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS stripe_account_id TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS stripe_onboarding_status TEXT NOT NULL DEFAULT 'not_connected',
  ADD COLUMN IF NOT EXISTS stripe_charges_enabled BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_payouts_enabled BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_details_submitted BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_requirements_due JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS stripe_account_updated_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_profiles_stripe_account_id
  ON public.profiles (stripe_account_id)
  WHERE stripe_account_id IS NOT NULL;

ALTER TABLE public.campaign_payouts
  ADD COLUMN IF NOT EXISTS stripe_transfer_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_transfer_status TEXT,
  ADD COLUMN IF NOT EXISTS stripe_transfer_error TEXT;

CREATE INDEX IF NOT EXISTS idx_campaign_payouts_transfer_id
  ON public.campaign_payouts (stripe_transfer_id)
  WHERE stripe_transfer_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.enforce_campaign_status_transition()
RETURNS TRIGGER AS $$
DECLARE
  is_service BOOLEAN;
BEGIN
  is_service := (current_setting('request.jwt.claim.role', true) = 'service_role')
             OR (current_setting('role', true) = 'service_role');

  IF is_service THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     AND NEW.status NOT IN ('Draft', 'Submitted', 'Funding Live', 'Closed') THEN
    RAISE EXCEPTION
      'Campaign status % can only be set by a platform administrator.',
      NEW.status;
  END IF;

  IF NEW.status = 'Submitted' AND OLD.status IS DISTINCT FROM 'Submitted' THEN
    NEW.submitted_at := now();
  END IF;

  NEW.reviewed_at := OLD.reviewed_at;
  NEW.reviewed_by := OLD.reviewed_by;
  NEW.review_note := OLD.review_note;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.enforce_campaign_insert_status()
RETURNS TRIGGER AS $$
DECLARE
  is_service BOOLEAN;
BEGIN
  is_service := (current_setting('request.jwt.claim.role', true) = 'service_role')
             OR (current_setting('role', true) = 'service_role');

  IF NOT is_service AND NEW.status NOT IN ('Draft', 'Submitted', 'Funding Live') THEN
    NEW.status := 'Draft';
  END IF;

  IF NOT is_service THEN
    NEW.raised_amount := 0;
    NEW.backers_count := 0;
  END IF;

  IF NEW.status = 'Submitted' THEN
    NEW.submitted_at := now();
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

ALTER TABLE public.actor_payout_details DROP CONSTRAINT IF EXISTS actor_payout_details_scheme_fields;

-- ═══════════════════════════════════════════════════════════════════════════
-- MIGRATION 20261005_0014: Account Security, Multi-Purpose OTPs & Audit Logs
-- ═══════════════════════════════════════════════════════════════════════════

-- 1. Add purpose column to whatsapp_otps if not exists
ALTER TABLE public.whatsapp_otps 
  ADD COLUMN IF NOT EXISTS purpose TEXT DEFAULT 'AUTH';

-- 2. Index for phone + purpose queries
CREATE INDEX IF NOT EXISTS idx_whatsapp_otps_phone_purpose 
  ON public.whatsapp_otps (phone, purpose, created_at DESC);

-- 3. Security Audit Logs Table
CREATE TABLE IF NOT EXISTS public.security_audit_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  event TEXT NOT NULL,
  details JSONB DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS for security audit logs (service role only)
ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_security_audit_logs_user_id 
  ON public.security_audit_logs (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_security_audit_logs_event 
  ON public.security_audit_logs (event, created_at DESC);

-- ═══════════════════════════════════════════════════════════════════════════
-- CONSOLIDATED MIGRATION COMPLETE
-- ═══════════════════════════════════════════════════════════════════════════



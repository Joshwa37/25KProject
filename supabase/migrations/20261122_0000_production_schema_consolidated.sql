-- ═══════════════════════════════════════════════════════════════════════════
-- ARISHU FILMS (25KProject) — CONSOLIDATED MASTER PRODUCTION SCHEMA
-- Idempotent, complete database schema definition for fresh production deployment.
-- Incorporates base schema and migrations 0001 through 0017.
-- ═══════════════════════════════════════════════════════════════════════════

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ═══════════════════════════════════════════════════════════════════════════
-- 2. CORE TABLES
-- ═══════════════════════════════════════════════════════════════════════════

-- 2.1 Profiles Table (Users & Creators)
CREATE TABLE IF NOT EXISTS public.profiles (
  id                          UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  full_name                   TEXT NOT NULL,
  email                       TEXT UNIQUE NOT NULL,
  phone                       TEXT UNIQUE NOT NULL,
  role                        TEXT NOT NULL, -- 'actor', 'director', 'creator', etc.
  bio                         TEXT,
  project_name                TEXT,
  is_subscribed               BOOLEAN DEFAULT false NOT NULL,
  
  -- Subscription & Membership metadata
  stripe_customer_id          TEXT,
  stripe_subscription_id      TEXT,
  subscription_status         TEXT DEFAULT 'inactive',
  subscription_tier           TEXT,
  subscription_period_end     TIMESTAMPTZ,
  
  -- Stripe Connect Standard Integration
  stripe_account_id           TEXT,
  stripe_onboarding_status    TEXT DEFAULT 'not_connected', -- 'not_connected', 'pending', 'active', 'restricted'
  stripe_charges_enabled      BOOLEAN DEFAULT false,
  stripe_payouts_enabled      BOOLEAN DEFAULT false,
  stripe_details_submitted    BOOLEAN DEFAULT false,
  stripe_requirements_due     TEXT[] DEFAULT '{}'::TEXT[],
  stripe_account_updated_at   TIMESTAMPTZ,
  
  created_at                  TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_profiles_stripe_account_id ON public.profiles (stripe_account_id);
CREATE INDEX IF NOT EXISTS idx_profiles_stripe_subscription ON public.profiles (stripe_subscription_id);

-- 2.2 WhatsApp OTPs Table (Auth & High-Risk Action Verification)
CREATE TABLE IF NOT EXISTS public.whatsapp_otps (
  id                          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id                     UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  phone                       TEXT NOT NULL,
  code                        TEXT, -- Legacy plaintext; nullable since migration 0012
  code_hash                   TEXT, -- HMAC-SHA256(code, SERVER_SECRET)
  purpose                     TEXT DEFAULT 'AUTH', -- 'AUTH', 'PHONE_CHANGE_CURRENT', 'PHONE_CHANGE_NEW', 'ACCOUNT_DELETE', 'CAMPAIGN_DELETE'
  attempts                    INTEGER DEFAULT 0,
  expires_at                  TIMESTAMPTZ NOT NULL,
  verified                    BOOLEAN DEFAULT false NOT NULL,
  created_at                  TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS whatsapp_otps_phone_idx ON public.whatsapp_otps (phone);
CREATE INDEX IF NOT EXISTS idx_whatsapp_otps_phone_purpose ON public.whatsapp_otps (phone, purpose, created_at DESC);
CREATE INDEX IF NOT EXISTS whatsapp_otps_phone_created_at_idx ON public.whatsapp_otps (phone, created_at DESC);

-- 2.3 Security Audit Logs Table
CREATE TABLE IF NOT EXISTS public.security_audit_logs (
  id                          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id                     UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  event                       TEXT NOT NULL,
  details                     JSONB DEFAULT '{}'::jsonb,
  ip_address                  TEXT,
  created_at                  TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_security_audit_logs_user_id ON public.security_audit_logs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_audit_logs_event ON public.security_audit_logs (event, created_at DESC);

-- 2.4 Actor / Creator Profiles Table (Public Talent & Portfolio)
CREATE TABLE IF NOT EXISTS public.actor_profiles (
  id                          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id                     UUID REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE NOT NULL,
  name                        TEXT NOT NULL,
  photo_url                   TEXT,
  dob                         DATE,
  age                         INT,
  gender                      TEXT,
  location                    TEXT,
  email                       TEXT,
  experience_years            INT DEFAULT 0,
  actor_type                  TEXT,
  skills                      TEXT[],
  languages                   TEXT[],
  availability_status         TEXT,
  photos                      TEXT[],
  showreel_url                TEXT,
  previous_work_links         TEXT[],
  height                      TEXT,
  weight                      TEXT,
  skin_tone                   TEXT,
  social_links                JSONB DEFAULT '{}'::jsonb,
  awards                      TEXT[],
  created_at                  TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2.5 Campaigns Table
CREATE TABLE IF NOT EXISTS public.campaigns (
  id                          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  creator_id                  UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  title                       TEXT NOT NULL,
  description                 TEXT,
  long_description            TEXT,
  cover_image_url             TEXT,
  project_type                TEXT NOT NULL DEFAULT 'Short Film',
  genre                       TEXT[],
  status                      TEXT DEFAULT 'Draft',
  location                    TEXT,
  currency                    TEXT NOT NULL DEFAULT 'USD',
  goal_amount                 NUMERIC(12,2) DEFAULT 0,
  raised_amount               NUMERIC(12,2) DEFAULT 0,
  backers_count               INTEGER DEFAULT 0,
  days_left                   INTEGER DEFAULT 30,
  deadline                    TIMESTAMPTZ,
  notification_status         TEXT DEFAULT 'pending',
  notification_sent_at        TIMESTAMPTZ,
  created_at                  TIMESTAMPTZ DEFAULT now(),
  updated_at                  TIMESTAMPTZ DEFAULT now()
);

-- Status lifecycle constraint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaigns_status_check') THEN
    ALTER TABLE public.campaigns DROP CONSTRAINT campaigns_status_check;
  END IF;
  ALTER TABLE public.campaigns ADD CONSTRAINT campaigns_status_check
    CHECK (status IN ('Draft', 'Under Review', 'Changes Requested', 'Approved', 'Funding Live', 'Funded', 'Completed', 'Closed', 'Rejected'));
END $$;

CREATE INDEX IF NOT EXISTS idx_campaigns_creator_status ON public.campaigns (creator_id, status);
CREATE INDEX IF NOT EXISTS idx_campaigns_status_deadline ON public.campaigns (status, deadline);
CREATE INDEX IF NOT EXISTS idx_campaigns_notification_status ON public.campaigns (notification_status, deadline);

-- 2.6 Campaign Reviews Table (Lifecycle Audit)
CREATE TABLE IF NOT EXISTS public.campaign_reviews (
  id                          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  campaign_id                 UUID REFERENCES public.campaigns(id) ON DELETE CASCADE NOT NULL,
  reviewer_id                 UUID,
  action                      TEXT NOT NULL,
  feedback                    TEXT,
  notes                       TEXT,
  previous_status             TEXT,
  new_status                  TEXT,
  created_at                  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_campaign_reviews_campaign ON public.campaign_reviews (campaign_id, created_at DESC);

-- 2.7 Admin Users Table
CREATE TABLE IF NOT EXISTS public.admin_users (
  id                          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id                     UUID REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE NOT NULL,
  email                       TEXT UNIQUE NOT NULL,
  role                        TEXT NOT NULL DEFAULT 'admin',
  created_at                  TIMESTAMPTZ DEFAULT now()
);

-- Add reviewer foreign key to campaign_reviews
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaign_reviews_reviewer_id_fkey') THEN
    ALTER TABLE public.campaign_reviews
      ADD CONSTRAINT campaign_reviews_reviewer_id_fkey
      FOREIGN KEY (reviewer_id) REFERENCES public.admin_users(user_id) ON DELETE SET NULL;
  END IF;
END $$;

-- 2.8 Payments Table (Authoritative Donation Ledger)
CREATE TABLE IF NOT EXISTS public.payments (
  id                          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  campaign_id                 UUID REFERENCES public.campaigns(id) ON DELETE SET NULL,
  creator_id                  UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  donor_id                    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  donor_name                  TEXT NOT NULL DEFAULT 'Anonymous',
  donor_email                 TEXT,
  donor_country               TEXT,
  donor_state                 TEXT,
  donor_city                  TEXT,
  amount                      NUMERIC(12,2) NOT NULL,
  platform_fee                NUMERIC(12,2) NOT NULL DEFAULT 0,
  amount_to_creator           NUMERIC(12,2) NOT NULL DEFAULT 0,
  currency                    TEXT NOT NULL DEFAULT 'USD',
  accounting_amount           NUMERIC(12,2),
  accounting_currency         TEXT DEFAULT 'USD',
  exchange_rate               NUMERIC(12,6) DEFAULT 1.0,
  stripe_exchange_rate        NUMERIC(12,6),
  payment_gateway             TEXT NOT NULL DEFAULT 'stripe',
  gateway_payment_id          TEXT,
  gateway_order_id            TEXT UNIQUE,
  gateway_transaction_id      TEXT,
  status                      TEXT NOT NULL DEFAULT 'success',
  refunded_amount             NUMERIC(12,2) DEFAULT 0,
  anonymous                   BOOLEAN DEFAULT false,
  supporter_message           TEXT,
  created_at                  TIMESTAMPTZ DEFAULT now(),
  updated_at                  TIMESTAMPTZ DEFAULT now()
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_status_check') THEN
    ALTER TABLE public.payments DROP CONSTRAINT payments_status_check;
  END IF;
  ALTER TABLE public.payments ADD CONSTRAINT payments_status_check
    CHECK (status IN ('pending', 'processing', 'success', 'failed', 'refunded', 'partially_refunded', 'cancelled'));
END $$;

CREATE INDEX IF NOT EXISTS idx_payments_campaign_status ON public.payments (campaign_id, status);
CREATE INDEX IF NOT EXISTS idx_payments_gateway_payment_id ON public.payments (gateway_payment_id);
CREATE UNIQUE INDEX IF NOT EXISTS payments_gateway_order_id_key ON public.payments (gateway_order_id) WHERE gateway_order_id IS NOT NULL;

-- 2.9 Payment Transactions Table (Lifecycle Tracking & Deduplication)
CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id                          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  campaign_id                 UUID REFERENCES public.campaigns(id) ON DELETE SET NULL,
  donor_id                    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  creator_id                  UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  donor_name                  TEXT NOT NULL DEFAULT 'Anonymous',
  donor_email                 TEXT,
  donor_country               TEXT,
  donor_state                 TEXT,
  donor_city                  TEXT,
  anonymous                   BOOLEAN DEFAULT false,
  supporter_message           TEXT,
  amount                      NUMERIC(12,2) NOT NULL,
  platform_fee                NUMERIC(12,2) DEFAULT 0,
  amount_to_creator           NUMERIC(12,2) DEFAULT 0,
  currency                    TEXT NOT NULL DEFAULT 'USD',
  accounting_amount           NUMERIC(12,2),
  accounting_currency         TEXT DEFAULT 'USD',
  exchange_rate               NUMERIC(12,6) DEFAULT 1.0,
  stripe_exchange_rate        NUMERIC(12,6),
  payment_gateway             TEXT NOT NULL DEFAULT 'stripe',
  gateway_order_id            TEXT UNIQUE,
  gateway_payment_id          TEXT,
  gateway_signature           TEXT,
  receipt                     TEXT,
  payment_method              TEXT,
  status                      TEXT NOT NULL DEFAULT 'pending',
  verification_status         TEXT DEFAULT 'unverified',
  webhook_verified            BOOLEAN DEFAULT false,
  refunded_amount             NUMERIC(12,2) DEFAULT 0,
  gateway_response            JSONB DEFAULT '{}'::jsonb,
  created_at                  TIMESTAMPTZ DEFAULT now(),
  updated_at                  TIMESTAMPTZ DEFAULT now()
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payment_transactions_status_check') THEN
    ALTER TABLE public.payment_transactions DROP CONSTRAINT payment_transactions_status_check;
  END IF;
  ALTER TABLE public.payment_transactions ADD CONSTRAINT payment_transactions_status_check
    CHECK (status IN ('pending', 'authorized', 'captured', 'completed', 'failed', 'refunded', 'partially_refunded', 'cancelled'));
END $$;

CREATE INDEX IF NOT EXISTS idx_payment_transactions_order ON public.payment_transactions (gateway_order_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_campaign ON public.payment_transactions (campaign_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_payment_id ON public.payment_transactions (gateway_payment_id);

-- 2.10 Payment Webhooks Table (Audit & Concurrency Claims)
CREATE TABLE IF NOT EXISTS public.payment_webhooks (
  id                          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  gateway                     TEXT NOT NULL,
  event_id                    TEXT,
  event_type                  TEXT NOT NULL,
  payload                     JSONB NOT NULL,
  processed                   BOOLEAN DEFAULT false,
  status                      TEXT DEFAULT 'pending',
  claim_token                 TEXT,
  claimed_at                  TIMESTAMPTZ,
  received_at                 TIMESTAMPTZ DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS payment_webhooks_event_id_key ON public.payment_webhooks (event_id) WHERE event_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payment_webhooks_received ON public.payment_webhooks (received_at DESC);

-- 2.11 Campaign Payouts Table (Campaign Settlement Ledger)
CREATE TABLE IF NOT EXISTS public.campaign_payouts (
  id                          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  campaign_id                 UUID REFERENCES public.campaigns(id) ON DELETE CASCADE NOT NULL UNIQUE,
  creator_id                  UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  amount                      NUMERIC(12,2) NOT NULL,
  platform_fee                NUMERIC(12,2) NOT NULL,
  creator_amount              NUMERIC(12,2) NOT NULL,
  currency                    TEXT NOT NULL DEFAULT 'USD',
  status                      TEXT NOT NULL DEFAULT 'pending',
  invoice_number              TEXT UNIQUE,
  fee_breakdown               JSONB,
  transfer_id                 TEXT, -- Stripe Transfer ID tr_...
  transferred_at              TIMESTAMPTZ,
  failure_reason              TEXT,
  admin_notes                 TEXT,
  created_at                  TIMESTAMPTZ DEFAULT now(),
  updated_at                  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_campaign_payouts_campaign ON public.campaign_payouts (campaign_id);
CREATE INDEX IF NOT EXISTS idx_campaign_payouts_creator ON public.campaign_payouts (creator_id);
CREATE INDEX IF NOT EXISTS idx_campaign_payouts_status ON public.campaign_payouts (status);
CREATE INDEX IF NOT EXISTS idx_campaign_payouts_transfer_id ON public.campaign_payouts (transfer_id);

-- 2.12 Creator Bank Payouts Table (Decoupled Stripe Connected Account Bank Payouts)
CREATE TABLE IF NOT EXISTS public.creator_bank_payouts (
  id                          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  stripe_payout_id            TEXT NOT NULL UNIQUE, -- po_...
  connected_account_id        TEXT NOT NULL,        -- acct_...
  creator_id                  UUID REFERENCES public.profiles(id) ON DELETE RESTRICT NOT NULL,
  amount                      NUMERIC(12,2) NOT NULL,
  currency                    TEXT NOT NULL DEFAULT 'usd',
  status                      TEXT NOT NULL DEFAULT 'pending',
  arrival_date                TIMESTAMPTZ,
  confirmed_paid_at           TIMESTAMPTZ,
  event_created_at            TIMESTAMPTZ,
  destination_type            TEXT DEFAULT 'bank_account',
  destination_bank_name       TEXT,
  destination_bank_last4      TEXT,
  failure_code                TEXT,
  failure_message             TEXT,
  created_at                  TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at                  TIMESTAMPTZ DEFAULT now() NOT NULL
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'creator_bank_payouts_status_check') THEN
    ALTER TABLE public.creator_bank_payouts ADD CONSTRAINT creator_bank_payouts_status_check
      CHECK (status IN ('pending', 'in_transit', 'paid', 'failed', 'canceled'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'creator_bank_payouts_currency_check') THEN
    ALTER TABLE public.creator_bank_payouts ADD CONSTRAINT creator_bank_payouts_currency_check
      CHECK (currency = 'usd');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'creator_bank_payouts_positive_amount') THEN
    ALTER TABLE public.creator_bank_payouts ADD CONSTRAINT creator_bank_payouts_positive_amount
      CHECK (amount > 0);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_creator_bank_payouts_creator ON public.creator_bank_payouts (creator_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_creator_bank_payouts_account ON public.creator_bank_payouts (connected_account_id);
CREATE INDEX IF NOT EXISTS idx_creator_bank_payouts_stripe_id ON public.creator_bank_payouts (stripe_payout_id);

-- 2.13 Actor Payout Details Table (Legacy UK/Manual Banking Backup)
CREATE TABLE IF NOT EXISTS public.actor_payout_details (
  id                          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id                  UUID REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE NOT NULL,
  account_holder_name         TEXT NOT NULL,
  account_number              TEXT NOT NULL,
  sort_code                   TEXT,
  country_code                TEXT NOT NULL DEFAULT 'GB',
  bank_name                   TEXT NOT NULL,
  ifsc_code                   TEXT,
  upi_id                      TEXT,
  is_verified                 BOOLEAN DEFAULT false,
  created_at                  TIMESTAMPTZ DEFAULT now(),
  updated_at                  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_actor_payout_details_profile ON public.actor_payout_details (profile_id);

-- 2.14 Membership Payments Table
CREATE TABLE IF NOT EXISTS public.membership_payments (
  id                          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id                     UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  stripe_session_id           TEXT UNIQUE,
  stripe_subscription_id      TEXT,
  stripe_customer_id          TEXT,
  amount                      NUMERIC(10,2) NOT NULL,
  currency                    TEXT NOT NULL DEFAULT 'USD',
  tier                        TEXT NOT NULL,
  billing_cycle               TEXT NOT NULL,
  status                      TEXT NOT NULL DEFAULT 'pending',
  created_at                  TIMESTAMPTZ DEFAULT now(),
  updated_at                  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_membership_payments_user ON public.membership_payments (user_id);
CREATE INDEX IF NOT EXISTS idx_membership_payments_session ON public.membership_payments (stripe_session_id);

-- ═══════════════════════════════════════════════════════════════════════════
-- 3. FUNCTIONS & RPCs
-- ═══════════════════════════════════════════════════════════════════════════

-- 3.1 Atomic Campaign Funding Increment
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
         backers_count = GREATEST(0, COALESCE(c.backers_count, 0) + p_backers),
         updated_at = now()
   WHERE c.id = p_campaign_id
  RETURNING c.raised_amount, c.backers_count
      INTO raised_amount, backers_count;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Campaign % not found', p_campaign_id;
  END IF;

  RETURN NEXT;
END;
$$;

-- 3.2 Atomic Charge Refund RPC
CREATE OR REPLACE FUNCTION public.record_charge_refund(
  p_payment_intent_id       TEXT,
  p_charge_amount           NUMERIC,
  p_charge_amount_refunded  NUMERIC,
  p_is_refunded             BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment                   public.payments%ROWTYPE;
  v_campaign                  public.campaigns%ROWTYPE;
  v_payment_match_count       INTEGER;
  v_total_txns_for_gateway    INTEGER;
  v_txn_match_count           INTEGER;
  v_matched_txn_id            UUID;
  v_txn_row_count             INTEGER;
  v_camp_row_count            INTEGER;
  v_total_accounting_usd      NUMERIC;
  v_refund_ratio              NUMERIC;
  v_target_cumulative_usd     NUMERIC;
  v_previously_refunded_usd   NUMERIC;
  v_incremental_reversal_usd  NUMERIC;
  v_is_fully_refunded         BOOLEAN;
  v_new_status                TEXT;
  v_backer_delta              INTEGER;
  v_raw_raised_amount         NUMERIC;
  v_final_raised_amount       NUMERIC;
  v_raised_discrepancy        NUMERIC;
  v_raw_backers_count         INTEGER;
  v_final_backers_count       INTEGER;
  v_backers_discrepancy       INTEGER;
BEGIN
  IF p_payment_intent_id IS NULL OR trim(p_payment_intent_id) = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_PAYMENT_INTENT_ID', 'message', 'Payment intent ID is required');
  END IF;

  IF p_charge_amount IS NULL OR p_charge_amount <= 0 OR p_charge_amount <> trunc(p_charge_amount) THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_CHARGE_AMOUNT', 'message', 'Charge amount must be a positive integer in cents');
  END IF;

  IF p_charge_amount_refunded IS NULL OR p_charge_amount_refunded < 0 OR p_charge_amount_refunded <> trunc(p_charge_amount_refunded) THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_REFUND_AMOUNT', 'message', 'Refund amount must be a non-negative integer in cents');
  END IF;

  IF p_charge_amount_refunded > p_charge_amount THEN
    RETURN jsonb_build_object('success', false, 'error', 'REFUND_EXCEEDS_CHARGE', 'message', 'Refund amount cannot exceed charge amount');
  END IF;

  IF p_is_refunded IS TRUE AND p_charge_amount_refunded < p_charge_amount THEN
    RETURN jsonb_build_object('success', false, 'error', 'INCONSISTENT_FULL_REFUND', 'message', 'Full refund flag is true but refund amount is less than total charge amount');
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_payment_intent_id)::bigint);

  SELECT COUNT(*) INTO v_payment_match_count
  FROM public.payments
  WHERE gateway_payment_id = p_payment_intent_id;

  IF v_payment_match_count = 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'PAYMENT_NOT_FOUND', 'message', 'No payment record found for gateway_payment_id: ' || p_payment_intent_id);
  END IF;

  IF v_payment_match_count > 1 THEN
    RETURN jsonb_build_object('success', false, 'error', 'MULTIPLE_PAYMENTS_MATCHED', 'message', 'Ambiguous state: multiple payments matched gateway_payment_id: ' || p_payment_intent_id);
  END IF;

  SELECT * INTO v_payment
  FROM public.payments
  WHERE gateway_payment_id = p_payment_intent_id
  FOR UPDATE;

  SELECT COUNT(*) INTO v_total_txns_for_gateway
  FROM public.payment_transactions
  WHERE gateway_payment_id = p_payment_intent_id;

  SELECT COUNT(*), MAX(id) INTO v_txn_match_count, v_matched_txn_id
  FROM public.payment_transactions
  WHERE gateway_payment_id = p_payment_intent_id
    AND status IN ('captured', 'completed', 'success', 'refunded', 'partially_refunded');

  IF v_total_txns_for_gateway > 0 AND v_txn_match_count = 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'NO_ELIGIBLE_TRANSACTION', 'message', 'Transaction exists but not in refundable state');
  END IF;

  IF v_txn_match_count > 1 THEN
    RETURN jsonb_build_object('success', false, 'error', 'MULTIPLE_TRANSACTIONS_MATCHED', 'message', 'Ambiguous state: multiple transactions matched gateway_payment_id: ' || p_payment_intent_id);
  END IF;

  IF v_matched_txn_id IS NOT NULL THEN
    PERFORM 1 FROM public.payment_transactions WHERE id = v_matched_txn_id FOR UPDATE;
  END IF;

  v_total_accounting_usd := COALESCE(v_payment.accounting_amount, v_payment.amount);
  v_refund_ratio := p_charge_amount_refunded / p_charge_amount;
  v_target_cumulative_usd := ROUND(v_total_accounting_usd * v_refund_ratio, 2);
  v_previously_refunded_usd := COALESCE(v_payment.refunded_amount, 0);

  IF v_target_cumulative_usd <= v_previously_refunded_usd THEN
    RETURN jsonb_build_object(
      'success', true,
      'idempotent', true,
      'status', v_payment.status,
      'refunded_amount', v_previously_refunded_usd,
      'message', 'Refund already recorded at or above this level'
    );
  END IF;

  v_incremental_reversal_usd := v_target_cumulative_usd - v_previously_refunded_usd;
  v_is_fully_refunded := (p_is_refunded IS TRUE) OR (p_charge_amount_refunded >= p_charge_amount) OR (v_target_cumulative_usd >= v_total_accounting_usd);

  IF v_is_fully_refunded THEN
    v_new_status := 'refunded';
    v_backer_delta := -1;
  ELSE
    v_new_status := 'partially_refunded';
    v_backer_delta := 0;
  END IF;

  UPDATE public.payments
  SET
    refunded_amount = v_target_cumulative_usd,
    status = v_new_status,
    updated_at = now()
  WHERE id = v_payment.id;

  IF v_matched_txn_id IS NOT NULL THEN
    UPDATE public.payment_transactions
    SET
      refunded_amount = v_target_cumulative_usd,
      status = v_new_status,
      updated_at = now()
    WHERE id = v_matched_txn_id;
  END IF;

  v_camp_row_count := 0;
  v_raised_discrepancy := 0;
  v_backers_discrepancy := 0;

  IF v_payment.campaign_id IS NOT NULL THEN
    SELECT * INTO v_campaign
    FROM public.campaigns
    WHERE id = v_payment.campaign_id
    FOR UPDATE;

    IF FOUND THEN
      v_camp_row_count := 1;
      v_raw_raised_amount := COALESCE(v_campaign.raised_amount, 0) - v_incremental_reversal_usd;
      v_final_raised_amount := GREATEST(0::NUMERIC, v_raw_raised_amount);
      v_raised_discrepancy := v_final_raised_amount - v_raw_raised_amount;

      v_raw_backers_count := COALESCE(v_campaign.backers_count, 0) + v_backer_delta;
      v_final_backers_count := GREATEST(0, v_raw_backers_count);
      v_backers_discrepancy := v_final_backers_count - v_raw_backers_count;

      UPDATE public.campaigns
      SET
        raised_amount = v_final_raised_amount,
        backers_count = v_final_backers_count,
        updated_at = now()
      WHERE id = v_campaign.id;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'payment_id', v_payment.id,
    'payment_intent_id', p_payment_intent_id,
    'status', v_new_status,
    'incremental_reversal_usd', v_incremental_reversal_usd,
    'cumulative_refunded_usd', v_target_cumulative_usd,
    'is_full_refund', v_is_fully_refunded,
    'campaign_id', v_payment.campaign_id,
    'campaign_updated', (v_camp_row_count > 0)
  );
END;
$$;

-- 3.3 Atomic Creator Bank Payout RPC
CREATE OR REPLACE FUNCTION public.record_creator_bank_payout(
  p_stripe_payout_id        TEXT,
  p_connected_account_id    TEXT,
  p_creator_id              UUID,
  p_amount                  NUMERIC,
  p_currency                TEXT,
  p_status                  TEXT,
  p_arrival_date            TIMESTAMPTZ,
  p_event_created_at        TIMESTAMPTZ,
  p_destination_type        TEXT DEFAULT 'bank_account',
  p_destination_bank_name   TEXT DEFAULT NULL,
  p_destination_bank_last4  TEXT DEFAULT NULL,
  p_failure_code            TEXT DEFAULT NULL,
  p_failure_message         TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing record;
  v_profile_exists boolean;
  v_creator_matches boolean;
  v_result JSONB;
BEGIN
  IF p_stripe_payout_id IS NULL OR trim(p_stripe_payout_id) = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_PAYOUT_ID', 'message', 'Payout ID is required');
  END IF;

  IF p_connected_account_id IS NULL OR trim(p_connected_account_id) = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_ACCOUNT_ID', 'message', 'Connected account ID is required');
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_AMOUNT', 'message', 'Amount must be greater than zero');
  END IF;

  IF lower(p_currency) <> 'usd' THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_CURRENCY', 'message', 'Currency must be USD');
  END IF;

  IF p_status NOT IN ('pending', 'in_transit', 'paid', 'failed', 'canceled') THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_STATUS', 'message', 'Invalid payout status: ' || p_status);
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('payout:' || p_stripe_payout_id)::bigint);

  SELECT * INTO v_existing
  FROM public.creator_bank_payouts
  WHERE stripe_payout_id = p_stripe_payout_id
  FOR UPDATE;

  IF v_existing.id IS NOT NULL THEN
    IF v_existing.creator_id <> p_creator_id OR v_existing.connected_account_id <> p_connected_account_id THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'OWNERSHIP_MISMATCH',
        'message', 'Payout ownership does not match existing record.'
      );
    END IF;

    IF v_existing.status IN ('paid', 'failed', 'canceled') THEN
      IF v_existing.status = p_status THEN
        RETURN jsonb_build_object(
          'success', true,
          'action', 'idempotent_duplicate',
          'id', v_existing.id,
          'status', v_existing.status,
          'message', 'Payout event already processed.'
        );
      ELSE
        RETURN jsonb_build_object(
          'success', false,
          'error', 'TERMINAL_STATE_CONFLICT',
          'id', v_existing.id,
          'status', v_existing.status,
          'message', 'Cannot transition payout out of terminal state: ' || v_existing.status
        );
      END IF;
    END IF;

    IF p_event_created_at IS NOT NULL AND v_existing.event_created_at IS NOT NULL THEN
      IF p_event_created_at < v_existing.event_created_at THEN
        RETURN jsonb_build_object(
          'success', true,
          'action', 'stale_event_ignored',
          'id', v_existing.id,
          'status', v_existing.status,
          'message', 'Stale event arrived out of order. Current state preserved.'
        );
      END IF;
    END IF;

    UPDATE public.creator_bank_payouts
    SET
      status = p_status,
      arrival_date = COALESCE(p_arrival_date, v_existing.arrival_date),
      confirmed_paid_at = CASE WHEN p_status = 'paid' THEN now() ELSE v_existing.confirmed_paid_at END,
      event_created_at = COALESCE(p_event_created_at, v_existing.event_created_at),
      destination_type = COALESCE(p_destination_type, v_existing.destination_type),
      destination_bank_name = COALESCE(p_destination_bank_name, v_existing.destination_bank_name),
      destination_bank_last4 = COALESCE(p_destination_bank_last4, v_existing.destination_bank_last4),
      failure_code = CASE WHEN p_status IN ('failed', 'canceled') THEN p_failure_code ELSE v_existing.failure_code END,
      failure_message = CASE WHEN p_status IN ('failed', 'canceled') THEN p_failure_message ELSE v_existing.failure_message END,
      updated_at = now()
    WHERE id = v_existing.id;

    RETURN jsonb_build_object(
      'success', true,
      'action', 'updated',
      'id', v_existing.id,
      'status', p_status
    );
  ELSE
    SELECT EXISTS (
      SELECT 1 FROM public.profiles WHERE id = p_creator_id AND stripe_account_id = p_connected_account_id
    ) INTO v_creator_matches;

    IF NOT v_creator_matches THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'CREATOR_ACCOUNT_MISMATCH',
        'message', 'No active profile found matching creator_id and connected_account_id.'
      );
    END IF;

    INSERT INTO public.creator_bank_payouts (
      stripe_payout_id,
      connected_account_id,
      creator_id,
      amount,
      currency,
      status,
      arrival_date,
      confirmed_paid_at,
      event_created_at,
      destination_type,
      destination_bank_name,
      destination_bank_last4,
      failure_code,
      failure_message,
      created_at,
      updated_at
    ) VALUES (
      p_stripe_payout_id,
      p_connected_account_id,
      p_creator_id,
      p_amount,
      lower(p_currency),
      p_status,
      p_arrival_date,
      CASE WHEN p_status = 'paid' THEN now() ELSE NULL END,
      p_event_created_at,
      p_destination_type,
      p_destination_bank_name,
      p_destination_bank_last4,
      p_failure_code,
      p_failure_message,
      now(),
      now()
    ) RETURNING id INTO v_result;

    RETURN jsonb_build_object(
      'success', true,
      'action', 'created',
      'id', (v_result->>'id')::text,
      'status', p_status
    );
  END IF;
END;
$$;

-- 3.4 Campaign Lifecycle Triggers & Guards
CREATE OR REPLACE FUNCTION public.campaign_is_terminal(p_status TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT p_status IN ('Completed', 'Closed', 'Rejected');
$$;

CREATE OR REPLACE FUNCTION public.enforce_active_campaign_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_active_count INTEGER;
BEGIN
  IF public.campaign_is_terminal(NEW.status) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.status = NEW.status AND OLD.creator_id = NEW.creator_id THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*) INTO v_active_count
    FROM public.campaigns
   WHERE creator_id = NEW.creator_id
     AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::UUID)
     AND NOT public.campaign_is_terminal(status);

  IF v_active_count >= 1 THEN
    RAISE EXCEPTION 'A creator may only have one active campaign at a time (currently has %, max is 1).',
      v_active_count
      USING ERRCODE = 'check_violation',
            HINT    = 'Wait for your current campaign to complete, or close it before launching a new one.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_active_campaign_limit ON public.campaigns;
CREATE TRIGGER trg_enforce_active_campaign_limit
  BEFORE INSERT OR UPDATE OF status, creator_id ON public.campaigns
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_active_campaign_limit();

CREATE OR REPLACE FUNCTION public.prevent_funded_campaign_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payments_count INTEGER;
BEGIN
  IF COALESCE(OLD.raised_amount, 0) > 0 THEN
    RAISE EXCEPTION 'Cannot delete campaign "%" (%): it has raised % % in contributions.',
      OLD.title, OLD.id, OLD.raised_amount, OLD.currency
      USING ERRCODE = 'foreign_key_violation',
            HINT    = 'Campaigns with financial history must be closed rather than deleted.';
  END IF;

  SELECT COUNT(*) INTO v_payments_count
    FROM public.payments
   WHERE campaign_id = OLD.id
     AND status IN ('success', 'refunded', 'partially_refunded');

  IF v_payments_count > 0 THEN
    RAISE EXCEPTION 'Cannot delete campaign "%" (%): % contribution records exist.',
      OLD.title, OLD.id, v_payments_count
      USING ERRCODE = 'foreign_key_violation',
            HINT    = 'Campaigns with confirmed payments cannot be deleted.';
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_funded_campaign_delete ON public.campaigns;
CREATE TRIGGER trg_prevent_funded_campaign_delete
  BEFORE DELETE ON public.campaigns
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_funded_campaign_delete();

-- ═══════════════════════════════════════════════════════════════════════════
-- 4. PRIVACY VIEWS
-- ═══════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE VIEW public.campaign_supporters AS
  SELECT
    p.id,
    p.campaign_id,
    p.creator_id,
    CASE WHEN p.anonymous THEN 'Anonymous' ELSE p.donor_name END AS display_name,
    p.amount,
    p.currency,
    p.supporter_message,
    p.created_at
  FROM public.payments p
  WHERE p.status = 'success';

-- ═══════════════════════════════════════════════════════════════════════════
-- 5. ROW LEVEL SECURITY (RLS) POLICIES
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_otps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.actor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_bank_payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.actor_payout_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_payments ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
DROP POLICY IF EXISTS "Public profiles are viewable by everyone." ON public.profiles;
CREATE POLICY "Public profiles are viewable by everyone." ON public.profiles FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can insert their own profile." ON public.profiles;
CREATE POLICY "Users can insert their own profile." ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile." ON public.profiles;
CREATE POLICY "Users can update own profile." ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Actor Profiles Policies
DROP POLICY IF EXISTS "Actor profiles are viewable by everyone." ON public.actor_profiles;
CREATE POLICY "Actor profiles are viewable by everyone." ON public.actor_profiles FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can insert their own actor profile." ON public.actor_profiles;
CREATE POLICY "Users can insert their own actor profile." ON public.actor_profiles FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own actor profile." ON public.actor_profiles;
CREATE POLICY "Users can update their own actor profile." ON public.actor_profiles FOR UPDATE USING (auth.uid() = user_id);

-- Campaigns Policies
DROP POLICY IF EXISTS "Public read campaigns" ON public.campaigns;
CREATE POLICY "Public read campaigns" ON public.campaigns FOR SELECT USING (true);

DROP POLICY IF EXISTS "Creator insert campaign" ON public.campaigns;
CREATE POLICY "Creator insert campaign" ON public.campaigns FOR INSERT WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Creator update campaign" ON public.campaigns;
CREATE POLICY "Creator update campaign" ON public.campaigns FOR UPDATE USING (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Creator delete campaign" ON public.campaigns;
CREATE POLICY "Creator delete campaign" ON public.campaigns FOR DELETE USING (auth.uid() = creator_id);

-- Campaign Reviews Policies
DROP POLICY IF EXISTS "Creators view reviews for own campaigns" ON public.campaign_reviews;
CREATE POLICY "Creators view reviews for own campaigns" ON public.campaign_reviews FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.campaigns c WHERE c.id = campaign_reviews.campaign_id AND c.creator_id = auth.uid()));

-- Payments & Privacy Policies
DROP POLICY IF EXISTS "Donors read own payments" ON public.payments;
CREATE POLICY "Donors read own payments" ON public.payments FOR SELECT USING (auth.uid() = donor_id);

DROP POLICY IF EXISTS "Creators read own campaign payments" ON public.payments;
CREATE POLICY "Creators read own campaign payments" ON public.payments FOR SELECT USING (auth.uid() = creator_id);

-- Payment Transactions Policies
DROP POLICY IF EXISTS "Donors can read own transactions" ON public.payment_transactions;
CREATE POLICY "Donors can read own transactions" ON public.payment_transactions FOR SELECT USING (auth.uid() = donor_id);

DROP POLICY IF EXISTS "Creators can read transactions for their campaigns" ON public.payment_transactions;
CREATE POLICY "Creators can read transactions for their campaigns" ON public.payment_transactions FOR SELECT USING (auth.uid() = creator_id);

-- Campaign Payouts Policies
DROP POLICY IF EXISTS "Creators read own payouts" ON public.campaign_payouts;
CREATE POLICY "Creators read own payouts" ON public.campaign_payouts FOR SELECT USING (auth.uid() = creator_id);

-- Creator Bank Payouts Policies
DROP POLICY IF EXISTS "Creators read own bank payouts" ON public.creator_bank_payouts;
CREATE POLICY "Creators read own bank payouts" ON public.creator_bank_payouts FOR SELECT USING (auth.uid() = creator_id);

-- Actor Payout Details Policies
DROP POLICY IF EXISTS "Actor can read own payout details" ON public.actor_payout_details;
CREATE POLICY "Actor can read own payout details" ON public.actor_payout_details FOR SELECT USING (auth.uid() = profile_id);

DROP POLICY IF EXISTS "Actor can insert own payout details" ON public.actor_payout_details;
CREATE POLICY "Actor can insert own payout details" ON public.actor_payout_details FOR INSERT WITH CHECK (auth.uid() = profile_id);

DROP POLICY IF EXISTS "Actor can update own payout details" ON public.actor_payout_details;
CREATE POLICY "Actor can update own payout details" ON public.actor_payout_details FOR UPDATE USING (auth.uid() = profile_id);

-- Membership Payments Policies
DROP POLICY IF EXISTS "Users can view own membership payments" ON public.membership_payments;
CREATE POLICY "Users can view own membership payments" ON public.membership_payments FOR SELECT USING (auth.uid() = user_id);

-- Admin Users Policies
DROP POLICY IF EXISTS "Admins can view admin users" ON public.admin_users;
CREATE POLICY "Admins can view admin users" ON public.admin_users FOR SELECT USING (auth.uid() = user_id);

-- ═══════════════════════════════════════════════════════════════════════════
-- 6. PERMISSIONS & SERVICE ROLE GRANTS
-- ═══════════════════════════════════════════════════════════════════════════

REVOKE ALL ON FUNCTION public.increment_campaign_funding(UUID, NUMERIC, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_campaign_funding(UUID, NUMERIC, INTEGER) TO service_role;

REVOKE ALL ON FUNCTION public.record_charge_refund(TEXT, NUMERIC, NUMERIC, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_charge_refund(TEXT, NUMERIC, NUMERIC, BOOLEAN) TO service_role;

REVOKE ALL ON FUNCTION public.record_creator_bank_payout(TEXT, TEXT, UUID, NUMERIC, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_creator_bank_payout(TEXT, TEXT, UUID, NUMERIC, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- Grant selective browser column privileges for client-side forms
REVOKE UPDATE ON public.profiles FROM anon, authenticated;
GRANT UPDATE (full_name, role, bio, project_name) ON public.profiles TO authenticated;

REVOKE INSERT ON public.profiles FROM anon, authenticated;
GRANT INSERT (id, full_name, email, phone, role, bio, project_name) ON public.profiles TO authenticated;

REVOKE UPDATE ON public.campaigns FROM anon, authenticated;
GRANT UPDATE (title, description, long_description, cover_image_url, project_type, genre, status, location, goal_amount, days_left, deadline, currency) ON public.campaigns TO authenticated;

REVOKE INSERT ON public.campaigns FROM anon, authenticated;
GRANT INSERT (creator_id, title, description, long_description, cover_image_url, project_type, genre, status, location, goal_amount, days_left, deadline, currency) ON public.campaigns TO authenticated;

-- Allow public read of campaign_supporters view
GRANT SELECT ON public.campaign_supporters TO anon, authenticated;

-- Ensure service_role has full management privileges across all tables
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

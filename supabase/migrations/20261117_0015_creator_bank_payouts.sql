-- ═══════════════════════════════════════════════════════════════════════════
-- Migration: 20261117_0015_creator_bank_payouts.sql
-- Dedicated Creator-Level Stripe Bank Payout Ledger (Decoupled from Campaign Settlements)
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.creator_bank_payouts (
  id                      UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  stripe_payout_id        TEXT NOT NULL UNIQUE, -- po_...
  connected_account_id    TEXT NOT NULL,        -- acct_...
  creator_id              UUID REFERENCES public.profiles(id) ON DELETE RESTRICT NOT NULL,
  
  -- Payout financial details (Strict USD only)
  amount                  NUMERIC(12,2) NOT NULL,
  currency                TEXT NOT NULL DEFAULT 'usd',
  
  -- Stripe Payout Status: 'pending' | 'in_transit' | 'paid' | 'failed' | 'canceled'
  status                  TEXT NOT NULL DEFAULT 'pending',
  
  -- Banking and Delivery Timestamps
  arrival_date            TIMESTAMPTZ, -- Projected bank delivery estimate from Stripe (payout.arrival_date)
  confirmed_paid_at       TIMESTAMPTZ, -- Authoritative confirmation timestamp from Stripe payout.paid event
  event_created_at        TIMESTAMPTZ, -- Timestamp of the Stripe event for out-of-order protection
  
  -- Safe Bank Destination Metadata (non-sensitive)
  destination_type        TEXT, -- 'bank_account' | 'card'
  destination_bank_name   TEXT, -- e.g. "STRIPE TEST BANK"
  destination_bank_last4  TEXT, -- e.g. "6789"
  
  -- Failure Tracking
  failure_code            TEXT,
  failure_message         TEXT,
  
  created_at              TIMESTAMPTZ DEFAULT now(),
  updated_at              TIMESTAMPTZ DEFAULT now()
);

-- Fast lookup indexes
CREATE INDEX IF NOT EXISTS idx_creator_bank_payouts_creator 
  ON public.creator_bank_payouts (creator_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_creator_bank_payouts_account 
  ON public.creator_bank_payouts (connected_account_id);

CREATE INDEX IF NOT EXISTS idx_creator_bank_payouts_stripe_id 
  ON public.creator_bank_payouts (stripe_payout_id);

-- Status and currency constraints
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'creator_bank_payouts_status_check') THEN
    ALTER TABLE public.creator_bank_payouts
      ADD CONSTRAINT creator_bank_payouts_status_check
      CHECK (status IN ('pending', 'in_transit', 'paid', 'failed', 'canceled'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'creator_bank_payouts_currency_check') THEN
    ALTER TABLE public.creator_bank_payouts
      ADD CONSTRAINT creator_bank_payouts_currency_check
      CHECK (currency = 'usd');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'creator_bank_payouts_positive_amount') THEN
    ALTER TABLE public.creator_bank_payouts
      ADD CONSTRAINT creator_bank_payouts_positive_amount
      CHECK (amount > 0);
  END IF;
END $$;

-- Row Level Security
ALTER TABLE public.creator_bank_payouts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Creators read own bank payouts" ON public.creator_bank_payouts;
CREATE POLICY "Creators read own bank payouts"
  ON public.creator_bank_payouts FOR SELECT
  USING (auth.uid() = creator_id);

-- Restrict mutations on table to service role only
REVOKE ALL ON TABLE public.creator_bank_payouts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.creator_bank_payouts TO authenticated;
GRANT ALL ON TABLE public.creator_bank_payouts TO service_role;

-- ═══════════════════════════════════════════════════════════════════════════
-- Atomic Database Function: record_creator_bank_payout
-- Concurrency-safe via transaction-scoped advisory locks, transactional validation,
-- ownership check, terminal state conflict protection, and monotonic event ordering.
-- ═══════════════════════════════════════════════════════════════════════════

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
  v_existing public.creator_bank_payouts%ROWTYPE;
  v_confirmed_paid_at TIMESTAMPTZ;
BEGIN
  -- 1. Input Validation
  IF p_stripe_payout_id IS NULL OR NOT (p_stripe_payout_id LIKE 'po_%') THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_PAYOUT_ID', 'message', 'Payout ID must start with po_');
  END IF;

  IF p_connected_account_id IS NULL OR NOT (p_connected_account_id LIKE 'acct_%') THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_CONNECTED_ACCOUNT_ID', 'message', 'Account ID must start with acct_');
  END IF;

  IF p_creator_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'MISSING_CREATOR_ID');
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_AMOUNT', 'message', 'Amount must be a positive number');
  END IF;

  -- USD-only currency validation
  IF p_currency IS NULL OR lower(trim(p_currency)) <> 'usd' THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_CURRENCY', 'message', 'Currency must be USD');
  END IF;

  IF p_status NOT IN ('pending', 'in_transit', 'paid', 'failed', 'canceled') THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_STATUS', 'message', 'Unsupported payout status');
  END IF;

  IF p_event_created_at IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'MISSING_EVENT_TIMESTAMP', 'message', 'Event timestamp is required');
  END IF;

  -- 2. Transaction-Scoped Advisory Lock
  -- Serializes concurrent first-time inserts for the same payout ID.
  -- Automatically releases when this transaction commits or rolls back.
  PERFORM pg_advisory_xact_lock(hashtext(p_stripe_payout_id)::bigint);

  -- 3. Concurrency Lock: Select existing row with FOR UPDATE
  SELECT * INTO v_existing
  FROM public.creator_bank_payouts
  WHERE stripe_payout_id = p_stripe_payout_id
  FOR UPDATE;

  IF FOUND THEN
    -- 4. Ownership Immutability Check
    IF v_existing.connected_account_id <> p_connected_account_id THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'OWNERSHIP_MISMATCH_ACCOUNT',
        'message', 'Payout ID is already bound to a different connected account'
      );
    END IF;

    IF v_existing.creator_id <> p_creator_id THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'OWNERSHIP_MISMATCH_CREATOR',
        'message', 'Payout ID is already bound to a different creator profile'
      );
    END IF;

    -- 5. Conflicting Terminal State Protection
    -- Once a payout is marked 'paid' or 'failed' or 'canceled', it cannot transition to a different status
    IF v_existing.status IN ('paid', 'failed', 'canceled') AND v_existing.status <> p_status THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'TERMINAL_STATE_CONFLICT',
        'current_status', v_existing.status,
        'incoming_status', p_status,
        'message', format('Cannot transition terminal status %s to %s', v_existing.status, p_status)
      );
    END IF;

    -- 6. Monotonic Timestamp Protection (Reject out-of-order delayed events)
    IF v_existing.event_created_at IS NOT NULL AND p_event_created_at < v_existing.event_created_at THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'OUT_OF_ORDER_EVENT',
        'current_event_at', v_existing.event_created_at,
        'incoming_event_at', p_event_created_at,
        'message', 'Incoming event timestamp is older than recorded event timestamp'
      );
    END IF;

    -- Compute confirmed_paid_at
    IF p_status = 'paid' THEN
      v_confirmed_paid_at := COALESCE(v_existing.confirmed_paid_at, p_event_created_at);
    ELSE
      v_confirmed_paid_at := v_existing.confirmed_paid_at;
    END IF;

    -- 7. Atomic Update
    UPDATE public.creator_bank_payouts
    SET
      amount                 = p_amount,
      currency               = 'usd',
      status                 = p_status,
      arrival_date           = COALESCE(p_arrival_date, v_existing.arrival_date),
      confirmed_paid_at      = v_confirmed_paid_at,
      event_created_at       = GREATEST(COALESCE(v_existing.event_created_at, p_event_created_at), p_event_created_at),
      destination_type       = COALESCE(p_destination_type, v_existing.destination_type),
      destination_bank_name  = COALESCE(p_destination_bank_name, v_existing.destination_bank_name),
      destination_bank_last4 = COALESCE(p_destination_bank_last4, v_existing.destination_bank_last4),
      failure_code           = COALESCE(p_failure_code, v_existing.failure_code),
      failure_message        = COALESCE(p_failure_message, v_existing.failure_message),
      updated_at             = now()
    WHERE stripe_payout_id = p_stripe_payout_id;

    RETURN jsonb_build_object('success', true, 'action', 'updated', 'status', p_status);
  ELSE
    -- 8. Atomic Insert
    IF p_status = 'paid' THEN
      v_confirmed_paid_at := p_event_created_at;
    ELSE
      v_confirmed_paid_at := NULL;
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
      'usd',
      p_status,
      p_arrival_date,
      v_confirmed_paid_at,
      p_event_created_at,
      p_destination_type,
      p_destination_bank_name,
      p_destination_bank_last4,
      p_failure_code,
      p_failure_message,
      now(),
      now()
    );

    RETURN jsonb_build_object('success', true, 'action', 'inserted', 'status', p_status);
  END IF;
END;
$$;

-- ═══════════════════════════════════════════════════════════════════════════
-- SECURITY DEFINER Permissions Hardening
-- Revoke execution from PUBLIC, anon, authenticated.
-- Grant execution strictly and exclusively to service_role.
-- ═══════════════════════════════════════════════════════════════════════════

REVOKE ALL ON FUNCTION public.record_creator_bank_payout(
  TEXT, TEXT, UUID, NUMERIC, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, TEXT, TEXT, TEXT
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.record_creator_bank_payout(
  TEXT, TEXT, UUID, NUMERIC, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, TEXT, TEXT, TEXT
) TO service_role;

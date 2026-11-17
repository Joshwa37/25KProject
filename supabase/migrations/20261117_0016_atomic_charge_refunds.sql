-- =============================================================================
-- Migration: 20261117_0016_atomic_charge_refunds.sql
-- Dedicated Atomic Charge Refund RPC for Payments, Transactions & Campaigns
-- Concurrency-safe via transaction-scoped advisory locks, row locks,
-- authoritative USD accounting, and atomic rollback on any partial failure.
-- =============================================================================

-- 1. Ensure status check constraints permit 'partially_refunded'
-- Preserves all current production statuses for backward compatibility.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_status_check') THEN
    ALTER TABLE public.payments DROP CONSTRAINT payments_status_check;
  END IF;
  ALTER TABLE public.payments
    ADD CONSTRAINT payments_status_check
    CHECK (status IN ('pending','processing','success','failed','refunded','partially_refunded','cancelled'));

  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payment_transactions_status_check') THEN
    ALTER TABLE public.payment_transactions DROP CONSTRAINT payment_transactions_status_check;
  END IF;
  ALTER TABLE public.payment_transactions
    ADD CONSTRAINT payment_transactions_status_check
    CHECK (status IN ('pending','authorized','captured','completed','failed','refunded','partially_refunded','cancelled'));
END $$;

-- 2. Atomic Database Function: record_charge_refund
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
  -- 1. Input Validation
  IF p_payment_intent_id IS NULL OR trim(p_payment_intent_id) = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_PAYMENT_INTENT_ID', 'message', 'Payment intent ID is required');
  END IF;

  -- Validate charge amount is a positive integer in Stripe cents
  IF p_charge_amount IS NULL OR p_charge_amount <= 0 OR p_charge_amount <> trunc(p_charge_amount) THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_CHARGE_AMOUNT', 'message', 'Charge amount must be a positive integer in cents');
  END IF;

  -- Validate refund amount is a non-negative integer in Stripe cents
  IF p_charge_amount_refunded IS NULL OR p_charge_amount_refunded < 0 OR p_charge_amount_refunded <> trunc(p_charge_amount_refunded) THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_REFUND_AMOUNT', 'message', 'Refund amount must be a non-negative integer in cents');
  END IF;

  -- Validate refund amount does not exceed total charge amount
  IF p_charge_amount_refunded > p_charge_amount THEN
    RETURN jsonb_build_object('success', false, 'error', 'REFUND_EXCEEDS_CHARGE', 'message', 'Refund amount cannot exceed charge amount');
  END IF;

  -- Reject inconsistent full refund inputs (p_is_refunded true but amount_refunded < charge_amount)
  IF p_is_refunded IS TRUE AND p_charge_amount_refunded < p_charge_amount THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'INCONSISTENT_FULL_REFUND',
      'message', 'Full refund flag is true but refund amount is less than total charge amount'
    );
  END IF;

  -- 2. Transaction-Scoped Advisory Lock
  -- Serializes concurrent refund events targeting the same payment intent ID.
  -- Automatically releases when the transaction commits or rolls back.
  PERFORM pg_advisory_xact_lock(hashtext(p_payment_intent_id)::bigint);

  -- 3. Payment Lookup: Must match exactly one payment record (no silent arbitrary picks)
  SELECT COUNT(*) INTO v_payment_match_count
  FROM public.payments
  WHERE gateway_payment_id = p_payment_intent_id
     OR stripe_payment_intent_id = p_payment_intent_id;

  IF v_payment_match_count = 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'PAYMENT_NOT_FOUND',
      'message', format('No payment record found for gateway ID %s', p_payment_intent_id)
    );
  ELSIF v_payment_match_count > 1 THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'AMBIGUOUS_PAYMENT_MATCH',
      'message', format('Multiple payment records (%s) found for gateway ID %s', v_payment_match_count, p_payment_intent_id)
    );
  END IF;

  -- Concurrency Lock: Select existing unique payment row with FOR UPDATE
  SELECT * INTO v_payment
  FROM public.payments
  WHERE gateway_payment_id = p_payment_intent_id
     OR stripe_payment_intent_id = p_payment_intent_id
  FOR UPDATE;

  -- 4. Validate payment accounting amount is positive and valid
  v_total_accounting_usd := COALESCE(v_payment.accounting_amount, v_payment.amount, 0::NUMERIC);
  IF v_total_accounting_usd IS NULL OR v_total_accounting_usd <= 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'INVALID_PAYMENT_ACCOUNTING_AMOUNT',
      'message', format('Payment %s has an invalid or non-positive accounting amount (%s)', v_payment.id, v_total_accounting_usd)
    );
  END IF;

  -- 5. Fast-path: if already marked fully refunded, return idempotent acknowledgement
  IF v_payment.status = 'refunded' THEN
    RETURN jsonb_build_object(
      'success', true,
      'action', 'already_refunded',
      'payment_id', v_payment.id,
      'status', v_payment.status,
      'refunded_accounting_amount', v_payment.refunded_accounting_amount,
      'message', 'Payment is already fully refunded in ledger'
    );
  END IF;

  -- 6. Authoritative USD Accounting Calculations
  v_refund_ratio := LEAST(1.0::NUMERIC, p_charge_amount_refunded::NUMERIC / p_charge_amount::NUMERIC);
  v_previously_refunded_usd := COALESCE(v_payment.refunded_accounting_amount, 0::NUMERIC);

  -- Determine full refund state:
  -- Only fully refunded if 100% of charge cents is refunded or full-refund flag is true with full amount
  v_is_fully_refunded := (p_charge_amount_refunded = p_charge_amount) OR (p_is_refunded IS TRUE);

  IF v_is_fully_refunded THEN
    -- Full refund: target cumulative MUST equal the exact full accounting amount
    v_target_cumulative_usd := v_total_accounting_usd;
    v_new_status := 'refunded';
    v_backer_delta := -1;
  ELSE
    -- Partial refund: proportional calculation
    v_target_cumulative_usd := round(v_total_accounting_usd * v_refund_ratio, 2);
    IF v_target_cumulative_usd >= v_total_accounting_usd THEN
      v_target_cumulative_usd := v_total_accounting_usd;
      v_new_status := 'refunded';
      v_backer_delta := -1;
    ELSE
      v_new_status := 'partially_refunded';
      v_backer_delta := 0;
    END IF;
  END IF;

  v_incremental_reversal_usd := round(v_target_cumulative_usd - v_previously_refunded_usd, 2);

  -- 7. Idempotency Check: if incoming refund <= previously recorded refund, stop here
  IF v_incremental_reversal_usd <= 0 THEN
    RETURN jsonb_build_object(
      'success', true,
      'action', 'already_refunded',
      'payment_id', v_payment.id,
      'status', v_payment.status,
      'target_cumulative_refund_usd', v_target_cumulative_usd,
      'previously_refunded_usd', v_previously_refunded_usd,
      'message', format('Refund already recorded up to $%s USD (target: $%s USD). No incremental reversal needed.', v_previously_refunded_usd, v_target_cumulative_usd)
    );
  END IF;

  -- 8. Transaction Targeting & Validation:
  -- Check total transactions recorded for this gateway ID
  SELECT COUNT(*) INTO v_total_txns_for_gateway
  FROM public.payment_transactions
  WHERE gateway_payment_id = p_payment_intent_id
     OR stripe_payment_intent_id = p_payment_intent_id;

  IF v_total_txns_for_gateway > 0 THEN
    -- Transaction records exist for this gateway ID: strictly enforce NULL-safe match
    SELECT COUNT(*), max(id::text)::uuid INTO v_txn_match_count, v_matched_txn_id
    FROM public.payment_transactions
    WHERE (gateway_payment_id = p_payment_intent_id OR stripe_payment_intent_id = p_payment_intent_id)
      AND campaign_id IS NOT DISTINCT FROM v_payment.campaign_id
      AND gateway_order_id IS NOT DISTINCT FROM v_payment.gateway_order_id;

    IF v_txn_match_count = 0 THEN
      RAISE EXCEPTION 'No payment_transactions record found for gateway ID % (expected exactly 1 matching transaction)', p_payment_intent_id;
    ELSIF v_txn_match_count > 1 THEN
      RAISE EXCEPTION 'Multiple payment_transactions records (%) found for gateway ID %', v_txn_match_count, p_payment_intent_id;
    END IF;
  ELSE
    -- Legacy payment-only record: no transaction rows exist for this gateway ID in payment_transactions
    v_txn_match_count := 0;
    v_matched_txn_id := NULL;
  END IF;

  -- 9. Atomic Step A: Update public.payments
  UPDATE public.payments
  SET status = v_new_status,
      refunded_accounting_amount = v_target_cumulative_usd,
      refunded_amount = round(p_charge_amount_refunded / 100.0, 2),
      updated_at = now()
  WHERE id = v_payment.id;

  -- 10. Atomic Step B: Update public.payment_transactions if present
  IF v_matched_txn_id IS NOT NULL THEN
    UPDATE public.payment_transactions
    SET status = v_new_status,
        refunded_accounting_amount = v_target_cumulative_usd,
        refunded_amount = round(p_charge_amount_refunded / 100.0, 2),
        updated_at = now()
    WHERE id = v_matched_txn_id;

    GET DIAGNOSTICS v_txn_row_count = ROW_COUNT;
    IF v_txn_row_count <> 1 THEN
      RAISE EXCEPTION 'Failed to update transaction %: expected 1 row, got %', v_matched_txn_id, v_txn_row_count;
    END IF;
  END IF;

  -- 11. Atomic Step C: Adjust campaign raised amount and backer count with discrepancy detection
  IF v_payment.campaign_id IS NOT NULL THEN
    SELECT * INTO v_campaign
    FROM public.campaigns
    WHERE id = v_payment.campaign_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Campaign % not found for payment %', v_payment.campaign_id, v_payment.id;
    END IF;

    v_raw_raised_amount := COALESCE(v_campaign.raised_amount, 0::NUMERIC) - v_incremental_reversal_usd;
    v_raw_backers_count := COALESCE(v_campaign.backers_count, 0) + v_backer_delta;
    v_raised_discrepancy := 0::NUMERIC;
    v_backers_discrepancy := 0;

    -- Detect and report underflow/deficit rather than silently clamping
    IF v_raw_raised_amount < 0 THEN
      v_raised_discrepancy := abs(v_raw_raised_amount);
      v_final_raised_amount := 0::NUMERIC;
      RAISE WARNING 'Campaign % raised_amount underflow by % USD during refund of payment % (gateway ID %)',
        v_payment.campaign_id, v_raised_discrepancy, v_payment.id, p_payment_intent_id;
    ELSE
      v_final_raised_amount := v_raw_raised_amount;
    END IF;

    IF v_raw_backers_count < 0 THEN
      v_backers_discrepancy := abs(v_raw_backers_count);
      v_final_backers_count := 0;
      RAISE WARNING 'Campaign % backers_count underflow by % during refund of payment % (gateway ID %)',
        v_payment.campaign_id, v_backers_discrepancy, v_payment.id, p_payment_intent_id;
    ELSE
      v_final_backers_count := v_raw_backers_count;
    END IF;

    UPDATE public.campaigns
    SET raised_amount = v_final_raised_amount,
        backers_count = v_final_backers_count,
        updated_at = now()
    WHERE id = v_payment.campaign_id;

    GET DIAGNOSTICS v_camp_row_count = ROW_COUNT;
    IF v_camp_row_count = 0 THEN
      RAISE EXCEPTION 'Campaign % not found during update for payment %', v_payment.campaign_id, v_payment.id;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'action', v_new_status,
    'payment_id', v_payment.id,
    'campaign_id', v_payment.campaign_id,
    'incremental_reversal_usd', v_incremental_reversal_usd,
    'target_cumulative_refund_usd', v_target_cumulative_usd,
    'backer_delta', v_backer_delta,
    'accounting_discrepancy', (v_raised_discrepancy > 0 OR v_backers_discrepancy > 0),
    'raised_amount_deficit_usd', v_raised_discrepancy,
    'backers_count_deficit', v_backers_discrepancy,
    'transaction_updated', (v_matched_txn_id IS NOT NULL),
    'legacy_reconciliation', (v_matched_txn_id IS NULL)
  );
END;
$$;

-- Security & Permissions Hardening
-- Revoke execution from public, anon, and authenticated
REVOKE ALL ON FUNCTION public.record_charge_refund(TEXT, NUMERIC, NUMERIC, BOOLEAN) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_charge_refund(TEXT, NUMERIC, NUMERIC, BOOLEAN) FROM anon;
REVOKE ALL ON FUNCTION public.record_charge_refund(TEXT, NUMERIC, NUMERIC, BOOLEAN) FROM authenticated;

-- Grant execution strictly to service_role only
GRANT EXECUTE ON FUNCTION public.record_charge_refund(TEXT, NUMERIC, NUMERIC, BOOLEAN) TO service_role;

-- =============================================================================
-- Migration: 20261118_0017_backfill_legacy_payment_transactions.sql
-- Safe, idempotent backfill of historical legacy payment records into
-- public.payment_transactions to ensure 1-to-1 dual-ledger consistency.
-- Only inserts missing records; never overwrites or mutates existing rows.
--
-- Strict Reconciliation & Concurrency Policy:
-- 1. Serialized by transaction-scoped advisory lock to prevent concurrent duplicate inserts.
-- 2. Disallows ambiguous duplicate source records from being backfilled automatically;
--    records with conflicting or duplicate identifiers within payments are preserved
--    for manual operator reconciliation.
-- 3. Preserves historical non-USD currencies (e.g. INR records retain INR currency
--    and INR accounting_currency; never converted or defaulted to USD).
-- 4. Requires verified stable identifiers (gateway_payment_id, verified Stripe pi_*,
--    or gateway_order_id); records without reliable identifiers are preserved for
--    manual reconciliation.
-- 5. Cross-validates available identifiers so that conflicting identifiers (such as
--    mismatched campaign_id or gateway_order_id) never silently suppress a payment.
-- 6. Only copies between gateway_payment_id and stripe_payment_intent_id when verified
--    to be an authentic Stripe PaymentIntent ID (starting with 'pi_').
-- =============================================================================

-- Serialize concurrent executions
SELECT pg_advisory_xact_lock(hashtext('migration_20261118_0017_backfill_legacy_payment_transactions'));

WITH unique_source_payments AS (
  SELECT p.*
  FROM public.payments p
  WHERE (
    -- Source record must possess at least one stable, reliable gateway or order identifier.
    -- Records without reliable identifiers are preserved for manual reconciliation.
    p.gateway_payment_id IS NOT NULL OR
    (p.stripe_payment_intent_id IS NOT NULL AND p.stripe_payment_intent_id LIKE 'pi_%') OR
    p.gateway_order_id IS NOT NULL
  )
  -- Disallow ambiguous duplicate records within public.payments itself
  AND NOT EXISTS (
    SELECT 1 FROM public.payments p2
    WHERE p2.id <> p.id
      AND (
        (p.gateway_payment_id IS NOT NULL AND p2.gateway_payment_id = p.gateway_payment_id) OR
        (p.stripe_payment_intent_id IS NOT NULL AND p2.stripe_payment_intent_id = p.stripe_payment_intent_id) OR
        (p.gateway_order_id IS NOT NULL AND p2.gateway_order_id = p.gateway_order_id)
      )
  )
)
INSERT INTO public.payment_transactions (
  campaign_id,
  creator_id,
  donor_id,
  donor_name,
  donor_email,
  donor_country,
  donor_state,
  donor_city,
  amount,
  platform_fee,
  amount_to_creator,
  currency,
  accounting_amount,
  accounting_currency,
  refunded_amount,
  refunded_accounting_amount,
  payment_gateway,
  gateway_order_id,
  gateway_payment_id,
  stripe_payment_intent_id,
  status,
  created_at,
  updated_at
)
SELECT
  p.campaign_id,
  p.creator_id,
  p.donor_id,
  COALESCE(p.donor_name, 'Anonymous'),
  p.donor_email,
  p.donor_country,
  p.donor_state,
  p.donor_city,
  p.amount,
  COALESCE(p.platform_fee, 0),
  COALESCE(p.amount_to_creator, p.amount),
  COALESCE(p.currency, 'USD'),
  COALESCE(p.accounting_amount, p.amount),
  COALESCE(p.accounting_currency, p.currency, 'USD'),
  COALESCE(p.refunded_amount, 0),
  COALESCE(p.refunded_accounting_amount, 0),
  COALESCE(p.payment_gateway, 'stripe'),
  p.gateway_order_id,
  COALESCE(
    p.gateway_payment_id,
    CASE WHEN p.stripe_payment_intent_id LIKE 'pi_%' THEN p.stripe_payment_intent_id ELSE NULL END
  ),
  CASE
    WHEN p.stripe_payment_intent_id IS NOT NULL AND p.stripe_payment_intent_id LIKE 'pi_%'
      THEN p.stripe_payment_intent_id
    WHEN p.gateway_payment_id IS NOT NULL AND p.gateway_payment_id LIKE 'pi_%'
      THEN p.gateway_payment_id
    ELSE NULL
  END,
  CASE
    WHEN p.status = 'success' THEN 'captured'
    WHEN p.status = 'refunded' THEN 'refunded'
    WHEN p.status = 'partially_refunded' THEN 'partially_refunded'
    ELSE p.status
  END,
  p.created_at,
  p.updated_at
FROM unique_source_payments p
WHERE NOT EXISTS (
  SELECT 1 FROM public.payment_transactions pt
  WHERE (
    -- 1. At least one reliable identifier matches:
    (
      (p.gateway_payment_id IS NOT NULL AND (
        pt.gateway_payment_id = p.gateway_payment_id OR
        (p.gateway_payment_id LIKE 'pi_%' AND pt.stripe_payment_intent_id = p.gateway_payment_id)
      ))
      OR
      (p.stripe_payment_intent_id IS NOT NULL AND p.stripe_payment_intent_id LIKE 'pi_%' AND (
        pt.gateway_payment_id = p.stripe_payment_intent_id OR
        pt.stripe_payment_intent_id = p.stripe_payment_intent_id
      ))
      OR
      (p.gateway_order_id IS NOT NULL AND pt.gateway_order_id = p.gateway_order_id)
    )
    -- 2. AND other available identifiers must NOT conflict:
    AND (
      p.gateway_order_id IS NULL OR pt.gateway_order_id IS NULL OR
      p.gateway_order_id = pt.gateway_order_id
    )
    AND (
      p.campaign_id IS NULL OR pt.campaign_id IS NULL OR
      p.campaign_id = pt.campaign_id
    )
    AND (
      p.gateway_payment_id IS NULL OR pt.gateway_payment_id IS NULL OR
      p.gateway_payment_id = pt.gateway_payment_id OR
      (p.gateway_payment_id LIKE 'pi_%' AND pt.stripe_payment_intent_id = p.gateway_payment_id)
    )
    AND (
      p.stripe_payment_intent_id IS NULL OR pt.stripe_payment_intent_id IS NULL OR
      p.stripe_payment_intent_id = pt.stripe_payment_intent_id OR
      (pt.gateway_payment_id IS NOT NULL AND pt.gateway_payment_id = p.stripe_payment_intent_id)
    )
  )
);

-- ── 20260911_0009_campaign_currency.sql ──────────────────────────────────────────
-- Standard Campaign Accounting Currency Model (Option 1 - USD)
--
-- Anchors all campaigns to USD as the authoritative accounting currency,
-- while enabling auditable multi-currency transaction records and separate
-- creator bank disbursement currencies.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Ensure public.campaigns has currency column with USD default
ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'USD';

-- Backfill any existing campaigns to USD
UPDATE public.campaigns
   SET currency = 'USD'
 WHERE currency IS NULL OR currency = '';

-- 2. Enhance payment_transactions with accounting, audit, and refund columns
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

-- Backfill existing pending/captured transactions to match their charged amounts
UPDATE public.payment_transactions
   SET accounting_amount = amount,
       accounting_currency = COALESCE(currency, 'USD'),
       exchange_rate = 1.0,
       refunded_amount = 0,
       refunded_accounting_amount = 0
 WHERE accounting_amount IS NULL;

-- 3. Enhance payments permanent ledger with accounting, audit, and refund columns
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

-- Backfill existing payments ledger rows
UPDATE public.payments
   SET accounting_amount = amount,
       accounting_currency = COALESCE(currency, 'USD'),
       exchange_rate = 1.0,
       refunded_amount = 0,
       refunded_accounting_amount = 0
 WHERE accounting_amount IS NULL;

-- 4. Enhance campaign_payouts with distinct accounting and disbursement currencies
ALTER TABLE public.campaign_payouts
  ADD COLUMN IF NOT EXISTS disbursement_currency TEXT DEFAULT 'USD';

-- 5. RLS and Grants
GRANT SELECT (currency) ON public.campaigns TO anon, authenticated;
GRANT SELECT (accounting_amount, accounting_currency, exchange_rate, stripe_exchange_rate, stripe_fee, stripe_settlement_currency, stripe_settlement_amount) ON public.payments TO anon, authenticated;


-- ═══════════════════════════════════════════════════════════════════════════
-- Membership subscriptions
--
-- Memberships were a one-off charge that flipped profiles.is_subscribed to true
-- forever: no renewal, no expiry, and no way to tell a paying member from someone
-- who paid once a year ago and cancelled. This adds the state needed to track a
-- real recurring subscription, so access can be revoked when billing stops.
--
-- Safe to run more than once: every statement is guarded.
-- Apply with:  supabase db push       (or paste into the Supabase SQL editor)
-- ═══════════════════════════════════════════════════════════════════════════


-- ── 1. Subscription state on the profile ───────────────────────────────────
-- is_subscribed stays as the single flag the UI reads, so no page needs changing.
-- These columns are what let the backend decide when to clear it.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS stripe_customer_id      TEXT,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id  TEXT,
  -- Mirrors Stripe: active | trialing | past_due | canceled | unpaid | incomplete
  ADD COLUMN IF NOT EXISTS subscription_status     TEXT,
  ADD COLUMN IF NOT EXISTS subscription_tier       TEXT,
  -- Paid-through date. Access should end after this if billing has stopped.
  ADD COLUMN IF NOT EXISTS subscription_period_end TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_profiles_stripe_subscription
  ON public.profiles (stripe_subscription_id)
  WHERE stripe_subscription_id IS NOT NULL;


-- ── 2. Renewals in the ledger ──────────────────────────────────────────────
-- One membership_payments row per successful invoice, not just the first one.
-- The unique index makes renewal crediting idempotent under webhook retries.
ALTER TABLE public.membership_payments
  ADD COLUMN IF NOT EXISTS stripe_invoice_id       TEXT,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id  TEXT,
  ADD COLUMN IF NOT EXISTS period_start            TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS period_end              TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS membership_payments_invoice_key
  ON public.membership_payments (stripe_invoice_id)
  WHERE stripe_invoice_id IS NOT NULL;


-- ── 3. Column-level protection for the new fields ──────────────────────────
-- Mirrors migration 0002: a user must not be able to write their own billing
-- state from the browser any more than they can write is_subscribed.
REVOKE UPDATE (
  stripe_customer_id,
  stripe_subscription_id,
  subscription_status,
  subscription_tier,
  subscription_period_end
) ON public.profiles FROM authenticated;


-- ── 4. Backfill existing paid members ──────────────────────────────────────
-- Anyone already marked subscribed predates subscription tracking. They keep
-- access, but are recorded as legacy one-off payers rather than silently being
-- treated as having an active recurring plan.
UPDATE public.profiles
   SET subscription_status = 'legacy_one_time'
 WHERE is_subscribed = true
   AND subscription_status IS NULL;

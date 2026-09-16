-- ═══════════════════════════════════════════════════════════════════════════
-- Migration: 20260915_0011_stripe_connect_standard.sql
-- Stripe Connect Standard Account, Automated Payouts & Creator Publishing
-- ═══════════════════════════════════════════════════════════════════════════

-- 1. Add Stripe Connect Fields to public.profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS stripe_account_id TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS stripe_onboarding_status TEXT NOT NULL DEFAULT 'not_connected',
  ADD COLUMN IF NOT EXISTS stripe_charges_enabled BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_payouts_enabled BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_details_submitted BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_requirements_due JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS stripe_account_updated_at TIMESTAMPTZ;

-- Fast lookup index for Stripe webhooks and profile status checks
CREATE INDEX IF NOT EXISTS idx_profiles_stripe_account_id
  ON public.profiles (stripe_account_id)
  WHERE stripe_account_id IS NOT NULL;

-- 2. Add Stripe Transfer columns to public.campaign_payouts
ALTER TABLE public.campaign_payouts
  ADD COLUMN IF NOT EXISTS stripe_transfer_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_transfer_status TEXT,
  ADD COLUMN IF NOT EXISTS stripe_transfer_error TEXT;

CREATE INDEX IF NOT EXISTS idx_campaign_payouts_transfer_id
  ON public.campaign_payouts (stripe_transfer_id)
  WHERE stripe_transfer_id IS NOT NULL;

-- 3. Update Campaign Status Transition Rules to Allow Creator Self-Publishing
-- Creators can save as 'Draft' and publish directly to 'Funding Live' when required fields are complete.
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

  -- A creator may transition their own campaign between Draft, Submitted, Funding Live, and Closed.
  -- Setting 'Approved', 'Rejected', or 'Under Review' remains platform administrative review statuses.
  IF NEW.status IS DISTINCT FROM OLD.status
     AND NEW.status NOT IN ('Draft', 'Submitted', 'Funding Live', 'Closed') THEN
    RAISE EXCEPTION
      'Campaign status % can only be set by a platform administrator.',
      NEW.status;
  END IF;

  IF NEW.status = 'Submitted' AND OLD.status IS DISTINCT FROM 'Submitted' THEN
    NEW.submitted_at := now();
  END IF;

  -- Review fields cannot be manipulated by creators directly
  NEW.reviewed_at := OLD.reviewed_at;
  NEW.reviewed_by := OLD.reviewed_by;
  NEW.review_note := OLD.review_note;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. Update Campaign Insert Status Trigger to Allow 'Funding Live' on Creation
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

-- 5. Relax any legacy constraints on actor_payout_details so it never blocks creators
ALTER TABLE public.actor_payout_details DROP CONSTRAINT IF EXISTS actor_payout_details_scheme_fields;

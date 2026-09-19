-- ═══════════════════════════════════════════════════════════════════════════
-- Migration: 20260920_0013_campaign_limits.sql
-- Cap concurrent active campaigns, and protect funded campaigns from deletion
--
-- Two rules, both enforced in the database rather than the browser. Campaigns
-- are created client-side through PostgREST, so a check that lives only in the
-- React form is a suggestion: anyone with the page open can issue the insert
-- themselves. A trigger is the only place the rule actually holds.
--
-- RULE 1 — at most 3 campaigns in flight per creator.
--   "In flight" is everything that is not finished: Draft, Funding Live, and the
--   admin review states. Only Closed, Rejected and Funded are terminal. Closing
--   a campaign therefore frees a slot immediately — no deletion required, so a
--   creator can never be wedged.
--
-- RULE 2 — a campaign that has taken money cannot be deleted.
--   public.payments and public.campaign_payouts reference the campaign, and it
--   is the audit trail for money actually collected and settled through Stripe.
--   Deleting it would orphan those rows and destroy the record. Unfunded
--   campaigns stay freely deletable, which is what the tidy-up flow needs.
--
-- No existing creator is over the cap at the time of writing (3 and 1 active),
-- so nothing is retroactively broken — the trigger only refuses a new fourth.
--
-- Safe to run more than once: every object is created with OR REPLACE and every
-- trigger is dropped first.
-- Apply with:  supabase db push       (or paste into the Supabase SQL editor)
-- ═══════════════════════════════════════════════════════════════════════════


-- ── Shared definition of "finished" ────────────────────────────────────────
-- Kept as a function so the two triggers and any future query agree on it.
CREATE OR REPLACE FUNCTION public.campaign_is_terminal(p_status TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT COALESCE(p_status, '') IN ('Closed', 'Rejected', 'Funded');
$$;


-- ── RULE 1: concurrent active campaigns ────────────────────────────────────
CREATE OR REPLACE FUNCTION public.enforce_active_campaign_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  active_count INTEGER;
  max_active CONSTANT INTEGER := 3;
BEGIN
  -- Moving a campaign INTO a finished state is always allowed, and so is
  -- editing one that is already finished.
  IF public.campaign_is_terminal(NEW.status) THEN
    RETURN NEW;
  END IF;

  -- On UPDATE, a row that was already active stays active without consuming a
  -- second slot — only a transition from finished back to active is a new claim.
  IF TG_OP = 'UPDATE' AND NOT public.campaign_is_terminal(OLD.status) THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*) INTO active_count
    FROM public.campaigns
   WHERE creator_id = NEW.creator_id
     AND NOT public.campaign_is_terminal(status)
     AND id IS DISTINCT FROM NEW.id;

  IF active_count >= max_active THEN
    -- The prefix is what the frontend matches on to show its own wording;
    -- the rest is a sensible fallback if it ever surfaces raw.
    RAISE EXCEPTION
      'ACTIVE_CAMPAIGN_LIMIT: you already have % active campaigns. Close one before starting another.',
      active_count
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_active_campaign_limit ON public.campaigns;
CREATE TRIGGER trg_enforce_active_campaign_limit
  BEFORE INSERT OR UPDATE OF status, creator_id ON public.campaigns
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_active_campaign_limit();


-- ── RULE 2: funded campaigns are not deletable ─────────────────────────────
CREATE OR REPLACE FUNCTION public.prevent_funded_campaign_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  payment_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO payment_count
    FROM public.payments
   WHERE campaign_id = OLD.id;

  IF COALESCE(OLD.raised_amount, 0) > 0
     OR COALESCE(OLD.backers_count, 0) > 0
     OR payment_count > 0 THEN
    RAISE EXCEPTION
      'CAMPAIGN_HAS_CONTRIBUTIONS: this campaign has received contributions and cannot be deleted. Close it instead — the record is needed for payment and settlement history.'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_funded_campaign_delete ON public.campaigns;
CREATE TRIGGER trg_prevent_funded_campaign_delete
  BEFORE DELETE ON public.campaigns
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_funded_campaign_delete();


-- ── Index supporting the count above ───────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_campaigns_creator_status
  ON public.campaigns (creator_id, status);

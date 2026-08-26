-- ═══════════════════════════════════════════════════════════════════════════
-- Campaign review lifecycle
--
-- Until now a creator picked their own campaign status from a dropdown —
-- including "Funding Live" — so a campaign could start collecting money with no
-- review at all. AGENTS.md calls for Draft → Submitted → Under Review → Approved
-- → Funding, and "filmmakers must not approve their own campaigns".
--
-- This migration makes that rule structural rather than advisory:
--   * status becomes a constrained vocabulary
--   * creators may only ever move a campaign to Draft or Submitted
--   * only the service role (i.e. an admin acting through the backend) can set
--     Under Review / Approved / Rejected / Funding Live
--   * a review audit trail records who decided what, and when
--
-- Safe to run more than once: every statement is guarded.
-- Apply with:  supabase db push       (or paste into the Supabase SQL editor)
-- ═══════════════════════════════════════════════════════════════════════════


-- ── 1. Review columns ──────────────────────────────────────────────────────
ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS submitted_at   TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reviewed_at    TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reviewed_by    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS review_note    TEXT;


-- ── 2. Normalise existing rows onto the new vocabulary ─────────────────────
-- Existing campaigns were created under the old free-for-all, with statuses like
-- 'Pre-Production' that the new vocabulary does not have.
--
-- Anything already taking money keeps taking money — this is not the migration
-- to retroactively freeze live campaigns.
UPDATE public.campaigns SET status = 'Funding Live'
 WHERE status IN ('Funding Live', 'Completed');

-- Everything else becomes 'Submitted', NOT 'Draft'. This matters: step 6 below
-- hides unreviewed campaigns from the public directory, and the admin review
-- queue only lists Submitted / Under Review. Parking these as drafts would make
-- them vanish from the public site with no way for an admin to act on them —
-- visible to nobody but their creator. 'Submitted' puts them in front of a
-- reviewer on day one instead.
UPDATE public.campaigns
   SET status = 'Submitted',
       submitted_at = COALESCE(submitted_at, created_at, now())
 WHERE status NOT IN ('Draft', 'Submitted', 'Under Review', 'Approved',
                      'Rejected', 'Funding Live', 'Funded', 'Closed');


-- ── 3. Constrain the vocabulary ────────────────────────────────────────────
-- Free-text status was how "Pre-Production" ended up being treated as fundable.
ALTER TABLE public.campaigns DROP CONSTRAINT IF EXISTS campaigns_status_check;
ALTER TABLE public.campaigns
  ADD CONSTRAINT campaigns_status_check CHECK (status IN (
    'Draft',         -- creator is still editing; not visible publicly
    'Submitted',     -- creator has asked for review
    'Under Review',  -- an admin has picked it up
    'Approved',      -- cleared, but not yet collecting
    'Rejected',      -- declined, with review_note explaining why
    'Funding Live',  -- the ONLY status that may receive contributions
    'Funded',        -- target reached
    'Closed'         -- ended, by deadline or by the creator
  ));


-- ── 4. Creators cannot set their own review status ─────────────────────────
-- Revoking the column outright would also stop a creator saving a draft, so
-- status stays writable but a trigger constrains WHICH values they may write.
-- SECURITY DEFINER is deliberately NOT used: the trigger must see the caller's
-- real role.
CREATE OR REPLACE FUNCTION public.enforce_campaign_status_transition()
RETURNS TRIGGER AS $$
DECLARE
  is_service BOOLEAN;
BEGIN
  -- The backend connects as service_role and bypasses this rule; it performs its
  -- own admin check before calling.
  is_service := (current_setting('request.jwt.claim.role', true) = 'service_role')
             OR (current_setting('role', true) = 'service_role');

  IF is_service THEN
    RETURN NEW;
  END IF;

  -- A creator may only ever park a campaign in Draft, or hand it in for review.
  IF NEW.status IS DISTINCT FROM OLD.status
     AND NEW.status NOT IN ('Draft', 'Submitted') THEN
    RAISE EXCEPTION
      'Campaign status % can only be set by a platform reviewer. Submit the campaign for review instead.',
      NEW.status;
  END IF;

  -- Stamp the submission time rather than trusting the client to.
  IF NEW.status = 'Submitted' AND OLD.status IS DISTINCT FROM 'Submitted' THEN
    NEW.submitted_at := now();
  END IF;

  -- Review fields are never writable by a creator.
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


-- ── 5. New campaigns always start as drafts ────────────────────────────────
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

  -- Funding totals are derived from confirmed payments, never supplied.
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


-- ── 6. Only approved campaigns are publicly visible ────────────────────────
-- A Draft or Rejected campaign should not appear in the public directory. The
-- creator still sees their own rows regardless of status.
DROP POLICY IF EXISTS "Public read campaigns" ON public.campaigns;
CREATE POLICY "Public read reviewed campaigns"
  ON public.campaigns FOR SELECT
  USING (
    status IN ('Approved', 'Funding Live', 'Funded', 'Closed')
    OR auth.uid() = creator_id
  );


-- ── 7. Review audit trail ──────────────────────────────────────────────────
-- Who approved what, and why. Needed to demonstrate that a creator never
-- approved their own campaign.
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

-- The owning creator can read decisions about their own campaign (so they can
-- see a rejection reason). Nobody can write from the browser.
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


-- ── 8. A creator can never approve their own campaign ──────────────────────
-- Belt and braces: the backend checks this too, but the database is where the
-- rule cannot be forgotten.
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

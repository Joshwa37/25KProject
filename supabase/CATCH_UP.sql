-- ═══════════════════════════════════════════════════════════════════════════
-- CATCH-UP SCRIPT — brings the database level with the code
--
-- Paste the whole thing into the Supabase SQL editor and Run.
--
-- Checked against the live database on 2026-09-20:
--   migrations 0001–0011  ALREADY APPLIED
--   migration  0013       ALREADY APPLIED (both triggers verified firing)
--   migration  0012       MISSING  <- this is the only real work below
--
-- Everything here is idempotent, so re-running it is safe and the 0013 section
-- is included only so this one file is guaranteed to leave the database correct
-- no matter what state it starts from.
--
-- Nothing in this script deletes a campaign, a payment or a payout.
-- ═══════════════════════════════════════════════════════════════════════════


-- ───────────────────────────────────────────────────────────────────────────
-- PART 1 — 0012: stop storing WhatsApp verification codes in plaintext
--
-- whatsapp_otps.code holds the live 6-digit code as readable text. Anyone with
-- a copy of the database — a backup, a support export, a leaked service key —
-- can read codes that are still valid and sign in as that phone number.
--
-- The backend stores HMAC-SHA256(code, SERVER_SECRET) instead. A bare hash
-- would be pointless here: six digits is a million candidates and falls to a
-- lookup table instantly, so the key is what actually protects it.
--
-- REQUIRES: SERVER_SECRET set on the backend Vercel project. Without it the
-- backend logs a warning and keeps writing plaintext rather than locking
-- everyone out of login.
-- ───────────────────────────────────────────────────────────────────────────

-- 1.1 Keyed digest column.
ALTER TABLE public.whatsapp_otps
  ADD COLUMN IF NOT EXISTS code_hash TEXT;

-- 1.2 `code` is NOT NULL today, which would reject every insert from the new
--     backend. The column is kept, not dropped, so a rollback still works.
ALTER TABLE public.whatsapp_otps
  ALTER COLUMN code DROP NOT NULL;

-- 1.3 Retire every code currently live in plaintext. These are the only rows
--     whose plaintext ever mattered. Anyone mid-login just requests a new code.
UPDATE public.whatsapp_otps
   SET verified = true
 WHERE verified = false
   AND code IS NOT NULL;

-- 1.4 Erase the retained plaintext. Consumed rows are kept ~24h so send-rate
--     limiting stays countable, but that only needs phone and timestamp.
UPDATE public.whatsapp_otps
   SET code = NULL
 WHERE code IS NOT NULL;


-- ───────────────────────────────────────────────────────────────────────────
-- PART 2 — 0013: campaign limits (already applied; re-running changes nothing)
-- ───────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.campaign_is_terminal(p_status TEXT)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE AS $$
  SELECT COALESCE(p_status, '') IN ('Closed', 'Rejected', 'Funded');
$$;

CREATE OR REPLACE FUNCTION public.enforce_active_campaign_limit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE
  active_count INTEGER;
  max_active CONSTANT INTEGER := 3;
BEGIN
  IF public.campaign_is_terminal(NEW.status) THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NOT public.campaign_is_terminal(OLD.status) THEN RETURN NEW; END IF;

  SELECT COUNT(*) INTO active_count
    FROM public.campaigns
   WHERE creator_id = NEW.creator_id
     AND NOT public.campaign_is_terminal(status)
     AND id IS DISTINCT FROM NEW.id;

  IF active_count >= max_active THEN
    RAISE EXCEPTION
      'ACTIVE_CAMPAIGN_LIMIT: you already have % active campaigns. Close one before starting another.',
      active_count USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS trg_enforce_active_campaign_limit ON public.campaigns;
CREATE TRIGGER trg_enforce_active_campaign_limit
  BEFORE INSERT OR UPDATE OF status, creator_id ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION public.enforce_active_campaign_limit();

CREATE OR REPLACE FUNCTION public.prevent_funded_campaign_delete()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE payment_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO payment_count FROM public.payments WHERE campaign_id = OLD.id;
  IF COALESCE(OLD.raised_amount,0) > 0
     OR COALESCE(OLD.backers_count,0) > 0
     OR payment_count > 0 THEN
    RAISE EXCEPTION
      'CAMPAIGN_HAS_CONTRIBUTIONS: this campaign has received contributions and cannot be deleted. Close it instead — the record is needed for payment and settlement history.'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN OLD;
END; $$;

DROP TRIGGER IF EXISTS trg_prevent_funded_campaign_delete ON public.campaigns;
CREATE TRIGGER trg_prevent_funded_campaign_delete
  BEFORE DELETE ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION public.prevent_funded_campaign_delete();

CREATE INDEX IF NOT EXISTS idx_campaigns_creator_status
  ON public.campaigns (creator_id, status);


-- ───────────────────────────────────────────────────────────────────────────
-- PART 3 — verification. Every row should read OK.
-- ───────────────────────────────────────────────────────────────────────────
SELECT
  'whatsapp_otps.code_hash exists' AS check,
  CASE WHEN EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema='public' AND table_name='whatsapp_otps' AND column_name='code_hash'
  ) THEN 'OK' ELSE 'MISSING' END AS result
UNION ALL
SELECT
  'whatsapp_otps.code is nullable',
  CASE WHEN EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema='public' AND table_name='whatsapp_otps'
       AND column_name='code' AND is_nullable='YES'
  ) THEN 'OK' ELSE 'STILL NOT NULL' END
UNION ALL
SELECT
  'no plaintext codes remain',
  CASE WHEN (SELECT COUNT(*) FROM public.whatsapp_otps WHERE code IS NOT NULL) = 0
       THEN 'OK' ELSE 'STILL PRESENT' END
UNION ALL
SELECT
  'active-campaign-limit trigger',
  CASE WHEN EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_enforce_active_campaign_limit'
  ) THEN 'OK' ELSE 'MISSING' END
UNION ALL
SELECT
  'funded-delete-guard trigger',
  CASE WHEN EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_prevent_funded_campaign_delete'
  ) THEN 'OK' ELSE 'MISSING' END;

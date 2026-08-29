-- ═══════════════════════════════════════════════════════════════════════════
-- UK payout details
--
-- Arishu Films Ltd is registered in the United Kingdom and settles in sterling,
-- but actor_payout_details was modelled on Indian banking: a NOT NULL IFSC code
-- and an optional UPI id. Neither exists in the UK, so a British creator could
-- not supply valid payout details at all.
--
-- This adds UK fields and relaxes the Indian ones to optional, so existing rows
-- stay valid and either scheme can be stored.
--
-- Safe to run more than once: every statement is guarded.
-- Apply with:  supabase db push       (or paste into the Supabase SQL editor)
-- ═══════════════════════════════════════════════════════════════════════════


-- ── 1. UK bank fields ──────────────────────────────────────────────────────
-- Sort code is six digits, conventionally shown as XX-XX-XX. Stored digits-only
-- so comparisons and validation do not depend on punctuation.
ALTER TABLE public.actor_payout_details
  ADD COLUMN IF NOT EXISTS sort_code TEXT;

-- Which banking scheme this row describes, so the UI knows which fields to show
-- and which validation to apply.
ALTER TABLE public.actor_payout_details
  ADD COLUMN IF NOT EXISTS country_code TEXT NOT NULL DEFAULT 'GB';


-- ── 2. Relax the Indian-only requirement ───────────────────────────────────
-- ifsc_code was NOT NULL, which made a UK payout row impossible to insert.
ALTER TABLE public.actor_payout_details
  ALTER COLUMN ifsc_code DROP NOT NULL;


-- ── 3. Backfill existing rows ──────────────────────────────────────────────
-- Anything already carrying an IFSC code is an Indian account; label it so the
-- default of 'GB' does not misdescribe it.
UPDATE public.actor_payout_details
   SET country_code = 'IN'
 WHERE ifsc_code IS NOT NULL
   AND btrim(ifsc_code) <> ''
   AND country_code = 'GB';


-- ── 4. Require the right fields for the declared scheme ────────────────────
-- A GB row needs a six-digit sort code and an eight-digit account number.
-- An IN row needs an IFSC code. Enforced in the database so a bug in the form
-- cannot store details that will fail at payout time.
ALTER TABLE public.actor_payout_details
  DROP CONSTRAINT IF EXISTS actor_payout_details_scheme_fields;

ALTER TABLE public.actor_payout_details
  ADD CONSTRAINT actor_payout_details_scheme_fields CHECK (
    (country_code = 'GB'
      AND sort_code ~ '^[0-9]{6}$'
      AND account_number ~ '^[0-9]{8}$')
    OR
    (country_code = 'IN'
      AND ifsc_code IS NOT NULL
      AND btrim(ifsc_code) <> '')
  );

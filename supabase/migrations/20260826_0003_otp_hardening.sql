-- ═══════════════════════════════════════════════════════════════════════════
-- OTP hardening
--
-- Adds the guess counter that lets the backend burn a verification code after a
-- handful of wrong attempts. Without this column a 6-digit code with a 5-minute
-- window can be brute-forced, because every guess is free.
--
-- The backend degrades gracefully if this has not been applied: send-rate
-- limiting still works, but guess limiting is disabled and a warning is logged
-- on the first wrong code.
--
-- Safe to run more than once: every statement is guarded.
-- Apply with:  supabase db push       (or paste into the Supabase SQL editor)
-- ═══════════════════════════════════════════════════════════════════════════


-- ── 1. Guess counter ───────────────────────────────────────────────────────
-- Incremented on every wrong code. At OTP_MAX_ATTEMPTS (5) the backend marks the
-- row verified, which retires it — the user must request a fresh code.
ALTER TABLE public.whatsapp_otps
  ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0;


-- ── 2. Rate-limit lookup index ─────────────────────────────────────────────
-- send-otp counts recent rows per phone on every request. Without this index
-- that is a sequential scan over the whole table on the hot path of login.
CREATE INDEX IF NOT EXISTS whatsapp_otps_phone_created_at_idx
  ON public.whatsapp_otps (phone, created_at DESC);


-- ── 3. Retire any codes that are already stale ─────────────────────────────
-- The backend now keeps consumed rows around briefly so that send attempts stay
-- countable. Anything already past its expiry should not be usable.
UPDATE public.whatsapp_otps
   SET verified = true
 WHERE verified = false
   AND expires_at < now();


-- ── 4. Housekeeping ────────────────────────────────────────────────────────
-- The backend purges rows older than 24h per phone as it goes. This clears any
-- backlog that predates that behaviour.
DELETE FROM public.whatsapp_otps
 WHERE created_at < now() - interval '24 hours';

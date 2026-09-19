-- ═══════════════════════════════════════════════════════════════════════════
-- Migration: 20260919_0012_otp_hash_at_rest.sql
-- Stop storing WhatsApp verification codes in plaintext
--
-- whatsapp_otps.code held the live 6-digit code as readable text. The table is
-- service-role only and rows are short-lived, so this was never remotely
-- exploitable from the app — but anyone with a copy of the database (a backup, a
-- support export, a leaked service key) could read codes that were still valid
-- and complete a sign-in as that phone number. Storing a keyed digest removes
-- that.
--
-- A bare SHA-256 would be pointless here: six digits is a million candidates, so
-- a plain hash falls instantly to a lookup table. The backend therefore stores
-- an HMAC-SHA256 keyed with SERVER_SECRET, which an attacker holding only the
-- database cannot compute.
--
-- ORDER OF APPLICATION — either order is safe, because the backend degrades.
--
--   If this migration runs FIRST: the already-deployed backend keeps writing the
--   plaintext `code` column, which still exists and is now nullable. Nothing
--   breaks; hashing simply starts at the next deploy.
--
--   If the backend deploys FIRST (what happens with Vercel auto-deploy on push):
--   its insert names code_hash, Postgres rejects the unknown column, and the
--   backend detects that, logs a warning and retries once using the plaintext
--   column exactly as before. Login keeps working; codes are simply still stored
--   in plaintext until this file is applied.
--
--   Either way, the moment BOTH are in place, new codes are stored as digests.
--   Verification prefers code_hash and still accepts a plaintext row, so codes
--   issued seconds before the switchover are not stranded.
--
--   Afterwards: once no plaintext rows remain (they expire within minutes, and
--   step 4 below clears them immediately), optionally run the DROP COLUMN in the
--   commented-out section at the end.
--
-- REQUIRES: SERVER_SECRET must be set on the backend. It is the HMAC key. If it
-- is missing the backend logs a warning and keeps storing plaintext, because
-- locking every user out of login would be the worse failure.
--
-- Safe to run more than once: every statement is guarded.
-- Apply with:  supabase db push       (or paste into the Supabase SQL editor)
-- ═══════════════════════════════════════════════════════════════════════════


-- ── 1. Keyed digest of the verification code ───────────────────────────────
-- HMAC-SHA256(code, SERVER_SECRET), hex encoded, written by the backend.
ALTER TABLE public.whatsapp_otps
  ADD COLUMN IF NOT EXISTS code_hash TEXT;


-- ── 2. Let `code` be NULL ──────────────────────────────────────────────────
-- It is NOT NULL today, which would reject every insert from the new backend.
-- The column is kept (rather than dropped now) so that a rollback to the
-- previous deployment still works.
ALTER TABLE public.whatsapp_otps
  ALTER COLUMN code DROP NOT NULL;


-- ── 3. Retire every code that is currently live in plaintext ───────────────
-- These are the only rows whose plaintext ever mattered. Marking them consumed
-- means nothing readable in this table can still be used to sign in. Anyone
-- mid-login simply requests a new code.
UPDATE public.whatsapp_otps
   SET verified = true
 WHERE verified = false
   AND code IS NOT NULL;


-- ── 4. Erase the retained plaintext ────────────────────────────────────────
-- Consumed rows are kept for ~24h so send-rate limiting stays countable, but
-- only their phone and timestamp are needed for that — not the code.
UPDATE public.whatsapp_otps
   SET code = NULL
 WHERE code IS NOT NULL;


-- ── 5. Optional, after the backend deploy has settled ──────────────────────
-- Removes the plaintext column for good. Leave this commented until you are
-- certain you will not roll the backend back.
--
-- ALTER TABLE public.whatsapp_otps DROP COLUMN IF EXISTS code;

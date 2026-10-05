-- ═══════════════════════════════════════════════════════════════════════════
-- Migration: 20261005_0014_account_security_and_otp.sql
-- Add purpose column to whatsapp_otps, create security_audit_logs table,
-- and support multi-purpose OTP verification and security tracking.
-- ═══════════════════════════════════════════════════════════════════════════

-- 1. Add purpose column to whatsapp_otps if not exists
ALTER TABLE public.whatsapp_otps 
  ADD COLUMN IF NOT EXISTS purpose TEXT DEFAULT 'AUTH';

-- 2. Index for phone + purpose queries
CREATE INDEX IF NOT EXISTS idx_whatsapp_otps_phone_purpose 
  ON public.whatsapp_otps (phone, purpose, created_at DESC);

-- 3. Security Audit Logs Table
CREATE TABLE IF NOT EXISTS public.security_audit_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  event TEXT NOT NULL,
  details JSONB DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS for security audit logs (service role only)
ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_security_audit_logs_user_id 
  ON public.security_audit_logs (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_security_audit_logs_event 
  ON public.security_audit_logs (event, created_at DESC);

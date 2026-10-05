-- Supabase Database Schema for WhatsApp OTP Authentication

-- 1. Profiles Table
CREATE TABLE public.profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL, -- e.g., actor, director, editor, cinematographer, music, writer, producer, vfx, crew
  bio TEXT,           -- Added for detailed creator profiles
  project_name TEXT,  -- Added for creator projects
  is_subscribed BOOLEAN DEFAULT false NOT NULL, -- Subscription status
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Public profiles are viewable by everyone." ON public.profiles
  FOR SELECT USING (true);
  
CREATE POLICY "Users can insert their own profile." ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);
  
CREATE POLICY "Users can update own profile." ON public.profiles
  FOR UPDATE USING (auth.uid() = id);


-- 2. WhatsApp OTPs Table
CREATE TABLE public.whatsapp_otps (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL, -- links OTP to a user (NULL during registration before profile exists)
  phone TEXT NOT NULL,
  -- Legacy plaintext column. Nullable since migration 0012; new rows leave it
  -- NULL and use code_hash instead. Kept only so a rollback still works.
  code TEXT,
  -- HMAC-SHA256(code, SERVER_SECRET), hex. A bare hash of six digits would be
  -- trivially reversed, so the key is what actually protects this.
  code_hash TEXT,
  -- Cryptographic purpose isolation ('AUTH' | 'PHONE_CHANGE_CURRENT' | 'PHONE_CHANGE_NEW' | 'ACCOUNT_DELETE' | 'CAMPAIGN_DELETE')
  purpose TEXT DEFAULT 'AUTH',
  -- Failed verification attempts limiter
  attempts INTEGER DEFAULT 0,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  verified BOOLEAN DEFAULT false NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS for OTPs (only service role should write/read, or disable to let backend manipulate via service role key)
ALTER TABLE public.whatsapp_otps ENABLE ROW LEVEL SECURITY;

-- No public policies needed since backend uses service_role key to bypass RLS.
-- This ensures only your backend can query or insert OTP codes.

-- Indexes for phone and purpose queries
CREATE INDEX IF NOT EXISTS whatsapp_otps_phone_idx ON public.whatsapp_otps (phone);
CREATE INDEX IF NOT EXISTS idx_whatsapp_otps_phone_purpose ON public.whatsapp_otps (phone, purpose, created_at DESC);

-- Security Audit Logs Table
CREATE TABLE IF NOT EXISTS public.security_audit_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  event TEXT NOT NULL,
  details JSONB DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_security_audit_logs_user_id ON public.security_audit_logs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_audit_logs_event ON public.security_audit_logs (event, created_at DESC);

-- 3. Actor Profiles Table
CREATE TABLE public.actor_profiles (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE NOT NULL,
  
  -- Basic Info
  name TEXT NOT NULL,
  photo_url TEXT,
  dob DATE,
  age INT,            -- denormalised convenience copy; derive from dob when displaying
  gender TEXT,
  location TEXT,
  email TEXT,
  
  -- Professional Info
  experience_years INT DEFAULT 0,
  actor_type TEXT, -- e.g., Film / TV / Web
  skills TEXT[],    -- acting styles
  languages TEXT[],
  availability_status TEXT,
  
  -- Portfolio (Paid Subscription feature)
  photos TEXT[], -- multiple image URLs
  showreel_url TEXT,
  previous_work_links TEXT[],
  
  -- Physical Attributes
  height TEXT,
  weight TEXT,
  skin_tone TEXT,
  
  -- Socials & Achievements
  social_links JSONB DEFAULT '{}'::jsonb,
  awards TEXT[],
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS for Actor Profiles
ALTER TABLE public.actor_profiles ENABLE ROW LEVEL SECURITY;

-- Policies for Actor Profiles
CREATE POLICY "Actor profiles are viewable by everyone." ON public.actor_profiles
  FOR SELECT USING (true);
  
CREATE POLICY "Users can insert their own actor profile." ON public.actor_profiles
  FOR INSERT WITH CHECK (auth.uid() = user_id);
  
CREATE POLICY "Users can update their own actor profile." ON public.actor_profiles
  FOR UPDATE USING (auth.uid() = user_id);


-- 4. Campaigns Table
CREATE TABLE IF NOT EXISTS public.campaigns (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  creator_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  long_description TEXT,
  cover_image_url TEXT,
  project_type TEXT NOT NULL DEFAULT 'Short Film',
  genre TEXT[],
  status TEXT DEFAULT 'Pre-Production',  -- 'Pre-Production'|'Development'|'Funding Live'|'Completed'|'Closed'
  location TEXT,
  goal_amount NUMERIC(12,2) DEFAULT 0,
  raised_amount NUMERIC(12,2) DEFAULT 0,
  backers_count INTEGER DEFAULT 0,
  days_left INTEGER DEFAULT 30,   -- legacy; use deadline for live countdown
  deadline TIMESTAMPTZ,           -- actual end date; computed client-side as days remaining
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read campaigns" ON public.campaigns FOR SELECT USING (true);
CREATE POLICY "Creator insert campaign" ON public.campaigns FOR INSERT WITH CHECK (auth.uid() = creator_id);
CREATE POLICY "Creator update campaign" ON public.campaigns FOR UPDATE USING (auth.uid() = creator_id);
CREATE POLICY "Creator delete campaign" ON public.campaigns FOR DELETE USING (auth.uid() = creator_id);


-- 5. Payments Table
-- Single source of truth for all donation analytics.
-- Every confirmed donation is stored here regardless of payment gateway.
CREATE TABLE IF NOT EXISTS public.payments (
  id                     UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  campaign_id            UUID REFERENCES public.campaigns(id) ON DELETE SET NULL,
  creator_id             UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  donor_id               UUID REFERENCES public.profiles(id) ON DELETE SET NULL,  -- NULL for guests

  -- Donor info
  donor_name             TEXT NOT NULL DEFAULT 'Anonymous',
  donor_email            TEXT,
  donor_country          TEXT,
  donor_state            TEXT,
  donor_city             TEXT,

  -- Financials
  amount                 NUMERIC(12,2) NOT NULL,
  platform_fee           NUMERIC(12,2) NOT NULL DEFAULT 0,
  amount_to_creator      NUMERIC(12,2) NOT NULL DEFAULT 0,
  currency               TEXT NOT NULL DEFAULT 'GBP',

  -- Gateway
  payment_gateway        TEXT NOT NULL DEFAULT 'stripe',  -- 'stripe' (legacy rows may read 'razorpay' | 'simulated')
  gateway_payment_id     TEXT,   -- Stripe PaymentIntent id
  gateway_order_id       TEXT,   -- Stripe Checkout Session id (idempotency key; UNIQUE via migration 0001)
  gateway_transaction_id TEXT,

  -- Status: pending | success | failed | refunded | cancelled
  status                 TEXT NOT NULL DEFAULT 'success',

  -- Donor preferences
  anonymous              BOOLEAN DEFAULT false,
  supporter_message      TEXT,

  created_at             TIMESTAMPTZ DEFAULT now(),
  updated_at             TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
-- NOTE: the original policy here was FOR SELECT USING (true), which exposed
-- every donor's email, name and city to anyone holding the public anon key.
-- Migration 20260826_0002_rls_hardening.sql replaces it with donor-scoped and
-- creator-scoped policies, plus a public campaign_supporters view that carries
-- no personal data. Apply that migration; do not recreate the open policy.
-- Backend uses the service_role key to bypass RLS for inserts/updates.


-- 6. Payment Webhooks Table
-- Stores every raw webhook received for debugging and auditing.
-- Backend writes here via service_role key.
CREATE TABLE IF NOT EXISTS public.payment_webhooks (
  id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  gateway      TEXT NOT NULL,         -- 'stripe'
  event_type   TEXT NOT NULL,
  payload      JSONB NOT NULL,
  processed    BOOLEAN DEFAULT false,
  received_at  TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.payment_webhooks ENABLE ROW LEVEL SECURITY;
-- No public policies — backend service role only


-- 7. Payment Transactions Table
-- Source of truth for every Stripe payment attempt.
-- Created when an order is initiated and updated at each stage.
-- gateway_order_id is the idempotency key (unique per order).
CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id                      UUID DEFAULT gen_random_uuid() PRIMARY KEY,

  -- Relations
  campaign_id             UUID REFERENCES public.campaigns(id) ON DELETE SET NULL,
  donor_id                UUID REFERENCES public.profiles(id) ON DELETE SET NULL,  -- NULL for guests
  creator_id              UUID REFERENCES public.profiles(id) ON DELETE SET NULL,

  -- Donor info (captured at time of payment)
  donor_name              TEXT NOT NULL DEFAULT 'Anonymous',
  donor_email             TEXT,
  donor_country           TEXT,
  donor_state             TEXT,
  donor_city              TEXT,
  anonymous               BOOLEAN DEFAULT false,
  supporter_message       TEXT,

  -- Financials
  amount                  NUMERIC(12,2) NOT NULL,         -- Full donation amount
  platform_fee            NUMERIC(12,2) DEFAULT 0,        -- 1% platform cut
  amount_to_creator       NUMERIC(12,2) DEFAULT 0,        -- amount - fee
  currency                TEXT NOT NULL DEFAULT 'GBP',

  -- Gateway identifiers
  payment_gateway         TEXT NOT NULL DEFAULT 'stripe',
  gateway_order_id        TEXT UNIQUE,                    -- Idempotency key (Stripe Checkout Session id)
  gateway_payment_id      TEXT,                           -- Stripe PaymentIntent id, set once captured
  gateway_signature       TEXT,                           -- legacy Razorpay HMAC; unused by Stripe
  receipt                 TEXT,                           -- Our internal receipt reference

  -- Payment method (card; legacy rows may carry other values)
  payment_method          TEXT,

  -- Status lifecycle: pending → authorized → captured → completed | failed | refunded | cancelled
  status                  TEXT NOT NULL DEFAULT 'pending',

  -- Verification
  verification_status     TEXT DEFAULT 'unverified',      -- unverified | verified | failed
  webhook_verified        BOOLEAN DEFAULT false,           -- true after webhook confirms payment

  -- Raw gateway response for debugging / audit
  gateway_response        JSONB DEFAULT '{}'::jsonb,

  created_at              TIMESTAMPTZ DEFAULT now(),
  updated_at              TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
-- Donors can read their own transactions; backend service role writes everything
CREATE POLICY "Donors can read own transactions"
  ON public.payment_transactions FOR SELECT
  USING (auth.uid() = donor_id);
CREATE POLICY "Creators can read transactions for their campaigns"
  ON public.payment_transactions FOR SELECT
  USING (auth.uid() = creator_id);
-- No public insert/update policies — backend uses service_role key to bypass RLS


-- 8. Actor Payout Details Table
-- Stores bank account information for creators.
-- UK accounts use sort_code + account_number; the legacy ifsc_code/upi_id
-- columns are retained, nullable, for rows created before migration 0007.
-- Collected once during first campaign creation; reused for all future campaigns.
-- Never store inside the campaign record — always reference this table for payouts.
CREATE TABLE IF NOT EXISTS public.actor_payout_details (
  id                      UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id              UUID REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE NOT NULL,

  -- Bank account details
  account_holder_name     TEXT NOT NULL,
  account_number          TEXT NOT NULL,
  ifsc_code               TEXT,            -- legacy (India); nullable since migration 0007
  sort_code               TEXT,            -- UK, six digits, stored without punctuation
  country_code            TEXT NOT NULL DEFAULT 'GB',
  bank_name               TEXT NOT NULL,

  -- Legacy India-only field, no longer collected by the app
  upi_id                  TEXT,

  -- Verification status (admin can mark verified before enabling real payouts)
  is_verified             BOOLEAN DEFAULT false,

  created_at              TIMESTAMPTZ DEFAULT now(),
  updated_at              TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.actor_payout_details ENABLE ROW LEVEL SECURITY;
-- Actor can manage only their own payout details
CREATE POLICY "Actor can read own payout details"
  ON public.actor_payout_details FOR SELECT USING (auth.uid() = profile_id);
CREATE POLICY "Actor can insert own payout details"
  ON public.actor_payout_details FOR INSERT WITH CHECK (auth.uid() = profile_id);
CREATE POLICY "Actor can update own payout details"
  ON public.actor_payout_details FOR UPDATE USING (auth.uid() = profile_id);
-- Admin / backend uses service_role to read all payout details for settlement


-- 9. (removed) Duplicate payment_webhooks definition
-- This file previously declared public.payment_webhooks a second time with a
-- created_at column. Because it used CREATE TABLE IF NOT EXISTS it was always a
-- no-op, and the live table matches section 6 above (received_at). Verified
-- against the database. Migration 0001 adds the event_id idempotency column.

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_payment_transactions_order ON public.payment_transactions (gateway_order_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_campaign ON public.payment_transactions (campaign_id);
CREATE INDEX IF NOT EXISTS idx_actor_payout_details_profile ON public.actor_payout_details (profile_id);


-- 10. Subscription Columns on Profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT,
  ADD COLUMN IF NOT EXISTS subscription_status TEXT DEFAULT 'inactive',
  ADD COLUMN IF NOT EXISTS subscription_tier TEXT,
  ADD COLUMN IF NOT EXISTS subscription_period_end TIMESTAMPTZ;


-- 11. Membership Payments Table
CREATE TABLE IF NOT EXISTS public.membership_payments (
  id                      UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id                 UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  stripe_session_id       TEXT UNIQUE,
  stripe_subscription_id  TEXT,
  stripe_customer_id      TEXT,
  amount                  NUMERIC(10,2) NOT NULL,
  currency                TEXT NOT NULL DEFAULT 'INR',
  tier                    TEXT NOT NULL,
  billing_cycle           TEXT NOT NULL,
  status                  TEXT NOT NULL DEFAULT 'pending',
  created_at              TIMESTAMPTZ DEFAULT now(),
  updated_at              TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.membership_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own membership payments"
  ON public.membership_payments FOR SELECT
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_membership_payments_user ON public.membership_payments (user_id);
CREATE INDEX IF NOT EXISTS idx_membership_payments_session ON public.membership_payments (stripe_session_id);


-- 12. Admin Users Table
CREATE TABLE IF NOT EXISTS public.admin_users (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     UUID REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE NOT NULL,
  email       TEXT UNIQUE NOT NULL,
  role        TEXT NOT NULL DEFAULT 'admin',
  created_at  TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can view admin users"
  ON public.admin_users FOR SELECT
  USING (auth.uid() = user_id);


-- 13. Atomic Campaign Funding Increment RPC
CREATE OR REPLACE FUNCTION public.increment_campaign_funding(
  p_campaign_id UUID,
  p_amount NUMERIC,
  p_backers INT DEFAULT 1
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.campaigns
  SET
    raised_amount = COALESCE(raised_amount, 0) + p_amount,
    backers_count = COALESCE(backers_count, 0) + p_backers,
    updated_at = now()
  WHERE id = p_campaign_id;
END;
$$;


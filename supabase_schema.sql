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
  code TEXT NOT NULL,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  verified BOOLEAN DEFAULT false NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS for OTPs (only service role should write/read, or disable to let backend manipulate via service role key)
ALTER TABLE public.whatsapp_otps ENABLE ROW LEVEL SECURITY;

-- No public policies needed since backend uses service_role key to bypass RLS.
-- This ensures only your backend can query or insert OTP codes.

-- Index for phone queries
CREATE INDEX whatsapp_otps_phone_idx ON public.whatsapp_otps (phone);

-- 3. Actor Profiles Table
CREATE TABLE public.actor_profiles (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE NOT NULL,
  
  -- Basic Info
  name TEXT NOT NULL,
  photo_url TEXT,
  dob DATE,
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
  currency               TEXT NOT NULL DEFAULT 'INR',

  -- Gateway (null until Razorpay/PayPal integration)
  payment_gateway        TEXT NOT NULL DEFAULT 'simulated',  -- 'razorpay' | 'paypal' | 'simulated'
  gateway_payment_id     TEXT,
  gateway_order_id       TEXT,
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
-- Public can read (anonymous payments show as Anonymous in frontend)
CREATE POLICY "Public read payments" ON public.payments FOR SELECT USING (true);
-- Backend uses service_role key to bypass RLS for inserts/updates
-- No public insert/update policies needed


-- 6. Payment Webhooks Table
-- Stores every raw webhook received for debugging and auditing.
-- Backend writes here via service_role key.
CREATE TABLE IF NOT EXISTS public.payment_webhooks (
  id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  gateway      TEXT NOT NULL,         -- 'razorpay' | 'paypal'
  event_type   TEXT NOT NULL,
  payload      JSONB NOT NULL,
  processed    BOOLEAN DEFAULT false,
  received_at  TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.payment_webhooks ENABLE ROW LEVEL SECURITY;
-- No public policies — backend service role only


-- 7. Payment Transactions Table
-- Source of truth for every Razorpay payment attempt.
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
  currency                TEXT NOT NULL DEFAULT 'INR',

  -- Razorpay identifiers
  payment_gateway         TEXT NOT NULL DEFAULT 'razorpay',
  gateway_order_id        TEXT UNIQUE,                    -- Idempotency key (Razorpay order_id)
  gateway_payment_id      TEXT,                           -- Filled after payment captured
  gateway_signature       TEXT,                           -- HMAC signature from Razorpay
  receipt                 TEXT,                           -- Our internal receipt reference

  -- Payment method (upi, card, netbanking, wallet)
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
-- Stores bank account / UPI information for creators.
-- Collected once during first campaign creation; reused for all future campaigns.
-- Never store inside the campaign record — always reference this table for payouts.
CREATE TABLE IF NOT EXISTS public.actor_payout_details (
  id                      UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id              UUID REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE NOT NULL,

  -- Bank account details
  account_holder_name     TEXT NOT NULL,
  account_number          TEXT NOT NULL,
  ifsc_code               TEXT NOT NULL,
  bank_name               TEXT NOT NULL,

  -- UPI (optional — used for faster settlement later)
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


-- 9. Payment Webhooks Audit Table
-- Stores raw webhooks for audit and idempotency check.
CREATE TABLE IF NOT EXISTS public.payment_webhooks (
  id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  gateway      TEXT NOT NULL DEFAULT 'razorpay',
  event_type   TEXT NOT NULL,
  payload      JSONB NOT NULL,
  processed    BOOLEAN DEFAULT false,
  created_at   TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.payment_webhooks ENABLE ROW LEVEL SECURITY;
-- Service role handles inserts and queries.

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_payment_transactions_order ON public.payment_transactions (gateway_order_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_campaign ON public.payment_transactions (campaign_id);
CREATE INDEX IF NOT EXISTS idx_actor_payout_details_profile ON public.actor_payout_details (profile_id);


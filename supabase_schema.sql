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


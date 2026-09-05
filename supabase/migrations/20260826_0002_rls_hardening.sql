-- ═══════════════════════════════════════════════════════════════════════════
-- Row Level Security hardening
--
-- REVIEW THIS BEFORE APPLYING. It changes what the browser is allowed to write,
-- so read section 0 first.
--
-- Fixes three ways the public anon key could be used to rewrite paid state:
--   * any user could set their own profiles.is_subscribed = true and get a paid
--     membership for free
--   * a creator could set their own campaigns.raised_amount to anything
--   * every donor's email, name and city was readable by anyone
--
-- Column-level GRANTs are the mechanism. Postgres RLS filters rows, not columns,
-- so an RLS policy alone cannot stop a user writing a column they should not
-- touch — the grant has to be removed.
--
-- Verified against the app before writing: the browser only ever updates
--   profiles  -> full_name, role, bio, project_name
--   campaigns -> title, description, long_description, project_type, genre,
--                status, location, goal_amount, days_left, deadline,
--                cover_image_url
-- and only creator/analytics reads `payments` (always scoped to its own
-- creator_id). Nothing here should break a working page.
-- ═══════════════════════════════════════════════════════════════════════════


-- ── 0. Admin identity, separated from `role` ───────────────────────────────
-- profiles.role holds a CRAFT ("actor", "director", ...) that users legitimately
-- set during onboarding, so it cannot be locked down. That makes it unsafe as an
-- authorization field: a user could simply set role = 'admin'. Admin rights move
-- to their own table, writable only by the service role.
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id    UUID REFERENCES public.profiles(id) ON DELETE CASCADE PRIMARY KEY,
  note       TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
-- No policies at all: the browser can never read or write this table. Only the
-- backend's service role, which bypasses RLS, can consult it.

-- Grant yourself admin (run once, with your own user id):
--   INSERT INTO public.admin_users (user_id, note)
--   SELECT id, 'founder' FROM public.profiles WHERE email = 'you@example.com'
--   ON CONFLICT DO NOTHING;


-- ── 1. profiles: stop users granting themselves a paid membership ──────────
REVOKE UPDATE ON public.profiles FROM anon, authenticated;
GRANT  UPDATE (full_name, role, bio, project_name) ON public.profiles TO authenticated;

REVOKE INSERT ON public.profiles FROM anon, authenticated;
GRANT  INSERT (id, full_name, email, phone, role, bio, project_name) ON public.profiles TO authenticated;

-- is_subscribed and email are now service-role only, so a membership can only be
-- turned on by the verified Stripe webhook.

DROP POLICY IF EXISTS "Users can update own profile." ON public.profiles;
CREATE POLICY "Users can update own profile."
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);   -- WITH CHECK stops re-pointing a row at another user


-- ── 2. campaigns: funding totals become read-only to the browser ───────────
REVOKE UPDATE ON public.campaigns FROM anon, authenticated;
GRANT  UPDATE (
  title, description, long_description, cover_image_url, project_type,
  genre, status, location, goal_amount, days_left, deadline
) ON public.campaigns TO authenticated;

REVOKE INSERT ON public.campaigns FROM anon, authenticated;
GRANT  INSERT (
  creator_id, title, description, long_description, cover_image_url,
  project_type, genre, status, location, goal_amount, days_left, deadline
) ON public.campaigns TO authenticated;

-- raised_amount and backers_count are now writable only through
-- increment_campaign_funding(), which only the service role may execute.

DROP POLICY IF EXISTS "Creator update campaign" ON public.campaigns;
CREATE POLICY "Creator update campaign"
  ON public.campaigns FOR UPDATE
  USING (auth.uid() = creator_id)
  WITH CHECK (auth.uid() = creator_id);   -- cannot reassign a campaign to someone else

-- NOTE: `status` stays creator-writable for now, because the app's own Close and
-- Extend controls depend on it. Moving approval (Draft -> Submitted -> Under
-- Review -> Approved) behind an admin belongs with that feature, not here.


-- ── 3. payments: stop leaking donor personal data ──────────────────────────
-- Was: FOR SELECT USING (true) — every donor's email readable by anyone holding
-- the public anon key, which ships in the browser bundle. The `anonymous` flag
-- was presentational only, so "anonymous" donors were trivially identifiable.
DROP POLICY IF EXISTS "Public read payments" ON public.payments;
DROP POLICY IF EXISTS "Public read successful payments" ON public.payments;
CREATE POLICY "Public read successful payments"
  ON public.payments FOR SELECT
  USING (status = 'success');

CREATE POLICY "Donors read own payments"
  ON public.payments FOR SELECT
  USING (auth.uid() = donor_id);

CREATE POLICY "Creators read payments for their campaigns"
  ON public.payments FOR SELECT
  USING (auth.uid() = creator_id);

REVOKE SELECT ON public.payments FROM anon;
GRANT SELECT (id, campaign_id, creator_id, donor_name, amount, currency, supporter_message, anonymous, status, created_at) ON public.payments TO anon;

-- The browser must never write the ledger.
REVOKE INSERT, UPDATE, DELETE ON public.payments FROM anon, authenticated;

-- Public supporter wall, without the personal data.
CREATE OR REPLACE VIEW public.campaign_supporters
WITH (security_invoker = true) AS
  SELECT
    p.id,
    p.campaign_id,
    CASE WHEN p.anonymous THEN 'Anonymous' ELSE p.donor_name END AS supporter_name,
    p.amount,
    p.currency,
    p.supporter_message,
    p.created_at
  FROM public.payments p
  WHERE p.status = 'success';

GRANT SELECT ON public.campaign_supporters TO anon, authenticated;


-- ── 4. payment_transactions: lock out browser writes ──────────────────────
-- The SELECT policies here were already correct (donor-scoped and
-- creator-scoped); only the write grants were missing.
REVOKE INSERT, UPDATE, DELETE ON public.payment_transactions FROM anon, authenticated;


-- ── 5. actor_profiles: add the missing WITH CHECK ─────────────────────────
DROP POLICY IF EXISTS "Users can update their own actor profile." ON public.actor_profiles;
CREATE POLICY "Users can update their own actor profile."
  ON public.actor_profiles FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);


-- ── 6. Verify ─────────────────────────────────────────────────────────────
-- After applying, these should all be REFUSED from the browser (anon key):
--   supabase.from('profiles').update({ is_subscribed: true }).eq('id', myId)
--   supabase.from('campaigns').update({ raised_amount: 999999 }).eq('id', myCampaign)
--   supabase.from('payments').select('donor_email')
-- and these should still WORK:
--   supabase.from('profiles').update({ full_name: 'X' }).eq('id', myId)
--   supabase.from('campaigns').update({ title: 'X' }).eq('id', myCampaign)
--   supabase.from('payments').select('*').eq('creator_id', myId)
--
-- Inspect the result with:
--   SELECT tablename, policyname, cmd, qual, with_check
--     FROM pg_policies WHERE schemaname = 'public' ORDER BY tablename;
--   SELECT table_name, column_name, privilege_type FROM information_schema.column_privileges
--    WHERE grantee = 'authenticated' AND table_schema = 'public' ORDER BY 1,2;

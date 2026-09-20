-- ═══════════════════════════════════════════════════════════════════════════
-- AUDIT: do the browser's column privileges cover what the app actually writes?
--
-- READ-ONLY. Changes nothing. Run it in the Supabase SQL editor any time.
--
-- Why this exists: campaign creation and editing were completely broken in
-- production because the form sent `currency`, migration 0002 granted the
-- browser INSERT/UPDATE on a fixed column list, and 0009 — which added
-- `currency` — granted only SELECT on it. Postgres rejects the ENTIRE statement
-- when one column is not permitted:
--
--     42501  permission denied for table campaigns
--
-- Nothing in CI catches that, and the failure is silent from the client's point
-- of view, so this query is the standing check. Any row marked NOT GRANTED is
-- a write the app will attempt and the database will refuse.
--
-- The expected column lists below are taken from the client-side writes in:
--   frontend/src/app/(dashboard)/creator/campaigns/page.tsx   (campaigns)
--   frontend/src/app/(dashboard)/creator/page.tsx             (profiles, actor_profiles)
--   frontend/src/app/(dashboard)/creator/portfolio/page.tsx   (profiles, actor_profiles)
-- Keep them in step when a payload changes — that drift is the whole bug.
-- ═══════════════════════════════════════════════════════════════════════════

WITH app_writes(tbl, col, op) AS (
  VALUES
    -- campaigns: INSERT (creator_id is set once, at creation)
    ('campaigns','creator_id','INSERT'),
    ('campaigns','title','INSERT'),            ('campaigns','title','UPDATE'),
    ('campaigns','description','INSERT'),      ('campaigns','description','UPDATE'),
    ('campaigns','long_description','INSERT'), ('campaigns','long_description','UPDATE'),
    ('campaigns','cover_image_url','INSERT'),  ('campaigns','cover_image_url','UPDATE'),
    ('campaigns','project_type','INSERT'),     ('campaigns','project_type','UPDATE'),
    ('campaigns','genre','INSERT'),            ('campaigns','genre','UPDATE'),
    ('campaigns','status','INSERT'),           ('campaigns','status','UPDATE'),
    ('campaigns','location','INSERT'),         ('campaigns','location','UPDATE'),
    ('campaigns','goal_amount','INSERT'),      ('campaigns','goal_amount','UPDATE'),
    ('campaigns','days_left','INSERT'),        ('campaigns','days_left','UPDATE'),
    ('campaigns','deadline','INSERT'),         ('campaigns','deadline','UPDATE'),

    -- profiles: creator onboarding + portfolio header
    ('profiles','full_name','UPDATE'),
    ('profiles','role','UPDATE'),
    ('profiles','bio','UPDATE'),
    ('profiles','project_name','UPDATE'),

    -- actor_profiles: portfolio upsert (no column-level grants exist on this
    -- table, so every row below should report GRANTED via the table-wide right)
    ('actor_profiles','user_id','INSERT'),              ('actor_profiles','user_id','UPDATE'),
    ('actor_profiles','name','INSERT'),                 ('actor_profiles','name','UPDATE'),
    ('actor_profiles','dob','INSERT'),                  ('actor_profiles','dob','UPDATE'),
    ('actor_profiles','age','INSERT'),                  ('actor_profiles','age','UPDATE'),
    ('actor_profiles','gender','INSERT'),               ('actor_profiles','gender','UPDATE'),
    ('actor_profiles','location','INSERT'),             ('actor_profiles','location','UPDATE'),
    ('actor_profiles','email','INSERT'),                ('actor_profiles','email','UPDATE'),
    ('actor_profiles','skills','INSERT'),               ('actor_profiles','skills','UPDATE'),
    ('actor_profiles','languages','INSERT'),            ('actor_profiles','languages','UPDATE'),
    ('actor_profiles','experience_years','INSERT'),     ('actor_profiles','experience_years','UPDATE'),
    ('actor_profiles','actor_type','INSERT'),           ('actor_profiles','actor_type','UPDATE'),
    ('actor_profiles','availability_status','INSERT'),  ('actor_profiles','availability_status','UPDATE'),
    ('actor_profiles','height','INSERT'),               ('actor_profiles','height','UPDATE'),
    ('actor_profiles','weight','INSERT'),               ('actor_profiles','weight','UPDATE'),
    ('actor_profiles','skin_tone','INSERT'),            ('actor_profiles','skin_tone','UPDATE'),
    ('actor_profiles','photo_url','INSERT'),            ('actor_profiles','photo_url','UPDATE'),
    ('actor_profiles','photos','INSERT'),               ('actor_profiles','photos','UPDATE'),
    ('actor_profiles','showreel_url','INSERT'),         ('actor_profiles','showreel_url','UPDATE'),
    ('actor_profiles','social_links','INSERT'),         ('actor_profiles','social_links','UPDATE'),
    ('actor_profiles','previous_work_links','INSERT'),  ('actor_profiles','previous_work_links','UPDATE'),
    ('actor_profiles','awards','INSERT'),               ('actor_profiles','awards','UPDATE')
)
SELECT
  w.tbl   AS table_name,
  w.col   AS column_name,
  w.op    AS operation,
  CASE
    WHEN NOT EXISTS (
      SELECT 1 FROM information_schema.columns c
       WHERE c.table_schema = 'public' AND c.table_name = w.tbl AND c.column_name = w.col
    ) THEN '*** COLUMN DOES NOT EXIST ***'
    WHEN EXISTS (
      SELECT 1 FROM information_schema.column_privileges p
       WHERE p.grantee     = 'authenticated'
         AND p.table_schema= 'public'
         AND p.table_name  = w.tbl
         AND p.column_name = w.col
         AND p.privilege_type = w.op
    ) THEN 'granted'
    ELSE '*** NOT GRANTED — the database will refuse this write ***'
  END AS verdict
FROM app_writes w
ORDER BY
  CASE WHEN EXISTS (
    SELECT 1 FROM information_schema.column_privileges p
     WHERE p.grantee='authenticated' AND p.table_schema='public'
       AND p.table_name=w.tbl AND p.column_name=w.col AND p.privilege_type=w.op
  ) THEN 1 ELSE 0 END,   -- problems first
  w.tbl, w.op, w.col;

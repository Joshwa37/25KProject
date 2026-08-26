-- ═══════════════════════════════════════════════════════════════════════════
-- Cleanup of legacy and fabricated payment data
--
-- Two kinds of junk are in the payment tables:
--
--   1. Three `payments` rows totalling ₹1,91,39,028 with payment_gateway =
--      'simulated'. These came from the old unauthenticated /api/payments/record
--      endpoint (now deleted), which let anyone POST a fake donation. All three
--      are already orphaned — campaign_id IS NULL — so removing them changes no
--      campaign total, but leaving them would make ₹1.9 crore of imaginary money
--      dominate every figure on the new admin dashboard.
--
--   2. Seven `payment_transactions` rows from the Razorpay era, stuck at
--      'pending'/'authorized' forever because Razorpay is gone and the Stripe
--      reconciler cannot look up a Razorpay order. These are audit history of
--      real attempts, so they are SETTLED rather than deleted.
--
-- REVIEW THE SELECTs BELOW BEFORE RUNNING THE WRITES.
-- A full JSON snapshot of all payment tables was taken before this was written.
--
-- Apply with:  supabase db push       (or paste into the Supabase SQL editor)
-- ═══════════════════════════════════════════════════════════════════════════


-- ── 0. Dry run — see exactly what will change ──────────────────────────────
-- Run this block on its own first.
--
--   SELECT 'will DELETE' AS action, id, amount, campaign_id, created_at
--     FROM public.payments
--    WHERE payment_gateway = 'simulated';
--
--   SELECT 'will SETTLE' AS action, id, status, amount, created_at
--     FROM public.payment_transactions
--    WHERE payment_gateway = 'razorpay'
--      AND status IN ('pending', 'authorized');


-- ── 1. Remove the fabricated donations ─────────────────────────────────────
-- Deliberately scoped to gateway='simulated' AND campaign_id IS NULL. If a
-- simulated row were ever attached to a live campaign, this leaves it alone so
-- the deletion can never silently reduce a real funding total.
DELETE FROM public.payments
 WHERE payment_gateway = 'simulated'
   AND campaign_id IS NULL;


-- ── 2. Settle the abandoned Razorpay attempts ──────────────────────────────
-- Moved to a terminal state so they stop showing as money in flight. Not
-- deleted: they are the record that someone tried to pay.
UPDATE public.payment_transactions
   SET status              = 'cancelled',
       verification_status = 'failed',
       updated_at          = now()
 WHERE payment_gateway = 'razorpay'
   AND status IN ('pending', 'authorized');


-- ── 3. Reconcile campaign totals against the surviving ledger ──────────────
-- Belt and braces. After the above, every campaign's raised_amount and
-- backers_count are recomputed from confirmed payments only, so the dashboard
-- and the ledger cannot disagree. This is a no-op if they already match.
UPDATE public.campaigns c
   SET raised_amount = COALESCE(agg.total, 0),
       backers_count = COALESCE(agg.cnt, 0)
  FROM (
    SELECT c2.id,
           SUM(p.amount)  AS total,
           COUNT(p.id)    AS cnt
      FROM public.campaigns c2
      LEFT JOIN public.payments p
             ON p.campaign_id = c2.id
            AND p.status = 'success'
     GROUP BY c2.id
  ) AS agg
 WHERE c.id = agg.id
   AND (c.raised_amount IS DISTINCT FROM COALESCE(agg.total, 0)
     OR c.backers_count IS DISTINCT FROM COALESCE(agg.cnt, 0));


-- ── 4. Verify ──────────────────────────────────────────────────────────────
--   SELECT payment_gateway, status, count(*), sum(amount)
--     FROM public.payments GROUP BY 1, 2;
--
--   SELECT payment_gateway, status, count(*)
--     FROM public.payment_transactions GROUP BY 1, 2;
--
--   SELECT title, status, raised_amount, backers_count FROM public.campaigns;

// Row shapes for the Supabase tables this app reads.
//
// These mirror supabase_schema.sql. They exist so pages can stop typing every
// query result as `any` — which silently hid real bugs, such as reading
// `actor.age` on the talent page when that value needed deriving from `dob`.
//
// Fields are optional/nullable where the database allows NULL, so the compiler
// forces a guard at the point of use rather than letting undefined reach the DOM.

/** public.profiles — one row per user, keyed to auth.users.id */
export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  /** A craft ("actor", "director", …) or the pre-onboarding default "user". Not a permission level. */
  role: string | null;
  bio?: string | null;
  project_name?: string | null;
  is_subscribed?: boolean | null;
  created_at?: string | null;
}

/** JSON blob on actor_profiles.social_links — schemaless by design, so keep it explicit. */
export interface ActorSocialLinks {
  instagram?: string | null;
  twitter?: string | null;
  imdb?: string | null;
  title_card_url?: string | null;
  deployment_url?: string | null;
  deployment_name?: string | null;
  use_external_portfolio?: boolean | null;
}

/** public.actor_profiles — the talent portfolio */
export interface ActorProfile {
  id: string;
  user_id: string;
  name: string | null;
  photo_url?: string | null;
  dob?: string | null;
  /** Denormalised age. Prefer deriving from `dob` via ageFromDob(); this can be stale. */
  age?: number | null;
  gender?: string | null;
  location?: string | null;
  email?: string | null;
  experience_years?: number | null;
  actor_type?: string | null;
  skills?: string[] | null;
  languages?: string[] | null;
  availability_status?: string | null;
  photos?: string[] | null;
  showreel_url?: string | null;
  previous_work_links?: string[] | null;
  /** Free text, e.g. "175" or "5'10\"". Parse defensively. */
  height?: string | null;
  weight?: string | null;
  skin_tone?: string | null;
  social_links?: ActorSocialLinks | null;
  awards?: string[] | null;
  created_at?: string | null;
}

/** public.campaigns */
export interface Campaign {
  id: string;
  creator_id: string;
  title: string;
  description?: string | null;
  long_description?: string | null;
  cover_image_url?: string | null;
  project_type?: string | null;
  genre?: string[] | null;
  status?: string | null;
  location?: string | null;
  goal_amount?: number | null;
  raised_amount?: number | null;
  backers_count?: number | null;
  /** Legacy duration in days. `deadline` is authoritative — see lib/campaign.ts. */
  days_left?: number | null;
  deadline?: string | null;
  created_at?: string | null;
  /** Review lifecycle (migration 0005). Set by reviewers, never by the creator. */
  submitted_at?: string | null;
  reviewed_at?: string | null;
  reviewed_by?: string | null;
  /** Why a campaign was rejected — shown back to the creator. */
  review_note?: string | null;
  /** Settlement details from campaign_payouts */
  campaign_payouts?: {
    id: string;
    status: string;
    bank_transfer_reference?: string | null;
    net_payout_amount?: number | null;
    invoice_number?: string | null;
    stripe_transfer_id?: string | null;
    stripe_transfer_status?: string | null;
    stripe_transfer_error?: string | null;
    admin_notes?: string | null;
    paid_at?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
    requested_at?: string | null;
  }[] | null;
}

/** public.creator_bank_payouts — creator-level Stripe bank payouts (decoupled from individual campaigns) */
export interface CreatorBankPayout {
  id: string;
  stripe_payout_id: string;
  connected_account_id: string;
  creator_id: string;
  amount: number;
  currency: string;
  status: "pending" | "in_transit" | "paid" | "failed" | "canceled";
  arrival_date?: string | null;
  confirmed_paid_at?: string | null;
  destination_type?: string | null;
  destination_bank_name?: string | null;
  destination_bank_last4?: string | null;
  failure_code?: string | null;
  failure_message?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

/** public.payments — the confirmed-donation ledger */
export interface Payment {
  id: string;
  campaign_id?: string | null;
  creator_id?: string | null;
  donor_id?: string | null;
  donor_name: string | null;
  donor_email?: string | null;
  donor_country?: string | null;
  donor_state?: string | null;
  donor_city?: string | null;
  amount: number | null;
  platform_fee?: number | null;
  amount_to_creator?: number | null;
  currency?: string | null;
  payment_gateway?: string | null;
  gateway_payment_id?: string | null;
  gateway_order_id?: string | null;
  status?: string | null;
  anonymous?: boolean | null;
  supporter_message?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

/** public.payment_transactions — one row per attempt, pending → captured */
export interface PaymentTransaction {
  id: string;
  campaign_id?: string | null;
  donor_id?: string | null;
  creator_id?: string | null;
  donor_name: string | null;
  donor_email?: string | null;
  amount: number | null;
  platform_fee?: number | null;
  amount_to_creator?: number | null;
  currency?: string | null;
  payment_gateway?: string | null;
  gateway_order_id?: string | null;
  gateway_payment_id?: string | null;
  receipt?: string | null;
  payment_method?: string | null;
  status?: string | null;
  verification_status?: string | null;
  webhook_verified?: boolean | null;
  anonymous?: boolean | null;
  supporter_message?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

/** Whole years since `dob`, accounting for whether the birthday has passed. */
export function ageFromDob(dob?: string | null): number | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) age -= 1;
  if (age < 0 || age > 130) return null;
  return age;
}

/**
 * Height in centimetres from the free-text column.
 * Accepts "175", "175cm", "175 cm". Rejects feet-and-inches forms such as
 * "5'10\"" rather than silently returning 5, which made the cm range filter
 * exclude everyone.
 */
export function heightInCm(raw?: string | null): number | null {
  if (!raw) return null;
  const s = String(raw).trim();
  if (/['"′″]|\bft\b|\bfeet\b|\bin\b/i.test(s)) return null;
  const m = s.match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  if (!Number.isFinite(n) || n < 50 || n > 260) return null;
  return n;
}

/** A Supabase error surfaced to the user, without leaking internals. */
export function errorMessage(err: unknown, fallback = "Something went wrong."): string {
  if (err && typeof err === "object" && "message" in err) {
    const m = (err as { message?: unknown }).message;
    if (typeof m === "string" && m.trim()) return m;
  }
  if (typeof err === "string" && err.trim()) return err;
  return fallback;
}

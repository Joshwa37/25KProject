// Single place where this app talks to the Express backend.
//
// Two bugs motivated this module, both seen in production:
//
//  1. The backend origin was re-derived in eight files as
//     `process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000"`. Eight
//     copies of a fallback is eight chances to typo the variable name and
//     silently ship a build that points at localhost.
//
//  2. Every call site did `await res.json()` before checking `res.ok`. When the
//     backend answered with an HTML error page — an Express "Cannot GET /api/..."
//     404, or a platform 502 — `json()` threw
//     `Unexpected token '<', "<!DOCTYPE ..." is not valid JSON`, which was then
//     shown to the user as if it were the API's own error message. The real
//     status code never reached the UI, so a routing failure looked like a
//     parsing bug and was diagnosed as one.
//
// `readJson` therefore checks the status and the content type BEFORE parsing,
// and never feeds a non-JSON body to JSON.parse.

/**
 * Origin of the Express backend.
 *
 * Production and preview get this from `NEXT_PUBLIC_BACKEND_URL`, which is
 * inlined at build time. The localhost fallback is for `next dev` only — note
 * that `next.config.ts` builds the CSP `connect-src` from the same variable, so
 * a production build with the variable unset would be blocked by CSP rather
 * than quietly calling a machine that isn't there.
 */
export const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000";

/** An error carrying the HTTP status, so callers can branch on it if they need to. */
export class ApiError extends Error {
  readonly status: number;
  /** Parsed JSON body when the server sent one, otherwise undefined. */
  readonly body: unknown;

  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** True for `application/json` and the `+json` suffix family (e.g. problem+json). */
function isJsonResponse(res: Response): boolean {
  const type = res.headers.get("content-type") || "";
  return /\bapplication\/(\w+\+)?json\b/i.test(type);
}

/**
 * Read a fetch Response as JSON, safely.
 *
 * Throws {@link ApiError} rather than a SyntaxError when the response is not
 * JSON, so the UI can show something a human can act on instead of a parser
 * complaint about a doctype.
 */
export async function readJson<T = unknown>(res: Response): Promise<T> {
  // 204/205 carry no body by definition.
  if (res.status === 204 || res.status === 205) return undefined as T;

  if (!isJsonResponse(res)) {
    if (res.status === 401) announceSessionExpired();
    // Drain the body so the connection can be reused, but never parse it.
    await res.text().catch(() => "");
    throw new ApiError(
      res.ok
        ? `The server returned a non-JSON response (HTTP ${res.status}).`
        : nonJsonMessage(res.status),
      res.status
    );
  }

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    throw new ApiError(
      `The server sent a malformed JSON response (HTTP ${res.status}).`,
      res.status
    );
  }

  if (res.status === 401) announceSessionExpired();

  if (!res.ok) {
    // The backend's convention is `{ error: "..." }`; surface that verbatim.
    const message =
      (body && typeof body === "object" && "error" in body
        ? String((body as { error: unknown }).error)
        : "") || `Request failed with HTTP ${res.status}.`;
    throw new ApiError(message, res.status, body);
  }

  return body as T;
}

/**
 * Wording for the case that produced the original production bug: the request
 * reached *something*, but not the API. Naming the likely cause turns a mystery
 * into a lead.
 */
function nonJsonMessage(status: number): string {
  if (status === 404) {
    return "This API endpoint was not found on the server (HTTP 404). The backend may be running an older deployment.";
  }
  if (status === 401 || status === 403) {
    return "You are not authorised to perform this action. Please sign in again.";
  }
  if (status >= 500) {
    return `The server is temporarily unavailable (HTTP ${status}). Please try again shortly.`;
  }
  return `Unexpected server response (HTTP ${status}).`;
}

/**
 * `fetch` against the backend that always resolves to parsed JSON or throws
 * {@link ApiError}.
 *
 * `path` is rooted at the backend, e.g. `/api/stripe/connect/status`.
 */
export async function apiFetch<T = unknown>(
  path: string,
  init?: RequestInit
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BACKEND_URL}${path}`, init);
  } catch {
    // Network-level failure: DNS, CORS rejection, offline, CSP block.
    throw new ApiError("Could not reach the server. Check your connection and try again.", 0);
  }
  return readJson<T>(res);
}

/** Convenience for the very common bearer-token shape. */
export function authHeaders(token: string, json = false): HeadersInit {
  return json
    ? { "Content-Type": "application/json", Authorization: `Bearer ${token}` }
    : { Authorization: `Bearer ${token}` };
}

export interface StripeConnectedAccountDetails {
  id: string;
  type: string;
  email: string | null;
  displayName: string;
  country: string | null;
  defaultCurrency: string;
  businessType: string | null;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
  requirements: {
    currentlyDue: string[];
    eventuallyDue: string[];
    pastDue: string[];
    pendingVerification: string[];
  };
  disabledReason: string | null;
  capabilities: Record<string, string>;
  payoutSchedule: {
    interval: string;
    delayDays: number;
  } | null;
  balances: {
    available: number | null;
    pending: number | null;
    currency: string;
    accessible: boolean;
  };
}

/**
 * Shape of `GET /api/stripe/connect/status` and `POST /api/stripe/connect/sync`.
 *
 * `onboardingStatus` is the field the creator dashboard renders from:
 *   not_connected  — no connected account exists yet
 *   pending        — account created, Stripe-hosted onboarding not finished
 *   action_required / restricted — Stripe needs more from the creator
 *   connected      — charges, payouts and details all confirmed by Stripe
 */
export interface StripeConnectStatus {
  connected: boolean;
  onboardingStatus:
    | "not_connected"
    | "pending"
    | "action_required"
    | "restricted"
    | "connected";
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
  requirementsDue?: string[];
  stripeAccountId?: string;
  accountDetails?: StripeConnectedAccountDetails | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// SESSION EXPIRY
//
// A Supabase access token is a JWT that lasts about an hour. When it lapses, the
// backend's supabaseAdmin.auth.getUser(token) rejects it and every protected
// endpoint answers 401 — correctly, but until now invisibly: the campaign form
// fired its publish request with `.catch(() => {})` and no res.ok check, so an
// expired session meant the campaign was created as a draft while the UI still
// announced "It's now live on the Campaigns page."
//
// Rather than have each caller rediscover this, any 401 raises a single event.
// SessionExpiredDialog listens for it and tells the reader what happened, with a
// way back to sign-in that returns them to the page they were on.
// ─────────────────────────────────────────────────────────────────────────────

export const SESSION_EXPIRED_EVENT = "arishu:session-expired";

function announceSessionExpired() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
}

/**
 * Read the current session, refreshing it when it is about to lapse.
 *
 * Call this before any action that needs a valid token. Returns null — and
 * raises the expiry event — when there is no usable session, so the caller can
 * stop instead of sending a request that is certain to 401.
 */
export async function getFreshAccessToken(
  supabaseClient: {
    auth: {
      getSession: () => Promise<{ data: { session: SupabaseSessionLike | null } }>;
      refreshSession: () => Promise<{ data: { session: SupabaseSessionLike | null } }>;
    };
  }
): Promise<string | null> {
  const { data: { session } } = await supabaseClient.auth.getSession();

  if (!session?.access_token) {
    announceSessionExpired();
    return null;
  }

  // expires_at is in seconds. Refresh inside a minute of the deadline so a slow
  // request cannot land after the token has died.
  const secondsLeft = session.expires_at ? session.expires_at - Math.floor(Date.now() / 1000) : null;
  if (secondsLeft !== null && secondsLeft < 60) {
    const { data: { session: refreshed } } = await supabaseClient.auth.refreshSession();
    if (!refreshed?.access_token) {
      announceSessionExpired();
      return null;
    }
    return refreshed.access_token;
  }

  return session.access_token;
}

/** The part of a Supabase session this module needs. */
export interface SupabaseSessionLike {
  access_token: string;
  expires_at?: number;
}

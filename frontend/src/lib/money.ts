// Currency formatting for the platform.
//
// Arishu Films Ltd is registered in the United Kingdom and trades in pounds
// sterling, so GBP/en-GB is the platform currency. This used to be INR/en-IN
// hardcoded into four separate copies of a `formatINR` helper, which meant a
// currency change had to be made in a dozen places and was easy to get half
// right. Everything money-shaped now goes through here.
//
// The backend pins the charge currency independently in server.js
// (PLATFORM_CURRENCY) — the client is never trusted to state it. Keep the two
// in step: if one changes, change the other.

export const CURRENCY = "GBP";
export const LOCALE = "en-GB";

/** Smallest unit multiplier — GBP is 100 pence to the pound. */
export const MINOR_UNITS = 100;

/**
 * Bare currency symbol, for input adornments and field labels where a full
 * formatted amount would not fit. Derived from the locale rather than hardcoded,
 * so it follows CURRENCY automatically.
 */
export const CURRENCY_SYMBOL =
  new Intl.NumberFormat(LOCALE, { style: "currency", currency: CURRENCY })
    .formatToParts(0)
    .find((part) => part.type === "currency")?.value ?? "£";

/**
 * Contribution floor shown in client-side validation messages.
 * The backend enforces the real limits (MIN_CONTRIBUTION / MAX_CONTRIBUTION in
 * server.js) and rejects anything outside them — this only keeps the form
 * message honest, so keep the two in step.
 */
export const MIN_CONTRIBUTION = 1;

/**
 * Format an amount as currency, e.g. £1,250.
 * Amounts are whole units (pounds), not minor units.
 */
export function formatMoney(
  value?: number | null,
  maximumFractionDigits = 0
): string {
  return new Intl.NumberFormat(LOCALE, {
    style: "currency",
    currency: CURRENCY,
    maximumFractionDigits,
  }).format(Number(value) || 0);
}

/** Like formatMoney but always shows pence — for receipts and exact figures. */
export function formatMoneyExact(value?: number | null): string {
  return new Intl.NumberFormat(LOCALE, {
    style: "currency",
    currency: CURRENCY,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

/** Bare grouped number with no symbol, for inputs and compact labels. */
export function formatAmount(value?: number | null): string {
  return new Intl.NumberFormat(LOCALE).format(Number(value) || 0);
}

/** Short date in platform locale, e.g. 29 Aug 2026. */
export function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(LOCALE, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Day and month only, for chart axes. */
export function formatDayMonth(iso: string | Date): string {
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(LOCALE, { day: "numeric", month: "short" });
}

/**
 * Membership pricing, for display only.
 *
 * The backend holds the authoritative prices (MEMBERSHIP_TIERS in server.js) and
 * ignores any amount sent by the client, so these values cannot be used to
 * change what is charged — but they must be kept in step or the page will quote
 * a price the checkout does not match.
 *
 * PLACEHOLDER: restated from the previous rupee figures at a plausible sterling
 * price point. Confirm before taking live payments.
 */
export const MEMBERSHIP = {
  monthly: { name: "Premium Monthly", price: 5 },
  yearly: { name: "Premium Yearly", price: 50 },
} as const;

/** Months of the yearly plan effectively given free, derived rather than claimed. */
export function yearlyMonthsFree(): number {
  const full = MEMBERSHIP.monthly.price * 12;
  if (full <= 0) return 0;
  return Math.round((full - MEMBERSHIP.yearly.price) / MEMBERSHIP.monthly.price);
}

/** Absolute saving on the yearly plan versus paying monthly. */
export function yearlySaving(): number {
  return Math.max(0, MEMBERSHIP.monthly.price * 12 - MEMBERSHIP.yearly.price);
}

/** Time of day, for "last updated" stamps. */
export function formatTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString(LOCALE);
}

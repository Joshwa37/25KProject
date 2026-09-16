// ─────────────────────────────────────────────────────────────────────────────
// ARISHU FILMS — STANDARD USD FINANCIAL & PRICING ENGINE
//
// FINAL BUSINESS RULE:
// The entire Arishu Films application operates strictly in USD ($).
// USD is the ONLY currency used by the application for financial values:
// - Campaign goals
// - Campaign raised amounts
// - Contribution amounts
// - Campaign balances
// - Refund amounts
// - Platform fees (1%)
// - Creator payout calculations
// - Financial reports, invoices, and receipts
//
// The application does NOT perform multi-currency conversion or maintain FX tables.
// ─────────────────────────────────────────────────────────────────────────────

export type CurrencyCode = "USD";

export const BASE_ACCOUNTING_CURRENCY: CurrencyCode = "USD";
export const DEFAULT_CURRENCY: CurrencyCode = "USD";
export const CURRENCY = "USD";
export const CURRENCY_SYMBOL = "$";
export const LOCALE = "en-US";
export const MIN_CONTRIBUTION = 1;
export const MAX_CONTRIBUTION = 25000;

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
  flag: string;
  locale: string;
  usdPerUnit: number;
  unitsPerUsd: number;
  minContribution: number;
  maxContribution: number;
}

export const CURRENCIES: Record<string, CurrencyConfig> = {
  USD: {
    code: "USD",
    symbol: "$",
    label: "USD ($)",
    flag: "🇺🇸",
    locale: "en-US",
    usdPerUnit: 1.0,
    unitsPerUsd: 1.0,
    minContribution: 1,
    maxContribution: 25000,
  },
};

/**
 * Membership tier pricing matrix in USD.
 * Calibrated at $1.00/month or $10.00/year (2 months free).
 */
export const MEMBERSHIP_TIERS = {
  USD: {
    monthly: { name: "Premium Monthly", price: 1.00 },
    yearly: { name: "Premium Yearly", price: 10.00 },
  },
};

/** Calculate annual savings for membership in USD */
export function getYearlySavings() {
  const tier = MEMBERSHIP_TIERS.USD;
  const fullYear = tier.monthly.price * 12;
  const saving = Math.max(0, fullYear - tier.yearly.price);
  const monthsFree = Math.round(saving / tier.monthly.price);
  return {
    savingAmount: saving,
    monthsFree,
    formattedSaving: `$${saving.toFixed(2)} USD`,
  };
}

/**
 * Direct USD formatting with optional decimal truncation.
 * $100 -> "$100"
 * $12.50 -> "$12.50"
 */
export function formatMoney(
  value?: number | null,
  maximumFractionDigits?: number,
  _targetCurrency?: string,
  _sourceCurrency?: string
): string {
  const num = Number(value) || 0;
  const maxDigits = maximumFractionDigits !== undefined
    ? maximumFractionDigits
    : (num >= 100 && Number.isInteger(num) ? 0 : 2);

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: maxDigits,
  }).format(num);
}

/** Like formatMoney but always shows exact cents ($100.00) */
export function formatMoneyExact(value?: number | null, _currency?: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

/** Format helper matching formatInCurrency signature for backwards compatibility */
export function formatInCurrency(
  value?: number | null,
  _currency?: string,
  maximumFractionDigits?: number
): string {
  return formatMoney(value, maximumFractionDigits);
}

/** Format helper matching formatInCurrencyExact signature */
export function formatInCurrencyExact(
  value?: number | null,
  _currency?: string
): string {
  return formatMoneyExact(value);
}

/** Active application currency is always USD */
export function getActiveCurrency(): CurrencyCode {
  return "USD";
}

/**
 * Formats a campaign financial amount in USD.
 * e.g. "$40,000 USD"
 */
export function formatCampaignGoal(
  usdAmount?: number | null,
  _targetCurrency?: string
): {
  authoritative: string;
  displayEstimate: null;
  combined: string;
} {
  const amount = Number(usdAmount) || 0;
  const authoritative = `${formatMoney(amount, 0)} USD`;
  return {
    authoritative,
    displayEstimate: null,
    combined: authoritative,
  };
}

/** Identity passthrough functions for backwards compatibility */
export function convertCurrency(
  amount?: number | null,
  _from?: string,
  _to?: string
): number {
  return Number(amount) || 0;
}

export function convertFromUsd(
  amountInUsd?: number | null,
  _targetCurrency?: string
): number {
  return Number(amountInUsd) || 0;
}

export function convertFromInr(
  amountInInr?: number | null,
  _targetCurrency?: string
): number {
  return Number(amountInInr) || 0;
}

export function formatAmount(value?: number | null, locale = "en-US"): string {
  return new Intl.NumberFormat(locale).format(Number(value) || 0);
}

export function formatDate(iso?: string | null, locale = "en-GB"): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDayMonth(iso: string | Date, locale = "en-GB"): string {
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(locale, { day: "numeric", month: "short" });
}

export function formatTime(iso?: string | null, locale = "en-GB"): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString(locale);
}

// Multi-currency formatting and pricing engine for Arishu Creators Hub.
//
// STANDARD CAMPAIGN ACCOUNTING MODEL (OPTION 1: USD):
// All campaigns, goals, raised totals, 1% commission, and creator accounting
// are anchored to USD ($) as the single authoritative source of truth.
//
// Visitor currencies (INR, GBP, EUR) serve as DISPLAY ESTIMATES ONLY and
// never alter the campaign's underlying financial records.

export type CurrencyCode = "USD" | "INR" | "GBP" | "EUR";

export const BASE_ACCOUNTING_CURRENCY: CurrencyCode = "USD";
export const DEFAULT_CURRENCY: CurrencyCode = "USD";

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
  flag: string;
  locale: string;
  usdPerUnit: number;  // Value of 1 unit in USD (e.g. 1 INR = ~0.011976 USD, 1 GBP = 1.30 USD)
  unitsPerUsd: number; // Value of 1 USD in target currency (e.g. 1 USD = 83.50 INR, 0.769 GBP, 0.920 EUR)
  minContribution: number;
  maxContribution: number;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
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
  INR: {
    code: "INR",
    symbol: "₹",
    label: "INR (₹)",
    flag: "🇮🇳",
    locale: "en-IN",
    usdPerUnit: 1 / 83.50,
    unitsPerUsd: 83.50,
    minContribution: 100,
    maxContribution: 2000000,
  },
  GBP: {
    code: "GBP",
    symbol: "£",
    label: "GBP (£)",
    flag: "🇬🇧",
    locale: "en-GB",
    usdPerUnit: 1.30,
    unitsPerUsd: 1 / 1.30, // ~0.7692
    minContribution: 1,
    maxContribution: 20000,
  },
  EUR: {
    code: "EUR",
    symbol: "€",
    label: "EUR (€)",
    flag: "🇪🇺",
    locale: "de-DE",
    usdPerUnit: 1.087,
    unitsPerUsd: 1 / 1.087, // ~0.920
    minContribution: 1,
    maxContribution: 22000,
  },
};

/**
 * Membership tier pricing matrix by currency.
 * Calibrated around $2.40 / £1.85 / €2.20 / ₹200 per month.
 * Yearly tier grants 2 full months free.
 */
export const MEMBERSHIP_TIERS: Record<CurrencyCode, {
  monthly: { name: string; price: number };
  yearly: { name: string; price: number };
}> = {
  USD: {
    monthly: { name: "Premium Monthly", price: 2.40 },
    yearly: { name: "Premium Yearly", price: 24.00 },
  },
  INR: {
    monthly: { name: "Premium Monthly", price: 200 },
    yearly: { name: "Premium Yearly", price: 2000 },
  },
  GBP: {
    monthly: { name: "Premium Monthly", price: 1.85 },
    yearly: { name: "Premium Yearly", price: 18.50 },
  },
  EUR: {
    monthly: { name: "Premium Monthly", price: 2.20 },
    yearly: { name: "Premium Yearly", price: 22.00 },
  },
};

/** Calculate annual savings for a currency */
export function getYearlySavings(currency: CurrencyCode = "USD"): {
  savingAmount: number;
  monthsFree: number;
  formattedSaving: string;
} {
  const tier = MEMBERSHIP_TIERS[currency] || MEMBERSHIP_TIERS.USD;
  const fullYear = tier.monthly.price * 12;
  const saving = Math.max(0, fullYear - tier.yearly.price);
  const monthsFree = Math.round(saving / tier.monthly.price);
  return {
    savingAmount: saving,
    monthsFree,
    formattedSaving: formatInCurrency(saving, currency),
  };
}

/**
 * Convert any amount from one currency to another using the platform's USD base.
 * e.g. 100 USD -> 8,350 INR, ~77 GBP, ~92 EUR
 */
export function convertCurrency(
  amount?: number | null,
  fromCurrency: CurrencyCode | string | null = "USD",
  toCurrency: CurrencyCode | string | null = "USD"
): number {
  const num = Number(amount) || 0;
  const fromUpper = (fromCurrency || "USD").toUpperCase() as CurrencyCode;
  const toUpper = (toCurrency || "USD").toUpperCase() as CurrencyCode;
  const fromCode: CurrencyCode = CURRENCIES[fromUpper] ? fromUpper : "USD";
  const toCode: CurrencyCode = CURRENCIES[toUpper] ? toUpper : "USD";

  if (num === 0 || fromCode === toCode) return num;

  const fromRate = CURRENCIES[fromCode]?.usdPerUnit || 1;
  const toUnitsPerUsd = CURRENCIES[toCode]?.unitsPerUsd || 1;

  // Convert source to USD base, then to target currency
  const inUsd = num * fromRate;
  const converted = inUsd * toUnitsPerUsd;

  if (toCode === "INR") {
    return Math.round(converted);
  }
  return converted >= 100 ? Math.round(converted) : Math.round(converted * 100) / 100;
}

/** Convert a base USD amount to a visitor display currency */
export function convertFromUsd(amountInUsd?: number | null, targetCurrency: CurrencyCode | string | null = "USD"): number {
  return convertCurrency(amountInUsd, "USD", targetCurrency);
}

/** Legacy alias for backward compatibility */
export function convertFromInr(amountInInr?: number | null, targetCurrency: CurrencyCode | string | null = "INR"): number {
  return convertCurrency(amountInInr, "INR", targetCurrency);
}

/**
 * Format a number in a specific currency without conversion.
 */
export function formatInCurrency(
  value?: number | null,
  currency: CurrencyCode = "USD",
  maximumFractionDigits?: number
): string {
  const config = CURRENCIES[currency] || CURRENCIES.USD;
  const num = Number(value) || 0;
  const maxDigits = maximumFractionDigits !== undefined
    ? maximumFractionDigits
    : (currency === "INR" || num >= 100 ? 0 : 2);

  return new Intl.NumberFormat(config.locale, {
    style: "currency",
    currency: config.code,
    maximumFractionDigits: maxDigits,
  }).format(num);
}

/** Like formatInCurrency but always shows exact cents/pence */
export function formatInCurrencyExact(
  value?: number | null,
  currency: CurrencyCode = "USD"
): string {
  const config = CURRENCIES[currency] || CURRENCIES.USD;
  return new Intl.NumberFormat(config.locale, {
    style: "currency",
    currency: config.code,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

export function getActiveCurrency(): CurrencyCode {
  if (typeof window !== "undefined") {
    try {
      const saved = localStorage.getItem("arishu_currency") as CurrencyCode;
      if (saved && CURRENCIES[saved]) return saved;
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      if (tz.includes("Kolkata") || tz.includes("Calcutta")) return "INR";
      if (tz.includes("London")) return "GBP";
      if (tz.includes("Europe")) return "EUR";
    } catch {
      // ignore
    }
  }
  return DEFAULT_CURRENCY;
}

/** Default formatters (converts from standard USD base into active/target display currency) */
export const CURRENCY = "USD";
export const CURRENCY_SYMBOL = "$";
export const LOCALE = "en-US";
export const MIN_CONTRIBUTION = 1;

export function formatMoney(
  value?: number | null,
  maximumFractionDigits?: number,
  currencyOverride?: CurrencyCode | string | null,
  sourceCurrency: CurrencyCode | string | null = "USD"
): string {
  const targetCode: CurrencyCode = (currencyOverride && CURRENCIES[currencyOverride.toUpperCase() as CurrencyCode])
    ? (currencyOverride.toUpperCase() as CurrencyCode)
    : getActiveCurrency();

  const converted = convertCurrency(value, sourceCurrency, targetCode);
  return formatInCurrency(converted, targetCode, maximumFractionDigits);
}

export function formatMoneyExact(
  value?: number | null,
  currencyOverride?: CurrencyCode | string | null,
  sourceCurrency: CurrencyCode | string | null = "USD"
): string {
  const targetCode: CurrencyCode = (currencyOverride && CURRENCIES[currencyOverride.toUpperCase() as CurrencyCode])
    ? (currencyOverride.toUpperCase() as CurrencyCode)
    : getActiveCurrency();

  const converted = convertCurrency(value, sourceCurrency, targetCode);
  return formatInCurrencyExact(converted, targetCode);
}

/**
 * Formats a campaign financial amount with authoritative USD anchor and optional display estimate.
 * e.g. "$40,000 USD" (if USD selected)
 *      "$40,000 USD (≈ ₹33,40,000)" (if INR selected)
 */
export function formatCampaignGoal(usdAmount?: number | null, displayCurrency?: CurrencyCode): {
  authoritative: string;
  displayEstimate: string | null;
  combined: string;
} {
  const amount = Number(usdAmount) || 0;
  const target = displayCurrency || getActiveCurrency();
  const authoritative = `${formatInCurrency(amount, "USD", 0)} USD`;

  if (target === "USD") {
    return { authoritative, displayEstimate: null, combined: authoritative };
  }

  const converted = convertCurrency(amount, "USD", target);
  const displayEstimate = `≈ ${formatInCurrency(converted, target, 0)}`;
  const combined = `${authoritative} (${displayEstimate})`;

  return { authoritative, displayEstimate, combined };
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

// Multi-currency formatting and pricing engine for Arishu Creators Hub.
//
// Supports country/region automatic localization and manual switching between:
// - GBP (£) — Base platform reference
// - INR (₹) — India
// - USD ($) — United States & Global
// - EUR (€) — Eurozone

export type CurrencyCode = "INR" | "GBP" | "USD" | "EUR";

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
  flag: string;
  locale: string;
  exchangeRateFromGbp: number; // e.g. 1 GBP = ~108.5 INR
  minContribution: number;
  maxContribution: number;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  INR: {
    code: "INR",
    symbol: "₹",
    label: "INR (₹)",
    flag: "🇮🇳",
    locale: "en-IN",
    exchangeRateFromGbp: 108.5,
    minContribution: 100,
    maxContribution: 1000000,
  },
  GBP: {
    code: "GBP",
    symbol: "£",
    label: "GBP (£)",
    flag: "🇬🇧",
    locale: "en-GB",
    exchangeRateFromGbp: 1.0,
    minContribution: 1,
    maxContribution: 10000,
  },
  USD: {
    code: "USD",
    symbol: "$",
    label: "USD ($)",
    flag: "🇺🇸",
    locale: "en-US",
    exchangeRateFromGbp: 1.30,
    minContribution: 1.5,
    maxContribution: 13000,
  },
  EUR: {
    code: "EUR",
    symbol: "€",
    label: "EUR (€)",
    flag: "🇪🇺",
    locale: "de-DE",
    exchangeRateFromGbp: 1.18,
    minContribution: 1.2,
    maxContribution: 12000,
  },
};

export const DEFAULT_CURRENCY: CurrencyCode = "INR";

/**
 * Membership tier pricing matrix by currency.
 * Exactly equal value calibrated around ₹200 / £1.85 / $2.40 / €2.20 per month.
 * Yearly tier grants 2 full months free.
 */
export const MEMBERSHIP_TIERS: Record<CurrencyCode, {
  monthly: { name: string; price: number };
  yearly: { name: string; price: number };
}> = {
  INR: {
    monthly: { name: "Premium Monthly", price: 200 },
    yearly: { name: "Premium Yearly", price: 2000 },
  },
  GBP: {
    monthly: { name: "Premium Monthly", price: 1.85 },
    yearly: { name: "Premium Yearly", price: 18.50 },
  },
  USD: {
    monthly: { name: "Premium Monthly", price: 2.40 },
    yearly: { name: "Premium Yearly", price: 24.00 },
  },
  EUR: {
    monthly: { name: "Premium Monthly", price: 2.20 },
    yearly: { name: "Premium Yearly", price: 22.00 },
  },
};

/** Calculate annual savings for a currency */
export function getYearlySavings(currency: CurrencyCode = "INR"): {
  savingAmount: number;
  monthsFree: number;
  formattedSaving: string;
} {
  const tier = MEMBERSHIP_TIERS[currency] || MEMBERSHIP_TIERS.INR;
  const fullYear = tier.monthly.price * 12;
  const saving = Math.max(0, fullYear - tier.yearly.price);
  const monthsFree = Math.round(saving / tier.monthly.price);
  return {
    savingAmount: saving,
    monthsFree,
    formattedSaving: formatInCurrency(saving, currency),
  };
}

/** Convert a base GBP amount to the target currency */
export function convertFromGbp(amountInGbp: number, targetCurrency: CurrencyCode): number {
  const config = CURRENCIES[targetCurrency] || CURRENCIES.INR;
  const converted = (amountInGbp || 0) * config.exchangeRateFromGbp;
  // Round sensibly for currency: integers for INR, 2 decimal places or rounded whole for others
  if (targetCurrency === "INR") {
    return Math.round(converted);
  }
  return Math.round(converted * 100) / 100;
}

/**
 * Format a number in a specific currency.
 */
export function formatInCurrency(
  value?: number | null,
  currency: CurrencyCode = "INR",
  maximumFractionDigits?: number
): string {
  const config = CURRENCIES[currency] || CURRENCIES.INR;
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
  currency: CurrencyCode = "INR"
): string {
  const config = CURRENCIES[currency] || CURRENCIES.INR;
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
    } catch {
      // ignore
    }
  }
  return DEFAULT_CURRENCY;
}

/** Default formatters (respects active currency and transaction currency) */
export const CURRENCY = "INR";
export const CURRENCY_SYMBOL = "₹";
export const LOCALE = "en-IN";
export const MIN_CONTRIBUTION = 100;

export function formatMoney(
  value?: number | null,
  maximumFractionDigits = 0,
  currencyOverride?: CurrencyCode | string | null
): string {
  const code: CurrencyCode = (currencyOverride && CURRENCIES[currencyOverride.toUpperCase() as CurrencyCode])
    ? (currencyOverride.toUpperCase() as CurrencyCode)
    : getActiveCurrency();
  return formatInCurrency(value, code, maximumFractionDigits);
}

export function formatMoneyExact(
  value?: number | null,
  currencyOverride?: CurrencyCode | string | null
): string {
  const code: CurrencyCode = (currencyOverride && CURRENCIES[currencyOverride.toUpperCase() as CurrencyCode])
    ? (currencyOverride.toUpperCase() as CurrencyCode)
    : getActiveCurrency();
  return formatInCurrencyExact(value, code);
}

export function formatAmount(value?: number | null, locale = "en-GB"): string {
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

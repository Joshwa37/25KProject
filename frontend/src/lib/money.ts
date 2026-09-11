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
  inrPerUnit: number; // Value of 1 unit in INR (e.g. 1 USD = 83.5 INR, 1 GBP = 108.5 INR)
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
    inrPerUnit: 1.0,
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
    inrPerUnit: 108.5,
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
    inrPerUnit: 83.5,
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
    inrPerUnit: 92.0,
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

/**
 * Convert any amount from one currency to another using the platform's INR base.
 * e.g. 10000 INR -> ~120 USD, ~92 GBP, ~109 EUR
 */
export function convertCurrency(
  amount?: number | null,
  fromCurrency: CurrencyCode | string | null = "INR",
  toCurrency: CurrencyCode | string | null = "INR"
): number {
  const num = Number(amount) || 0;
  const fromUpper = (fromCurrency || "INR").toUpperCase() as CurrencyCode;
  const toUpper = (toCurrency || "INR").toUpperCase() as CurrencyCode;
  const fromCode: CurrencyCode = CURRENCIES[fromUpper] ? fromUpper : "INR";
  const toCode: CurrencyCode = CURRENCIES[toUpper] ? toUpper : "INR";

  if (num === 0 || fromCode === toCode) return num;

  const fromRate = CURRENCIES[fromCode]?.inrPerUnit || 1;
  const toRate = CURRENCIES[toCode]?.inrPerUnit || 1;

  // Convert from source to base INR, then to target currency
  const inInr = num * fromRate;
  const converted = inInr / toRate;

  if (toCode === "INR") {
    return Math.round(converted);
  }
  return converted >= 100 ? Math.round(converted) : Math.round(converted * 100) / 100;
}

/** Convert a base INR amount to the target currency */
export function convertFromInr(amountInInr?: number | null, targetCurrency: CurrencyCode | string | null = "INR"): number {
  return convertCurrency(amountInInr, "INR", targetCurrency);
}

/** Convert a base GBP amount to the target currency (legacy support) */
export function convertFromGbp(amountInGbp: number, targetCurrency: CurrencyCode | string | null): number {
  return convertCurrency(amountInGbp, "GBP", targetCurrency);
}

/**
 * Format a number in a specific currency (without conversion).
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
  maximumFractionDigits?: number,
  currencyOverride?: CurrencyCode | string | null,
  sourceCurrency: CurrencyCode | string | null = "INR"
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
  sourceCurrency: CurrencyCode | string | null = "INR"
): string {
  const targetCode: CurrencyCode = (currencyOverride && CURRENCIES[currencyOverride.toUpperCase() as CurrencyCode])
    ? (currencyOverride.toUpperCase() as CurrencyCode)
    : getActiveCurrency();

  const converted = convertCurrency(value, sourceCurrency, targetCode);
  return formatInCurrencyExact(converted, targetCode);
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

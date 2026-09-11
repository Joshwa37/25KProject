"use client";

import React, { createContext, useContext, useState, useEffect, useMemo } from "react";
import {
  CurrencyCode,
  CurrencyConfig,
  CURRENCIES,
  DEFAULT_CURRENCY,
  BASE_ACCOUNTING_CURRENCY,
  MEMBERSHIP_TIERS,
  getYearlySavings,
  convertCurrency,
  convertFromUsd,
  convertFromInr,
  formatInCurrency,
  formatInCurrencyExact,
  formatCampaignGoal,
} from "@/lib/money";

interface CurrencyContextType {
  /** Visitor's display currency preference (informational only) */
  currency: CurrencyCode;
  config: CurrencyConfig;
  setCurrency: (code: CurrencyCode) => void;
  /** Platform standard accounting currency ('USD') */
  accountingCurrency: CurrencyCode;
  /** Converts a USD base amount to visitor's display currency */
  convert: (amountInUsd: number) => number;
  /** Formats a USD base amount into visitor's display currency */
  format: (amountInUsd?: number | null, maxDigits?: number) => string;
  formatExact: (amountInUsd?: number | null) => string;
  /** Formats a number directly in the current currency without FX conversion */
  formatDirect: (amountInCurrentCurrency?: number | null, maxDigits?: number) => string;
  formatDirectExact: (amountInCurrentCurrency?: number | null) => string;
  /** Formats an authoritative USD campaign amount with optional display estimate */
  formatGoal: (usdAmount?: number | null) => {
    authoritative: string;
    displayEstimate: string | null;
    combined: string;
  };
  pricing: {
    monthly: { name: string; price: number };
    yearly: { name: string; price: number };
  };
  savings: {
    savingAmount: number;
    monthsFree: number;
    formattedSaving: string;
  };
}

const CurrencyContext = createContext<CurrencyContextType | null>(null);

function detectUserCurrency(): CurrencyCode {
  if (typeof window === "undefined") return DEFAULT_CURRENCY;

  // 1. Check user preference saved in localStorage
  try {
    const saved = localStorage.getItem("arishu_currency") as CurrencyCode;
    if (saved && CURRENCIES[saved]) return saved;
  } catch {
    // Ignore localStorage access issues
  }

  // 2. Auto-detect from Timezone and Locale
  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const navLangs = navigator.languages || [navigator.language || ""];
    const langStr = navLangs.join(",").toLowerCase();

    // India detection
    if (
      timeZone.includes("Kolkata") ||
      timeZone.includes("Calcutta") ||
      langStr.includes("en-in") ||
      langStr.includes("hi") ||
      langStr.includes("ta") ||
      langStr.includes("te") ||
      langStr.includes("ml") ||
      langStr.includes("kn")
    ) {
      return "INR";
    }

    // UK detection
    if (timeZone.includes("London") || langStr.includes("en-gb")) {
      return "GBP";
    }

    // Eurozone detection
    const euroZones = [
      "Europe/Berlin", "Europe/Paris", "Europe/Rome", "Europe/Madrid",
      "Europe/Amsterdam", "Europe/Brussels", "Europe/Vienna", "Europe/Dublin",
      "Europe/Athens", "Europe/Helsinki", "Europe/Lisbon", "Europe/Stockholm",
      "Europe/Copenhagen", "Europe/Warsaw", "Europe/Prague"
    ];
    if (euroZones.some((tz) => timeZone.includes(tz.replace("Europe/", "")))) {
      return "EUR";
    }

    // US and Americas / Global fallback
    if (timeZone.includes("America") || timeZone.includes("US") || langStr.includes("en-us")) {
      return "USD";
    }
  } catch {
    // Fallback to default
  }

  return DEFAULT_CURRENCY;
}

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<CurrencyCode>(DEFAULT_CURRENCY);

  useEffect(() => {
    const detected = detectUserCurrency();
    setCurrencyState(detected);
  }, []);

  const setCurrency = (code: CurrencyCode) => {
    if (CURRENCIES[code]) {
      setCurrencyState(code);
      try {
        localStorage.setItem("arishu_currency", code);
      } catch {}
    }
  };

  const config = useMemo(() => CURRENCIES[currency] || CURRENCIES.USD, [currency]);
  const pricing = useMemo(() => MEMBERSHIP_TIERS[currency] || MEMBERSHIP_TIERS.USD, [currency]);
  const savings = useMemo(() => getYearlySavings(currency), [currency]);

  // Convert standard USD base into visitor display currency
  const convert = (amountInUsd: number) => convertCurrency(amountInUsd, "USD", currency);

  const format = (amountInUsd?: number | null, maxDigits?: number) => {
    const converted = convertCurrency(amountInUsd || 0, "USD", currency);
    return formatInCurrency(converted, currency, maxDigits);
  };

  const formatExact = (amountInUsd?: number | null) => {
    const converted = convertCurrency(amountInUsd || 0, "USD", currency);
    return formatInCurrencyExact(converted, currency);
  };

  const formatDirect = (amountInCurrentCurrency?: number | null, maxDigits?: number) => {
    return formatInCurrency(amountInCurrentCurrency || 0, currency, maxDigits);
  };

  const formatDirectExact = (amountInCurrentCurrency?: number | null) => {
    return formatInCurrencyExact(amountInCurrentCurrency || 0, currency);
  };

  const formatGoal = (usdAmount?: number | null) => {
    return formatCampaignGoal(usdAmount, currency);
  };

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        config,
        setCurrency,
        accountingCurrency: BASE_ACCOUNTING_CURRENCY,
        convert,
        format,
        formatExact,
        formatDirect,
        formatDirectExact,
        formatGoal,
        pricing,
        savings,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (!context) {
    return {
      currency: "USD" as CurrencyCode,
      config: CURRENCIES.USD,
      setCurrency: () => {},
      accountingCurrency: BASE_ACCOUNTING_CURRENCY,
      convert: (amt: number) => amt,
      format: (amt?: number | null) => formatInCurrency(amt, "USD"),
      formatExact: (amt?: number | null) => formatInCurrencyExact(amt, "USD"),
      formatDirect: (amt?: number | null) => formatInCurrency(amt, "USD"),
      formatDirectExact: (amt?: number | null) => formatInCurrencyExact(amt, "USD"),
      formatGoal: (amt?: number | null) => formatCampaignGoal(amt, "USD"),
      pricing: MEMBERSHIP_TIERS.USD,
      savings: getYearlySavings("USD"),
    };
  }
  return context;
}

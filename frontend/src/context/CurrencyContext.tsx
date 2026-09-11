"use client";

import React, { createContext, useContext, useState, useEffect, useMemo } from "react";
import {
  CurrencyCode,
  CurrencyConfig,
  CURRENCIES,
  DEFAULT_CURRENCY,
  MEMBERSHIP_TIERS,
  getYearlySavings,
  convertCurrency,
  convertFromInr,
  formatInCurrency,
  formatInCurrencyExact,
} from "@/lib/money";

interface CurrencyContextType {
  currency: CurrencyCode;
  config: CurrencyConfig;
  setCurrency: (code: CurrencyCode) => void;
  convert: (amountInInr: number) => number;
  format: (amountInInr?: number | null, maxDigits?: number) => string;
  formatExact: (amountInInr?: number | null) => string;
  formatDirect: (amountInCurrentCurrency?: number | null, maxDigits?: number) => string;
  formatDirectExact: (amountInCurrentCurrency?: number | null) => string;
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
  } catch (e) {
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
    if (
      timeZone.includes("London") ||
      langStr.includes("en-gb")
    ) {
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
  } catch (e) {
    // Fallback to default
  }

  return "INR";
}

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<CurrencyCode>(DEFAULT_CURRENCY);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const detected = detectUserCurrency();
    setCurrencyState(detected);
    setMounted(true);
  }, []);

  const setCurrency = (code: CurrencyCode) => {
    if (CURRENCIES[code]) {
      setCurrencyState(code);
      try {
        localStorage.setItem("arishu_currency", code);
      } catch (e) {}
    }
  };

  const config = useMemo(() => CURRENCIES[currency] || CURRENCIES.INR, [currency]);

  const pricing = useMemo(() => MEMBERSHIP_TIERS[currency] || MEMBERSHIP_TIERS.INR, [currency]);

  const savings = useMemo(() => getYearlySavings(currency), [currency]);

  const convert = (amountInInr: number) => convertCurrency(amountInInr, "INR", currency);

  const format = (amountInInr?: number | null, maxDigits?: number) => {
    const converted = convertCurrency(amountInInr || 0, "INR", currency);
    return formatInCurrency(converted, currency, maxDigits);
  };

  const formatExact = (amountInInr?: number | null) => {
    const converted = convertCurrency(amountInInr || 0, "INR", currency);
    return formatInCurrencyExact(converted, currency);
  };

  const formatDirect = (amountInCurrentCurrency?: number | null, maxDigits?: number) => {
    return formatInCurrency(amountInCurrentCurrency || 0, currency, maxDigits);
  };

  const formatDirectExact = (amountInCurrentCurrency?: number | null) => {
    return formatInCurrencyExact(amountInCurrentCurrency || 0, currency);
  };

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        config,
        setCurrency,
        convert,
        format,
        formatExact,
        formatDirect,
        formatDirectExact,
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
    // Provide safe SSR / fallback values if used outside provider
    return {
      currency: "INR" as CurrencyCode,
      config: CURRENCIES.INR,
      setCurrency: () => {},
      convert: (amt: number) => amt,
      format: (amt?: number | null) => formatInCurrency(amt, "INR"),
      formatExact: (amt?: number | null) => formatInCurrencyExact(amt, "INR"),
      formatDirect: (amt?: number | null) => formatInCurrency(amt, "INR"),
      formatDirectExact: (amt?: number | null) => formatInCurrencyExact(amt, "INR"),
      pricing: MEMBERSHIP_TIERS.INR,
      savings: getYearlySavings("INR"),
    };
  }
  return context;
}

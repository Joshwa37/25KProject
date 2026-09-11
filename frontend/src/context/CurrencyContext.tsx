"use client";

import React, { createContext, useContext, useMemo } from "react";
import {
  CurrencyCode,
  CurrencyConfig,
  CURRENCIES,
  BASE_ACCOUNTING_CURRENCY,
  MEMBERSHIP_TIERS,
  getYearlySavings,
  formatMoney,
  formatMoneyExact,
  formatCampaignGoal,
} from "@/lib/money";

interface CurrencyContextType {
  /** The platform operating currency is strictly USD */
  currency: CurrencyCode;
  config: CurrencyConfig;
  setCurrency: (code: CurrencyCode) => void;
  accountingCurrency: CurrencyCode;
  convert: (amountInUsd: number) => number;
  format: (amountInUsd?: number | null, maxDigits?: number) => string;
  formatExact: (amountInUsd?: number | null) => string;
  formatDirect: (amountInUsd?: number | null, maxDigits?: number) => string;
  formatDirectExact: (amountInUsd?: number | null) => string;
  formatGoal: (usdAmount?: number | null) => {
    authoritative: string;
    displayEstimate: null;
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

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const currency: CurrencyCode = "USD";
  const config = CURRENCIES.USD;
  const pricing = MEMBERSHIP_TIERS.USD;
  const savings = useMemo(() => getYearlySavings(), []);

  // No-op for setCurrency as the entire platform is USD only
  const setCurrency = (_code: CurrencyCode) => {};

  const convert = (amountInUsd: number) => Number(amountInUsd) || 0;
  const format = (amountInUsd?: number | null, maxDigits?: number) => formatMoney(amountInUsd, maxDigits);
  const formatExact = (amountInUsd?: number | null) => formatMoneyExact(amountInUsd);
  const formatDirect = (amountInUsd?: number | null, maxDigits?: number) => formatMoney(amountInUsd, maxDigits);
  const formatDirectExact = (amountInUsd?: number | null) => formatMoneyExact(amountInUsd);
  const formatGoal = (usdAmount?: number | null) => formatCampaignGoal(usdAmount);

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
    // Fallback if rendered outside CurrencyProvider
    return {
      currency: "USD" as CurrencyCode,
      config: CURRENCIES.USD,
      setCurrency: (_code: CurrencyCode) => {},
      accountingCurrency: "USD" as CurrencyCode,
      convert: (amt: number) => Number(amt) || 0,
      format: (amt?: number | null, maxDigits?: number) => formatMoney(amt, maxDigits),
      formatExact: (amt?: number | null) => formatMoneyExact(amt),
      formatDirect: (amt?: number | null, maxDigits?: number) => formatMoney(amt, maxDigits),
      formatDirectExact: (amt?: number | null) => formatMoneyExact(amt),
      formatGoal: (amt?: number | null) => formatCampaignGoal(amt),
      pricing: MEMBERSHIP_TIERS.USD,
      savings: getYearlySavings(),
    };
  }
  return context;
}

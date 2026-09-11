"use client";

import React, { useState, useRef, useEffect } from "react";
import { useCurrency } from "@/context/CurrencyContext";
import { CURRENCIES, CurrencyCode } from "@/lib/money";

interface CurrencySelectorProps {
  className?: string;
  compact?: boolean;
}

export default function CurrencySelector({ className = "", compact = false }: CurrencySelectorProps) {
  const { currency, setCurrency, config } = useCurrency();
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const currenciesList: { code: CurrencyCode; name: string }[] = [
    { code: "INR", name: "Indian Rupee" },
    { code: "GBP", name: "British Pound" },
    { code: "USD", name: "US Dollar" },
    { code: "EUR", name: "Euro" },
  ];

  return (
    <div className={`relative inline-block text-left ${className}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-container/60 hover:bg-surface-container border border-white/10 hover:border-primary/40 text-on-surface transition-all text-xs font-semibold select-none cursor-pointer group"
        aria-expanded={open}
        aria-label="Select currency"
      >
        <span className="text-sm">{config.flag}</span>
        <span className="font-mono text-[11px] font-bold text-on-surface group-hover:text-primary transition-colors">
          {config.code}
        </span>
        <span className="text-on-surface-variant text-[11px]">({config.symbol})</span>
        <span className={`material-symbols-outlined text-[14px] text-on-surface-variant transition-transform duration-200 ${open ? "rotate-180" : ""}`}>
          expand_more
        </span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-56 rounded-xl bg-[#13151b]/98 backdrop-blur-xl border border-white/15 shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
          <div className="px-2 py-1 border-b border-white/10 mb-1.5">
            <span className="text-[10px] uppercase font-bold tracking-wider text-primary block font-label-caps">
              Display Currency
            </span>
            <span className="text-[9px] text-white/50 block leading-tight mt-0.5 font-body-md">
              Estimates only. Campaigns are accounted in USD.
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            {currenciesList.map((item) => {
              const c = CURRENCIES[item.code];
              const isSelected = currency === item.code;
              return (
                <button
                  key={item.code}
                  onClick={() => {
                    setCurrency(item.code);
                    setOpen(false);
                  }}
                  className={`flex items-center justify-between w-full px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-primary/15 text-primary font-bold border border-primary/30"
                      : "text-on-surface hover:bg-white/5"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm">{c.flag}</span>
                    <span className="font-semibold">{c.code}</span>
                    <span className="text-on-surface-variant text-[11px]">({c.symbol})</span>
                  </div>
                  {isSelected && (
                    <span className="material-symbols-outlined text-primary text-[16px]">
                      check
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

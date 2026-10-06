"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ORDERED_DIAL_CODES,
  searchDialCodes,
  type CountryDialCode,
} from "@/lib/countryCodes";

interface CountryCodeSelectProps {
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
  id?: string;
}

/**
 * Dialling-code picker with a search box.
 *
 * This replaces a native <select>, for a reason that is easy to miss: the option
 * text began with the flag emoji, and a browser's type-ahead matches from the
 * start of the option string. Pressing "I" therefore searched for an option
 * beginning with a regional indicator symbol, found nothing, and appeared to do
 * nothing at all. Reordering the text would fix type-ahead but a native select
 * shows the same string when closed, and "United Kingdom +44" does not fit a
 * control this narrow — the dial code is the useful part once chosen.
 *
 * So: flag and code when closed, searchable list when open. Typing filters on
 * country name, dial code or ISO code, so "india", "91" and "in" all work.
 */
export default function CountryCodeSelect({
  value,
  onChange,
  disabled = false,
  id,
}: CountryCodeSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 288 });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(
    () => ORDERED_DIAL_CODES.find((c) => c.code === value) ?? ORDERED_DIAL_CODES[0],
    [value]
  );

  const results = useMemo(() => searchDialCodes(ORDERED_DIAL_CODES, query), [query]);

  // Position the panel against the trigger. Measured, not assumed, and flipped
  // when there is no room below — this control sits low on the sign-in card.
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const el = triggerRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const h = panelRef.current?.offsetHeight ?? 320;
      const w = Math.max(288, r.width);
      const gap = 6;
      const openUp = window.innerHeight - r.bottom < h + gap && r.top > window.innerHeight - r.bottom;
      const top = openUp ? r.top - h - gap : r.bottom + gap;
      setCoords({
        top: Math.min(Math.max(gap, top), Math.max(gap, window.innerHeight - h - gap)),
        left: Math.min(Math.max(gap, r.left), window.innerWidth - w - gap),
        width: w,
      });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, results.length]);

  useEffect(() => {
    if (open) searchRef.current?.focus();
    else {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  // Dismiss on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t) || triggerRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Keep the highlighted row in view while arrowing through 200 entries.
  useEffect(() => {
    if (!open) return;
    const row = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    row?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  const choose = (c: CountryDialCode) => {
    onChange(c.code);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const pick = results[activeIndex];
      if (pick) choose(pick);
    }
  };

  return (
    <>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Country dialling code, currently ${selected.country} ${selected.code}`}
        className="w-full h-full bg-[#0C0E12] border border-white/10 rounded-md pl-2.5 pr-6 py-2 text-[#F0F0F3] focus:border-primary focus:ring-1 focus:ring-primary transition-colors outline-none cursor-pointer text-xs font-mono font-semibold flex items-center gap-1.5 disabled:opacity-50 relative"
      >
        <span aria-hidden="true">{selected.flag}</span>
        <span>{selected.code}</span>
        <span
          className="material-symbols-outlined absolute right-1 top-1/2 -translate-y-1/2 text-[#6B7280] pointer-events-none text-sm"
          aria-hidden="true"
        >
          arrow_drop_down
        </span>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={panelRef}
            style={{ top: coords.top, left: coords.left, width: coords.width }}
            className="fixed z-[10001] rounded-xl border border-white/[0.08] bg-[#121419] shadow-2xl overflow-hidden"
          >
            <div className="p-2 border-b border-white/[0.08]">
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={onSearchKeyDown}
                placeholder="Search country or code…"
                aria-label="Search countries"
                className="w-full bg-[#0C0E12] border border-white/10 rounded-md py-1.5 px-3 text-xs text-[#F0F0F3] outline-none focus:border-primary font-mono placeholder:text-[#6B7280]"
              />
            </div>

            <div ref={listRef} role="listbox" className="max-h-64 overflow-y-auto py-1">
              {results.length === 0 ? (
                <p className="px-3 py-4 text-xs text-[#6B7280] text-center font-mono">
                  No country matches “{query}”.
                </p>
              ) : (
                results.map((c, i) => (
                  <button
                    key={c.iso}
                    type="button"
                    role="option"
                    aria-selected={c.code === value}
                    data-index={i}
                    onMouseEnter={() => setActiveIndex(i)}
                    onClick={() => choose(c)}
                    className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2.5 transition-colors cursor-pointer ${
                      i === activeIndex ? "bg-primary/10 text-primary font-medium" : "text-[#F0F0F3] hover:bg-white/[0.04]"
                    }`}
                  >
                    <span aria-hidden="true">{c.flag}</span>
                    <span className="flex-1 truncate">{c.country}</span>
                    <span className="text-[#9DA3AE] font-mono tabular-nums">{c.code}</span>
                  </button>
                ))
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

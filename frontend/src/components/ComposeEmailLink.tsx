"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SITE, composeTargets } from "@/lib/site";

interface ComposeEmailLinkProps {
  /** Pre-fills the subject line, so replies arrive already routed. */
  subject?: string;
  /** Pre-fills the body — use it to ask for the details support always needs. */
  body?: string;
  className?: string;
  children: React.ReactNode;
}

/**
 * A "write to us" control that actually opens a mail composer.
 *
 * The footer used a plain `mailto:` link. That only does something when the
 * operating system has a mail client registered, so on a machine whose mail
 * lives in a browser tab clicking it looked completely dead. Rather than guess a
 * provider, this offers the choice: Gmail, either flavour of Outlook, or the
 * desktop client for people who have one.
 *
 * The menu renders through a portal because the footer is `overflow-hidden`,
 * which would otherwise clip it. Positioning is therefore computed from the
 * trigger's rect and pinned with `position: fixed`.
 */
export default function ComposeEmailLink({
  subject,
  body,
  className,
  children,
}: ComposeEmailLinkProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const targets = composeTargets(subject, body);

  // Keep the menu attached to the trigger while it is open.
  //
  // The height is measured rather than assumed: the items are text, so a longer
  // provider name or a larger font wraps and makes the menu taller than any
  // constant would predict. Guessing it left the last item hanging below the
  // fold in the footer, which is precisely where this control is used most.
  // useLayoutEffect so the correction happens before paint, with no visible jump.
  useLayoutEffect(() => {
    if (!open) return;

    const GAP = 8;

    const place = () => {
      const el = triggerRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const menuH = menuRef.current?.offsetHeight ?? 243;
      const menuW = menuRef.current?.offsetWidth ?? 248;
      const vh = window.innerHeight;

      const roomBelow = vh - r.bottom;
      const roomAbove = r.top;
      // Prefer below; flip above only when that genuinely fits better.
      const openUp = roomBelow < menuH + GAP && roomAbove > roomBelow;

      const top = openUp ? r.top - menuH - GAP : r.bottom + GAP;

      setCoords({
        // Clamp so the menu is never partly off-screen, whichever way it opened.
        top: Math.min(Math.max(GAP, top), Math.max(GAP, vh - menuH - GAP)),
        left: Math.min(Math.max(GAP, r.left), window.innerWidth - menuW - GAP),
      });
    };

    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  // Dismiss on an outside click or Escape.
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || triggerRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(SITE.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can be refused (insecure context, permissions policy).
      // The address is visible on the item itself, so there is nothing to
      // recover from — just leave the label unchanged.
    }
  };

  const itemClass =
    "w-full text-left px-4 py-2.5 text-sm text-on-surface hover:bg-primary/10 hover:text-primary transition-colors block";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={className}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {children}
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Email ${SITE.email}`}
            style={{ top: coords.top, left: coords.left, width: 248 }}
            className="fixed z-[100] rounded-xl border border-white/10 bg-[#12141a] shadow-2xl overflow-hidden py-1"
          >
            <p className="px-4 pt-2 pb-2 text-xs text-on-surface-variant/70 border-b border-white/5 break-all">
              {SITE.email}
            </p>

            {targets.map((t) => (
              <a
                key={t.id}
                role="menuitem"
                href={t.href}
                {...(t.newTab
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
                className={itemClass}
                onClick={() => setOpen(false)}
              >
                {t.label}
              </a>
            ))}

            <button
              type="button"
              role="menuitem"
              onClick={copyAddress}
              className={`${itemClass} border-t border-white/5`}
            >
              {copied ? "Address copied" : "Copy address"}
            </button>
          </div>,
          document.body
        )}
    </>
  );
}

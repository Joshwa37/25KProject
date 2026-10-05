"use client";

import React, { useState, useRef, useEffect, useId } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";

export interface InfoTooltipProps {
  /** The content displayed inside the tooltip popover */
  content: React.ReactNode;
  /** Accessible label for screen readers */
  label?: string;
  /** Optional link for further details (e.g. /how-it-works or /help) */
  learnMoreHref?: string;
  /** Text for the optional link */
  learnMoreText?: string;
  /** Preferred placement: top (default), bottom, left, right */
  placement?: "top" | "bottom" | "left" | "right";
  /** Optional additional class on the trigger button */
  className?: string;
  /** Custom icon variant */
  iconVariant?: "info" | "help" | "text-i";
}

export default function InfoTooltip({
  content,
  label = "More information",
  learnMoreHref,
  learnMoreText = "Learn more",
  placement = "top",
  className = "",
  iconVariant = "info",
}: InfoTooltipProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const tooltipId = useId();

  useEffect(() => {
    setMounted(true);
  }, []);

  // Update positioning when opening
  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const tooltipWidth = 320; // default estimated width
    const tooltipHeight = 120; // default estimated height
    const padding = 12;

    let top = 0;
    let left = 0;

    if (placement === "bottom") {
      top = rect.bottom + 8;
      left = rect.left + rect.width / 2 - tooltipWidth / 2;
    } else if (placement === "left") {
      top = rect.top + rect.height / 2 - tooltipHeight / 2;
      left = rect.left - tooltipWidth - 8;
    } else if (placement === "right") {
      top = rect.top + rect.height / 2 - tooltipHeight / 2;
      left = rect.right + 8;
    } else {
      // Default: top
      top = rect.top - 8;
      left = rect.left + rect.width / 2 - tooltipWidth / 2;
    }

    // Viewport clamping (guarantee tooltip never overflows window boundaries)
    const maxLeft = window.innerWidth - tooltipWidth - padding;
    if (left < padding) left = padding;
    if (left > maxLeft) left = Math.max(padding, maxLeft);

    // If top would go off-screen, flip to bottom
    if (placement === "top" && top < 80) {
      top = rect.bottom + 8;
    }

    setCoords({ top, left });
  };

  useEffect(() => {
    if (isOpen) {
      updatePosition();

      const handleScrollOrResize = () => {
        updatePosition();
      };

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          setIsOpen(false);
          triggerRef.current?.focus();
        }
      };

      const handleDocumentClick = (e: MouseEvent | TouchEvent) => {
        if (
          triggerRef.current &&
          !triggerRef.current.contains(e.target as Node) &&
          tooltipRef.current &&
          !tooltipRef.current.contains(e.target as Node)
        ) {
          setIsOpen(false);
        }
      };

      window.addEventListener("scroll", handleScrollOrResize, true);
      window.addEventListener("resize", handleScrollOrResize);
      document.addEventListener("keydown", handleKeyDown);
      document.addEventListener("mousedown", handleDocumentClick);
      document.addEventListener("touchstart", handleDocumentClick);

      return () => {
        window.removeEventListener("scroll", handleScrollOrResize, true);
        window.removeEventListener("resize", handleScrollOrResize);
        document.removeEventListener("keydown", handleKeyDown);
        document.removeEventListener("mousedown", handleDocumentClick);
        document.removeEventListener("touchstart", handleDocumentClick);
      };
    }
  }, [isOpen, placement]);

  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsOpen((prev) => !prev);
  };

  const handleMouseEnter = () => {
    // Only auto-open on devices that support hover (prevents ghost taps on mobile)
    if (typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches) {
      setIsOpen(true);
    }
  };

  const handleMouseLeave = () => {
    if (typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches) {
      setIsOpen(false);
    }
  };

  const handleFocus = () => {
    setIsOpen(true);
  };

  const handleBlur = (e: React.FocusEvent) => {
    if (tooltipRef.current?.contains(e.relatedTarget as Node)) {
      return;
    }
    setIsOpen(false);
  };

  return (
    <span className="inline-flex items-center align-middle mx-1">
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-describedby={isOpen ? tooltipId : undefined}
        aria-expanded={isOpen}
        onClick={toggle}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onFocus={handleFocus}
        onBlur={handleBlur}
        className={`inline-flex items-center justify-center w-4 h-4 sm:w-4.5 sm:h-4.5 rounded-full border border-primary/40 bg-primary/10 text-primary hover:bg-primary/25 hover:border-primary transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-primary/60 cursor-pointer text-xs select-none ${className}`}
      >
        {iconVariant === "text-i" ? (
          <span className="font-serif font-bold text-[11px] leading-none">i</span>
        ) : (
          <span className="material-symbols-outlined text-[13px] leading-none" aria-hidden="true">
            {iconVariant === "help" ? "help" : "info"}
          </span>
        )}
      </button>

      {mounted &&
        isOpen &&
        createPortal(
          <div
            ref={tooltipRef}
            id={tooltipId}
            role="tooltip"
            style={{
              position: "fixed",
              top: placement === "top" ? undefined : `${coords.top}px`,
              bottom:
                placement === "top"
                  ? `${Math.max(12, window.innerHeight - coords.top)}px`
                  : undefined,
              left: `${coords.left}px`,
              zIndex: 99999,
            }}
            className="w-[280px] sm:w-[320px] max-w-[calc(100vw-24px)] bg-[#12141A]/95 backdrop-blur-xl border border-primary/35 shadow-[0_12px_36px_rgba(0,0,0,0.85)] rounded-xl p-3.5 text-xs text-on-surface leading-relaxed animate-fade-in pointer-events-auto"
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
          >
            <div className="flex items-start gap-2.5">
              <span
                className="material-symbols-outlined text-primary text-[15px] shrink-0 mt-0.5"
                aria-hidden="true"
              >
                info
              </span>
              <div className="flex-1 space-y-1.5 text-on-surface/90">
                <div className="font-body-md text-[11.5px] leading-normal">{content}</div>
                {learnMoreHref && (
                  <div className="pt-1 border-t border-white/10">
                    <Link
                      href={learnMoreHref}
                      onClick={() => setIsOpen(false)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:text-primary-container transition-colors"
                    >
                      <span>{learnMoreText}</span>
                      <span className="material-symbols-outlined text-[12px]">arrow_forward</span>
                    </Link>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-on-surface-variant hover:text-on-surface p-0.5 -mr-1 -mt-1 rounded transition-colors"
                aria-label="Close tooltip"
              >
                <span className="material-symbols-outlined text-[14px]">close</span>
              </button>
            </div>
          </div>,
          document.body
        )}
    </span>
  );
}

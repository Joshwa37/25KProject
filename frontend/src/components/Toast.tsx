"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export interface ToastProps {
  message: string | null;
  onClose: () => void;
  duration?: number;
  type?: "success" | "error" | "info";
}

export default function Toast({
  message,
  onClose,
  duration = 5000,
  type = "success",
}: ToastProps) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!message) {
      setVisible(false);
      return;
    }

    // Trigger enter transition on next animation frame
    const frameId = requestAnimationFrame(() => {
      setVisible(true);
    });

    // Auto-dismiss after duration
    const dismissTimer = setTimeout(() => {
      setVisible(false);
      const closeTimer = setTimeout(() => {
        onClose();
      }, 300);
      return () => clearTimeout(closeTimer);
    }, duration);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(dismissTimer);
    };
  }, [message, duration, onClose]);

  if (!mounted || !message) return null;

  const content = (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={`fixed top-24 right-4 sm:right-6 md:right-8 z-[99999] max-w-[calc(100vw-32px)] sm:max-w-md pointer-events-auto transition-all duration-300 ease-out motion-reduce:transition-none ${
        visible
          ? "opacity-100 translate-y-0 scale-100"
          : "opacity-0 -translate-y-3 scale-95 pointer-events-none"
      }`}
    >
      <div className="flex items-center gap-3 px-4 py-3 sm:px-5 sm:py-3.5 rounded-lg bg-[#161920] border border-white/10 shadow-[0_12px_32px_rgba(0,0,0,0.7)] text-left">
        <span
          className={`material-symbols-outlined text-[20px] sm:text-[22px] shrink-0 ${
            type === "success" ? "text-success" : type === "error" ? "text-error" : "text-primary"
          }`}
          aria-hidden="true"
        >
          {type === "success" ? "check_circle" : type === "error" ? "error" : "info"}
        </span>
        <p className="font-body-md text-xs sm:text-sm text-on-surface leading-snug flex-1 font-medium">
          {message}
        </p>
        <button
          type="button"
          onClick={() => {
            setVisible(false);
            setTimeout(onClose, 250);
          }}
          aria-label="Close notification"
          className="text-white/40 hover:text-white transition-colors p-1 -mr-1 rounded-lg hover:bg-white/5 cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}

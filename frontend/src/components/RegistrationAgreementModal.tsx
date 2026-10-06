"use client";

import React, { useState } from "react";

interface RegistrationAgreementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAgree: () => void;
}

export default function RegistrationAgreementModal({
  isOpen,
  onClose,
  onAgree,
}: RegistrationAgreementModalProps) {
  const [agreed, setAgreed] = useState(false);

  if (!isOpen) return null;

  const handleContinue = () => {
    if (!agreed) return;
    onAgree();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="agreement-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md animate-fade-in"
    >
      <div
        className="w-full max-w-lg bg-[#121419] border border-white/10 rounded-xl shadow-[0_24px_64px_rgba(0,0,0,0.85)] p-6 sm:p-8 flex flex-col relative text-left overflow-y-auto max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button (if closed without agreement, registration remains blocked) */}
        <button
          onClick={onClose}
          type="button"
          aria-label="Close modal"
          className="absolute top-4 right-4 sm:top-5 sm:right-5 text-on-surface-variant hover:text-on-surface p-1.5 rounded-md border border-white/10 hover:border-white/20 transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-lg block">close</span>
        </button>

        {/* Header Icon & Title */}
        <div className="flex items-center gap-3 mb-4 pr-8">
          <div className="w-9 h-9 rounded-md bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
            <span className="material-symbols-outlined text-xl">verified_user</span>
          </div>
          <h2
            id="agreement-modal-title"
            className="font-headline-sm text-lg sm:text-xl text-on-surface font-semibold tracking-tight"
          >
            Before You Create an Account
          </h2>
        </div>

        {/* Modal Statement Body */}
        <div className="space-y-3.5 text-on-surface/85 text-sm sm:text-base leading-relaxed font-body-md border-y border-white/[0.08] py-5 my-2">
          <p className="font-semibold text-on-surface">
            Passionate about independent film?
          </p>
          <p className="font-semibold text-on-surface">
            Want to connect, collaborate and support fellow creatives?
          </p>
          <p className="text-primary font-bold text-base sm:text-lg">
            You&apos;re welcome here.
          </p>
          <p className="text-on-surface-variant text-xs sm:text-sm bg-white/[0.03] p-3.5 rounded-lg border border-white/[0.06]">
            If your intention is to scam, mislead or misuse the platform, this is not the place for you.
          </p>
          <div className="pt-1 text-center sm:text-left">
            <span className="inline-block font-label-caps text-primary uppercase font-bold tracking-[0.15em] text-xs sm:text-sm">
              Create. Connect. Support.
            </span>
          </div>
        </div>

        {/* Checkbox Section */}
        <div className="mt-4 mb-6">
          <label className="flex items-start gap-3 cursor-pointer group select-none">
            <div className="relative flex items-center mt-0.5">
              <input
                type="checkbox"
                id="agreement-checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="w-4 h-4 rounded border border-white/20 bg-[#0C0E12] text-primary focus:ring-1 focus:ring-primary focus:ring-offset-0 focus:outline-none cursor-pointer transition-all checked:bg-primary checked:border-primary"
              />
            </div>
            <span className="text-xs sm:text-sm text-on-surface-variant group-hover:text-on-surface leading-snug">
              I have read and agree to the above statement and will use Arishu Films responsibly.
            </span>
          </label>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-3 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-md text-xs sm:text-sm font-medium text-on-surface-variant hover:text-on-surface border border-white/10 hover:border-white/20 transition-all text-center cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!agreed}
            onClick={handleContinue}
            className={`px-5 py-2.5 rounded-md text-xs sm:text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
              agreed
                ? "bg-primary text-[#08090B] hover:bg-gold-hover cursor-pointer shadow-sm"
                : "bg-white/5 text-on-surface-variant/40 cursor-not-allowed border border-white/5"
            }`}
          >
            <span className="material-symbols-outlined text-base">check</span>
            Continue to Registration
          </button>
        </div>
      </div>
    </div>
  );
}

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
        className="w-full max-w-lg bg-[#12141A] border border-gold-accent/40 rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.85)] p-6 sm:p-8 flex flex-col relative text-left overflow-y-auto max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button (if closed without agreement, registration remains blocked) */}
        <button
          onClick={onClose}
          type="button"
          aria-label="Close modal"
          className="absolute top-4 right-4 sm:top-5 sm:right-5 text-white/50 hover:text-white p-1.5 rounded-full border border-white/10 hover:border-white/30 transition-colors"
        >
          <span className="material-symbols-outlined text-lg block">close</span>
        </button>

        {/* Header Icon & Title */}
        <div className="flex items-center gap-3 mb-4 pr-8">
          <div className="w-10 h-10 rounded-xl bg-gold-accent/10 border border-gold-accent/30 flex items-center justify-center text-gold-accent shrink-0">
            <span className="material-symbols-outlined text-2xl">verified_user</span>
          </div>
          <h2
            id="agreement-modal-title"
            className="font-display-lg text-xl sm:text-2xl text-white font-extrabold tracking-tight uppercase"
          >
            Before You Create an Account
          </h2>
        </div>

        {/* Modal Statement Body */}
        <div className="space-y-3.5 text-white/85 text-sm sm:text-base leading-relaxed font-body-md border-y border-white/10 py-5 my-2">
          <p className="font-semibold text-white">
            Passionate about independent film?
          </p>
          <p className="font-semibold text-white">
            Want to connect, collaborate and support fellow creatives?
          </p>
          <p className="text-gold-accent font-bold text-base sm:text-lg">
            You&apos;re welcome here.
          </p>
          <p className="text-white/80 text-xs sm:text-sm bg-white/5 p-3.5 rounded-xl border border-white/10">
            If your intention is to scam, mislead or misuse the platform, this is not the place for you.
          </p>
          <div className="pt-1 text-center sm:text-left">
            <span className="inline-block font-label-caps text-gold-accent uppercase font-extrabold tracking-[0.25em] text-sm sm:text-base">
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
                className="w-5 h-5 rounded border border-gold-accent/60 bg-black/60 text-gold-accent focus:ring-2 focus:ring-gold-accent focus:ring-offset-0 focus:outline-none cursor-pointer transition-all checked:bg-gold-accent checked:border-gold-accent"
              />
            </div>
            <span className="text-xs sm:text-sm text-white/90 group-hover:text-white leading-snug">
              I have read and agree to the above statement and will use Arishu Films responsibly.
            </span>
          </label>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white/70 hover:text-white border border-white/10 hover:border-white/25 transition-all text-center"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!agreed}
            onClick={handleContinue}
            className={`px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
              agreed
                ? "bg-gold-accent text-black hover:brightness-110 shadow-[0_0_20px_rgba(212,175,55,0.3)] cursor-pointer"
                : "bg-white/10 text-white/40 cursor-not-allowed border border-white/5"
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

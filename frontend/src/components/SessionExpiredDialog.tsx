"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { SESSION_EXPIRED_EVENT } from "@/lib/api";

/**
 * Tells the reader when their sign-in has lapsed, instead of letting the app
 * fail quietly.
 *
 * A Supabase access token lasts about an hour. Once it expires every protected
 * endpoint answers 401, and the symptom people actually reported was a campaign
 * that "sometimes doesn't publish": the row was written client-side under the
 * still-cached session, the publish request to the backend was rejected, and the
 * UI announced success regardless. Nothing on screen suggested signing in again.
 *
 * This listens for the single event lib/api.ts raises on any 401 and offers the
 * one action that helps — signing in again, returning to the page they were on.
 */
export default function SessionExpiredDialog() {
  const [open, setOpen] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  // Any navigation resolves the dialog — including the one it triggers itself.
  // Without this the overlay stayed mounted over /login and blocked the form.
  useEffect(() => {
    setOpen(false);
    setSigningIn(false);
  }, [pathname]);

  useEffect(() => {
    const onExpired = () => setOpen(true);
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  // Signing in elsewhere, or a token refresh landing late, resolves this without
  // the reader touching the dialog.
  useEffect(() => {
    if (!open) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.access_token && (event === "SIGNED_IN" || event === "TOKEN_REFRESHED")) {
        setOpen(false);
      }
    });
    return () => subscription.unsubscribe();
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  const goToSignIn = async () => {
    setSigningIn(true);
    // Clear the dead token first, so the login page does not bounce straight
    // back on its "already signed in" check.
    try {
      await supabase.auth.signOut();
    } catch {
      // Signing out is best-effort — the redirect matters more than the cleanup.
    }
    const redirectTo = pathname && pathname !== "/login" ? pathname : "/creator";
    setOpen(false);
    router.push(`/login?redirectTo=${encodeURIComponent(redirectTo)}`);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-expired-title"
    >
      <div className="bg-[#121419] border border-white/10 rounded-xl shadow-[0_24px_64px_rgba(0,0,0,0.85)] max-w-sm w-full p-6">
        <div className="w-10 h-10 rounded-md bg-white/[0.04] border border-white/10 flex items-center justify-center mx-auto mb-4 text-primary">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
            lock_clock
          </span>
        </div>

        <h2
          id="session-expired-title"
          className="text-center font-headline-sm text-lg text-on-surface font-semibold mb-2"
        >
          Your session has expired
        </h2>
        <p className="text-center text-xs text-text-secondary mb-6 leading-relaxed">
          You have been signed out for security. Sign in again to carry on —
          you will come straight back to this page.
        </p>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={goToSignIn}
            disabled={signingIn}
            className="w-full bg-primary text-[#08090B] hover:bg-gold-hover font-button-text text-sm py-2.5 rounded-md font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            {signingIn ? "Taking you there…" : "Sign in again"}
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            disabled={signingIn}
            className="w-full border border-white/10 hover:border-white/20 text-text-secondary hover:text-on-surface font-button-text text-sm py-2.5 rounded-md transition-colors cursor-pointer"
          >
            Not now
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

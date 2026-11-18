"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { errorMessage as toErrorMessage } from "@/lib/types";
import { apiFetch } from "@/lib/api";
import CountryCodeSelect from "@/components/CountryCodeSelect";
import RegistrationAgreementModal from "@/components/RegistrationAgreementModal";
import { FieldLabel, FieldError, RequiredLegend, fieldStateProps, invalidRing } from "@/components/FormField";
import {
  validateFields,
  validateOne,
  summariseErrors,
  sanitisers,
  required,
  email as emailRule,
  phone as phoneRule,
  maxLength,
  type FieldErrors,
  type Validator,
} from "@/lib/validation";

type TabId = "signin" | "register";

/** Shape of `POST /api/auth/verify-otp` on success. */
interface VerifyOtpResponse {
  session?: { access_token: string; refresh_token: string } | null;
  profile?: { role?: string; email?: string } | null;
}

interface AuthFormProps {
  defaultTab?: TabId;
}


export default function AuthForm({ defaultTab = "signin" }: AuthFormProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabId>(defaultTab);

  // Mandatory Agreement States (required before account creation)
  const [hasAgreedToTerms, setHasAgreedToTerms] = useState(false);
  const [showAgreementModal, setShowAgreementModal] = useState(defaultTab === "register");
  const [agreementAcceptedAt, setAgreementAcceptedAt] = useState<string>("");

  // Input states
  const [countryCode, setCountryCode] = useState("+44");
  const [phone, setPhone] = useState("");
  const [fullName, setFullName] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  // New accounts start as "user", not "actor". The role picker was deliberately
  // taken off this form — the real craft is chosen on the /creator onboarding
  // page, which only appears while role === "user". Defaulting to "actor" here
  // skipped that step entirely, so every director, producer and editor silently
  // ended up filed as an actor with no way to correct it during sign-up.
  const REGISTRATION_DEFAULT_ROLE = "user";


  // OTP Verification states
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpTargetPhone, setOtpTargetPhone] = useState("");

  // UI state
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  // A field stays quiet until it has been left once, then reports live. See the
  // note in lib/validation.ts — correcting someone mid-word is worse than
  // waiting, but staying silent until submit is worse still.
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const LIVE_RULES: Record<string, Validator[]> = {
    phone: [required("Phone number"), phoneRule()],
    fullName: [required("Full name"), maxLength("Full name", 120)],
    registerEmail: [required("Email address"), emailRule("Email address")],
  };

  /** Re-check one field, but only once the reader has finished with it once. */
  const revalidate = (field: string, value: string, force = false) => {
    if (!force && !touched[field]) return;
    const message = validateOne(LIVE_RULES[field] ?? [], value);
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (message) next[field] = message;
      else delete next[field];
      return next;
    });
  };

  const handleBlur = (field: string, value: string) => {
    setTouched((t) => ({ ...t, [field]: true }));
    revalidate(field, value, true);
  };

  /**
   * Phone input. A tel field happily accepts letters, which is how a number of
   * "uhihiohoih" reached the submit button with nothing said. Non-digits are
   * dropped as they are typed, and if the reader actually pressed a letter they
   * are told why nothing appeared rather than being left guessing.
   */
  const handlePhoneChange = (raw: string) => {
    const digits = sanitisers.digits(raw);
    setPhone(digits);
    if (raw !== digits && /[A-Za-z]/.test(raw)) {
      setTouched((t) => ({ ...t, phone: true }));
      setFieldErrors((prev) => ({
        ...prev,
        phone: "A phone number can only contain digits.",
      }));
      return;
    }
    revalidate("phone", digits);
  };

  useEffect(() => {
    // If already authenticated, redirect immediately rather than prompting for credentials
    let mounted = true;
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!mounted) return;
      if (session?.user) {
        try {
          const { data: profile } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", session.user.id)
            .maybeSingle();
          handleRedirect(profile?.role || "user", session.user.email);
        } catch {
          handleRedirect("user", session.user.email);
        }
      }
    });

    // Check URL hash for default tab selection
    if (typeof window !== "undefined") {
      const hash = window.location.hash;
      if (hash === "#register") {
        setActiveTab("register");
      } else if (hash === "#signin") {
        setActiveTab("signin");
      }
    }

    return () => {
      mounted = false;
    };
  }, []);

  const clearMessages = () => {
    setErrorMessage("");
    setSuccessMessage("");
  };

  const handleRedirect = (role?: string, emailStr?: string) => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const redirectTo = urlParams.get("redirectTo");
      if (redirectTo) {
        router.push(redirectTo);
        return;
      }

      // Check if there is a referrer page on our same website
      const referrer = document.referrer;
      if (referrer && referrer.includes(window.location.host)) {
        // Prevent redirect loops back to login/register pages
        if (!referrer.includes("/login") && !referrer.includes("/register")) {
          window.location.href = referrer;
          return;
        }
      }
    }

    const cleanEmail = (emailStr || "").trim().toLowerCase();
    const cleanRole = (role || "").trim().toLowerCase();

    // Admin check
    if (cleanEmail === "admin@arishu.com" || cleanRole === "admin") {
      router.push("/admin");
      return;
    }

    // All film industry roles go to Creator Hub
    const creatorRoles = ["actor", "director", "producer", "editor", "cinematographer", "music", "writer", "vfx", "crew", "creator"];
    if (creatorRoles.some(r => cleanRole === r || cleanRole.includes(r))) {
      router.push("/creator");
      return;
    }

    // Hardcoded test emails fallback
    if (cleanEmail.includes("creator") || cleanEmail.includes("director") || cleanEmail.includes("actor")) {
      router.push("/creator");
      return;
    }

    // Default — normal user dashboard
    router.push("/dashboard");
  };

  const getFormattedPhone = () => {
    let raw = phone.trim().replace(/[\s\-\(\)]/g, "");
    if (!raw) return "";
    if (raw.startsWith("+")) return raw;
    if (raw.startsWith("0")) raw = raw.substring(1);
    return `${countryCode}${raw}`;
  };

  // Sign In submit handler (Strictly WhatsApp OTP)
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();

    // "length < 7" counted the country code too, so a 4-digit number with a
    // +44 prefix passed as valid and only failed at Twilio.
    const errors = validateFields({ phone: [required("Phone number"), phoneRule()] }, { phone });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setErrorMessage(summariseErrors(errors));
      return;
    }

    setIsLoading(true);

    try {
      const cleanPhone = getFormattedPhone();

      const resData = await apiFetch<{ message?: string }>("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleanPhone, isRegistering: false }),
      });

      setOtpTargetPhone(cleanPhone);
      setOtpStep(true);
      setSuccessMessage(resData.message || "Verification code sent to WhatsApp!");
    } catch (err) {
      setErrorMessage(toErrorMessage(err, "An error occurred. Please try again."));
    } finally {
      setIsLoading(false);
    }
  };

  // Register submit handler (initiates OTP sending)
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();

    // Mandatory Agreement check: block registration until user agrees
    if (!hasAgreedToTerms) {
      setShowAgreementModal(true);
      setErrorMessage("You must read and agree to the platform statement before creating an account.");
      return;
    }

    const errors = validateFields(
      {
        fullName: [required("Full name"), maxLength("Full name", 120)],
        registerEmail: [required("Email address"), emailRule("Email address")],
        phone: [required("Phone number"), phoneRule()],
      },
      { fullName, registerEmail, phone }
    );
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setErrorMessage(summariseErrors(errors));
      return;
    }

    setIsLoading(true);

    try {
      const cleanPhone = getFormattedPhone();

      const resData = await apiFetch<{ message?: string }>("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: cleanPhone,
          isRegistering: true,
          email: registerEmail.trim().toLowerCase(),
        }),
      });

      setOtpTargetPhone(cleanPhone);
      setOtpStep(true);
      setSuccessMessage(resData.message || "Verification code sent to WhatsApp!");
    } catch (err) {
      setErrorMessage(toErrorMessage(err, "An error occurred. Please try again."));
    } finally {
      setIsLoading(false);
    }
  };

  // Verify OTP handler (for both Login and Register)
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();

    if (otpCode.trim().length !== 6) {
      setFieldErrors({ otpCode: "Enter the 6-digit code sent to your WhatsApp." });
      setErrorMessage("Enter the 6-digit code sent to your WhatsApp.");
      return;
    }
    setFieldErrors({});
    setIsLoading(true);

    try {

      const isRegistering = activeTab === "register";

      if (isRegistering && !hasAgreedToTerms) {
        setShowAgreementModal(true);
        throw new Error("You must read and agree to the platform statement before creating an account.");
      }

      const payload = {
        phone: otpTargetPhone,
        otp: otpCode.trim(),
        isRegistering,
        ...(isRegistering && {
          fullName: fullName.trim(),
          email: registerEmail.trim().toLowerCase(),
          role: REGISTRATION_DEFAULT_ROLE,
          agreementAccepted: true,
          agreementAcceptedAt: agreementAcceptedAt || new Date().toISOString(),
        }),
      };

      const resData = await apiFetch<VerifyOtpResponse>("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      // Initialize Supabase Client session with returned session tokens
      const { session } = resData;
      if (!session) {
        throw new Error("No session returned from backend.");
      }

      // Helper to identify transient network errors (DNS resets, QUIC errors, fetch drops)
      const isTransientNetworkError = (error: unknown): boolean => {
        if (!error) return false;
        const msg = String((error as any).message || error).toLowerCase();
        const name = String((error as any).name || "");
        return (
          name === "TypeError" ||
          msg.includes("failed to fetch") ||
          msg.includes("network") ||
          msg.includes("quic") ||
          msg.includes("econnreset") ||
          (error as any).status === 0
        );
      };

      let establishedSession = null;
      let lastSessionError: unknown = null;

      // Attempt to set and persist session with transient network retry
      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt > 0) {
          await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
        }

        try {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: session.access_token,
            refresh_token: session.refresh_token,
          });

          if (!sessionError) {
            // Confirm session is validly established and persisted in client
            const { data: verified } = await supabase.auth.getSession();
            if (verified?.session?.access_token) {
              establishedSession = verified.session;
              break;
            }
          }
          lastSessionError = sessionError || new Error("Session could not be verified in client storage.");
        } catch (fetchErr) {
          lastSessionError = fetchErr;
        }

        // Only retry for transient network errors
        if (!isTransientNetworkError(lastSessionError)) {
          break;
        }
      }

      // Strict Invariant: Never treat OTP verification as successful unless a valid authenticated session is established & persisted
      if (!establishedSession) {
        throw lastSessionError || new Error("Unable to establish an authenticated session. Please check your network and try again.");
      }

      setSuccessMessage(isRegistering ? "Registration successful!" : "Signed in successfully!");
      setTimeout(() => {
        handleRedirect(resData.profile?.role, resData.profile?.email);
      }, 1000);
    } catch (err) {
      setErrorMessage(toErrorMessage(err, "Verification failed. Please try again."));
    } finally {
      setIsLoading(false);
    }
  };

  // Forgot password handler removed

  // Roles array removed

  return (
    <div className="min-h-[calc(100vh-5rem)] flex items-center justify-center relative py-12 px-4">
      {/* Cinematic Background Image Overlay */}
      <div className="fixed inset-0 z-0">
        <div
          className="w-full h-full bg-cover bg-center opacity-40"
          style={{
            backgroundImage: "url('/hero-bg.png')",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#08090B]/90 via-[#08090B]/85 to-[#08090B] backdrop-blur-[2px]" />
      </div>

      {/* Auth Container */}
      <div className="w-full max-w-md bg-[#0F1115] border border-white/[0.08] rounded-xl shadow-2xl overflow-hidden flex flex-col relative z-10">
        {/* Tab Navigation */}
        {!otpStep && (
          <div className="flex border-b border-white/[0.08]">
            <button
              onClick={() => {
                setActiveTab("signin");
                clearMessages();
              }}
              className={`flex-1 py-4 text-center text-xs font-semibold uppercase tracking-wider transition-colors duration-200 border-b-2 ${
                activeTab === "signin"
                  ? "text-primary border-primary bg-primary/[0.03]"
                  : "text-[#9DA3AE] hover:text-[#F0F0F3] hover:bg-white/[0.02] border-transparent"
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => {
                setActiveTab("register");
                clearMessages();
                if (!hasAgreedToTerms) {
                  setShowAgreementModal(true);
                }
              }}
              className={`flex-1 py-4 text-center text-xs font-semibold uppercase tracking-wider transition-colors duration-200 border-b-2 ${
                activeTab === "register"
                  ? "text-primary border-primary bg-primary/[0.03]"
                  : "text-[#9DA3AE] hover:text-[#F0F0F3] hover:bg-white/[0.02] border-transparent"
              }`}
            >
              Register
            </button>
          </div>
        )}

        <div className="p-6 sm:p-8">
          {/* Status Messages */}
          {errorMessage && (
            <div className="mb-6 p-3 rounded-md bg-error/10 border border-error/25 text-error text-xs flex items-start gap-2.5">
              <span className="material-symbols-outlined text-base shrink-0 mt-0.5">error</span>
              <span className="leading-relaxed">{errorMessage}</span>
            </div>
          )}
          {successMessage && (
            <div className="mb-6 p-3 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs flex items-start gap-2.5">
              <span className="material-symbols-outlined text-base shrink-0 mt-0.5">check_circle</span>
              <span className="leading-relaxed">{successMessage}</span>
            </div>
          )}

          {/* OTP Verification Step Screen */}
          {otpStep ? (
            <div className="animate-fade-in">
              <div className="mb-6">
                <button
                  className="mb-4 text-[#9DA3AE] hover:text-primary transition-colors flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider cursor-pointer"
                  onClick={() => {
                    setOtpStep(false);
                    clearMessages();
                  }}
                  type="button"
                >
                  <span className="material-symbols-outlined text-sm">arrow_back</span>
                  Back to {activeTab === "register" ? "Register" : "Sign In"}
                </button>
                <h1 className="text-xl sm:text-2xl font-bold text-[#F0F0F3] tracking-tight mb-1.5">WhatsApp Verification</h1>
                <p className="text-xs text-[#9DA3AE] leading-relaxed">
                  We&rsquo;ve sent a 6-digit verification code to <strong className="text-[#F0F0F3] font-mono">{otpTargetPhone}</strong> on WhatsApp.
                </p>
                {process.env.NODE_ENV === "development" ? (
                  <div className="mt-3 p-3 rounded-md bg-white/[0.02] border border-white/[0.08] text-[11px] text-[#9DA3AE] leading-relaxed">
                    ℹ️ <span className="font-semibold text-primary">[Dev Sandbox]</span> Ensure you have joined the Twilio Sandbox on WhatsApp (send <code className="text-primary font-mono font-semibold">join &lt;sandbox-keyword&gt;</code> to <code className="text-primary font-mono font-semibold">+1 415 523 8886</code>).
                  </div>
                ) : (
                  <div className="mt-3 p-3 rounded-md bg-white/[0.02] border border-white/[0.08] text-[11px] text-[#9DA3AE] leading-relaxed">
                    Please check your WhatsApp messages. Verification codes expire in 5 minutes.
                  </div>
                )}
              </div>

              <form className="space-y-5" onSubmit={handleVerifyOtp}>
                <div className="space-y-1.5">
                  <FieldLabel htmlFor="otpCode" className="block text-xs font-semibold text-[#F0F0F3]" required>Verification Code</FieldLabel>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280] text-sm pointer-events-none">
                      sms
                    </span>
                    <input
                      id="otpCode"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={otpCode}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
                        setOtpCode(digits);
                        // Clear its own message as soon as the code looks complete.
                        setFieldErrors((prev) => {
                          if (!prev.otpCode) return prev;
                          const next = { ...prev };
                          if (digits.length === 6) delete next.otpCode;
                          return next;
                        });
                      }}
                      className={"w-full bg-[#0C0E12] border border-white/10 rounded-md py-3 pl-10 pr-4 text-center font-bold font-mono tracking-widest text-lg text-[#F0F0F3] focus:border-primary focus:ring-1 focus:ring-primary transition-colors outline-none" + invalidRing(fieldErrors.otpCode)}
                      {...fieldStateProps("otpCode", fieldErrors.otpCode)}
                      placeholder="••••••"
                      type="text"
                      pattern="\d{6}"
                      required
                      disabled={isLoading}
                    />
                  </div>
                  <FieldError name="otpCode" message={fieldErrors.otpCode} />
                </div>

                <button
                  className="w-full bg-primary text-black font-semibold text-xs uppercase tracking-wider py-3 rounded-md hover:bg-primary/90 transition-colors cursor-pointer disabled:opacity-40"
                  type="submit"
                  disabled={isLoading}
                >
                  {isLoading ? "Verifying..." : "Verify & Continue"}
                </button>
              </form>
            </div>
          ) : (
            <>
              {/* Sign In View */}
              {activeTab === "signin" && (
                <div className="animate-fade-in">
                  <div className="mb-6">
                    <h1 className="text-xl sm:text-2xl font-bold text-[#F0F0F3] tracking-tight mb-1.5">Welcome Back</h1>
                    <p className="text-xs text-[#9DA3AE]">Access your filmmaker or supporter workspace.</p>
                  </div>

                  <form className="space-y-5" onSubmit={handleSignIn}>
                    <div className="space-y-1.5">
                      <FieldLabel className="block text-xs font-semibold text-[#F0F0F3]" required>WhatsApp Phone Number</FieldLabel>
                      <div className="flex gap-2">
                        <div className="relative shrink-0 w-28">
                          <CountryCodeSelect value={countryCode} onChange={setCountryCode} disabled={isLoading} />
                        </div>

                        <div className="relative flex-1">
                          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280] text-sm pointer-events-none">
                            call
                          </span>
                          <input
                            value={phone}
                            onChange={(e) => handlePhoneChange(e.target.value)}
                            onBlur={(e) => handleBlur("phone", e.target.value)}
                            inputMode="tel"
                            className={"w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 pl-10 pr-3.5 text-xs text-[#F0F0F3] font-mono focus:border-primary focus:ring-1 focus:ring-primary transition-colors outline-none" + invalidRing(fieldErrors.phone)}
                            {...fieldStateProps("phone", fieldErrors.phone)}
                            placeholder="9876543210"
                            type="tel"
                            required
                            disabled={isLoading}
                          />
                        </div>
                      </div>
                      <FieldError name="phone" message={fieldErrors.phone} />
                    </div>

                    <RequiredLegend />

                    <button
                      className="w-full bg-primary text-black font-semibold text-xs uppercase tracking-wider py-3 rounded-md hover:bg-primary/90 transition-colors cursor-pointer disabled:opacity-40"
                      type="submit"
                      disabled={isLoading}
                    >
                      {isLoading ? "Sending Code..." : "Send WhatsApp OTP"}
                    </button>
                  </form>
                </div>
              )}

              {/* Register View */}
              {activeTab === "register" && (
                <div className="animate-fade-in">
                  <div className="mb-6">
                    <h1 className="text-xl sm:text-2xl font-bold text-[#F0F0F3] tracking-tight mb-1.5">Join Arishu Films</h1>
                    <p className="text-xs text-[#9DA3AE]">
                      Create your account to start backing and producing films.
                    </p>
                  </div>
                  <form className="space-y-5" onSubmit={handleRegisterSubmit}>
                    {/* No role picker here by design — the craft is chosen on the
                        /creator onboarding page immediately after sign-up. */}

                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <FieldLabel htmlFor="reg-name" className="block text-xs font-semibold text-[#F0F0F3]" required>Full Name</FieldLabel>
                        <input
                          id="reg-name"
                          value={fullName}
                          onChange={(e) => { setFullName(e.target.value); revalidate("fullName", e.target.value); }}
                          onBlur={(e) => handleBlur("fullName", e.target.value)}
                          className={"w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 px-3.5 text-xs text-[#F0F0F3] focus:border-primary focus:ring-1 focus:ring-primary transition-colors outline-none" + invalidRing(fieldErrors.fullName)}
                          placeholder="Stanley Kubrick"
                          type="text"
                          required
                          disabled={isLoading}
                          {...fieldStateProps("fullName", fieldErrors.fullName)}
                        />
                        <FieldError name="fullName" message={fieldErrors.fullName} />
                      </div>
                      <div className="space-y-1.5">
                        <FieldLabel htmlFor="reg-email" className="block text-xs font-semibold text-[#F0F0F3]" required>Email Address</FieldLabel>
                        <input
                          id="reg-email"
                          value={registerEmail}
                          onChange={(e) => { setRegisterEmail(e.target.value); revalidate("registerEmail", e.target.value); }}
                          onBlur={(e) => handleBlur("registerEmail", e.target.value)}
                          className={"w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 px-3.5 text-xs text-[#F0F0F3] focus:border-primary focus:ring-1 focus:ring-primary transition-colors outline-none" + invalidRing(fieldErrors.registerEmail)}
                          placeholder="stanley@auteur.film"
                          type="email"
                          required
                          disabled={isLoading}
                          {...fieldStateProps("registerEmail", fieldErrors.registerEmail)}
                        />
                        <FieldError name="registerEmail" message={fieldErrors.registerEmail} />
                      </div>
                      <div className="space-y-1.5">
                        <FieldLabel className="block text-xs font-semibold text-[#F0F0F3]" required>WhatsApp Phone Number</FieldLabel>
                        <div className="flex gap-2">
                          <div className="relative shrink-0 w-28">
                            <CountryCodeSelect value={countryCode} onChange={setCountryCode} disabled={isLoading} />
                          </div>

                          <div className="relative flex-1">
                            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280] text-sm pointer-events-none">
                              call
                            </span>
                            <input
                              value={phone}
                              onChange={(e) => handlePhoneChange(e.target.value)}
                              onBlur={(e) => handleBlur("phone", e.target.value)}
                              inputMode="tel"
                              className={"w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 pl-10 pr-3.5 text-xs text-[#F0F0F3] font-mono focus:border-primary focus:ring-1 focus:ring-primary transition-colors outline-none" + invalidRing(fieldErrors.phone)}
                              {...fieldStateProps("phone", fieldErrors.phone)}
                              placeholder="9876543210"
                              type="tel"
                              required
                              disabled={isLoading}
                            />
                          </div>
                        </div>
                        <FieldError name="phone" message={fieldErrors.phone} />
                      </div>
                    </div>

                    <RequiredLegend />

                    {/* Agreement Status Notice */}
                    <div className="pt-1">
                      {hasAgreedToTerms ? (
                        <div className="p-3 rounded-md border border-primary/30 bg-primary/10 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2 text-primary font-semibold">
                            <span className="material-symbols-outlined text-base">verified</span>
                            <span>Agreement Accepted: Create. Connect. Support.</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowAgreementModal(true)}
                            className="text-[#9DA3AE] hover:text-[#F0F0F3] underline text-[11px] cursor-pointer"
                          >
                            Review
                          </button>
                        </div>
                      ) : (
                        <div className="p-3.5 rounded-md border border-primary/30 bg-primary/5 flex items-start justify-between gap-3 text-xs">
                          <div className="flex items-start gap-2.5">
                            <span className="material-symbols-outlined text-primary text-base mt-0.5 shrink-0">policy</span>
                            <div>
                              <p className="text-[#F0F0F3] font-medium">
                                Platform agreement required to register.
                              </p>
                              <p className="text-[#9DA3AE] text-[11px] mt-0.5">
                                Please review and accept before creating an account.
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowAgreementModal(true)}
                            className="bg-primary hover:bg-primary/90 text-black font-semibold px-3 py-1.5 rounded-md text-xs shrink-0 transition-colors cursor-pointer"
                          >
                            Review Statement
                          </button>
                        </div>
                      )}
                    </div>

                    <button
                      className={`w-full py-3 rounded-md text-xs font-semibold uppercase tracking-wider transition-colors flex items-center justify-center gap-2 ${
                        hasAgreedToTerms && !isLoading
                          ? "bg-primary text-black hover:bg-primary/90 cursor-pointer"
                          : "bg-white/[0.04] text-[#6B7280] cursor-not-allowed border border-white/[0.08]"
                      }`}
                      type="submit"
                      disabled={isLoading || !hasAgreedToTerms}
                    >
                      {isLoading ? (
                        "Sending OTP..."
                      ) : !hasAgreedToTerms ? (
                        "Agreement Required to Register"
                      ) : (
                        "Verify via WhatsApp OTP"
                      )}
                    </button>
                  </form>
                  <p className="text-center text-[11px] text-[#6B7280] mt-6 leading-relaxed">
                    By registering, you confirm you are 18 or over and agree to our{" "}
                    <Link href="/terms" className="text-primary hover:underline">
                      Terms &amp; Conditions
                    </Link>{" "}
                    &amp;{" "}
                    <Link href="/privacy" className="text-primary hover:underline">
                      Privacy Policy
                    </Link>
                    .
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mandatory Registration Agreement Modal */}
      <RegistrationAgreementModal
        isOpen={showAgreementModal}
        onClose={() => setShowAgreementModal(false)}
        onAgree={() => {
          setHasAgreedToTerms(true);
          setAgreementAcceptedAt(new Date().toISOString());
          setShowAgreementModal(false);
          clearMessages();
        }}
      />
    </div>
  );
}

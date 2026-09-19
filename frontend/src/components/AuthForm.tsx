"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { errorMessage as toErrorMessage } from "@/lib/types";
import { apiFetch } from "@/lib/api";
import { FieldLabel, FieldError, RequiredLegend, fieldStateProps, invalidRing } from "@/components/FormField";
import {
  validateFields,
  summariseErrors,
  required,
  email as emailRule,
  phone as phoneRule,
  maxLength,
  type FieldErrors,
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

const COUNTRY_CODES = [
  { code: "+44", country: "United Kingdom", flag: "🇬🇧" },
  { code: "+353", country: "Ireland", flag: "🇮🇪" },
  { code: "+1", country: "United States / Canada", flag: "🇺🇸" },
  { code: "+91", country: "India", flag: "🇮🇳" },
  { code: "+971", country: "United Arab Emirates", flag: "🇦🇪" },
  { code: "+65", country: "Singapore", flag: "🇸🇬" },
  { code: "+61", country: "Australia", flag: "🇦🇺" },
  { code: "+49", country: "Germany", flag: "🇩🇪" },
  { code: "+33", country: "France", flag: "🇫🇷" },
  { code: "+81", country: "Japan", flag: "🇯🇵" },
  { code: "+966", country: "Saudi Arabia", flag: "🇸🇦" },
  { code: "+974", country: "Qatar", flag: "🇶🇦" },
  { code: "+968", country: "Oman", flag: "🇴🇲" },
  { code: "+965", country: "Kuwait", flag: "🇰🇼" },
  { code: "+973", country: "Bahrain", flag: "🇧🇭" },
  { code: "+94", country: "Sri Lanka", flag: "🇱🇰" },
  { code: "+880", country: "Bangladesh", flag: "🇧🇩" },
  { code: "+977", country: "Nepal", flag: "🇳🇵" },
  { code: "+92", country: "Pakistan", flag: "🇵🇰" },
  { code: "+60", country: "Malaysia", flag: "🇲🇾" },
  { code: "+62", country: "Indonesia", flag: "🇮🇩" },
  { code: "+66", country: "Thailand", flag: "🇹🇭" },
  { code: "+84", country: "Vietnam", flag: "🇻🇳" },
  { code: "+63", country: "Philippines", flag: "🇵🇭" },
  { code: "+86", country: "China", flag: "🇨🇳" },
  { code: "+852", country: "Hong Kong", flag: "🇭🇰" },
  { code: "+82", country: "South Korea", flag: "🇰🇷" },
  { code: "+27", country: "South Africa", flag: "🇿🇦" },
  { code: "+234", country: "Nigeria", flag: "🇳🇬" },
  { code: "+254", country: "Kenya", flag: "🇰🇪" },
  { code: "+20", country: "Egypt", flag: "🇪🇬" },
  { code: "+55", country: "Brazil", flag: "🇧🇷" },
  { code: "+52", country: "Mexico", flag: "🇲🇽" },
  { code: "+39", country: "Italy", flag: "🇮🇹" },
  { code: "+34", country: "Spain", flag: "🇪🇸" },
  { code: "+31", country: "Netherlands", flag: "🇳🇱" },
  { code: "+41", country: "Switzerland", flag: "🇨🇭" },
  { code: "+46", country: "Sweden", flag: "🇸🇪" },
  { code: "+47", country: "Norway", flag: "🇳🇴" },
  { code: "+45", country: "Denmark", flag: "🇩🇰" },
  { code: "+64", country: "New Zealand", flag: "🇳🇿" }
];

export default function AuthForm({ defaultTab = "signin" }: AuthFormProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabId>(defaultTab);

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

      const payload = {
        phone: otpTargetPhone,
        otp: otpCode.trim(),
        isRegistering,
        ...(isRegistering && {
          fullName: fullName.trim(),
          email: registerEmail.trim().toLowerCase(),
          role: REGISTRATION_DEFAULT_ROLE,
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

      const { error: sessionError } = await supabase.auth.setSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
      });

      if (sessionError) throw sessionError;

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
    <div className="flex-grow flex items-center justify-center relative min-h-screen py-32 md:py-40">
      {/* Cinematic Background Image Overlay */}
      <div className="fixed inset-0 z-0">
        <div
          className="w-full h-full bg-cover bg-center opacity-60"
          style={{
            backgroundImage: `url('https://lh3.googleusercontent.com/aida-public/AB6AXuD7CnjpeBomQmtfdoOHeWShSeiyVsOgX8_79T1DYWvn2aUiIcVFOzLiaZF-TwFw1lvHBQYjXf3zHeffFeRzt8QwyCqE6ZZ1ao0pKgwwvxDLbeRVyZQhmh5uJqf7e9OHxa0_3HXS277gLFO63KQ0mmhyS7rSnCrmKBlGAgge5NL-DrjvpntMH8foYI17N5WhEO5HY4nsfW1AC31WpUVthkPUKoYQmBObniebMdfEoqRD_8FDjM5MQKFgzeyaKP8gUF45gF3JXKGlxeV_')`,
          }}
        ></div>
        <div className="absolute inset-0 bg-gradient-to-b from-background/90 via-background/80 to-background/95 backdrop-blur-[4px]"></div>
      </div>

      {/* Auth Container */}
      <div className="w-full max-w-md bg-surface-container/80 backdrop-blur-2xl border border-white/10 rounded-xl shadow-2xl overflow-hidden flex flex-col relative z-10 mx-margin-mobile">
        
        {/* Tab Navigation */}
        {!otpStep && (
          <div className="flex border-b border-white/5">
            <button
              onClick={() => {
                setActiveTab("signin");
                clearMessages();
              }}
              className={`flex-1 py-4 text-center font-button-text text-button-text transition-colors duration-200 border-b-2 ${
                activeTab === "signin"
                  ? "text-primary border-primary bg-primary/5 font-bold"
                  : "text-on-surface-variant hover:text-on-surface hover:bg-white/5 border-transparent"
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => {
                setActiveTab("register");
                clearMessages();
              }}
              className={`flex-1 py-4 text-center font-button-text text-button-text transition-colors duration-200 border-b-2 ${
                activeTab === "register"
                  ? "text-primary border-primary bg-primary/5 font-bold"
                  : "text-on-surface-variant hover:text-on-surface hover:bg-white/5 border-transparent"
              }`}
            >
              Register
            </button>
          </div>
        )}

        <div className="p-8">
          {/* Status Messages */}
          {errorMessage && (
            <div className="mb-6 p-4 bg-error/15 border border-error/30 text-error text-sm rounded-lg flex items-start gap-2">
              <span className="material-symbols-outlined text-base mt-0.5">error</span>
              <span>{errorMessage}</span>
            </div>
          )}
          {successMessage && (
            <div className="mb-6 p-4 bg-primary/10 border border-primary/30 text-primary text-sm rounded-lg flex items-start gap-2">
              <span className="material-symbols-outlined text-base mt-0.5">check_circle</span>
              <span>{successMessage}</span>
            </div>
          )}

          {/* OTP Verification Step Screen */}
          {otpStep ? (
            <div className="animate-fade-in">
              <div className="mb-8">
                <button
                  className="mb-6 text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1 font-button-text text-sm"
                  onClick={() => {
                    setOtpStep(false);
                    clearMessages();
                  }}
                  type="button"
                >
                  <span className="material-symbols-outlined text-sm">arrow_back</span>
                  Back to {activeTab === "register" ? "Register" : "Sign In"}
                </button>
                <h1 className="font-headline-md text-headline-md text-on-surface mb-2">WhatsApp OTP</h1>
                <p className="font-body-md text-body-md text-on-surface-variant">
                  We&rsquo;ve sent a 6-digit code to <strong>{otpTargetPhone}</strong> on WhatsApp.
                </p>
                <p className="text-xs text-primary-container mt-2">
                  ℹ️ Ensure you have joined the Twilio Sandbox on WhatsApp (send <code>join &lt;sandbox-keyword&gt;</code> to <code>+1 415 523 8886</code>).
                </p>
              </div>

              <form className="space-y-5" onSubmit={handleVerifyOtp} onInput={() => setFieldErrors({})}>
                <div className="space-y-1.5">
                  <FieldLabel htmlFor="otpCode" className="font-label-caps text-label-caps text-on-surface-variant block" required>Verification Code</FieldLabel>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm">
                      sms
                    </span>
                    <input
                      id="otpCode"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      className={"w-full bg-surface border border-white/10 rounded-lg py-2.5 pl-10 pr-4 text-center font-bold tracking-widest text-lg text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none" + invalidRing(fieldErrors.otpCode)}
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
                  className="w-full bg-primary text-on-primary font-button-text text-button-text py-3 rounded-lg hover:bg-primary-container transition-colors duration-200 active:scale-95 mt-4 disabled:opacity-50"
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
                    <h1 className="font-headline-md text-headline-md text-on-surface mb-2">Welcome Back</h1>
                    <p className="font-body-md text-body-md text-on-surface-variant mb-4">Access your auteur workspace.</p>
                  </div>

                  <form className="space-y-5" onSubmit={handleSignIn} onInput={() => setFieldErrors({})}>
                    <div className="space-y-1.5">
                      <FieldLabel className="font-label-caps text-label-caps text-on-surface-variant block" required>WhatsApp Phone Number</FieldLabel>
                      <div className="flex gap-2">
                        <div className="relative shrink-0 w-28">
                          <select
                            value={countryCode}
                            onChange={(e) => setCountryCode(e.target.value)}
                            className="w-full h-full bg-surface border border-white/10 rounded-lg pl-2.5 pr-6 py-2.5 text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none appearance-none cursor-pointer text-xs font-bold"
                            disabled={isLoading}
                          >
                            {COUNTRY_CODES.map((c) => (
                              <option key={`${c.code}-${c.country}`} value={c.code} className="bg-[#15171c] text-on-surface py-1">
                                {c.flag} {c.code} ({c.country})
                              </option>
                            ))}
                          </select>
                          <span className="material-symbols-outlined absolute right-1 top-1/2 -translate-y-1/2 text-on-surface-variant/60 pointer-events-none text-sm">
                            arrow_drop_down
                          </span>
                        </div>

                        <div className="relative flex-1">
                          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm">
                            call
                          </span>
                          <input
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            inputMode="tel"
                            className={"w-full bg-surface border border-white/10 rounded-lg py-2.5 pl-10 pr-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none" + invalidRing(fieldErrors.phone)}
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
                      className="w-full bg-primary text-on-primary font-button-text text-button-text py-3 rounded-lg hover:bg-primary-container transition-colors duration-200 active:scale-95 mt-2 disabled:opacity-50"
                      type="submit"
                      disabled={isLoading}
                    >
                      {isLoading ? "Sending..." : "Send WhatsApp OTP"}
                    </button>
                  </form>
                </div>
              )}


              {/* Register View */}
              {activeTab === "register" && (
                <div className="animate-fade-in">
                  <div className="mb-6">
                    <h1 className="font-headline-sm text-headline-sm text-on-surface mb-2">Join the Ecosystem</h1>
                    <p className="font-body-md text-body-md text-on-surface-variant text-sm">
                      Create your account to get started.
                    </p>
                  </div>
                  <form className="space-y-6" onSubmit={handleRegisterSubmit} onInput={() => setFieldErrors({})}>
                    {/* No role picker here by design — the craft is chosen on the
                        /creator onboarding page immediately after sign-up. */}

                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <FieldLabel htmlFor="reg-name" className="font-label-caps text-label-caps text-on-surface-variant block" required>Full Name</FieldLabel>
                        <input
                          id="reg-name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className={"w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none" + invalidRing(fieldErrors.fullName)}
                          placeholder="Stanley Kubrick"
                          type="text"
                          required
                          disabled={isLoading}
                          {...fieldStateProps("fullName", fieldErrors.fullName)}
                        />
                        <FieldError name="fullName" message={fieldErrors.fullName} />
                      </div>
                      <div className="space-y-1.5">
                        <FieldLabel htmlFor="reg-email" className="font-label-caps text-label-caps text-on-surface-variant block" required>Email Address</FieldLabel>
                        <input
                          id="reg-email"
                          value={registerEmail}
                          onChange={(e) => setRegisterEmail(e.target.value)}
                          className={"w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none" + invalidRing(fieldErrors.registerEmail)}
                          placeholder="stanley@auteur.film"
                          type="email"
                          required
                          disabled={isLoading}
                          {...fieldStateProps("registerEmail", fieldErrors.registerEmail)}
                        />
                        <FieldError name="registerEmail" message={fieldErrors.registerEmail} />
                      </div>
                      <div className="space-y-1.5">
                        <FieldLabel className="font-label-caps text-label-caps text-on-surface-variant block" required>WhatsApp Phone Number</FieldLabel>
                        <div className="flex gap-2">
                          <div className="relative shrink-0 w-28">
                            <select
                              value={countryCode}
                              onChange={(e) => setCountryCode(e.target.value)}
                              className="w-full h-full bg-surface border border-white/10 rounded-lg pl-2.5 pr-6 py-2.5 text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none appearance-none cursor-pointer text-xs font-bold"
                              disabled={isLoading}
                            >
                              {COUNTRY_CODES.map((c) => (
                                <option key={`${c.code}-${c.country}`} value={c.code} className="bg-[#15171c] text-on-surface py-1">
                                  {c.flag} {c.code} ({c.country})
                                </option>
                              ))}
                            </select>
                            <span className="material-symbols-outlined absolute right-1 top-1/2 -translate-y-1/2 text-on-surface-variant/60 pointer-events-none text-sm">
                              arrow_drop_down
                            </span>
                          </div>

                          <div className="relative flex-1">
                            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm">
                              call
                            </span>
                            <input
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              inputMode="tel"
                              className={"w-full bg-surface border border-white/10 rounded-lg py-2.5 pl-10 pr-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none" + invalidRing(fieldErrors.phone)}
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

                    <button
                      className="w-full bg-primary text-on-primary font-button-text text-button-text py-3 rounded-lg hover:bg-primary-container transition-colors duration-200 active:scale-95 disabled:opacity-50"
                      type="submit"
                      disabled={isLoading}
                    >
                      {isLoading ? "Sending OTP..." : "Verify via WhatsApp OTP"}
                    </button>
                  </form>
                  <p className="text-center font-body-md text-[12px] text-on-surface-variant mt-6">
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
    </div>
  );
}

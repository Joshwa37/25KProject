"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";

type TabId = "signin" | "register" | "forgot";
type SigninMethod = "password" | "whatsapp";

interface AuthFormProps {
  defaultTab?: TabId;
}

export default function AuthForm({ defaultTab = "signin" }: AuthFormProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabId>(defaultTab);
  const [signinMethod, setSigninMethod] = useState<SigninMethod>("whatsapp");

  // Input states
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [fullName, setFullName] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [selectedRole, setSelectedRole] = useState("actor");
  const [forgotEmail, setForgotEmail] = useState("");

  // OTP Verification states
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpTargetPhone, setOtpTargetPhone] = useState("");

  // UI state
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000";

  useEffect(() => {
    // Check URL hash for default tab selection
    if (typeof window !== "undefined") {
      const hash = window.location.hash;
      if (hash === "#register") {
        setActiveTab("register");
      } else if (hash === "#signin") {
        setActiveTab("signin");
      }
    }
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
    }

    const cleanEmail = (emailStr || "").trim().toLowerCase();
    const cleanRole = (role || "").trim().toLowerCase();

    if (cleanEmail === "admin@arishu.com" || cleanRole === "admin") {
      router.push("/admin");
    } else if (
      cleanEmail === "creator@arishu.com" || 
      cleanEmail === "director@arishu.com" || 
      cleanRole === "creator" || 
      cleanRole === "director"
    ) {
      router.push("/creator");
    } else {
      router.push("/dashboard");
    }
  };

  // Sign In submit handler
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    setIsLoading(true);

    try {
      if (signinMethod === "password") {
        // 1. Password sign in
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password: password,
        });

        if (error) throw error;

        // Fetch user profile to check role
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.user?.id)
          .maybeSingle();

        setSuccessMessage("Signed in successfully!");
        setTimeout(() => {
          handleRedirect(profile?.role, email);
        }, 1000);
      } else {
        // 2. WhatsApp OTP sign in - Step 1: Send OTP
        const cleanPhone = phone.trim().replace(/\s+/g, "");
        if (!cleanPhone.startsWith("+")) {
          throw new Error("Phone number must include country code (e.g. +91...)");
        }

        const response = await fetch(`${BACKEND_URL}/api/auth/send-otp`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone: cleanPhone }),
        });

        const resData = await response.json();
        if (!response.ok) {
          throw new Error(resData.error || "Failed to send WhatsApp OTP.");
        }

        setOtpTargetPhone(cleanPhone);
        setOtpStep(true);
        setSuccessMessage(resData.message || "Verification code sent to WhatsApp!");
      }
    } catch (err: any) {
      setErrorMessage(err.message || "An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Register submit handler (initiates OTP sending)
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    setIsLoading(true);

    try {
      const cleanPhone = phone.trim().replace(/\s+/g, "");
      if (!cleanPhone.startsWith("+")) {
        throw new Error("Phone number must include country code (e.g. +91...)");
      }

      // Check if registration fields are valid locally
      if (!fullName.trim()) throw new Error("Full name is required.");
      if (!registerEmail.trim()) throw new Error("Email is required.");
      if (registerPassword.length < 8) throw new Error("Password must be at least 8 characters.");

      // Check if email or phone is already taken on backend (handled during verification, but we check otp sending first)
      const response = await fetch(`${BACKEND_URL}/api/auth/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleanPhone }),
      });

      const resData = await response.json();
      if (!response.ok) {
        throw new Error(resData.error || "Failed to send WhatsApp OTP.");
      }

      setOtpTargetPhone(cleanPhone);
      setOtpStep(true);
      setSuccessMessage(resData.message || "Verification code sent to WhatsApp!");
    } catch (err: any) {
      setErrorMessage(err.message || "An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Verify OTP handler (for both Login and Register)
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    setIsLoading(true);

    try {
      if (otpCode.length !== 6) {
        throw new Error("Please enter a valid 6-digit verification code.");
      }

      const isRegistering = activeTab === "register";

      const payload = {
        phone: otpTargetPhone,
        otp: otpCode.trim(),
        isRegistering,
        ...(isRegistering && {
          fullName: fullName.trim(),
          email: registerEmail.trim().toLowerCase(),
          role: selectedRole,
        }),
      };

      const response = await fetch(`${BACKEND_URL}/api/auth/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const resData = await response.json();
      if (!response.ok) {
        throw new Error(resData.error || "Verification failed.");
      }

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
    } catch (err: any) {
      setErrorMessage(err.message || "Verification failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgot = (e: React.FormEvent) => {
    e.preventDefault();
    alert("Recovery link sent to simulated email: " + forgotEmail);
    setActiveTab("signin");
  };

  const roles = [
    { label: "Actor", value: "actor" },
    { label: "Director", value: "director" },
    { label: "Editor", value: "editor" },
    { label: "DoP", value: "cinematographer" },
    { label: "Music", value: "music" },
    { label: "Writer", value: "writer" },
    { label: "Producer", value: "producer" },
    { label: "VFX", value: "vfx" },
    { label: "Crew", value: "crew" },
  ];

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
                  We've sent a 6-digit code to <strong>{otpTargetPhone}</strong> on WhatsApp.
                </p>
                <p className="text-xs text-primary-container mt-2">
                  ℹ️ Ensure you have joined the Twilio Sandbox on WhatsApp (send <code>join &lt;sandbox-keyword&gt;</code> to <code>+1 415 523 8886</code>).
                </p>
              </div>

              <form className="space-y-5" onSubmit={handleVerifyOtp}>
                <div className="space-y-1.5">
                  <label className="font-label-caps text-label-caps text-on-surface-variant block">Verification Code</label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm">
                      sms
                    </span>
                    <input
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 pl-10 pr-4 text-center font-bold tracking-widest text-lg text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                      placeholder="••••••"
                      type="text"
                      pattern="\d{6}"
                      required
                      disabled={isLoading}
                    />
                  </div>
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
                    
                    {/* Method Selector */}
                    <div className="flex bg-surface border border-white/10 p-1 rounded-lg">
                      <button
                        type="button"
                        onClick={() => {
                          setSigninMethod("whatsapp");
                          clearMessages();
                        }}
                        className={`flex-1 py-1.5 text-xs text-center rounded transition-all font-button-text ${
                          signinMethod === "whatsapp"
                            ? "bg-primary text-[#0F1115] font-bold shadow-md"
                            : "text-on-surface-variant hover:text-on-surface"
                        }`}
                      >
                        WhatsApp OTP
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSigninMethod("password");
                          clearMessages();
                        }}
                        className={`flex-1 py-1.5 text-xs text-center rounded transition-all font-button-text ${
                          signinMethod === "password"
                            ? "bg-primary text-[#0F1115] font-bold shadow-md"
                            : "text-on-surface-variant hover:text-on-surface"
                        }`}
                      >
                        Email & Password
                      </button>
                    </div>
                  </div>

                  <form className="space-y-5" onSubmit={handleSignIn}>
                    {signinMethod === "whatsapp" ? (
                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">WhatsApp Phone Number</label>
                        <div className="relative">
                          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm">
                            call
                          </span>
                          <input
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="w-full bg-surface border border-white/10 rounded-lg py-2.5 pl-10 pr-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                            placeholder="+919876543210"
                            type="tel"
                            required
                            disabled={isLoading}
                          />
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-1.5">
                          <label className="font-label-caps text-label-caps text-on-surface-variant block">Email Address</label>
                          <div className="relative">
                            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm">
                              mail
                            </span>
                            <input
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              className="w-full bg-surface border border-white/10 rounded-lg py-2.5 pl-10 pr-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                              placeholder="director@arishu.com"
                              type="email"
                              required
                              disabled={isLoading}
                            />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <div className="flex justify-between items-center">
                            <label className="font-label-caps text-label-caps text-on-surface-variant block">Password</label>
                            <button
                              className="font-label-caps text-label-caps text-primary hover:text-primary-container transition-colors"
                              onClick={() => {
                                setActiveTab("forgot");
                                clearMessages();
                              }}
                              type="button"
                            >
                              Forgot?
                            </button>
                          </div>
                          <div className="relative">
                            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm">
                              lock
                            </span>
                            <input
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              className="w-full bg-surface border border-white/10 rounded-lg py-2.5 pl-10 pr-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                              placeholder="••••••••"
                              type="password"
                              required
                              disabled={isLoading}
                            />
                          </div>
                        </div>
                      </>
                    )}

                    <button
                      className="w-full bg-primary text-on-primary font-button-text text-button-text py-3 rounded-lg hover:bg-primary-container transition-colors duration-200 active:scale-95 mt-2 disabled:opacity-50"
                      type="submit"
                      disabled={isLoading}
                    >
                      {isLoading
                        ? "Sending..."
                        : signinMethod === "whatsapp"
                        ? "Send WhatsApp OTP"
                        : "Sign In"}
                    </button>
                  </form>

                  <div className="mt-8 flex items-center justify-between">
                    <span className="w-1/5 border-b border-white/10"></span>
                    <span className="font-label-caps text-label-caps text-on-surface-variant uppercase">Or continue with</span>
                    <span className="w-1/5 border-b border-white/10"></span>
                  </div>
                  <div className="mt-6 space-y-3">
                    <button className="w-full flex items-center justify-center gap-3 py-2.5 border border-white/10 rounded-lg text-on-surface font-button-text hover:bg-white/5 transition-colors duration-200">
                      <img
                        className="w-5 h-5 opacity-80"
                        alt="Google icon"
                        src="https://lh3.googleusercontent.com/aida-public/AB6AXuDBEX5BCDSXjub4LJgxokhPAqXBxHO5yl0HCbaGf-NW5CUwLV5SZhggfAFaYN11ZF1OgeRY2lcaVFNkdI0Yi2OFrNaBZSatz_agQB0PQAeXCLApqe6rr1s2w7P4s0bBHGHRueHs5LRYjU6rLZjKsBt8k4nKbSc5gqUS5lI553BOXmE1Xch_Hw5g-Wu6WAT3u7CCzW1ksxPuQ5FzmzNZsLrbCuSQt-Jug4-8JBzcYxtphCIkITniZuh9ylzU_pM0R4Rnn3C0Pnqb86Wk"
                      />
                      Google
                    </button>
                    <button className="w-full flex items-center justify-center gap-3 py-2.5 border border-white/10 rounded-lg text-on-surface font-button-text hover:bg-white/5 transition-colors duration-200">
                      <span className="material-symbols-outlined text-lg">apps</span>
                      Apple
                    </button>
                  </div>
                </div>
              )}

              {/* Register View */}
              {activeTab === "register" && (
                <div className="animate-fade-in">
                  <div className="mb-6">
                    <h1 className="font-headline-sm text-headline-sm text-on-surface mb-2">Join the Ecosystem</h1>
                    <p className="font-body-md text-body-md text-on-surface-variant text-sm">
                      Select your primary discipline to tailor your dashboard.
                    </p>
                  </div>
                  <form className="space-y-6" onSubmit={handleRegisterSubmit}>
                    {/* Multi-role Grid Selection */}
                    <div className="space-y-2">
                      <label className="font-label-caps text-label-caps text-on-surface-variant block">Primary Role</label>
                      <div className="grid grid-cols-3 gap-2 max-h-40 overflow-y-auto pr-1">
                        {roles.map((role) => (
                          <label key={role.value} className="relative cursor-pointer group">
                            <input
                              type="radio"
                              name="role"
                              value={role.value}
                              checked={selectedRole === role.value}
                              onChange={() => setSelectedRole(role.value)}
                              className="peer sr-only"
                              disabled={isLoading}
                            />
                            <div className="border border-white/10 rounded p-2 text-center transition-all duration-200 hover:border-white/30 text-on-surface-variant font-label-caps text-label-caps text-[10px] sm:text-[11px] h-full flex items-center justify-center peer-checked:border-primary peer-checked:text-primary peer-checked:bg-primary/10">
                              {role.label}
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Full Name</label>
                        <input
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                          placeholder="Stanley Kubrick"
                          type="text"
                          required
                          disabled={isLoading}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Email Address</label>
                        <input
                          value={registerEmail}
                          onChange={(e) => setRegisterEmail(e.target.value)}
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                          placeholder="stanley@auteur.film"
                          type="email"
                          required
                          disabled={isLoading}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">WhatsApp Phone Number</label>
                        <input
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                          placeholder="+919876543210"
                          type="tel"
                          required
                          disabled={isLoading}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Password</label>
                        <input
                          value={registerPassword}
                          onChange={(e) => setRegisterPassword(e.target.value)}
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                          placeholder="Min. 8 characters"
                          type="password"
                          required
                          disabled={isLoading}
                        />
                      </div>
                    </div>

                    <button
                      className="w-full bg-primary text-on-primary font-button-text text-button-text py-3 rounded-lg hover:bg-primary-container transition-colors duration-200 active:scale-95 disabled:opacity-50"
                      type="submit"
                      disabled={isLoading}
                    >
                      {isLoading ? "Sending OTP..." : "Verify via WhatsApp OTP"}
                    </button>
                  </form>
                  <p className="text-center font-body-md text-[12px] text-on-surface-variant mt-6">
                    By registering, you agree to our{" "}
                    <Link href="#" className="text-primary hover:underline">
                      Industry Terms
                    </Link>{" "}
                    &amp;{" "}
                    <Link href="#" className="text-primary hover:underline">
                      Privacy Policy
                    </Link>
                    .
                  </p>
                </div>
              )}

              {/* Forgot Password View */}
              {activeTab === "forgot" && (
                <div className="animate-fade-in">
                  <div className="mb-8">
                    <button
                      className="mb-6 text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1 font-button-text text-sm"
                      onClick={() => {
                        setActiveTab("signin");
                        clearMessages();
                      }}
                      type="button"
                    >
                      <span className="material-symbols-outlined text-sm">arrow_back</span>
                      Back to Sign In
                    </button>
                    <h1 className="font-headline-md text-headline-md text-on-surface mb-2">Reset Password</h1>
                    <p className="font-body-md text-body-md text-on-surface-variant">
                      Enter your email and we'll send you a link to reset your password.
                    </p>
                  </div>
                  <form className="space-y-5" onSubmit={handleForgot}>
                    <div className="space-y-1.5">
                      <label className="font-label-caps text-label-caps text-on-surface-variant block">Email Address</label>
                      <div className="relative">
                        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm">
                          mail
                        </span>
                        <input
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 pl-10 pr-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                          placeholder="director@arishu.com"
                          required
                          type="email"
                        />
                      </div>
                    </div>
                    <button
                      className="w-full bg-primary text-on-primary font-button-text text-button-text py-3 rounded-lg hover:bg-primary-container transition-colors duration-200 active:scale-95 mt-4"
                      type="submit"
                    >
                      Send Recovery Link
                    </button>
                  </form>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

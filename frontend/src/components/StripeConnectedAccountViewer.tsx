"use client";

import { useState } from "react";
import { StripeConnectedAccountDetails } from "@/lib/api";

interface StripeConnectedAccountViewerProps {
  details: StripeConnectedAccountDetails;
  onboardingStatus?: string;
  onSync?: () => Promise<unknown> | void;
  syncing?: boolean;
  lastSyncedAt?: string | null;
  isAdminView?: boolean;
}

/**
 * Humanizes Stripe requirement keys (e.g. person_1Uc4...id_number -> Government Identification).
 * Preserves compliance truth without exposing raw developer identifiers or sensitive user data.
 */
export function formatStripeRequirement(rawKey: string): {
  title: string;
  description: string;
  category: string;
} {
  const key = rawKey.toLowerCase();
  // Strip person identifier prefix like person_1Uc477E7AR3Gig1Fm3hBqnbF.
  const cleanKey = key.replace(/^person_[a-z0-9]+\./i, "");

  if (
    cleanKey.includes("id_number") ||
    cleanKey.includes("id_doc") ||
    cleanKey.includes("passport") ||
    cleanKey.includes("identity_card")
  ) {
    return {
      title: "Government Identification",
      description: "A valid government-issued identification number or ID document is required for verification.",
      category: "Identity",
    };
  }
  if (cleanKey.includes("ssn_last_4") || cleanKey.includes("ssn")) {
    return {
      title: "Tax ID / SSN Verification",
      description: "Social Security Number or national tax identifier is required to confirm identity.",
      category: "Tax & Identity",
    };
  }
  if (cleanKey.includes("dob")) {
    return {
      title: "Date of Birth",
      description: "Date of birth of the account representative is required to meet legal age verification standards.",
      category: "Identity",
    };
  }
  if (cleanKey.includes("letterhead")) {
    return {
      title: "Organisation Letterhead",
      description: "Official entity letterhead attesting authority to act on behalf of the registered organization.",
      category: "Business Entity",
    };
  }
  if (cleanKey.includes("representative")) {
    return {
      title: "Account Representative Details",
      description: "Full legal identity details of the designated account representative.",
      category: "Identity",
    };
  }
  if (cleanKey.includes("tos_acceptance") || cleanKey.includes("terms_of_service")) {
    return {
      title: "Stripe Terms of Service Agreement",
      description: "Acceptance of the Stripe Connected Account Agreement and terms of service.",
      category: "Compliance",
    };
  }
  if (cleanKey.includes("external_account") || cleanKey.includes("bank")) {
    return {
      title: "Payout Bank Account",
      description: "Bank account or debit card details to receive direct disbursements.",
      category: "Payouts",
    };
  }
  if (cleanKey.includes("address")) {
    return {
      title: "Address Verification",
      description: "Physical business or residential address details to confirm account jurisdiction.",
      category: "Address",
    };
  }
  if (cleanKey.includes("business_profile") || cleanKey.includes("url")) {
    return {
      title: "Business Profile / Website",
      description: "Summary or URL describing creative productions and film projects.",
      category: "Business Profile",
    };
  }
  if (cleanKey.includes("tax_id") || cleanKey.includes("ein") || cleanKey.includes("vat")) {
    return {
      title: "Business Tax Identification",
      description: "Employer Identification Number (EIN) or corporate tax ID.",
      category: "Tax Identification",
    };
  }
  if (cleanKey.includes("document")) {
    return {
      title: "Supporting Verification Document",
      description: "Official documentation requested by compliance to substantiate account details.",
      category: "Compliance",
    };
  }

  // Safe fallback: humanize raw key
  const humanized = cleanKey
    .replace(/[._]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return {
    title: humanized,
    description: "Supplementary account detail requested by Stripe compliance to complete verification.",
    category: "Verification",
  };
}

/**
 * Humanizes Stripe disabled reasons into actionable, SaaS-grade status messages.
 */
export function formatStripeRestrictionReason(reason: string | null): {
  badge: string;
  title: string;
  description: string;
  level: "info" | "warning" | "restricted";
} {
  if (!reason) {
    return {
      badge: "Action Required",
      title: "Verification Details Required",
      description: "Your Stripe account requires supplementary verification before payouts can be activated.",
      level: "warning",
    };
  }

  const r = reason.toLowerCase();
  if (r.includes("past_due") || r.includes("requirements")) {
    return {
      badge: "Verification Due",
      title: "Outstanding Verification Requirements",
      description:
        "Your Stripe account has outstanding verification requirements. Complete the requested information in Stripe to enable restricted capabilities.",
      level: "warning",
    };
  }
  if (r.includes("pending_verification") || r.includes("under_review")) {
    return {
      badge: "Under Review",
      title: "Verification in Progress",
      description:
        "Stripe is currently reviewing the submitted verification documents. Capabilities activate automatically once approved.",
      level: "info",
    };
  }
  if (r.includes("rejected.fraud")) {
    return {
      badge: "Account Restricted",
      title: "Compliance Restriction",
      description:
        "This account is flagged for compliance review by Stripe. Please contact Stripe Support to resolve.",
      level: "restricted",
    };
  }
  if (r.includes("rejected.listed") || r.includes("rejected.other")) {
    return {
      badge: "Account Suspended",
      title: "Capability Suspension",
      description:
        "Account capabilities are currently paused by Stripe compliance. Please contact support or update credentials.",
      level: "restricted",
    };
  }

  return {
    badge: "Verification Needed",
    title: "Account Setup in Progress",
    description:
      "Stripe requires additional documentation to activate payouts. Complete your account details in the Stripe portal.",
    level: "warning",
  };
}

export default function StripeConnectedAccountViewer({
  details,
  onboardingStatus = "pending",
  onSync,
  syncing = false,
  lastSyncedAt = null,
  isAdminView = false,
}: StripeConnectedAccountViewerProps) {
  const [copiedId, setCopiedId] = useState(false);

  const handleCopyAccountId = async () => {
    if (!details?.id) return;
    try {
      await navigator.clipboard.writeText(details.id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // Fallback
    }
  };

  const statusTone = () => {
    if (onboardingStatus === "connected") {
      return {
        bg: "bg-emerald-500/10",
        border: "border-emerald-500/25",
        text: "text-emerald-400",
        label: "Connected & Active",
        icon: "check_circle",
      };
    }
    if (onboardingStatus === "restricted") {
      return {
        bg: "bg-amber-500/10",
        border: "border-amber-500/30",
        text: "text-amber-400",
        label: "Action Required / Restricted",
        icon: "warning",
      };
    }
    if (onboardingStatus === "action_required") {
      return {
        bg: "bg-amber-500/10",
        border: "border-amber-500/25",
        text: "text-amber-400",
        label: "Action Required",
        icon: "assignment_late",
      };
    }
    return {
      bg: "bg-primary/10",
      border: "border-primary/25",
      text: "text-primary",
      label: "Pending Verification",
      icon: "hourglass_top",
    };
  };

  const tone = statusTone();
  const restrictionInfo = details.disabledReason
    ? formatStripeRestrictionReason(details.disabledReason)
    : null;

  return (
    <div className="space-y-6 text-left">
      {/* ── Header: Account Status & Actions ───────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
        <div>
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-xl">account_balance</span>
            <h3 className="text-base font-semibold text-white tracking-tight">
              {isAdminView ? "Creator Stripe Connected Account" : "Connected Account Details"}
            </h3>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${tone.bg} ${tone.border} ${tone.text}`}
            >
              <span className="material-symbols-outlined text-[13px]">{tone.icon}</span>
              {tone.label}
            </span>
          </div>
          <p className="text-xs text-[#9DA3AE] mt-1">
            Standard Connect Account managed via Stripe. Platform commission is 1% on campaign settlement.
          </p>
        </div>

        {/* Sync Status Button */}
        {onSync && (
          <div className="flex items-center gap-2.5 shrink-0">
            {lastSyncedAt && (
              <span className="text-[11px] text-[#9DA3AE] hidden md:inline">
                Synced {new Date(lastSyncedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
            )}
            <button
              onClick={onSync}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/[0.04] hover:bg-white/[0.08] text-white border border-white/10 hover:border-primary/40 transition-all cursor-pointer disabled:opacity-50"
              title="Query Stripe API directly to synchronize live capabilities and verification state"
            >
              <span className={`material-symbols-outlined text-[14px] ${syncing ? "animate-spin text-primary" : "text-[#9DA3AE]"}`}>
                sync
              </span>
              <span>{syncing ? "Syncing…" : "Sync Status"}</span>
            </button>
          </div>
        )}
      </div>

      {/* ── 1. Connected Account Information (Clean 3-Col Responsive Grid) ─ */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <span className="material-symbols-outlined text-primary text-[17px]">badge</span>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-primary">
            Connected Account Information
          </h4>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {/* Account Holder */}
          <div className="bg-[#12141A] border border-white/[0.06] rounded-xl p-3.5 flex flex-col justify-between min-h-[76px]">
            <span className="text-[10px] uppercase font-semibold text-[#8E95A3] tracking-wider block">
              Account Holder
            </span>
            <div className="flex items-center gap-2 mt-1">
              <span className="material-symbols-outlined text-[#8E95A3] text-base shrink-0">person</span>
              <span className="text-sm font-medium text-white truncate" title={details.displayName || "Not specified"}>
                {details.displayName || "Not provided"}
              </span>
            </div>
          </div>

          {/* Account Email */}
          <div className="bg-[#12141A] border border-white/[0.06] rounded-xl p-3.5 flex flex-col justify-between min-h-[76px]">
            <span className="text-[10px] uppercase font-semibold text-[#8E95A3] tracking-wider block">
              Account Email
            </span>
            <div className="flex items-center gap-2 mt-1">
              <span className="material-symbols-outlined text-[#8E95A3] text-base shrink-0">mail</span>
              <span className="text-sm font-medium text-white truncate" title={details.email || "—"}>
                {details.email || "Not provided"}
              </span>
            </div>
          </div>

          {/* Stripe Account ID with 1-Click Copy */}
          <div className="bg-[#12141A] border border-white/[0.06] rounded-xl p-3.5 flex flex-col justify-between min-h-[76px]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-semibold text-[#8E95A3] tracking-wider">
                Stripe Account ID
              </span>
              <button
                onClick={handleCopyAccountId}
                className="text-[10px] text-primary/80 hover:text-primary transition-colors flex items-center gap-0.5 cursor-pointer"
                title="Copy Stripe Account ID to clipboard"
              >
                <span className="material-symbols-outlined text-[12px]">
                  {copiedId ? "done" : "content_copy"}
                </span>
                <span>{copiedId ? "Copied" : "Copy"}</span>
              </button>
            </div>
            <div className="mt-1">
              <span className="text-xs font-mono font-semibold text-primary truncate block" title={details.id}>
                {details.id}
              </span>
            </div>
          </div>

          {/* Country */}
          <div className="bg-[#12141A] border border-white/[0.06] rounded-xl p-3.5 flex flex-col justify-between min-h-[76px]">
            <span className="text-[10px] uppercase font-semibold text-[#8E95A3] tracking-wider block">
              Country
            </span>
            <div className="flex items-center gap-2 mt-1">
              <span className="material-symbols-outlined text-[#8E95A3] text-base shrink-0">public</span>
              <span className="text-sm font-medium text-white">
                {details.country ? details.country.toUpperCase() : "Unavailable"}
              </span>
            </div>
          </div>

          {/* Account Type */}
          <div className="bg-[#12141A] border border-white/[0.06] rounded-xl p-3.5 flex flex-col justify-between min-h-[76px]">
            <span className="text-[10px] uppercase font-semibold text-[#8E95A3] tracking-wider block">
              Account Type
            </span>
            <div className="flex items-center gap-2 mt-1">
              <span className="material-symbols-outlined text-[#8E95A3] text-base shrink-0">hub</span>
              <span className="text-sm font-medium text-white capitalize">
                {details.type || "Standard"} Connect
              </span>
            </div>
          </div>

          {/* Default Currency */}
          <div className="bg-[#12141A] border border-white/[0.06] rounded-xl p-3.5 flex flex-col justify-between min-h-[76px]">
            <span className="text-[10px] uppercase font-semibold text-[#8E95A3] tracking-wider block">
              Settlement Currency
            </span>
            <div className="flex items-center gap-2 mt-1">
              <span className="material-symbols-outlined text-[#8E95A3] text-base shrink-0">payments</span>
              <span className="text-sm font-medium text-white">
                {details.defaultCurrency ? details.defaultCurrency.toUpperCase() : "USD"} ($)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── 2. Account Verification & Capabilities (Compact SaaS Cards) ── */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <span className="material-symbols-outlined text-primary text-[17px]">verified_user</span>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-primary">
            Account Verification &amp; Capabilities
          </h4>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Charges Capability */}
          <div className="bg-[#12141A] border border-white/[0.06] rounded-xl p-3.5 flex flex-col justify-between">
            <span className="text-[10px] uppercase font-semibold text-[#8E95A3] tracking-wider block mb-2">
              Card Payments
            </span>
            <div className="flex items-center justify-between">
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${
                  details.chargesEnabled
                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                    : "bg-white/[0.04] text-[#A1A7B5] border border-white/10"
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${details.chargesEnabled ? "bg-emerald-400" : "bg-[#8E95A3]"}`} />
                {details.chargesEnabled ? "Enabled" : "Disabled"}
              </span>
              <span className="material-symbols-outlined text-sm text-[#8E95A3]">credit_card</span>
            </div>
          </div>

          {/* Payouts Capability */}
          <div className="bg-[#12141A] border border-white/[0.06] rounded-xl p-3.5 flex flex-col justify-between">
            <span className="text-[10px] uppercase font-semibold text-[#8E95A3] tracking-wider block mb-2">
              Creator Transfers
            </span>
            <div className="flex items-center justify-between">
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${
                  details.payoutsEnabled
                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                    : "bg-amber-500/10 text-amber-300 border border-amber-500/20"
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${details.payoutsEnabled ? "bg-emerald-400" : "bg-amber-400"}`} />
                {details.payoutsEnabled ? "Active" : "Paused"}
              </span>
              <span className="material-symbols-outlined text-sm text-[#8E95A3]">payments</span>
            </div>
          </div>

          {/* Details Submitted */}
          <div className="bg-[#12141A] border border-white/[0.06] rounded-xl p-3.5 flex flex-col justify-between">
            <span className="text-[10px] uppercase font-semibold text-[#8E95A3] tracking-wider block mb-2">
              Identity Details
            </span>
            <div className="flex items-center justify-between">
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${
                  details.detailsSubmitted
                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                    : "bg-amber-500/10 text-amber-300 border border-amber-500/20"
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${details.detailsSubmitted ? "bg-emerald-400" : "bg-amber-400"}`} />
                {details.detailsSubmitted ? "Submitted" : "Pending"}
              </span>
              <span className="material-symbols-outlined text-sm text-[#8E95A3]">description</span>
            </div>
          </div>

          {/* Payout Schedule */}
          <div className="bg-[#12141A] border border-white/[0.06] rounded-xl p-3.5 flex flex-col justify-between">
            <span className="text-[10px] uppercase font-semibold text-[#8E95A3] tracking-wider block mb-2">
              Payout Schedule
            </span>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-white capitalize">
                {details.payoutSchedule?.interval
                  ? `${details.payoutSchedule.interval} (${details.payoutSchedule.delayDays}d rolling)`
                  : "Standard rolling"}
              </span>
              <span className="material-symbols-outlined text-sm text-[#8E95A3]">schedule</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── 3. Outstanding Requirements (Clean Human-Readable List) ───── */}
      {details.requirements?.currentlyDue && details.requirements.currentlyDue.length > 0 && (
        <div className="rounded-xl p-4 bg-[#14120B] border border-amber-500/20">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-amber-400 text-lg">assignment_late</span>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                Outstanding Verification Requirements
              </h4>
            </div>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300">
              {details.requirements.currentlyDue.length} item{details.requirements.currentlyDue.length > 1 ? "s" : ""} pending
            </span>
          </div>

          <p className="text-xs text-[#C5CAD4] mb-3 leading-relaxed">
            Stripe requires the following verification information to activate or maintain full account capabilities:
          </p>

          <div className="space-y-2">
            {details.requirements.currentlyDue.map((reqKey) => {
              const req = formatStripeRequirement(reqKey);
              return (
                <div
                  key={reqKey}
                  className="p-3 rounded-lg bg-black/30 border border-white/[0.06] flex items-start gap-3"
                >
                  <span className="material-symbols-outlined text-amber-400/80 text-base shrink-0 mt-0.5">
                    info
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-0.5">
                      <span className="text-xs font-semibold text-white">{req.title}</span>
                      <span className="text-[9px] uppercase font-semibold px-1.5 py-0.5 rounded bg-white/[0.06] text-[#A1A7B5] border border-white/5">
                        {req.category}
                      </span>
                    </div>
                    <p className="text-xs text-[#9DA3AE] leading-relaxed">{req.description}</p>
                    <span className="text-[10px] font-mono text-[#6E7582] block mt-1">
                      Field: {reqKey}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── 4. Account Status / Restriction Note (Polished, Non-Alarming) ─ */}
      {restrictionInfo && (
        <div
          className={`rounded-xl p-4 border flex items-start gap-3 ${
            restrictionInfo.level === "restricted"
              ? "bg-[#1C1215] border-red-500/25 text-red-200"
              : "bg-[#18150D] border-amber-500/20 text-amber-200"
          }`}
        >
          <span
            className={`material-symbols-outlined text-lg shrink-0 mt-0.5 ${
              restrictionInfo.level === "restricted" ? "text-red-400" : "text-amber-400"
            }`}
          >
            {restrictionInfo.level === "restricted" ? "block" : "shield"}
          </span>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-white">{restrictionInfo.title}</span>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                  restrictionInfo.level === "restricted"
                    ? "bg-red-500/10 border-red-500/30 text-red-300"
                    : "bg-amber-500/10 border-amber-500/30 text-amber-300"
                }`}
              >
                {restrictionInfo.badge}
              </span>
            </div>
            <p className="text-xs text-[#C5CAD4] leading-relaxed">{restrictionInfo.description}</p>
          </div>
        </div>
      )}

      {/* ── 5. Stripe Financial Information (Connected Account Balances) ── */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[17px]">account_balance_wallet</span>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-primary">
              Stripe Financial Information
            </h4>
          </div>
          <span className="text-[10px] text-[#8E95A3] hidden sm:inline">
            Creator-Owned Stripe Balances (Segregated)
          </span>
        </div>

        {details.balances?.accessible && details.balances.available !== null ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Available Balance */}
            <div className="bg-[#12141A] border border-white/[0.06] rounded-xl p-4 flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-semibold text-[#8E95A3] tracking-wider block mb-1">
                  Available for Bank Payout
                </span>
                <span className="text-xl font-bold font-mono text-emerald-400 tracking-tight">
                  ${(details.balances.available || 0).toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  <span className="text-xs font-sans font-medium text-[#8E95A3]">{details.balances.currency}</span>
                </span>
                <p className="text-[11px] text-[#8E95A3] mt-1">Available in creator&apos;s Stripe account for automatic transfer.</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                <span className="material-symbols-outlined text-xl">savings</span>
              </div>
            </div>

            {/* Pending Balance */}
            <div className="bg-[#12141A] border border-white/[0.06] rounded-xl p-4 flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-semibold text-[#8E95A3] tracking-wider block mb-1">
                  Pending Balance
                </span>
                <span className="text-xl font-bold font-mono text-white tracking-tight">
                  ${(details.balances.pending || 0).toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  <span className="text-xs font-sans font-medium text-[#8E95A3]">{details.balances.currency}</span>
                </span>
                <p className="text-[11px] text-[#8E95A3] mt-1">Transactions currently undergoing Stripe settlement hold.</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-white/[0.04] border border-white/10 flex items-center justify-center text-[#8E95A3] shrink-0">
                <span className="material-symbols-outlined text-xl">schedule</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-[#12141A] border border-white/[0.06] rounded-xl p-4 text-left">
            <div className="flex items-center gap-2 text-white font-medium text-xs mb-1">
              <span className="material-symbols-outlined text-[#8E95A3] text-base">lock</span>
              <span>Balance information is currently unavailable for this connected account.</span>
            </div>
            <p className="text-xs text-[#8E95A3] leading-relaxed">
              Standard Connected accounts provide direct balance access through the Stripe Accounts API once onboarding and initial verification are finalized.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

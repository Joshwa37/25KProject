"use client";

import Link from "next/link";
import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import { getDaysLeft } from "@/lib/campaign";
import { errorMessage } from "@/lib/types";
import type { Campaign } from "@/lib/types";
import { LOCALE, formatMoney, CURRENCY_SYMBOL, formatCampaignGoal, formatInCurrency } from "@/lib/money";
import { useCurrency } from "@/context/CurrencyContext";
import { getStatesForCountry } from "@/lib/constants";
import { BACKEND_URL, apiFetch, authHeaders, getFreshAccessToken, ApiError, type StripeConnectStatus } from "@/lib/api";
import { FieldLabel, FieldError, RequiredLegend, fieldStateProps, invalidRing } from "@/components/FormField";
import InfoTooltip from "@/components/InfoTooltip";
import Toast from "@/components/Toast";
import {
  validateFields,
  summariseErrors,
  required,
  requiredList,
  minLength,
  maxLength,
  integerBetween,
  numberBetween,
  moneyPrecision,
  url as urlRule,
  type FieldErrors,
} from "@/lib/validation";


const PROJECT_TYPES = [
  "Short Film",
  "Feature Film",
  "TV Series",
  "Web Series",
  "Animation",
  "Documentary",
  "Music Video",
  "Other",
];

const GENRE_OPTIONS = [
  "Drama", "Action", "Thriller", "Comedy", "Romance",
  "Horror", "Sci-Fi", "Fantasy", "Mystery", "Documentary",
  "Biography", "Historical", "Musical",
];

// Creators can either launch their campaign live immediately or save as a draft.
// Mirrors migration 0013. The database is the authority — these constants only
// let the UI explain the rule before the reader hits it, rather than presenting
// a button that is guaranteed to fail.
const MAX_ACTIVE_CAMPAIGNS = 3;
const VISIBLE_FINISHED_CAMPAIGNS = 5;

/** Finished campaigns do not occupy an active slot. */
const TERMINAL_STATUSES = new Set(["Closed", "Rejected", "Funded"]);
const isTerminal = (c: Campaign) => TERMINAL_STATUSES.has(c.status || "");

/**
 * A campaign that has taken money can never be deleted — public.payments and
 * public.campaign_payouts reference it, and it is the record of money actually
 * collected and settled. Migration 0013 enforces this with a trigger; this is
 * the same test, so the button is not offered when it would be refused.
 */
const hasContributions = (c: Campaign) =>
  Number(c.raised_amount) > 0 || Number(c.backers_count) > 0;

const CREATOR_STATUS_OPTIONS = [
  { value: "Funding Live", label: "Funding Live — actively accepting contributions" },
  { value: "Draft", label: "Draft — keep editing, not public yet" },
];

/** How each lifecycle status should read to the creator, and how to colour it. */
const STATUS_PRESENTATION: Record<string, { label: string; className: string }> = {
  "Draft":        { label: "Draft",         className: "bg-white/5 text-on-surface-variant" },
  "Funding Live": { label: "Funding Live",  className: "bg-green-500/20 text-green-400" },
  "Funded":       { label: "Funded",        className: "bg-green-500/20 text-green-400" },
  "Closed":       { label: "Closed",        className: "bg-error/20 text-error" },
};

interface DeletionEligibility {
  eligible: boolean;
  blockReason: string | null;
  error: string | null;
  statusNote: string;
  financialStatusLabel: string | null;
  lifecycleStage: string;
  hasFinancialHistory: boolean;
  raisedAmount: number;
  backersCount: number;
}

function getFinancialStatusInfo(c: Campaign, eligibility?: DeletionEligibility) {
  const payout = [...(c.campaign_payouts || [])].sort(
    (a, b) => new Date(b.updated_at || b.requested_at || 0).getTime() - new Date(a.updated_at || a.requested_at || 0).getTime()
  )[0];
  const hasFunds = Number(c.raised_amount) > 0 || Number(c.backers_count) > 0;

  // Authoritative backend financialStatusLabel if available
  const effectiveLabel = eligibility?.financialStatusLabel || (() => {
    if (!hasFunds && !payout) return null;
    if (!payout) return "Settlement in progress";

    const notesLower = (payout.admin_notes || "").toLowerCase();
    const errLower = (payout.stripe_transfer_error || "").toLowerCase();

    // 1. Bank payout failed (external bank rejected payout after reaching Stripe)
    const isBankPayoutFailed =
      notesLower.includes("bank payout") &&
      (notesLower.includes("fail") || notesLower.includes("rejected") || errLower.includes("payout"));

    if (isBankPayoutFailed) {
      return "Bank Payout Failed";
    }

    // 2. Bank payout confirmed delivered to external bank account
    // Authoritative Stripe evidence: status must be "paid" AND paid_at must be populated by the payout.paid webhook.
    // Never rely solely on admin_notes text.
    const isPaidToBank = payout.status === "paid" && Boolean(payout.paid_at);

    if (isPaidToBank) {
      return "Payout completed";
    }

    // 3. Platform funds pending Stripe clearing window
    const isAwaitingAvailableFunds =
      errLower.includes("insufficient available funds") ||
      errLower.includes("pending balance") ||
      errLower.includes("clearing");

    if (isAwaitingAvailableFunds) {
      return "Awaiting Available Funds";
    }

    // 4. Platform transfer to Stripe failed
    if (
      payout.status === "rejected" ||
      payout.stripe_transfer_status === "failed" ||
      (payout.status === "pending" && payout.stripe_transfer_error)
    ) {
      return "Transfer failed";
    }

    // 5. Bank payout in transit (strictly linked to verified Stripe Payout object po_...)
    const ref = payout.bank_transfer_reference || "";
    const isBankPayoutInTransit =
      ref.startsWith("po_") &&
      (payout.status === "in_transit" || payout.status === "payout_pending");

    if (isBankPayoutInTransit) {
      return "Bank payout in transit";
    }

    // 6. Platform transfer completed, but NO bank payout (po_...) initiated yet
    // Funds are safely in the creator's Stripe account balance; external bank disbursement is queued.
    if (payout.stripe_transfer_id || payout.stripe_transfer_status === "transferred" || payout.status === "in_transit") {
      return "Transferred to Stripe";
    }

    return "Settlement in progress";
  })();

  if (!effectiveLabel) {
    return {
      label: null,
      badgeClass: "",
      icon: "",
      tooltip: "",
    };
  }

  switch (effectiveLabel) {
    case "Settlement in progress":
      return {
        label: "Settlement in progress",
        badgeClass: "bg-amber-500/10 text-amber-400 border border-amber-500/25",
        icon: "hourglass_top",
        tooltip: "Platform is processing settlement transfer to your Stripe connected account.",
      };
    case "Awaiting Available Funds":
      return {
        label: "Awaiting Available Funds",
        badgeClass: "bg-amber-500/10 text-amber-300 border border-amber-500/25",
        icon: "schedule",
        tooltip: "Backer funds are clearing in Stripe's standard clearing window before transfer.",
      };
    case "Transferred to Stripe":
      return {
        label: "Transferred to Stripe",
        badgeClass: "bg-sky-500/10 text-sky-400 border border-sky-500/25",
        icon: "sync_alt",
        tooltip: "Funds reached your Stripe connected account; disbursement to your bank is queued.",
      };
    case "Bank payout in transit":
    case "Payout pending":
      return {
        label: "In Transit to Bank",
        badgeClass: "bg-indigo-500/10 text-indigo-300 border border-indigo-500/25",
        icon: "pending",
        tooltip: "Payout to your external bank account is in transit via Stripe.",
      };
    case "Payout completed":
      return {
        label: "Payout completed",
        badgeClass: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/25",
        icon: "check_circle",
        tooltip: "Stripe confirmed that the payout was paid. Campaign is eligible for deletion.",
      };
    case "Bank Payout Failed":
      return {
        label: "Bank Payout Failed",
        badgeClass: "bg-rose-500/10 text-rose-400 border border-rose-500/25",
        icon: "account_balance",
        tooltip: "Funds reached your Stripe account, but your external bank rejected the payout. Please update your banking details in Stripe.",
      };
    case "Transfer failed":
    case "Payout failed":
      return {
        label: "Transfer failed",
        badgeClass: "bg-rose-500/10 text-rose-400 border border-rose-500/25",
        icon: "error",
        tooltip: "Platform transfer to your Stripe connected account failed. Please verify your Stripe Connect onboarding requirements.",
      };
    default:
      return {
        label: effectiveLabel,
        badgeClass: "bg-white/5 text-[#9DA3AE] border border-white/10",
        icon: "info",
        tooltip: effectiveLabel,
      };
  }
}

const COUNTRIES_LIST = [
  "United Kingdom",
  "Ireland",
  "United States",
  "India",
  "United Arab Emirates",
  "Canada",
  "Australia",
  "Singapore",
  "Germany",
  "France",
  "Japan",
  "Saudi Arabia",
  "Qatar",
  "Oman",
  "Kuwait",
  "Bahrain",
  "Sri Lanka",
  "Bangladesh",
  "Nepal",
  "Malaysia",
  "Indonesia",
  "Thailand",
  "Philippines",
  "South Africa",
  "Nigeria",
  "Kenya",
  "Egypt",
  "Brazil",
  "Mexico",
  "Spain",
  "Italy",
  "Others"
];

const EMPTY_FORM = {
  title: "",
  description: "",
  long_description: "",
  project_type: "Short Film",
  genre: [] as string[],
  status: "Funding Live",
  country: "United Kingdom",
  state: "England",
  customCountry: "",
  customState: "",
  city: "",
  goal_amount: "",
  days_left: "30",
  cover_image_url: "",
};



export default function CreatorCampaignsPage() {
  const router = useRouter();
  const { currency, config, formatDirect } = useCurrency();
  const [mounted, setMounted] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [showArchived, setShowArchived] = useState(false);
  const [extendFieldError, setExtendFieldError] = useState("");

  // Taking money requires identity verification, so a campaign cannot be started
  // until Stripe onboarding is complete. This is deliberately NOT asked of
  // everyone: a member who only wants a talent profile never runs a campaign and
  // is never shown any of this — see the creator dashboard, where the payouts
  // card is now conditional too.
  const [stripeReady, setStripeReady] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [uploadingCover, setUploadingCover] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteModalCampaign, setDeleteModalCampaign] = useState<Campaign | null>(null);
  const [eligibilityMap, setEligibilityMap] = useState<Record<string, DeletionEligibility>>({});

  // Extend / Close state
  const [showExtend, setShowExtend] = useState(false);
  const [extendingCampaign, setExtendingCampaign] = useState<Campaign | null>(null);
  const [extendDays, setExtendDays] = useState("30");
  const [extendSaving, setExtendSaving] = useState(false);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [stripeConnecting, setStripeConnecting] = useState(false);

  const handleConnectStripe = async () => {
    setStripeConnecting(true);
    setError("");
    try {
      const token = await getFreshAccessToken(supabase);
      if (!token) {
        throw new Error("Please log in again.");
      }
      const data = await apiFetch<{ url?: string }>("/api/stripe/connect/onboard", {
        method: "POST",
        headers: authHeaders(token, true),
        body: JSON.stringify({ origin: window.location.origin }),
      });
      if (!data.url) {
        throw new Error("Stripe did not return an onboarding link. Please try again.");
      }
      window.location.href = data.url;
    } catch (err) {
      setError(errorMessage(err, "Failed to connect with Stripe."));
      setStripeConnecting(false);
    }
  };



  // Region options for the country currently selected in the form. Countries
  // with a known region list get a dropdown; everywhere else falls back to free
  // text, so no single country is special-cased in the markup.
  const formStateOptions = getStatesForCountry(
    form.country === "Others" ? "" : form.country
  );

  // Declared before the effect that calls it, and memoised, so the effect's
  // dependency list can name it honestly instead of reaching a binding that
  // does not exist yet.
  const fetchCampaigns = useCallback(async (userId: string) => {
    try {
      const { data, error: err } = await supabase
        .from("campaigns")
        .select("*, campaign_payouts(id, status, bank_transfer_reference, net_payout_amount, invoice_number, stripe_transfer_id, stripe_transfer_status, stripe_transfer_error, admin_notes, paid_at)")
        .eq("creator_id", userId)
        .order("created_at", { ascending: false });
      if (err) throw err;
      const activeData = (data || []).filter((c: Campaign) => c.review_note !== "DELETED_BY_CREATOR");
      setCampaigns(activeData);

      // Authoritatively fetch backend deletion eligibility for all creator campaigns
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.access_token && activeData.length > 0) {
        Promise.allSettled(
          activeData.map((c: Campaign) =>
            apiFetch<DeletionEligibility>(`/api/creator/campaigns/${c.id}/deletion-eligibility`, {
              headers: authHeaders(session.access_token),
            }).then((eligibility) => ({ id: c.id, eligibility }))
          )
        ).then((results) => {
          const map: Record<string, DeletionEligibility> = {};
          for (const r of results) {
            if (r.status === "fulfilled" && r.value?.eligibility) {
              map[r.value.id] = r.value.eligibility;
            }
          }
          setEligibilityMap(map);
        }).catch(() => {});
      }

      // If a campaign's deadline has elapsed, nudge the server-side audit so the
      // row flips to Closed while the creator is looking at it.
      //
      // This is a deliberate part of the architecture, not a stray call to a cron
      // endpoint: the backend exposes a creator-scoped alias
      // (/api/creator/campaigns/check-deadlines) alongside the cron and admin
      // aliases for exactly this. It matters more now that the Vercel cron runs
      // daily rather than every five minutes — see backend/vercel.json.
      //
      // Fire-and-forget: the audit is idempotent, and the creator should never be
      // blocked on it. The bearer token is sent so the endpoint can be locked
      // down server-side without breaking this caller.
      const hasExpiredPending = activeData.some((c: Campaign) => getDaysLeft(c) === 0 && c.status !== "Closed");
      if (hasExpiredPending) {
        const { data: { session: deadlineSession } } = await supabase.auth.getSession();
        fetch(`${BACKEND_URL}/api/creator/campaigns/check-deadlines`, {
          method: "POST",
          headers: deadlineSession?.access_token
            ? { Authorization: `Bearer ${deadlineSession.access_token}` }
            : undefined,
        }).catch(() => {});
      }
    } catch (err) {
      console.error("Error fetching campaigns:", errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push("/login?redirectTo=/creator/campaigns");
        return;
      }
      setUser(session.user);
      fetchCampaigns(session.user.id);

      // Payouts enabled is the honest test: charges_enabled alone does not mean
      // Stripe will send the creator their money.
      apiFetch<StripeConnectStatus>("/api/stripe/connect/status", {
        headers: authHeaders(session.access_token),
      })
        .then((st) => setStripeReady(Boolean(st.payoutsEnabled && st.chargesEnabled)))
        .catch(() => setStripeReady(null)); // unknown — do not block on a failed check
    });
  }, [router, fetchCampaigns]);

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingCover(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `${user.id}/campaign-covers/${Date.now()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from("actor-photos")
        .upload(path, file, { upsert: true });
      if (uploadErr) throw uploadErr;
      const { data: { publicUrl } } = supabase.storage
        .from("actor-photos")
        .getPublicUrl(path);
      setForm((f) => ({ ...f, cover_image_url: publicUrl }));
    } catch (err) {
      setError("Cover image upload failed: " + errorMessage(err));
    } finally {
      setUploadingCover(false);
    }
  };

  const toggleGenre = (g: string) => {
    setForm((f) => ({
      ...f,
      genre: f.genre.includes(g) ? f.genre.filter((x) => x !== g) : [...f.genre, g],
    }));
  };

  const openCreate = () => {
    if (!user) return;
    setForm({ ...EMPTY_FORM, status: stripeReady ? "Funding Live" : "Draft" });
    setEditingId(null);
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const openEdit = (c: Campaign) => {
    if (c.status === "Closed") {
      setError("Closed campaigns cannot be edited.");
      return;
    }
    const rawLoc = c.location || "";
    const parts = rawLoc.split(",").map((s: string) => s.trim());
    let countryVal = "United Kingdom";
    let stateVal = "England";
    let cityVal = rawLoc;

    if (parts.length >= 3) {
      cityVal = parts[0];
      stateVal = parts[1];
      countryVal = parts[2];
    } else if (parts.length === 2) {
      cityVal = parts[0];
      countryVal = parts[1];
    }

    const isCustomCountry = !COUNTRIES_LIST.includes(countryVal);
    const isCustomState = !getStatesForCountry(countryVal).includes(stateVal);

    setForm({
      title: c.title || "",
      description: c.description || "",
      long_description: c.long_description || "",
      project_type: c.project_type || "Short Film",
      genre: c.genre || [],
      status: c.status || "Funding Live",
      country: isCustomCountry ? "Others" : countryVal,
      state: isCustomState ? "Others" : stateVal,
      customCountry: isCustomCountry ? countryVal : "",
      customState: isCustomState ? stateVal : "",
      city: cityVal,
      goal_amount: c.goal_amount?.toString() || "",
      days_left: (getDaysLeft(c) || c.days_left || 30).toString(),
      cover_image_url: c.cover_image_url || "",
    });
    setEditingId(c.id);
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  /**
   * Ask the backend to move a campaign to Funding Live.
   *
   * This used to be `fetch(...).catch(() => {})` with no res.ok check, in two
   * places. A rejected request is a *resolved* promise, so a 401 from an expired
   * token sailed through untouched, the empty catch swallowed anything that did
   * throw, and the form then reported "It's now live on the Campaigns page"
   * regardless. The row existed as a draft and nothing said why — which is the
   * "sometimes the campaign is not published" people were hitting.
   *
   * Returns null on success, or a message describing what actually happened.
   */
  const publishCampaign = async (campaignId: string): Promise<string | null> => {
    const token = await getFreshAccessToken(supabase);
    if (!token) {
      // getFreshAccessToken has already raised the session-expired dialog.
      return "Your session has expired, so the campaign was saved as a draft. Sign in again and publish it from the campaign list.";
    }
    try {
      await apiFetch(`/api/creator/campaigns/${campaignId}/publish`, {
        method: "POST",
        headers: authHeaders(token, true),
      });
      return null;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return "Your session has expired, so the campaign was saved as a draft. Sign in again and publish it from the campaign list.";
      }
      return `The campaign was saved as a draft, but publishing it failed: ${errorMessage(err)}. You can publish it from the campaign list.`;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    // The goal and duration used to be coerced rather than checked —
    // `isNaN(goal) ? 0` and `isNaN(days) ? 30` — so a typo in the funding goal
    // published a campaign asking for $0, and a typo in the duration silently
    // became 30 days. Both are money-and-deadline decisions; neither should be
    // guessed on the creator's behalf.
    const needsCustomCountry = form.country === "Others";
    const needsCustomState = form.state === "Others";

    const errors = validateFields(
      {
        title: [required("Campaign title"), minLength("Campaign title", 3), maxLength("Campaign title", 120)],
        project_type: [required("Project type")],
        description: [
          required("Short description"),
          minLength("Short description", 20),
          maxLength("Short description", 300),
        ],
        long_description: [maxLength("Full description", 5000)],
        goal_amount: [
          required("Funding goal"),
          moneyPrecision("Funding goal"),
          numberBetween("Funding goal", 1, 10000000, (n) => `$${n.toLocaleString()}`),
        ],
        days_left: [required("Duration"), integerBetween("Duration", 1, 365)],
        country: [required("Country")],
        genre: [requiredList("genre")],
        cover_image_url: [urlRule("Cover image URL")],
        ...(needsCustomCountry ? { customCountry: [required("Country name")] } : {}),
        ...(needsCustomState ? { customState: [required("State or region")] } : {}),
      },
      form
    );

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError(summariseErrors(errors));
      return;
    }

    setSaving(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        throw new Error("Your session has expired. Please log in again.");
      }
      const currentUser = session.user;

      if (editingId) {
        const targetCamp = campaigns.find((c) => c.id === editingId);
        if (targetCamp?.status === "Closed") {
          throw new Error("Closed campaigns cannot be edited.");
        }
      }

      // Validated above, so these parse cleanly — no fallback to 0 or 30.
      const safeGoal = parseFloat(form.goal_amount);
      const safeDays = parseInt(form.days_left, 10);

      const now = new Date();
      const deadlineDate = new Date(now.getTime() + safeDays * 24 * 60 * 60 * 1000);

      const selectedCountry = form.country === "Others" ? form.customCountry.trim() : form.country;
      const selectedState = form.state === "Others" ? form.customState.trim() : form.state;
      const selectedCity = form.city.trim();

      const locationParts = [selectedCity, selectedState, selectedCountry].filter(Boolean);
      const fullLocation = locationParts.join(", ") || selectedCountry || "United Kingdom";

      // Editable fields only. creator_id is deliberately NOT in here: ownership
      // never changes, and the database does not grant the browser permission to
      // write it, so including it on an UPDATE would be rejected.
      const payload: Record<string, unknown> = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        long_description: form.long_description.trim() || null,
        project_type: form.project_type || "Short Film",
        genre: form.genre || [],
        status: form.status || "Draft",
        location: fullLocation,
        goal_amount: safeGoal,
        // `currency` is deliberately NOT sent. Migration 0002 grants the browser
        // INSERT/UPDATE on a fixed column list, and 0009 added `currency` with
        // SELECT only — so including it made Postgres reject the whole statement
        // with 42501 "permission denied for table campaigns", breaking campaign
        // creation and editing outright. The column is NOT NULL DEFAULT 'USD'
        // and the platform is USD-only, so the default is the correct value and
        // the browser has no business setting it.
        days_left: safeDays,
        // deadline is what every countdown actually reads; days_left is the
        // legacy fallback. Both must be written on edit as well as on create,
        // otherwise changing the duration appears to do nothing.
        deadline: deadlineDate.toISOString(),
        cover_image_url: form.cover_image_url || null,
      };

      if (editingId) {
        const { error: err } = await supabase
          .from("campaigns")
          .update(payload)
          .eq("id", editingId)
          .eq("creator_id", currentUser.id);
        if (err) throw err;

        let publishProblem: string | null = null;
        if (form.status === "Funding Live") {
          if (stripeReady === false) {
            setSuccess("Campaign updated and saved as a draft. Connect your Stripe account to launch funding live on the public directory.");
          } else {
            publishProblem = await publishCampaign(editingId);
          }
        }
        if (publishProblem) {
          setError(publishProblem);
        } else if (!success) {
          setSuccess("Campaign updated successfully!");
        }
      } else {
        // Ownership is set once, at creation.
        const { data: newCamp, error: err } = await supabase
          .from("campaigns")
          .insert({ ...payload, creator_id: currentUser.id })
          .select()
          .single();
        if (err) throw err;

        let publishProblem: string | null = null;
        if (form.status === "Funding Live" && newCamp?.id) {
          if (stripeReady === false) {
            setSuccess("Campaign prepared and saved as a draft! Connect your Stripe account to launch funding live on the public directory.");
          } else {
            publishProblem = await publishCampaign(newCamp.id);
          }
        }
        if (publishProblem) {
          setError(publishProblem);
        } else if (!success) {
          setSuccess(
            form.status === "Funding Live" && stripeReady !== false
              ? "Campaign created! It's now live on the Campaigns page."
              : "Campaign saved as a draft."
          );
        }
      }

      setShowForm(false);
      setEditingId(null);
      fetchCampaigns(currentUser.id);
    } catch (err) {
      console.error("Campaign save error:", err);
      const raw = errorMessage(err, "Failed to save campaign. Please check inputs.");
      setError(
        raw.includes("ACTIVE_CAMPAIGN_LIMIT")
          ? `You can have at most ${MAX_ACTIVE_CAMPAIGNS} active campaigns at once. Close one before starting another — closing frees a slot immediately, and nothing is deleted.`
          : raw
      );
    } finally {
      setSaving(false);
    }
  };


  const handleDelete = (c: Campaign) => {
    setDeleteModalCampaign(c);
  };


  const openExtend = (c: Campaign) => {
    setExtendingCampaign(c);
    setExtendDays("30");
    setExtendFieldError("");
    setShowExtend(true);
  };

  const handleExtend = async () => {
    if (!extendingCampaign || !user) return;

    // The modal is not a <form>, so the input's min/max never applied and the
    // old guard was a bare `if (days < 1) return` — entering 0, a blank or a
    // decimal closed nothing, saved nothing and said nothing.
    const extendError = validateFields(
      { extendDays: [required("Number of days"), integerBetween("Number of days", 1, 365)] },
      { extendDays }
    ).extendDays;
    if (extendError) {
      setExtendFieldError(extendError);
      return;
    }
    setExtendFieldError("");
    const days = parseInt(extendDays, 10);

    // Reopening a campaign that has already been settled would let it take new
    // money against a payout that was calculated on the closed total. The
    // settlement would no longer describe what the campaign actually raised.
    const settlements = extendingCampaign.campaign_payouts || [];
    if (extendingCampaign.status === "Closed" && settlements.length > 0) {
      setExtendFieldError(
        "This campaign has already been settled, so it cannot be reopened. Start a new campaign instead — reopening would leave the payout describing a total that no longer matches."
      );
      return;
    }

    setExtendSaving(true);
    try {
      // Extend from the existing deadline, or from now if it has already passed.
      const base = extendingCampaign.deadline
        ? new Date(extendingCampaign.deadline)
        : new Date();
      const fromDate = base < new Date() ? new Date() : base;
      fromDate.setDate(fromDate.getDate() + days);

      // days_left is the legacy fallback that getDaysLeft() reads when deadline
      // is absent. Leaving it stale meant the two disagreed after every extend.
      const daysFromNow = Math.max(
        1,
        Math.ceil((fromDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
      );

      const { error: err } = await supabase
        .from("campaigns")
        .update({
          deadline: fromDate.toISOString(),
          days_left: daysFromNow,
          status: extendingCampaign.status === "Closed" ? "Funding Live" : extendingCampaign.status,
        })
        .eq("id", extendingCampaign.id)
        .eq("creator_id", user.id);
      if (err) throw err;
      setSuccess(`Deadline extended by ${days} day${days !== 1 ? "s" : ""}.`);
      setShowExtend(false);
      fetchCampaigns(user.id);
    } catch (err) {
      const raw = errorMessage(err);
      setExtendFieldError(
        raw.includes("ACTIVE_CAMPAIGN_LIMIT")
          ? `Reopening this campaign would exceed the limit of ${MAX_ACTIVE_CAMPAIGNS} active campaigns. Close another one first.`
          : "Failed to extend: " + raw
      );
      setExtendSaving(false);
      return;
    } finally {
      setExtendSaving(false);
    }
  };


  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<string | null>(null);

  const handleDownloadCreatorInvoice = async (campaignId: string, campaignTitle?: string) => {
    setDownloadingInvoiceId(campaignId);
    setError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error("Please log in to download the settlement invoice.");
      }
      const res = await fetch(`${BACKEND_URL}/api/creator/campaigns/${campaignId}/invoice/pdf`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(
          errorData.error ||
          "No payout settlement invoice is available for this campaign yet. Please submit a payout request first."
        );
      }
      const blob = await res.blob();
      const safeSlug = (campaignTitle || campaignId || "campaign")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 40)
        .replace(/^-+|-+$/g, "");
      const filename = `Arishu-Films-Payout-Invoice-${safeSlug || campaignId}.pdf`;

      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => {
        window.URL.revokeObjectURL(blobUrl);
      }, 5000);
    } catch (err) {
      setError(errorMessage(err, "Could not download settlement invoice PDF."));
    } finally {
      setDownloadingInvoiceId(null);
    }
  };

  const handleClose = async (c: Campaign) => {
    if (!user) return;
    if (!confirm("Are you sure you want to close this campaign?\nAfter closing, the campaign will no longer accept contributions.")) return;
    setClosingId(c.id);
    try {
      const token = await getFreshAccessToken(supabase);
      if (!token) {
        // The session-expired dialog is already up; closing a campaign settles
        // money, so it must not fall back to a direct write.
        setClosingId(null);
        return;
      }
      await apiFetch(`/api/creator/campaigns/${c.id}/close`, {
        method: "POST",
        headers: authHeaders(token, true),
      });
      setSuccess("Campaign closed successfully. Settlement invoice is now available.");
      fetchCampaigns(user.id);
    } catch (err) {
      setError("Failed to close: " + errorMessage(err));
    } finally {
      setClosingId(null);
    }
  };

  const handleGoLive = async (c: Campaign) => {
    if (!user) return;
    setActivatingId(c.id);
    setError("");
    try {
      // A rejected backend call used to fall through to a direct status write,
      // which skipped the server-side publish checks and reported success either
      // way — so an expired token quietly produced a campaign marked live that
      // the backend had never validated.
      const problem = await publishCampaign(c.id);
      if (problem) {
        setError(problem);
        return;
      }
      setSuccess(`"${c.title}" is now Funding Live!`);
      fetchCampaigns(user.id);
    } catch (err) {
      setError("Failed to set live: " + errorMessage(err));
    } finally {
      setActivatingId(null);
    }
  };

  const activeCampaigns = campaigns.filter((c) => !isTerminal(c));
  const finishedCampaigns = campaigns.filter(isTerminal);
  const atActiveLimit = activeCampaigns.length >= MAX_ACTIVE_CAMPAIGNS;
  // Newest finished campaigns stay in view; the rest collapse out of the way.
  // Nothing is deleted or hidden permanently — this is presentation only.
  const recentFinished = finishedCampaigns.slice(0, VISIBLE_FINISHED_CAMPAIGNS);
  const archivedFinished = finishedCampaigns.slice(VISIBLE_FINISHED_CAMPAIGNS);
  const visibleCampaigns = showArchived
    ? [...activeCampaigns, ...finishedCampaigns]
    : [...activeCampaigns, ...recentFinished];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <span className="material-symbols-outlined text-primary text-4xl animate-spin">progress_activity</span>
      </div>
    );
  }

  return (
    <div className="w-full pb-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 border-b border-white/[0.08] pb-5">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-primary mb-1">Creator Studio</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F0F0F3] tracking-tight">My Campaigns</h1>
          <p className="text-sm text-champagne/90 mt-1">Create and manage your funding campaigns. They appear on the public Campaigns directory.</p>
        </div>
        <button
          onClick={openCreate}
          disabled={atActiveLimit}
          title={
            atActiveLimit
              ? `You have ${activeCampaigns.length} of ${MAX_ACTIVE_CAMPAIGNS} active campaigns. Close one to free a slot.`
              : "Start a new campaign"
          }
          className="bg-primary text-[#08090B] font-semibold text-xs px-5 py-2.5 rounded-md hover:bg-gold-hover transition-colors flex items-center gap-2 shrink-0 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          New Campaign
        </button>
      </div>

      {stripeReady === false && (
        <div className="mb-6 rounded-xl border border-primary/25 bg-primary/5 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-primary text-[22px] shrink-0" aria-hidden="true">
              verified_user
            </span>
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="text-sm text-[#F0F0F3] font-semibold">
                  Stripe identity verification required to launch live campaigns
                </p>
                <InfoTooltip
                  content="Running a funding campaign requires Stripe identity verification. Handled entirely on Stripe's hosted onboarding; Arishu Films never handles or stores your bank or identity details."
                  learnMoreHref="/how-it-works"
                  learnMoreText="Learn how payouts work"
                />
              </div>
              <p className="text-xs text-champagne/80 mt-0.5">
                You can draft and prepare your campaign right now without Stripe. Connect Stripe whenever you are ready to publish live.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleConnectStripe}
            disabled={stripeConnecting}
            className="shrink-0 bg-primary text-[#08090B] font-semibold text-xs px-4 py-2 rounded-md hover:bg-gold-hover transition-colors text-center cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {stripeConnecting ? (
              <>
                <span className="material-symbols-outlined text-[15px] animate-spin">progress_activity</span>
                <span>Connecting to Stripe...</span>
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-[15px]">account_balance</span>
                <span>Connect Stripe Account</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Active-campaign quota */}
      <div
        className={`mb-6 rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-sm ${
          atActiveLimit
            ? "border-amber-500/25 bg-amber-500/5 text-amber-300"
            : "border-white/[0.08] bg-[#0F1115] text-[#9DA3AE]"
        }`}
      >
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="material-symbols-outlined text-[18px] text-primary shrink-0" aria-hidden="true">
            {atActiveLimit ? "info" : "campaign"}
          </span>
          <span className="text-xs">
            Active Campaigns: <strong className="text-[#F0F0F3]">{activeCampaigns.length} of {MAX_ACTIVE_CAMPAIGNS}</strong> slots in use
          </span>
          <InfoTooltip
            content={`Creators may run up to ${MAX_ACTIVE_CAMPAIGNS} active campaigns concurrently. Finished or closed campaigns do not count toward this limit. Closing a campaign is immediate, frees a slot right away, and permanently preserves all financial records.`}
            learnMoreHref="/how-it-works"
            learnMoreText="Campaign lifecycle guide"
          />
        </div>
        {atActiveLimit && (
          <span className="text-xs text-amber-300 font-medium">Slot limit reached</span>
        )}
      </div>

      {/* Feedback */}
      {error && (
        <div className="mb-4 p-3.5 bg-error/10 border border-error/25 text-error text-xs rounded-md flex items-center gap-2">
          <span className="material-symbols-outlined text-base">error</span>{error}
        </div>
      )}
      {/* Toast Notification (Overlay, Auto-dismissing in 5s) */}
      <Toast
        message={success || null}
        onClose={() => setSuccess("")}
        duration={5000}
        type="success"
      />

      {archivedFinished.length > 0 && (
        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-white/10 text-xs font-semibold text-[#9DA3AE] hover:text-[#F0F0F3] hover:border-white/20 transition-all cursor-pointer bg-white/[0.02]"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              {showArchived ? "expand_less" : "inventory_2"}
            </span>
            {showArchived
              ? "Hide older campaigns"
              : `Show ${archivedFinished.length} older campaign${archivedFinished.length === 1 ? "" : "s"}`}
          </button>
          {!showArchived && (
            <p className="text-[11px] text-[#6B7280] mt-1.5">
              Finished campaigns stay on record permanently — this only tidies the list.
            </p>
          )}
        </div>
      )}

      {/* Campaign Form Modal */}
      {showForm && mounted && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="bg-[#121419] border border-white/[0.08] rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 md:p-8 shadow-2xl my-auto relative text-left">

            <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/[0.08]">
              <div>
                <p className="font-mono text-xs uppercase tracking-wider text-primary mb-1">Production Details</p>
                <h2 className="text-xl font-bold text-[#F0F0F3] tracking-tight">
                  {editingId ? "Edit Campaign" : "Create New Campaign"}
                </h2>
              </div>
              <button
                onClick={() => {
                  setShowForm(false);
                  setForm({ ...EMPTY_FORM });
                  setEditingId(null);
                  setError("");
                }}
                className="text-[#9DA3AE] hover:text-primary transition-colors cursor-pointer p-1 rounded-md"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            {/* Errors repeated inside modal */}
            {error && (
              <div className="mb-5 p-3.5 bg-error/10 border border-error/25 text-error text-xs rounded-md flex items-start gap-2">
                <span className="material-symbols-outlined text-base shrink-0">error</span>
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5" onInput={() => setFieldErrors({})}>
              {/* Title */}
              <div className="space-y-1.5">
                <FieldLabel htmlFor="c-title" className="font-mono text-xs uppercase tracking-wider text-[#9DA3AE] block" required>Campaign Title</FieldLabel>
                <input
                  id="c-title"
                  type="text" required value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="e.g. Neon Horizon — A Sci-Fi Short"
                  className={"w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 px-3.5 text-sm text-[#F0F0F3] placeholder:text-[#6B7280] focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all" + invalidRing(fieldErrors.title)}
                  {...fieldStateProps("title", fieldErrors.title)}
                />
                <FieldError name="title" message={fieldErrors.title} />
              </div>

              {/* Project Type */}
              <div className="space-y-1.5">
                <FieldLabel htmlFor="c-type" className="font-mono text-xs uppercase tracking-wider text-[#9DA3AE] block" required>Project Type</FieldLabel>
                <select
                  id="c-type"
                  required value={form.project_type}
                  onChange={(e) => setForm((f) => ({ ...f, project_type: e.target.value }))}
                  className="w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 px-3.5 text-sm text-[#F0F0F3] focus:border-primary outline-none transition-all cursor-pointer"
                >
                  {PROJECT_TYPES.map((t) => (
                    <option key={t} value={t} className="bg-[#0F1115]">{t}</option>
                  ))}
                </select>
              </div>

              {/* Short Description */}
              <div className="space-y-1.5">
                <FieldLabel htmlFor="c-desc" className="font-mono text-xs uppercase tracking-wider text-[#9DA3AE] block" required>Short Description</FieldLabel>
                <textarea
                  id="c-desc"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="A brief summary shown on the campaign card..."
                  rows={2}
                  className={"w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 px-3.5 text-sm text-[#F0F0F3] placeholder:text-[#6B7280] focus:border-primary outline-none transition-all resize-none" + invalidRing(fieldErrors.description)}
                  {...fieldStateProps("description", fieldErrors.description)}
                />
                <p className="text-[11px] text-[#6B7280]">{form.description.trim().length}/300 — shown on the campaign card.</p>
                <FieldError name="description" message={fieldErrors.description} />
              </div>

              {/* Long Description */}
              <div className="space-y-1.5">
                <FieldLabel htmlFor="c-long" className="font-mono text-xs uppercase tracking-wider text-[#9DA3AE] block">Full Description</FieldLabel>
                <textarea
                  value={form.long_description}
                  onChange={(e) => setForm((f) => ({ ...f, long_description: e.target.value }))}
                  placeholder="Tell the full story of your project — vision, cast, production plan..."
                  rows={5}
                  className={"w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 px-3.5 text-sm text-[#F0F0F3] placeholder:text-[#6B7280] focus:border-primary outline-none transition-all resize-y" + invalidRing(fieldErrors.long_description)}
                  {...fieldStateProps("long_description", fieldErrors.long_description)}
                />
                <FieldError name="long_description" message={fieldErrors.long_description} />
              </div>

              {/* Goal Amount + Status + Duration */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1">
                    <FieldLabel htmlFor="c-goal" className="font-mono text-xs uppercase tracking-wider text-[#9DA3AE]" required>
                      Goal (USD $)
                    </FieldLabel>
                    <InfoTooltip
                      content="Campaign accounting and backer contributions are processed in USD. A 1% platform fee is deducted upon campaign closure and payout settlement."
                      learnMoreHref="/how-it-works"
                      learnMoreText="Platform fee terms"
                    />
                  </div>
                  <input
                    id="c-goal"
                    type="number" min="1" step="0.01" required value={form.goal_amount}
                    onChange={(e) => setForm((f) => ({ ...f, goal_amount: e.target.value }))}
                    placeholder="e.g. 40000"
                    className={"w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 px-3.5 text-sm text-[#F0F0F3] placeholder:text-[#6B7280] focus:border-primary outline-none transition-all font-mono" + invalidRing(fieldErrors.goal_amount)}
                    {...fieldStateProps("goal_amount", fieldErrors.goal_amount)}
                  />
                  <FieldError name="goal_amount" message={fieldErrors.goal_amount} />
                  {form.goal_amount && !isNaN(parseFloat(form.goal_amount)) && currency !== "USD" && (
                    <p className="text-[11px] text-primary/80 font-mono">
                      ≈ {formatMoney(parseFloat(form.goal_amount), 0, currency)} (approx. display)
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1">
                    <FieldLabel className="font-mono text-xs uppercase tracking-wider text-[#9DA3AE]">Status</FieldLabel>
                    <InfoTooltip
                      content="Draft campaigns remain private to you. Funding Live submits your campaign for review and publishes it to the public directory."
                      learnMoreHref="/how-it-works"
                      learnMoreText="Approval lifecycle"
                    />
                  </div>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                    className="w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 px-3.5 text-sm text-[#F0F0F3] focus:border-primary outline-none transition-all cursor-pointer"
                  >
                    {CREATOR_STATUS_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value} className="bg-[#0F1115]">{s.label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1">
                    <FieldLabel htmlFor="c-days" className="font-mono text-xs uppercase tracking-wider text-[#9DA3AE]" required>Duration (Days)</FieldLabel>
                    <InfoTooltip
                      content="Choose between 1 and 365 days. Active campaigns can also be extended before the deadline expires."
                    />
                  </div>
                  <input
                    id="c-days"
                    type="number" min="1" max="365" required value={form.days_left}
                    onChange={(e) => setForm((f) => ({ ...f, days_left: e.target.value }))}
                    placeholder="e.g. 30"
                    className={"w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 px-3.5 text-sm text-[#F0F0F3] placeholder:text-[#6B7280] focus:border-primary outline-none transition-all" + invalidRing(fieldErrors.days_left)}
                    {...fieldStateProps("days_left", fieldErrors.days_left)}
                  />
                  <FieldError name="days_left" message={fieldErrors.days_left} />
                </div>
              </div>

              {/* Country + State + City Location Controls */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Country */}
                <div className="space-y-1.5">
                  <FieldLabel htmlFor="c-country" className="font-mono text-xs uppercase tracking-wider text-[#9DA3AE] block" required>Country</FieldLabel>
                  <select
                    value={form.country}
                    onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))}
                    className="w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 px-3.5 text-sm text-[#F0F0F3] focus:border-primary outline-none transition-all cursor-pointer"
                  >
                    {COUNTRIES_LIST.map((c) => (
                      <option key={c} value={c} className="bg-[#0F1115]">{c}</option>
                    ))}
                  </select>
                  {form.country === "Others" && (
                    <input
                      type="text"
                      value={form.customCountry}
                      onChange={(e) => setForm((f) => ({ ...f, customCountry: e.target.value }))}
                      placeholder="Specify country..."
                      className={"w-full mt-1.5 bg-[#0C0E12] border border-white/10 rounded-md py-2 px-3 text-xs text-[#F0F0F3] focus:border-primary outline-none" + invalidRing(fieldErrors.customCountry)}
                      {...fieldStateProps("customCountry", fieldErrors.customCountry)}
                    />
                  )}
                  <FieldError name="country" message={fieldErrors.country} />
                  <FieldError name="customCountry" message={fieldErrors.customCountry} />
                </div>

                {/* State */}
                <div className="space-y-1.5">
                  <FieldLabel className="font-mono text-xs uppercase tracking-wider text-[#9DA3AE] block">State / Region</FieldLabel>
                  {formStateOptions.length > 1 ? (
                    <>
                      <select
                        value={form.state}
                        onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
                        className="w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 px-3.5 text-sm text-[#F0F0F3] focus:border-primary outline-none transition-all cursor-pointer"
                      >
                        {formStateOptions.map((s) => (
                          <option key={s} value={s} className="bg-[#0F1115]">{s}</option>
                        ))}
                      </select>
                      {form.state === "Others" && (
                        <input
                          type="text"
                          value={form.customState}
                          onChange={(e) => setForm((f) => ({ ...f, customState: e.target.value }))}
                          placeholder="Specify region..."
                          className="w-full mt-1.5 bg-[#0C0E12] border border-white/10 rounded-md py-2 px-3 text-xs text-[#F0F0F3] focus:border-primary outline-none"
                        />
                      )}
                    </>
                  ) : (
                    <input
                      type="text"
                      value={form.state}
                      onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
                      placeholder="e.g. Greater London, Ontario"
                      className="w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 px-3.5 text-sm text-[#F0F0F3] focus:border-primary outline-none transition-all"
                    />
                  )}
                </div>

                {/* City / District */}
                <div className="space-y-1.5">
                  <FieldLabel className="font-mono text-xs uppercase tracking-wider text-[#9DA3AE] block">City / Town</FieldLabel>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                    placeholder="e.g. Chennai, Los Angeles"
                    className="w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 px-3.5 text-sm text-[#F0F0F3] focus:border-primary outline-none transition-all"
                  />
                </div>
              </div>

              {/* Genre */}
              <div className="space-y-2">
                <FieldLabel className="font-mono text-xs uppercase tracking-wider text-[#9DA3AE] block" required>Genre (select one or more)</FieldLabel>
                <div className="flex flex-wrap gap-2">
                  {GENRE_OPTIONS.map((g) => (
                    <button
                      key={g} type="button"
                      onClick={() => toggleGenre(g)}
                      className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                        form.genre.includes(g)
                          ? "bg-primary text-[#08090B] border-primary font-semibold"
                          : "border-white/10 text-[#9DA3AE] hover:border-white/25 bg-white/[0.02]"
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
                <FieldError name="genre" message={fieldErrors.genre} />
              </div>

              {/* Cover Image */}
              <div className="space-y-2">
                <FieldLabel className="font-mono text-xs uppercase tracking-wider text-[#9DA3AE] block">Cover Image</FieldLabel>
                {form.cover_image_url && (
                  <img src={form.cover_image_url} alt="Cover" className="w-full h-36 object-cover rounded-md mb-2 border border-white/10" />
                )}
                <label className="flex items-center gap-2 cursor-pointer px-4 py-2 rounded-md border border-white/10 hover:border-white/25 transition-all text-xs font-semibold text-[#9DA3AE] hover:text-[#F0F0F3] w-fit bg-white/[0.02]">
                  <span className="material-symbols-outlined text-[16px]">{uploadingCover ? "hourglass_empty" : "upload"}</span>
                  {uploadingCover ? "Uploading..." : "Upload Cover"}
                  <input type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} disabled={uploadingCover} />
                </label>
                <FieldError name="cover_image_url" message={fieldErrors.cover_image_url} />
              </div>

              <RequiredLegend className="pt-1" />

              {/* Actions */}
              {form.status === "Funding Live" && stripeReady === false && (
                <div className="mb-2 p-3 rounded-md bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-amber-400 text-sm">info</span>
                    <span>Stripe verification is needed before publishing live. Saving will store as a Draft.</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleConnectStripe}
                    disabled={stripeConnecting}
                    className="shrink-0 text-primary hover:text-gold-hover font-semibold underline cursor-pointer"
                  >
                    Connect Stripe
                  </button>
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button
                  type="submit" disabled={saving}
                  className="flex-1 bg-primary text-[#08090B] font-semibold text-xs py-3 rounded-md hover:bg-gold-hover transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Saving..." : editingId ? "Update Campaign" : form.status === "Funding Live" && stripeReady !== false ? "Publish Campaign" : "Save Campaign"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setForm({ ...EMPTY_FORM });
                    setEditingId(null);
                    setError("");
                  }}
                  className="px-5 py-2.5 rounded-md border border-white/10 text-xs font-semibold text-[#9DA3AE] hover:text-[#F0F0F3] hover:border-white/20 transition-colors cursor-pointer bg-white/[0.02]"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Extend Deadline Modal */}
      {showExtend && extendingCampaign && mounted && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="bg-[#121419] border border-white/[0.08] rounded-2xl w-full max-w-sm p-6 shadow-2xl my-auto relative text-left">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/[0.08]">
              <div>
                <p className="font-mono text-xs uppercase tracking-wider text-primary mb-1">Production Timeline</p>
                <h2 className="text-lg font-bold text-[#F0F0F3]">Extend Deadline</h2>
              </div>
              <button onClick={() => setShowExtend(false)} className="text-[#9DA3AE] hover:text-primary cursor-pointer p-1">
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>
            <p className="text-xs text-[#9DA3AE] mb-4">
              Extending <strong className="text-[#F0F0F3]">{extendingCampaign.title}</strong>.
              Current days left: <strong className="text-primary font-mono">{getDaysLeft(extendingCampaign)}</strong>
            </p>
            <FieldLabel htmlFor="extendDays" className="block text-xs font-mono uppercase tracking-wider text-[#9DA3AE] mb-1.5" required>
              Add how many days?
            </FieldLabel>
            <input
              id="extendDays"
              type="number" min="1" max="365" value={extendDays}
              onChange={(e) => { setExtendDays(e.target.value); setExtendFieldError(""); }}
              className={"w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 px-3.5 text-sm text-[#F0F0F3] focus:border-primary outline-none transition-all" + invalidRing(extendFieldError)}
              {...fieldStateProps("extendDays", extendFieldError)}
            />
            <div className="mb-4">
              <FieldError name="extendDays" message={extendFieldError} />
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleExtend}
                disabled={extendSaving}
                className="flex-1 bg-primary text-[#08090B] font-semibold text-xs py-2.5 rounded-md hover:bg-gold-hover transition-colors disabled:opacity-50 cursor-pointer"
              >
                {extendSaving
                  ? "Saving…"
                  : extendingCampaign.status === "Closed"
                    ? `Reopen for ${extendDays} day${extendDays !== "1" ? "s" : ""}`
                    : `Extend by ${extendDays} day${extendDays !== "1" ? "s" : ""}`}
              </button>
              <button
                onClick={() => setShowExtend(false)}
                className="px-4 py-2.5 border border-white/10 rounded-md text-xs font-semibold text-[#9DA3AE] hover:text-[#F0F0F3] hover:border-white/20 transition-colors cursor-pointer bg-white/[0.02]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}




      {/* Campaign List */}
      {campaigns.length === 0 ? (
        <div className="text-center py-20 border border-white/[0.08] rounded-xl bg-[#0F1115]">
          <span className="material-symbols-outlined text-5xl text-primary/40 mb-3 block">campaign</span>
          <p className="text-base font-semibold text-[#F0F0F3]">No campaigns yet.</p>
          <p className="text-xs text-[#9DA3AE] mt-1 mb-6">Create your first film campaign to start raising production funds.</p>
          <button onClick={openCreate} disabled={atActiveLimit} className="bg-primary text-[#08090B] font-semibold text-xs px-5 py-2.5 rounded-md hover:bg-gold-hover transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
            Create Campaign
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {visibleCampaigns.map((c) => (
            <div key={c.id} className="bg-[#0F1115] border border-white/[0.08] rounded-xl overflow-hidden hover:border-white/20 transition-all group flex flex-col">
              {/* Cover */}
              <div className="h-44 bg-[#08090B] relative overflow-hidden">
                {c.cover_image_url ? (
                  <img src={c.cover_image_url} alt={c.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                ) : (
                  <div className="flex items-center justify-center h-full">
                    <span className="material-symbols-outlined text-4xl text-white/10">movie</span>
                  </div>
                )}
                {/* Type badge */}
                <span className="absolute top-3 left-3 bg-[#08090B]/85 backdrop-blur-sm text-primary text-[10px] font-mono font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md border border-primary/25">
                  {c.project_type}
                </span>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-semibold text-[#F0F0F3] text-sm mb-1.5 line-clamp-1">{c.title}</h3>
                  <p className="text-xs text-[#9DA3AE] line-clamp-2 mb-3 leading-relaxed">{c.description || "No description."}</p>

                  {/* Goal */}
                  <div className="flex items-center justify-between text-xs mb-3 pb-3 border-b border-white/[0.05]">
                    <span className="text-[#6B7280]">Goal (USD)</span>
                    <div className="text-right font-mono">
                      <span className="text-primary font-semibold">{formatCampaignGoal(c.goal_amount, currency).authoritative}</span>
                      {currency !== "USD" && (
                        <span className="block text-[10px] text-[#6B7280]">
                          {formatCampaignGoal(c.goal_amount, currency).displayEstimate}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  {/* Reviewer feedback */}
                  {c.status === "Rejected" && c.review_note && (
                    <div className="mb-3 p-3 rounded-md bg-error/10 border border-error/25">
                      <p className="text-[10px] font-mono font-semibold uppercase tracking-wider text-error mb-1">
                        Changes requested
                      </p>
                      <p className="text-xs text-[#9DA3AE] leading-relaxed">{c.review_note}</p>
                    </div>
                  )}

                  {/* Days left + Status row */}
                  {(() => {
                    const isClosed = c.status === "Closed" || getDaysLeft(c) === 0;
                    const eligibility = eligibilityMap[c.id];
                    const finStatus = getFinancialStatusInfo(c, eligibility);

                    return (
                      <>
                        <div className="flex items-center justify-between text-xs mb-3">
                          <div className="flex items-center gap-2">
                            <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                              isClosed
                                ? "bg-error/10 text-error border border-error/20"
                                : (STATUS_PRESENTATION[c.status ?? ""]?.className ?? "bg-white/5 text-[#9DA3AE]")
                            }`}>
                              {isClosed ? "Closed" : (STATUS_PRESENTATION[c.status ?? ""]?.label ?? c.status)}
                            </span>
                            {(c.genre?.length ?? 0) > 0 && (
                              <span className="text-[10px] text-[#6B7280]">{(c.genre ?? []).slice(0, 2).join(", ")}</span>
                            )}
                          </div>
                          <span className={`font-mono text-xs font-medium ${isClosed ? "text-error" : "text-[#9DA3AE]"}`}>
                            {isClosed ? "Ended" : `${getDaysLeft(c)}d left`}
                          </span>
                        </div>

                        {/* Financial Status Badge on Closed Campaigns */}
                        {isClosed && finStatus.label && (
                          <div className="mb-3 px-3 py-2 rounded-lg bg-[#0C0E12] border border-white/[0.06] flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className={`material-symbols-outlined text-[15px] shrink-0 ${
                                finStatus.label === "Payout completed" ? "text-emerald-400" :
                                finStatus.label === "Payout failed" ? "text-error" :
                                finStatus.label === "Transferred to Stripe" ? "text-sky-400" : "text-amber-400"
                              }`}>
                                {finStatus.icon}
                              </span>
                              <span className="text-[11px] font-medium text-[#F0F0F3] truncate">
                                {finStatus.label}
                              </span>
                            </div>
                            <span className={`text-[9px] font-mono font-semibold uppercase px-2 py-0.5 rounded ${finStatus.badgeClass} shrink-0`}>
                              {finStatus.label === "Payout completed" ? "Payout Paid" : "In Progress"}
                            </span>
                          </div>
                        )}

                        {/* Actions */}
                        {isClosed ? (
                          <div className="grid grid-cols-2 gap-2">
                            <Link
                              href={`/campaigns/${c.id}`}
                              target="_blank"
                              className="py-2 text-center text-xs font-semibold border border-white/10 rounded-md text-[#9DA3AE] hover:border-white/25 hover:text-primary transition-colors flex items-center justify-center gap-1 uppercase tracking-wider"
                            >
                              <span className="material-symbols-outlined text-[15px]">visibility</span>
                              View
                            </Link>
                            <button
                              onClick={() => handleDownloadCreatorInvoice(c.id, c.title)}
                              disabled={downloadingInvoiceId === c.id}
                              className="py-2 text-xs font-semibold uppercase tracking-wider rounded-md bg-primary text-[#08090B] hover:bg-gold-hover transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                              title="Direct PDF Download — Settlement Invoice"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                {downloadingInvoiceId === c.id ? "hourglass_empty" : "download"}
                              </span>
                              {downloadingInvoiceId === c.id ? "PDF..." : "Invoice"}
                            </button>

                            {/* Authoritative Deletion Action */}
                            <div className="col-span-2 mt-1">
                              {eligibility?.eligible ? (
                                <button
                                  onClick={() => handleDelete(c)}
                                  title="Delete this campaign"
                                  className="w-full py-2 text-xs font-semibold uppercase tracking-wider rounded-md border border-error/30 text-error hover:bg-error/10 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <span className="material-symbols-outlined text-[14px]">delete</span>
                                  Delete Campaign
                                </button>
                              ) : (
                                <div className="flex flex-col gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(c)}
                                    title={eligibility?.error || "Deletion currently unavailable"}
                                    className="w-full py-2 text-xs font-semibold uppercase tracking-wider rounded-md border border-white/10 text-[#6B7280] bg-white/[0.02] hover:border-white/20 hover:text-[#9DA3AE] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                                  >
                                    <span className="material-symbols-outlined text-[14px]">lock</span>
                                    Delete Unavailable
                                  </button>
                                  <p className="text-[10px] text-[#6B7280] text-center leading-tight">
                                    {eligibility?.statusNote || (
                                      finStatus.label === "Settlement in progress"
                                        ? "Settlement in progress — deletion will be available after funds are transferred."
                                        : finStatus.label === "Transferred to Stripe"
                                        ? "Transferred to Stripe — deletion will be available after Stripe confirms the payout."
                                        : finStatus.label === "Payout pending"
                                        ? "Payout pending — deletion will be available after Stripe confirms the payout."
                                        : finStatus.label === "Payout failed"
                                        ? "Payout failed — resolve the payout issue in Stripe before deleting this campaign."
                                        : "Payout must be completed before deletion is unlocked"
                                    )}
                                  </p>
                                </div>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div>
                            {c.status !== "Funding Live" && (
                              <button
                                onClick={() => handleGoLive(c)}
                                disabled={activatingId === c.id}
                                className="w-full mb-2.5 py-2 text-xs font-semibold uppercase tracking-wider rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                              >
                                <span className="material-symbols-outlined text-[15px]">rocket_launch</span>
                                {activatingId === c.id ? "Publishing..." : "Publish / Go Live"}
                              </button>
                            )}
                            <div className="grid grid-cols-3 gap-2">
                              <Link
                                href={`/campaigns/${c.id}`}
                                target="_blank"
                                className="py-2 px-1 text-center text-xs font-semibold border border-white/10 rounded-md text-[#9DA3AE] hover:border-white/25 hover:text-primary transition-colors flex items-center justify-center gap-1 uppercase tracking-wider"
                              >
                                <span className="material-symbols-outlined text-[14px]">visibility</span>
                                View
                              </Link>
                              <button
                                onClick={() => openEdit(c)}
                                className="py-2 px-1 text-center text-xs font-semibold border border-white/10 rounded-md text-[#9DA3AE] hover:border-white/25 hover:text-primary transition-colors flex items-center justify-center gap-1 uppercase tracking-wider cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[14px]">edit</span>
                                Edit
                              </button>
                              <button
                                onClick={() => handleClose(c)}
                                disabled={closingId === c.id}
                                title="Close this campaign"
                                className="py-2 px-1 text-center text-xs font-semibold border border-amber-500/30 text-amber-300 hover:bg-amber-500/10 rounded-md transition-colors flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap uppercase tracking-wider"
                              >
                                <span className="material-symbols-outlined text-[14px]">
                                  {closingId === c.id ? "hourglass_empty" : "stop_circle"}
                                </span>
                                {closingId === c.id ? "Closing..." : "Close"}
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}


      {/* DELETE CAMPAIGN VERIFICATION MODAL */}
      {deleteModalCampaign && (
        <DeleteCampaignModal
          campaign={deleteModalCampaign}
          eligibility={eligibilityMap[deleteModalCampaign.id]}
          onClose={() => setDeleteModalCampaign(null)}
          onDeleted={(id) => {
            setCampaigns((prev) => prev.filter((x) => x.id !== id));
            setSuccess("Campaign deleted successfully.");
            setDeleteModalCampaign(null);
          }}
          onCloseCampaign={(c) => {
            setDeleteModalCampaign(null);
            handleClose(c);
          }}
        />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// COMPONENT: DELETE CAMPAIGN MODAL (OTP VERIFIED WITH FINANCIAL CHECKS)
// ─────────────────────────────────────────────────────────────────────────────

interface DeleteCampaignModalProps {
  campaign: Campaign;
  eligibility?: DeletionEligibility;
  onClose: () => void;
  onDeleted: (campaignId: string) => void;
  onCloseCampaign: (campaign: Campaign) => void;
}

function DeleteCampaignModal({
  campaign,
  eligibility,
  onClose,
  onDeleted,
  onCloseCampaign,
}: DeleteCampaignModalProps) {
  const [step, setStep] = useState<1 | 2>(1); // 1: confirm / warning, 2: OTP
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [maskedPhone, setMaskedPhone] = useState("");
  const [cooldown, setCooldown] = useState(0);

  const finStatus = getFinancialStatusInfo(campaign, eligibility);
  const isEligible = eligibility?.eligible ?? false;
  const hasHistory =
    eligibility?.hasFinancialHistory ??
    (Number(campaign.raised_amount) > 0 || Number(campaign.backers_count) > 0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((prev) => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleRequestOtp = async () => {
    setError(null);
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Authentication required.");

      const res = await apiFetch<{ success: boolean; maskedPhone: string }>(
        `/api/creator/campaigns/${campaign.id}/request-delete-otp`,
        {
          method: "POST",
          headers: authHeaders(session.access_token, true),
        }
      );

      setMaskedPhone(res.maskedPhone);
      setStep(2);
      setCooldown(60);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to send verification code.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp || otp.length < 6) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Authentication required.");

      await apiFetch(`/api/creator/campaigns/${campaign.id}/delete`, {
        method: "POST",
        headers: authHeaders(session.access_token, true),
        body: JSON.stringify({ otp: otp.trim() }),
      });

      onDeleted(campaign.id);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete campaign.";
      setError(msg);
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in text-left">
      <div className="bg-[#121419] border border-error/25 rounded-2xl max-w-md w-full p-6 sm:p-8 space-y-5 shadow-2xl relative">
        <button
          onClick={onClose}
          disabled={loading}
          className="absolute top-5 right-5 text-[#9DA3AE] hover:text-[#F0F0F3] transition-colors cursor-pointer p-1"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-error/10 border border-error/25 flex items-center justify-center text-error shrink-0">
            <span className="material-symbols-outlined text-xl">delete_forever</span>
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#F0F0F3]">
              {!isEligible ? "Campaign Deletion Unavailable" : "Delete Campaign"}
            </h2>
            <p className="text-xs text-[#9DA3AE] font-mono truncate max-w-xs">{campaign.title}</p>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-md bg-error/10 border border-error/25 text-error text-xs flex items-center gap-2">
            <span className="material-symbols-outlined text-base">error</span>
            <span>{error}</span>
          </div>
        )}

        {!isEligible ? (
          /* BLOCKED FROM DELETION -> EXPLAIN FINANCIAL STATUS */
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#0F1115] border border-amber-500/25 text-xs text-amber-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-white">Deletion Unavailable</span>
                {finStatus.label && (
                  <span className={`text-[10px] font-mono font-semibold uppercase px-2 py-0.5 rounded ${finStatus.badgeClass}`}>
                    {finStatus.label}
                  </span>
                )}
              </div>
              <p className="leading-relaxed text-[#9DA3AE]">
                {eligibility?.error ||
                  (eligibility?.lifecycleStage === "PAYOUT_PENDING"
                    ? "Funds are currently in transit via Stripe Connect. Deletion remains blocked until Stripe webhook payout.paid confirms that the payout was paid."
                    : eligibility?.lifecycleStage === "TRANSFER_PAID"
                    ? "Funds have reached your Stripe connected account balance. Deletion remains blocked until Stripe confirms that the payout was paid."
                    : eligibility?.lifecycleStage === "TRANSFER_PENDING"
                    ? "Settlement and creator transfer are currently in progress. Deletion will be unlocked once settlement and Stripe payout are completed."
                    : eligibility?.lifecycleStage === "PAYOUT_FAILED"
                    ? "A Stripe payout failed for this campaign and requires resolution in your Stripe dashboard before deletion can be unlocked."
                    : "Campaigns with active or in-transit financial operations cannot be deleted until all settlements and payouts are confirmed.")}
              </p>
              <div className="pt-2 border-t border-white/[0.08] space-y-1 text-white font-mono text-xs">
                <p>• Total Raised: <strong>${(Number(campaign.raised_amount) || 0).toFixed(2)} USD</strong></p>
                <p>• Backers: <strong>{campaign.backers_count || 0}</strong></p>
                <p>• Lifecycle Status: <strong>{eligibility?.lifecycleStage || campaign.status}</strong></p>
                {eligibility?.statusNote && (
                  <p className="text-[#9DA3AE]">• Note: {eligibility.statusNote}</p>
                )}
              </div>
            </div>

            {campaign.status !== "Closed" ? (
              <p className="text-xs text-[#9DA3AE] leading-relaxed">
                If you wish to end fundraising, you can <strong>close the campaign</strong> instead. Closing frees your active campaign slot and starts the settlement process.
              </p>
            ) : (
              <p className="text-xs text-[#9DA3AE] leading-relaxed">
                Once Stripe webhook <span className="text-emerald-400 font-mono">payout.paid</span> confirms that the payout was paid, campaign deletion will automatically become available.
              </p>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-md text-xs font-semibold text-[#9DA3AE] hover:text-[#F0F0F3] bg-white/[0.02] hover:bg-white/[0.05] border border-white/10 transition-colors"
              >
                Close
              </button>
              {campaign.status !== "Closed" && (
                <button
                  type="button"
                  onClick={() => onCloseCampaign(campaign)}
                  className="px-4 py-2 rounded-md text-xs font-semibold bg-amber-500 text-black hover:bg-amber-400 transition-colors cursor-pointer"
                >
                  Close Campaign Instead
                </button>
              )}
            </div>
          </div>
        ) : step === 1 ? (
          /* STEP 1: CONFIRMATION (ELIGIBLE) */
          <div className="space-y-4">
            {hasHistory ? (
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 space-y-2">
                <div className="flex items-center gap-1.5 text-emerald-400 font-semibold text-xs">
                  <span className="material-symbols-outlined text-[16px]">check_circle</span>
                  <span>Payout Completed — Eligible for Deletion</span>
                </div>
                <p className="text-xs text-[#9DA3AE] leading-relaxed">
                  The campaign can now be deleted because Stripe confirmed that the payout was paid (${(Number(campaign.raised_amount) || 0).toFixed(2)} USD).
                </p>
              </div>
            ) : (
              <p className="text-xs text-[#9DA3AE] leading-relaxed">
                Are you sure you want to permanently delete <strong>&quot;{campaign.title}&quot;</strong>? This campaign has received zero contributions; the campaign and associated user-facing data will be permanently deleted.
              </p>
            )}

            {hasHistory && (
              <div className="p-3 rounded-lg bg-[#0F1115] border border-white/[0.08] text-xs text-[#9DA3AE] space-y-1.5 leading-relaxed">
                <p className="font-medium text-[#F0F0F3]">Financial Records Preserved</p>
                <p>
                  Financial transaction and settlement records will be retained for financial audit purposes. Deleting will remove this campaign from your creator workspace and public directories.
                </p>
              </div>
            )}

            <p className="text-xs text-amber-300 bg-amber-500/10 p-3 rounded-md border border-amber-500/20">
              For security, a verification code will be sent to your registered phone number.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="px-4 py-2 rounded-md text-xs font-semibold text-[#9DA3AE] hover:text-[#F0F0F3] bg-white/[0.02] hover:bg-white/[0.05] border border-white/10 transition-colors"
              >
                Keep Campaign
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleRequestOtp}
                className="px-4 py-2 rounded-md text-xs font-semibold uppercase tracking-wider bg-error hover:bg-error/90 text-white transition-colors cursor-pointer"
              >
                {loading ? "Sending Code..." : "Send Verification Code"}
              </button>
            </div>
          </div>
        ) : (
          /* STEP 2: OTP VERIFICATION */
          <form onSubmit={handleConfirmDelete} className="space-y-4">
            <p className="text-xs text-[#9DA3AE] leading-relaxed">
              We sent a verification code to your registered phone number ending in{" "}
              <strong className="text-white font-mono">{maskedPhone.slice(-4) || "your registered number"}</strong>.
            </p>

            <div>
              <label htmlFor="camp-del-otp" className="block text-xs font-mono uppercase tracking-wider text-[#9DA3AE] mb-1.5">
                Verification Code <span className="text-error">*</span>
              </label>
              <input
                id="camp-del-otp"
                type="text"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="6-digit code"
                autoFocus
                className="w-full bg-[#0C0E12] border border-error/30 focus:border-error rounded-md px-4 py-2.5 text-center text-lg font-mono tracking-widest text-[#F0F0F3] outline-none transition-colors"
              />
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                disabled={cooldown > 0 || loading}
                onClick={handleRequestOtp}
                className="text-primary hover:underline disabled:text-[#6B7280] disabled:no-underline cursor-pointer"
              >
                {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
              </button>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="px-4 py-2 rounded-md text-xs font-semibold text-[#9DA3AE] hover:text-[#F0F0F3] bg-white/[0.02] hover:bg-white/[0.05] border border-white/10 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || otp.length < 6}
                className="px-4 py-2 rounded-md text-xs font-semibold uppercase tracking-wider bg-error hover:bg-error/90 text-white disabled:opacity-40 transition-colors cursor-pointer"
              >
                {loading ? "Deleting..." : "Delete Campaign Permanently"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}



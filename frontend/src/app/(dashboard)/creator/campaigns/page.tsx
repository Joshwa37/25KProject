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

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000";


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
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [uploadingCover, setUploadingCover] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Extend / Close state
  const [showExtend, setShowExtend] = useState(false);
  const [extendingCampaign, setExtendingCampaign] = useState<Campaign | null>(null);
  const [extendDays, setExtendDays] = useState("30");
  const [extendSaving, setExtendSaving] = useState(false);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [activatingId, setActivatingId] = useState<string | null>(null);

  // ── Payout / Withdrawal Request ──
  const [requestingPayoutCampaign, setRequestingPayoutCampaign] = useState<Campaign | null>(null);
  const [payoutRequestLoading, setPayoutRequestLoading] = useState(false);

  // ── Payout Details Gate ─────────────────────────────────────────────────
  // Shown only ONCE — before the actor’s first campaign. Saved to actor_payout_details.
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [payoutForm, setPayoutForm] = useState({
    account_holder_name: "",
    account_number: "",
    sort_code: "",
    bank_name: "",
  });
  const [payoutSaving, setPayoutSaving] = useState(false);
  const [payoutError, setPayoutError] = useState("");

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
        .select("*")
        .eq("creator_id", userId)
        .order("created_at", { ascending: false });
      if (err) throw err;
      setCampaigns(data || []);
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

  const openCreate = async () => {
    if (!user) return;
    // ── Payout gate: check if actor already has bank details ──
    const { data: payoutDetails } = await supabase
      .from("actor_payout_details")
      .select("id")
      .eq("profile_id", user.id)
      .maybeSingle();

    if (!payoutDetails) {
      // No payout details yet — show the modal before creating campaign
      setPayoutForm({ account_holder_name: "", account_number: "", sort_code: "", bank_name: "" });
      setPayoutError("");
      setShowPayoutModal(true);
    } else {
      // Already has payout details — skip modal, open campaign form
      setForm({ ...EMPTY_FORM });
      setEditingId(null);
      setError("");
      setSuccess("");
      setShowForm(true);
    }
  };

  // Called when actor submits payout details in the modal
  const handlePayoutSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setPayoutSaving(true);
    setPayoutError("");

    // UK bank details. Sort code is six digits, usually written XX-XX-XX;
    // strip the punctuation and validate the digits. Account number is eight
    // digits. The same rules are enforced by a CHECK constraint in migration
    // 0007, so a mistake here cannot store details that fail at payout time.
    const sortCode = payoutForm.sort_code.replace(/[\s-]/g, "");
    if (!/^[0-9]{6}$/.test(sortCode)) {
      setPayoutError("Sort code must be 6 digits, for example 12-34-56.");
      setPayoutSaving(false);
      return;
    }
    const accountNumber = payoutForm.account_number.replace(/\s/g, "");
    if (!/^[0-9]{8}$/.test(accountNumber)) {
      setPayoutError("Account number must be 8 digits.");
      setPayoutSaving(false);
      return;
    }
    if (!payoutForm.account_holder_name.trim()) {
      setPayoutError("Account holder name is required.");
      setPayoutSaving(false);
      return;
    }

    try {
      const { error: insertErr } = await supabase
        .from("actor_payout_details")
        .insert({
          profile_id:           user.id,
          country_code:         "GB",
          account_holder_name:  payoutForm.account_holder_name.trim(),
          account_number:       accountNumber,
          sort_code:            sortCode,
          bank_name:            payoutForm.bank_name.trim(),
        });

      if (insertErr) throw insertErr;

      // Saved! Close modal and open campaign form
      setShowPayoutModal(false);
      setForm({ ...EMPTY_FORM });
      setEditingId(null);
      setError("");
      setSuccess("");
      setShowForm(true);
    } catch (err) {
      setPayoutError(errorMessage(err, "Failed to save payout details."));
    } finally {
      setPayoutSaving(false);
    }
  };

  const openEdit = (c: Campaign) => {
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        throw new Error("Your session has expired. Please log in again.");
      }
      const currentUser = session.user;

      const numGoal = parseFloat(form.goal_amount);
      const safeGoal = isNaN(numGoal) || numGoal < 0 ? 0 : numGoal;

      const numDays = parseInt(form.days_left);
      const safeDays = isNaN(numDays) || numDays < 1 ? 30 : numDays;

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
        currency: "USD",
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
        setSuccess("Campaign updated successfully!");
      } else {
        // Ownership is set once, at creation.
        const { error: err } = await supabase
          .from("campaigns")
          .insert({ ...payload, creator_id: currentUser.id });
        if (err) throw err;
        setSuccess("Campaign created! It's now live on the Campaigns page.");
      }

      setShowForm(false);
      setEditingId(null);
      fetchCampaigns(currentUser.id);
    } catch (err) {
      console.error("Campaign save error:", err);
      setError(errorMessage(err, "Failed to save campaign. Please check inputs."));
    } finally {
      setSaving(false);
    }
  };


  const handleDelete = async (id: string) => {
    if (!user) return;
    if (!confirm("Delete this campaign? This cannot be undone.")) return;
    setDeletingId(id);
    try {
      const targetCampaign = campaigns.find((c) => c.id === id);

      // Clean up cover image from storage bucket if present
      if (targetCampaign?.cover_image_url) {
        try {
          const marker = "/public/actor-photos/";
          const idx = targetCampaign.cover_image_url.indexOf(marker);
          if (idx !== -1) {
            const filePath = decodeURIComponent(targetCampaign.cover_image_url.substring(idx + marker.length));
            await supabase.storage.from("actor-photos").remove([filePath]);
          }
        } catch (storageErr) {
          console.warn("Could not remove campaign cover file:", storageErr);
        }
      }

      const { error: err } = await supabase
        .from("campaigns")
        .delete()
        .eq("id", id)
        .eq("creator_id", user.id);

      if (err) throw err;
      setCampaigns((c) => c.filter((x) => x.id !== id));
      setSuccess("Campaign deleted successfully from database.");
    } catch (err) {
      setError("Failed to delete campaign: " + errorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };


  const openExtend = (c: Campaign) => {
    setExtendingCampaign(c);
    setExtendDays("30");
    setShowExtend(true);
  };

  const handleExtend = async () => {
    if (!extendingCampaign || !user) return;
    const days = parseInt(extendDays) || 0;
    if (days < 1) return;
    setExtendSaving(true);
    try {
      // Compute new deadline: if campaign has existing deadline use that, else now()
      const base = extendingCampaign.deadline
        ? new Date(extendingCampaign.deadline)
        : new Date();
      // If deadline is in the past, extend from now
      const fromDate = base < new Date() ? new Date() : base;
      fromDate.setDate(fromDate.getDate() + days);
      const { error: err } = await supabase
        .from("campaigns")
        .update({ deadline: fromDate.toISOString(), status: extendingCampaign.status === "Closed" ? "Funding Live" : extendingCampaign.status })
        .eq("id", extendingCampaign.id)
        .eq("creator_id", user.id);
      if (err) throw err;
      setSuccess(`Deadline extended by ${days} day${days !== 1 ? "s" : ""}.`);
      setShowExtend(false);
      fetchCampaigns(user.id);
    } catch (err) {
      setError("Failed to extend: " + errorMessage(err));
    } finally {
      setShowExtend(false);
      setExtendSaving(false);
    }
  };

  const handleRequestPayout = async (campaign: Campaign) => {
    setPayoutRequestLoading(true);
    setError("");
    setSuccess("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error("Your session has expired. Please log in again.");
      }
      const res = await fetch(`${BACKEND_URL}/api/creator/campaigns/${campaign.id}/request-payout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.missingBankDetails) {
          setRequestingPayoutCampaign(null);
          setShowPayoutModal(true);
          return;
        }
        throw new Error(data.error || "Failed to submit payout request.");
      }
      setSuccess("Payout request submitted successfully! Admin will verify and disburse the net funds to your bank.");
      setRequestingPayoutCampaign(null);
      if (user) fetchCampaigns(user.id);
    } catch (err) {
      setError(errorMessage(err, "Failed to submit payout request."));
    } finally {
      setPayoutRequestLoading(false);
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
    if (!confirm(`Close "${c.title}"? Donors will no longer be able to back this campaign.`)) return;
    setClosingId(c.id);
    try {
      const { error: err } = await supabase
        .from("campaigns")
        .update({ status: "Closed", deadline: new Date().toISOString() })
        .eq("id", c.id)
        .eq("creator_id", user.id);
      if (err) throw err;
      setSuccess("Campaign closed.");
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
      const { error: err } = await supabase
        .from("campaigns")
        .update({ status: "Funding Live" })
        .eq("id", c.id)
        .eq("creator_id", user.id);
      if (err) throw err;
      setSuccess(`"${c.title}" is now Funding Live!`);
      fetchCampaigns(user.id);
    } catch (err) {
      setError("Failed to set live: " + errorMessage(err));
    } finally {
      setActivatingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <span className="material-symbols-outlined text-primary text-4xl animate-spin">progress_activity</span>
      </div>
    );
  }

  return (
    <div className="pt-8 pb-24 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 border-b border-white/5 pb-6">
        <div>
          <p className="font-label-caps text-label-caps text-primary mb-1 uppercase tracking-widest text-xs">Creator Hub</p>
          <h1 className="font-headline-md text-headline-md text-on-surface font-bold">My Campaigns</h1>
          <p className="text-sm text-on-surface-variant/70 mt-1">Create and manage your funding campaigns. They appear on the public Campaigns page.</p>
        </div>
        <button
          onClick={openCreate}
          className="bg-primary text-[#0F1115] font-bold font-button-text text-button-text px-6 py-3 rounded-lg hover:brightness-110 transition-all flex items-center gap-2 shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          New Campaign
        </button>
      </div>

      {/* Feedback */}
      {error && (
        <div className="mb-4 p-4 bg-error/10 border border-error/30 text-error text-sm rounded-lg flex items-center gap-2">
          <span className="material-symbols-outlined text-base">error</span>{error}
        </div>
      )}
      {success && (
        <div className="mb-4 p-4 bg-primary/10 border border-primary/30 text-primary text-sm rounded-lg flex items-center gap-2">
          <span className="material-symbols-outlined text-base">check_circle</span>{success}
        </div>
      )}

      {/* Campaign Form Modal */}
      {showForm && mounted && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto">
          <div className="bg-[#14171F] border border-white/10 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 md:p-8 shadow-2xl my-auto relative text-left">

            <div className="flex items-center justify-between mb-6">
              <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold">
                {editingId ? "Edit Campaign" : "Create New Campaign"}
              </h2>
              <button
                onClick={() => {
                  setShowForm(false);
                  setForm({ ...EMPTY_FORM });
                  setEditingId(null);
                  setError("");
                }}
                className="text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Title */}
              <div className="space-y-1.5">
                <label className="font-label-caps text-label-caps text-on-surface-variant block text-xs">Campaign Title *</label>
                <input
                  type="text" required value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="e.g. Neon Horizon — A Sci-Fi Short"
                  className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
                />
              </div>

              {/* Project Type */}
              <div className="space-y-1.5">
                <label className="font-label-caps text-label-caps text-on-surface-variant block text-xs">Project Type *</label>
                <select
                  required value={form.project_type}
                  onChange={(e) => setForm((f) => ({ ...f, project_type: e.target.value }))}
                  className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-sm text-on-surface focus:border-primary outline-none transition-all cursor-pointer"
                >
                  {PROJECT_TYPES.map((t) => (
                    <option key={t} value={t} className="bg-[#15171c]">{t}</option>
                  ))}
                </select>
              </div>

              {/* Short Description */}
              <div className="space-y-1.5">
                <label className="font-label-caps text-label-caps text-on-surface-variant block text-xs">Short Description</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="A brief summary shown on the campaign card..."
                  rows={2}
                  className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-sm text-on-surface focus:border-primary outline-none transition-all resize-none"
                />
              </div>

              {/* Long Description */}
              <div className="space-y-1.5">
                <label className="font-label-caps text-label-caps text-on-surface-variant block text-xs">Full Description</label>
                <textarea
                  value={form.long_description}
                  onChange={(e) => setForm((f) => ({ ...f, long_description: e.target.value }))}
                  placeholder="Tell the full story of your project — vision, cast, production plan..."
                  rows={5}
                  className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-sm text-on-surface focus:border-primary outline-none transition-all resize-y"
                />
              </div>

              {/* Goal Amount + Status + Duration */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="font-label-caps text-label-caps text-on-surface-variant block text-xs">
                    Funding Goal (USD $) *
                  </label>
                  <input
                    type="number" min="1" required value={form.goal_amount}
                    onChange={(e) => setForm((f) => ({ ...f, goal_amount: e.target.value }))}
                    placeholder="e.g. 40000"
                    className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-sm text-on-surface focus:border-primary outline-none transition-all font-mono"
                  />
                  {form.goal_amount && !isNaN(parseFloat(form.goal_amount)) && currency !== "USD" && (
                    <p className="text-[11px] text-primary/80 font-label-caps">
                      ≈ {formatMoney(parseFloat(form.goal_amount), 0, currency)} (approx. display estimate)
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label className="font-label-caps text-label-caps text-on-surface-variant block text-xs">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                    className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-sm text-on-surface focus:border-primary outline-none transition-all cursor-pointer"
                  >
                    {CREATOR_STATUS_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value} className="bg-[#15171c]">{s.label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="font-label-caps text-label-caps text-on-surface-variant block text-xs">Duration (Days) *</label>
                  <input
                    type="number" min="1" max="365" required value={form.days_left}
                    onChange={(e) => setForm((f) => ({ ...f, days_left: e.target.value }))}
                    placeholder="e.g. 30"
                    className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-sm text-on-surface focus:border-primary outline-none transition-all"
                  />
                </div>
              </div>

              {/* Country + State + City Location Controls */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Country */}
                <div className="space-y-1.5">
                  <label className="font-label-caps text-label-caps text-on-surface-variant block text-xs">Country *</label>
                  <select
                    value={form.country}
                    onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))}
                    className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-3 text-sm text-on-surface focus:border-primary outline-none transition-all cursor-pointer"
                  >
                    {COUNTRIES_LIST.map((c) => (
                      <option key={c} value={c} className="bg-[#15171c]">{c}</option>
                    ))}
                  </select>
                  {form.country === "Others" && (
                    <input
                      type="text"
                      value={form.customCountry}
                      onChange={(e) => setForm((f) => ({ ...f, customCountry: e.target.value }))}
                      placeholder="Specify country..."
                      className="w-full mt-1 bg-surface border border-white/10 rounded-lg py-2 px-3 text-xs text-on-surface focus:border-primary outline-none"
                    />
                  )}
                </div>

                {/* State */}
                <div className="space-y-1.5">
                  <label className="font-label-caps text-label-caps text-on-surface-variant block text-xs">State / Region</label>
                  {/* Countries with a known region list get a dropdown; anywhere
                      else falls back to free text. Driven by the shared
                      country -> region map so no country is special-cased. */}
                  {formStateOptions.length > 1 ? (
                    <>
                      <select
                        value={form.state}
                        onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
                        className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-3 text-sm text-on-surface focus:border-primary outline-none transition-all cursor-pointer"
                      >
                        {formStateOptions.map((s) => (
                          <option key={s} value={s} className="bg-[#15171c]">{s}</option>
                        ))}
                      </select>
                      {form.state === "Others" && (
                        <input
                          type="text"
                          value={form.customState}
                          onChange={(e) => setForm((f) => ({ ...f, customState: e.target.value }))}
                          placeholder="Specify region..."
                          className="w-full mt-1 bg-surface border border-white/10 rounded-lg py-2 px-3 text-xs text-on-surface focus:border-primary outline-none"
                        />
                      )}
                    </>
                  ) : (
                    <input
                      type="text"
                      value={form.state}
                      onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
                      placeholder="e.g. Greater London, Ontario"
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-3 text-sm text-on-surface focus:border-primary outline-none transition-all"
                    />
                  )}
                </div>

                {/* City / District */}
                <div className="space-y-1.5">
                  <label className="font-label-caps text-label-caps text-on-surface-variant block text-xs">City / Town</label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                    placeholder="e.g. Chennai, Los Angeles"
                    className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-3 text-sm text-on-surface focus:border-primary outline-none transition-all"
                  />
                </div>
              </div>

              {/* Genre */}
              <div className="space-y-2">
                <label className="font-label-caps text-label-caps text-on-surface-variant block text-xs">Genre (select multiple)</label>
                <div className="flex flex-wrap gap-2">
                  {GENRE_OPTIONS.map((g) => (
                    <button
                      key={g} type="button"
                      onClick={() => toggleGenre(g)}
                      className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${
                        form.genre.includes(g)
                          ? "bg-primary text-[#0F1115] border-primary"
                          : "border-white/10 text-on-surface-variant hover:border-primary/40"
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              {/* Cover Image */}
              <div className="space-y-2">
                <label className="font-label-caps text-label-caps text-on-surface-variant block text-xs">Cover Image</label>
                {form.cover_image_url && (
                  <img src={form.cover_image_url} alt="Cover" className="w-full h-32 object-cover rounded-lg mb-2 border border-white/10" />
                )}
                <label className="flex items-center gap-2 cursor-pointer px-4 py-2.5 rounded-lg border border-white/10 hover:border-primary/40 transition-all text-sm text-on-surface-variant hover:text-on-surface w-fit">
                  <span className="material-symbols-outlined text-[18px]">{uploadingCover ? "hourglass_empty" : "upload"}</span>
                  {uploadingCover ? "Uploading..." : "Upload Cover"}
                  <input type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} disabled={uploadingCover} />
                </label>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  type="submit" disabled={saving}
                  className="flex-1 bg-primary text-[#0F1115] font-bold py-3 rounded-lg hover:brightness-110 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Saving..." : editingId ? "Update Campaign" : "Publish Campaign"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setForm({ ...EMPTY_FORM });
                    setEditingId(null);
                    setError("");
                  }}
                  className="px-5 py-3 rounded-lg border border-white/10 text-on-surface-variant hover:text-on-surface hover:border-white/20 transition-all cursor-pointer"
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
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
          <div className="bg-[#14171F] border border-white/10 rounded-2xl w-full max-w-sm p-6 shadow-2xl my-auto relative text-left">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-headline-sm text-on-surface font-bold">Extend Deadline</h2>
              <button onClick={() => setShowExtend(false)} className="text-on-surface-variant hover:text-primary cursor-pointer">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <p className="text-sm text-on-surface-variant mb-4">
              Extending <strong className="text-on-surface">{extendingCampaign.title}</strong>.
              Current days left: <strong className="text-primary">{getDaysLeft(extendingCampaign)}</strong>
            </p>
            <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-1.5">
              Add how many days?
            </label>
            <input
              type="number" min="1" max="365" value={extendDays}
              onChange={(e) => setExtendDays(e.target.value)}
              className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-sm text-on-surface focus:border-primary outline-none transition-all mb-4"
            />
            <div className="flex gap-3">
              <button
                onClick={handleExtend}
                disabled={extendSaving}
                className="flex-1 bg-primary text-[#0F1115] font-bold py-2.5 rounded-lg hover:brightness-110 transition-all disabled:opacity-50 cursor-pointer"
              >
                {extendSaving ? "Saving..." : `Extend by ${extendDays} day${extendDays !== "1" ? "s" : ""}`}
              </button>
              <button
                onClick={() => setShowExtend(false)}
                className="px-4 py-2.5 border border-white/10 rounded-lg text-on-surface-variant hover:border-white/20 transition-all cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Request Payout Modal */}
      {requestingPayoutCampaign && mounted && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
          <div className="bg-[#14171F] border border-primary/30 rounded-2xl w-full max-w-md p-6 shadow-2xl my-auto relative text-left animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-xl">account_balance_wallet</span>
                <h2 className="font-headline-sm text-on-surface font-bold">Request Campaign Payout</h2>
              </div>
              <button onClick={() => setRequestingPayoutCampaign(null)} className="text-on-surface-variant hover:text-primary cursor-pointer">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <p className="text-xs text-on-surface-variant mb-4">
              Withdraw accumulated funding for <strong className="text-on-surface">{requestingPayoutCampaign.title}</strong>.
            </p>

            <div className="bg-surface-container/60 border border-white/5 rounded-xl p-4 mb-3 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Gross Funds Raised (USD):</span>
                <span className="font-bold text-white font-mono">${Number(requestingPayoutCampaign.raised_amount || 0).toLocaleString()} USD</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-on-surface-variant flex items-center gap-1">
                  Arishu Platform Commission
                  <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded font-bold">1%</span>
                </span>
                <span className="text-error font-bold font-mono">− ${((Number(requestingPayoutCampaign.raised_amount) || 0) * 0.01).toFixed(2)} USD</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-on-surface-variant flex items-center gap-1">
                  Stripe Processing Fees
                  <span className="text-[10px] bg-white/10 text-on-surface-variant px-1.5 py-0.5 rounded font-mono">Separate ledger</span>
                </span>
                <span className="text-on-surface-variant font-mono text-[11px]">Calculated upon disbursement</span>
              </div>
              <div className="flex justify-between pt-2.5 border-t border-white/10 font-bold">
                <span className="text-primary">Creator Gross Payable:</span>
                <span className="text-primary text-base font-mono">${((Number(requestingPayoutCampaign.raised_amount) || 0) * 0.99).toFixed(2)} USD</span>
              </div>
              {currency !== "USD" && (
                <div className="text-[11px] text-right text-on-surface-variant/70 pt-1 border-t border-white/5">
                  Display estimate: <span className="text-on-surface font-medium">≈ {formatMoney(Math.round((Number(requestingPayoutCampaign.raised_amount) || 0) * 0.99), 0, currency)}</span>
                </div>
              )}
            </div>

            <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3 mb-4 text-[10px] text-on-surface-variant/70 space-y-1">
              <div className="font-mono uppercase font-bold text-white/60">Disbursement & Platform Fee Policy:</div>
              <p className="text-[10px] text-on-surface-variant/70">
                Campaign accounting is maintained in USD. Arishu platform fee (1%) is deducted from total accumulated funds upon payout request. Actual bank disbursement will settle to your local currency.
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => handleRequestPayout(requestingPayoutCampaign)}
                disabled={payoutRequestLoading}
                className="flex-1 bg-primary text-[#0F1115] font-bold py-2.5 rounded-lg hover:brightness-110 transition-all disabled:opacity-50 cursor-pointer text-xs uppercase tracking-wider"
              >
                {payoutRequestLoading ? "Submitting..." : "Confirm & Request Payout"}
              </button>
              <button
                onClick={() => setRequestingPayoutCampaign(null)}
                className="px-4 py-2.5 border border-white/10 rounded-lg text-on-surface-variant hover:border-white/20 transition-all cursor-pointer text-xs"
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
        <div className="text-center py-24 border border-white/5 rounded-2xl bg-surface-container/20">
          <span className="material-symbols-outlined text-6xl text-on-surface-variant/30 mb-4 block">campaign</span>
          <p className="text-on-surface-variant font-body-lg">No campaigns yet.</p>
          <p className="text-sm text-on-surface-variant/60 mt-1 mb-6">Create your first campaign to start raising funds.</p>
          <button onClick={openCreate} className="bg-primary text-[#0F1115] font-bold px-6 py-3 rounded-lg hover:brightness-110 transition-all">
            Create Campaign
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {campaigns.map((c) => (
            <div key={c.id} className="bg-surface-container/40 border border-white/10 rounded-xl overflow-hidden hover:border-white/20 transition-all group">
              {/* Cover */}
              <div className="h-40 bg-surface-container-low relative overflow-hidden">
                {c.cover_image_url ? (
                  <img src={c.cover_image_url} alt={c.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                ) : (
                  <div className="flex items-center justify-center h-full">
                    <span className="material-symbols-outlined text-4xl text-on-surface-variant/20">movie</span>
                  </div>
                )}
                {/* Type badge */}
                <span className="absolute top-3 left-3 bg-black/60 backdrop-blur-sm text-primary text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full border border-primary/30">
                  {c.project_type}
                </span>
              </div>

              <div className="p-4">
                <h3 className="font-semibold text-on-surface text-sm mb-1 line-clamp-1">{c.title}</h3>
                <p className="text-xs text-on-surface-variant/70 line-clamp-2 mb-3">{c.description || "No description."}</p>

                {/* Goal */}
                <div className="flex items-center justify-between text-xs mb-3">
                  <span className="text-on-surface-variant">Goal (USD)</span>
                  <div className="text-right">
                    <span className="text-primary font-bold">{formatCampaignGoal(c.goal_amount, currency).authoritative}</span>
                    {currency !== "USD" && (
                      <span className="block text-[10px] text-on-surface-variant/70">
                        {formatCampaignGoal(c.goal_amount, currency).displayEstimate}
                      </span>
                    )}
                  </div>
                </div>

                {/* Reviewer feedback — the creator needs to see why a campaign
                    was declined, otherwise a rejection is a dead end. */}
                {c.status === "Rejected" && c.review_note && (
                  <div className="mb-3 p-3 rounded-lg bg-error/10 border border-error/25">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-error mb-1">
                      Changes requested
                    </p>
                    <p className="text-xs text-on-surface-variant leading-relaxed">{c.review_note}</p>
                  </div>
                )}

                {/* Days left + Status row */}
                <div className="flex items-center justify-between text-xs mb-3">
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                      STATUS_PRESENTATION[c.status ?? ""]?.className ?? "bg-white/5 text-on-surface-variant"
                    }`}>
                      {STATUS_PRESENTATION[c.status ?? ""]?.label ?? c.status}
                    </span>
                    {(c.genre?.length ?? 0) > 0 && (
                      <span className="text-[10px] text-on-surface-variant/60">{(c.genre ?? []).slice(0, 2).join(", ")}</span>
                    )}
                  </div>
                  <span className={`font-bold text-xs ${getDaysLeft(c) === 0 ? "text-error" : "text-on-surface-variant"}`}>
                    {getDaysLeft(c) === 0 ? "Ended" : `${getDaysLeft(c)}d left`}
                  </span>
                </div>

                {/* Actions */}
                {(c.raised_amount ?? 0) > 0 && (
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    <button
                      onClick={() => setRequestingPayoutCampaign(c)}
                      className="py-2 text-xs font-bold uppercase tracking-wider rounded-lg bg-primary/15 border border-primary/40 text-primary hover:bg-primary/25 transition-all flex items-center justify-center gap-1 cursor-pointer shadow-sm"
                    >
                      <span className="material-symbols-outlined text-[15px]">account_balance_wallet</span>
                      Payout
                    </button>
                    <button
                      onClick={() => handleDownloadCreatorInvoice(c.id, c.title)}
                      disabled={downloadingInvoiceId === c.id}
                      className="py-2 text-xs font-bold uppercase tracking-wider rounded-lg bg-white/5 border border-white/10 text-white/90 hover:text-primary hover:border-primary/40 transition-all flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                      title="Direct PDF Download — Payout Settlement & Tax Invoice"
                    >
                      <span className="material-symbols-outlined text-[15px]">
                        {downloadingInvoiceId === c.id ? "hourglass_empty" : "download"}
                      </span>
                      {downloadingInvoiceId === c.id ? "PDF..." : "Invoice"}
                    </button>
                  </div>
                )}
                {c.status !== "Funding Live" && c.status !== "Closed" && (
                  <button
                    onClick={() => handleGoLive(c)}
                    disabled={activatingId === c.id}
                    className="w-full mb-2.5 py-2 text-xs font-bold uppercase tracking-wider rounded-lg bg-green-500/10 border border-green-500/40 text-green-400 hover:bg-green-500/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[15px]">rocket_launch</span>
                    {activatingId === c.id ? "Activating..." : "Make Funding Live"}
                  </button>
                )}
                <div className="flex gap-2 flex-wrap">
                  <Link
                    href={`/campaigns/${c.id}`}
                    target="_blank"
                    className="flex-1 text-center py-2 text-xs border border-white/10 rounded-lg text-on-surface-variant hover:border-primary/40 hover:text-primary transition-all"
                  >
                    View
                  </Link>
                  <button
                    onClick={() => openEdit(c)}
                    className="flex-1 py-2 text-xs border border-white/10 rounded-lg text-on-surface-variant hover:border-primary/40 hover:text-primary transition-all"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => openExtend(c)}
                    title="Extend deadline"
                    className="px-2.5 py-2 text-xs border border-white/10 rounded-lg text-on-surface-variant hover:border-primary/40 hover:text-primary transition-all"
                  >
                    <span className="material-symbols-outlined text-[15px]">schedule</span>
                  </button>
                  {c.status !== "Closed" && (
                    <button
                      onClick={() => handleClose(c)}
                      disabled={closingId === c.id}
                      title="Close campaign"
                      className="px-2.5 py-2 text-xs border border-white/10 rounded-lg text-on-surface-variant hover:border-orange-400/40 hover:text-orange-400 transition-all"
                    >
                      <span className="material-symbols-outlined text-[15px]">{closingId === c.id ? "hourglass_empty" : "stop_circle"}</span>
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(c.id)}
                    disabled={deletingId === c.id}
                    title="Delete"
                    className="px-2.5 py-2 text-xs border border-white/10 rounded-lg text-on-surface-variant hover:border-error/40 hover:text-error transition-all"
                  >
                    <span className="material-symbols-outlined text-[15px]">{deletingId === c.id ? "hourglass_empty" : "delete"}</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          PAYOUT DETAILS MODAL
          Shown before the first campaign is created.
          After save, actor_payout_details is populated once.
      ══════════════════════════════════════════════════════════════ */}
      {showPayoutModal && mounted && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto">
          <div className="bg-[#14171F] border border-white/10 rounded-2xl w-full max-w-md p-6 sm:p-8 shadow-2xl my-auto relative text-left">
            {/* Header */}
            <div className="flex items-start gap-3 mb-6">
              <span className="material-symbols-outlined text-primary text-3xl mt-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>account_balance</span>
              <div>
                <h2 className="font-bold text-on-surface text-lg">Payout Details Required</h2>
                <p className="text-sm text-on-surface-variant mt-1">
                  Before publishing your first campaign, please add your bank account details. These are stored securely and reused for all your future campaigns.
                </p>
              </div>
            </div>

            <form onSubmit={handlePayoutSave} className="space-y-4">
              {/* Account Holder Name */}
              <div>
                <label className="block text-[10px] uppercase tracking-widest text-on-surface-variant mb-1.5">Account Holder Name *</label>
                <input
                  type="text"
                  required
                  value={payoutForm.account_holder_name}
                  onChange={(e) => setPayoutForm((f) => ({ ...f, account_holder_name: e.target.value }))}
                  placeholder="Full name as on bank account"
                  className="w-full bg-surface border border-white/10 focus:border-primary rounded-lg py-2.5 px-3 text-sm text-on-surface outline-none transition-all"
                />
              </div>

              {/* Account Number */}
              <div>
                <label className="block text-[10px] uppercase tracking-widest text-on-surface-variant mb-1.5">Bank Account Number *</label>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  maxLength={8}
                  value={payoutForm.account_number}
                  onChange={(e) => setPayoutForm((f) => ({ ...f, account_number: e.target.value.replace(/\D/g, "").slice(0, 8) }))}
                  placeholder="8 digits"
                  className="w-full bg-surface border border-white/10 focus:border-primary rounded-lg py-2.5 px-3 text-sm text-on-surface outline-none transition-all font-mono tracking-widest"
                />
              </div>

              {/* Sort Code */}
              <div>
                <label className="block text-[10px] uppercase tracking-widest text-on-surface-variant mb-1.5">Sort Code *</label>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  maxLength={8}
                  value={payoutForm.sort_code}
                  onChange={(e) => {
                    // Accept typing with or without dashes; display as XX-XX-XX.
                    const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
                    const pretty = digits.replace(/(\d{2})(?=\d)/g, "$1-");
                    setPayoutForm((f) => ({ ...f, sort_code: pretty }));
                  }}
                  placeholder="12-34-56"
                  className="w-full bg-surface border border-white/10 focus:border-primary rounded-lg py-2.5 px-3 text-sm text-on-surface outline-none transition-all font-mono tracking-widest"
                />
              </div>

              {/* Bank Name */}
              <div>
                <label className="block text-[10px] uppercase tracking-widest text-on-surface-variant mb-1.5">Bank Name *</label>
                <input
                  type="text"
                  required
                  value={payoutForm.bank_name}
                  onChange={(e) => setPayoutForm((f) => ({ ...f, bank_name: e.target.value }))}
                  placeholder="e.g. Barclays, HSBC, Monzo"
                  className="w-full bg-surface border border-white/10 focus:border-primary rounded-lg py-2.5 px-3 text-sm text-on-surface outline-none transition-all"
                />
              </div>

              {payoutError && (
                <div className="p-3 bg-error/10 border border-error/30 text-error text-xs rounded-lg flex items-center gap-2">
                  <span className="material-symbols-outlined text-sm">error</span>{payoutError}
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPayoutModal(false)}
                  className="flex-1 py-2.5 border border-white/10 rounded-lg text-on-surface-variant hover:bg-surface-container text-sm transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={payoutSaving}
                  className="flex-1 py-2.5 bg-primary text-[#0F1115] font-bold rounded-lg hover:brightness-110 transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  {payoutSaving ? (
                    <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                  ) : (
                    <span className="material-symbols-outlined text-sm">save</span>
                  )}
                  Save & Continue
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

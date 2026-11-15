"use client";

import Link from "next/link";
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabaseClient";
import { BACKEND_URL, readJson, authHeaders, StripeConnectedAccountDetails } from "@/lib/api";
import { errorMessage } from "@/lib/types";
import { formatMoney, LOCALE, formatDate } from "@/lib/money";
import InfoTooltip from "@/components/InfoTooltip";


type Overview = {
  generatedAt: string;
  currency: string;
  stats: {
    campaignsTotal: number;
    campaignsByStatus: Record<string, number>;
    campaignsAwaitingReview: number;
    campaignsFundingLive: number;
    usersTotal: number;
    subscribersTotal: number;
    creatorsTotal: number;
    usersByRole: Record<string, number>;
    totalRaised: number;
    totalRaised30d: number;
    platformFees: number;
    refundedTotal: number;
    paymentsSucceeded: number;
    paymentsFailed: number;
    paymentsRefunded: number;
    transactionsTotal: number;
    transactionsPending: number;
    transactionsCaptured: number;
    pendingValue: number;
  };
  volumeSeries: { date: string; total: number }[];
  reviewQueue: {
    id: string; title: string; status: string; goalAmount: number;
    raisedAmount: number; creatorName: string; createdAt: string; deadline: string | null;
  }[];
  campaigns: {
    id: string; title: string; status: string; goalAmount: number; raisedAmount: number;
    backersCount: number; creatorName: string; deadline: string | null; createdAt: string;
  }[];
  users: {
    id: string; fullName: string; email: string; role: string; isSubscribed: boolean;
    campaignCount: number; contributedTotal: number; createdAt: string;
  }[];
  recentPayments: {
    id: string; donorName: string; amount: number; status: string;
    country: string | null; campaignTitle: string; createdAt: string;
  }[];
};

type PayoutRequest = {
  id: string;
  campaign_id: string;
  creator_id: string;
  gross_amount: number;
  platform_commission_rate: number;
  platform_commission_amount: number;
  gateway_processing_fees: number;
  net_payout_amount: number;
  currency: string;
  disbursement_currency?: string | null;
  invoice_number?: string | null;
  fee_breakdown?: any;
  payout_bank_name: string;
  payout_account_holder: string;
  payout_account_number: string;
  payout_sort_code: string | null;
  payout_ifsc_code: string | null;
  payout_country_code: string;
  status: string;
  requested_at: string;
  reviewed_at: string | null;
  paid_at: string | null;
  bank_transfer_reference: string | null;
  admin_notes: string | null;
  campaigns?: { title: string; status: string; raised_amount: number };
  profiles?: { full_name: string; email: string };
};



const statusTone = (status: string) => {
  if (status === "Funding Live") return "text-green-400 bg-green-500/10 border-green-500/20";
  if (status === "Completed") return "text-[#8ab4f8] bg-[#8ab4f8]/10 border-[#8ab4f8]/20";
  if (status === "Closed") return "text-error bg-error/10 border-error/20";
  return "text-primary bg-primary/10 border-primary/20";
};

export default function AdminDashboardPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [deciding, setDeciding] = useState<string | null>(null);

  // ── Payouts Management ──
  const [payouts, setPayouts] = useState<PayoutRequest[]>([]);
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<string | null>(null);

  // ── Stripe Connected Account Modal ──
  const [selectedCreatorStripe, setSelectedCreatorStripe] = useState<{
    creatorName: string;
    creatorEmail: string;
    loading: boolean;
    error: string | null;
    details: StripeConnectedAccountDetails | null;
    statusResult: any;
  } | null>(null);

  const handleViewCreatorStripe = async (creatorId: string, name: string, email: string) => {
    setSelectedCreatorStripe({
      creatorName: name,
      creatorEmail: email,
      loading: true,
      error: null,
      details: null,
      statusResult: null,
    });
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Unauthorized");
      const res = await fetch(`${BACKEND_URL}/api/admin/creators/${creatorId}/stripe-connect`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to load Stripe account details`);
      const body = await readJson<any>(res);
      setSelectedCreatorStripe({
        creatorName: name,
        creatorEmail: email,
        loading: false,
        error: null,
        details: body.accountDetails || null,
        statusResult: body,
      });
    } catch (err: any) {
      setSelectedCreatorStripe({
        creatorName: name,
        creatorEmail: email,
        loading: false,
        error: err.message || "Failed to load Stripe account details",
        details: null,
        statusResult: null,
      });
    }
  };

  const load = useCallback(async () => {
    setError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setDenied(true);
        return;
      }

      const res = await fetch(`${BACKEND_URL}/api/admin/overview`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (res.status === 401 || res.status === 403) {
        setDenied(true);
        return;
      }
      setData(await readJson(res));

      // Load payouts
      const pRes = await fetch(`${BACKEND_URL}/api/admin/payouts`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (pRes.ok) {
        const pBody = await readJson<{ payouts?: PayoutRequest[] }>(pRes);
        setPayouts(pBody.payouts || []);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? errorMessage(err) : "Could not load platform data.");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleApprovePayout = async (p: PayoutRequest) => {
    const defaultFee = p.gateway_processing_fees || 0;
    const promptText = `Approve Payout for "${p.campaigns?.title || "Campaign"}"?\n\n` +
      `• Gross Raised: $${p.gross_amount.toLocaleString("en-US")} USD\n` +
      `• Calculated Stripe Fee: $${defaultFee.toLocaleString("en-US")} USD\n` +
      `• 1% Arishu Commission: $${p.platform_commission_amount.toLocaleString("en-US")} USD\n` +
      `• Creator Gross Payable: $${p.net_payout_amount.toLocaleString("en-US")} USD\n\n` +
      `Enter verified Stripe processing fee (click OK to keep $${defaultFee}):`;

    const inputFee = window.prompt(promptText, String(defaultFee));
    if (inputFee === null) return; // user cancelled

    const parsedFee = parseFloat(inputFee.replace(/,/g, ""));
    const finalFee = isNaN(parsedFee) || parsedFee < 0 ? defaultFee : parsedFee;

    setActionInProgress(p.id);
    setError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;
      const res = await fetch(`${BACKEND_URL}/api/admin/payouts/${p.id}/approve`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ gatewayProcessingFees: finalFee }),
      });
      if (!res.ok) throw new Error("Could not approve payout.");
      await load();
    } catch (err) {
      setError(errorMessage(err, "Failed to approve payout."));
    } finally {
      setActionInProgress(null);
    }
  };

  const handleMarkPaid = async (payoutId: string) => {
    const ref = window.prompt("Enter Bank Transfer Reference (UTR, BACS, or wire transaction reference):");
    if (!ref || !ref.trim()) return;

    setActionInProgress(payoutId);
    setError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;
      const res = await fetch(`${BACKEND_URL}/api/admin/payouts/${payoutId}/mark-paid`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ bankTransferReference: ref.trim() }),
      });
      if (!res.ok) throw new Error("Could not mark payout as paid.");
      await load();
    } catch (err) {
      setError(errorMessage(err, "Failed to record payment disbursement."));
    } finally {
      setActionInProgress(null);
    }
  };

  const handleRejectPayout = async (payoutId: string) => {
    const reason = window.prompt("Enter reason for rejecting this payout request:");
    if (!reason || !reason.trim()) return;

    setActionInProgress(payoutId);
    setError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;
      const res = await fetch(`${BACKEND_URL}/api/admin/payouts/${payoutId}/reject`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      if (!res.ok) throw new Error("Could not reject payout.");
      await load();
    } catch (err) {
      setError(errorMessage(err, "Failed to reject payout."));
    } finally {
      setActionInProgress(null);
    }
  };

  const handleDownloadInvoice = async (payoutId: string, campaignTitle?: string) => {
    try {
      setDownloadingInvoiceId(payoutId);
      setError("");
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;

      const res = await fetch(`${BACKEND_URL}/api/payouts/${payoutId}/invoice/pdf`, {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          Accept: "application/pdf",
        },
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || "Could not generate settlement invoice PDF.");
      }

      const blob = await res.blob();
      const safeSlug = (campaignTitle || payoutId || "settlement")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 40)
        .replace(/^-+|-+$/g, "");
      const filename = `Arishu-Films-Payout-Invoice-${safeSlug || payoutId}.pdf`;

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
      setError(errorMessage(err, "Failed to download settlement invoice PDF."));
    } finally {
      setDownloadingInvoiceId(null);
    }
  };

  useEffect(() => { load(); }, [load]);

  // Record a review decision, then refresh so the queue reflects reality rather
  // than an optimistic guess about what the server did.
  const decide = async (campaignId: string, status: string) => {
    let note: string | null = null;
    if (status === "Rejected") {
      note = window.prompt("What does the creator need to change? They will see this.");
      if (note === null) return;               // cancelled
      if (!note.trim()) {
        setError("A rejection needs a reason the creator can act on.");
        return;
      }
    }

    setDeciding(campaignId);
    setError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setDenied(true);
        return;
      }

      const res = await fetch(`${BACKEND_URL}/api/admin/campaigns/${campaignId}/review`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ status, note }),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Could not record that decision.");

      await load();
    } catch (err: unknown) {
      setError(errorMessage(err, "Could not record that decision."));
    } finally {
      setDeciding(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mb-4" />
        <p className="font-body-md text-on-surface-variant">Loading platform data…</p>
      </div>
    );
  }

  if (denied) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center text-center p-8">
        <span className="material-symbols-outlined text-5xl text-error mb-4">shield_lock</span>
        <h2 className="font-headline-md text-headline-md text-on-surface mb-2">Administrator access required</h2>
        <p className="text-on-surface-variant max-w-md mb-8">
          This area is limited to platform administrators. If you should have access, ask an existing
          administrator to add your account.
        </p>
        <Link href="/creator" className="bg-primary text-[#0F1115] font-button-text text-button-text px-6 py-3 rounded">
          Back to Creator Hub
        </Link>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center text-center p-8">
        <span className="material-symbols-outlined text-5xl text-error mb-4">error</span>
        <h2 className="font-headline-md text-headline-md text-on-surface mb-2">Could not load the dashboard</h2>
        <p className="text-on-surface-variant max-w-md mb-8">{error || "No data was returned."}</p>
        <button onClick={load} className="bg-primary text-[#0F1115] font-button-text text-button-text px-6 py-3 rounded cursor-pointer">
          Try again
        </button>
      </div>
    );
  }

  const s = data.stats;
  const maxVolume = Math.max(1, ...data.volumeSeries.map((d) => d.total));
  const filteredUsers = data.users.filter((u) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.toLowerCase();
    return (u.fullName || "").toLowerCase().includes(q)
      || (u.email || "").toLowerCase().includes(q)
      || (u.role || "").toLowerCase().includes(q);
  });

  const kpis = [
    { icon: "campaign", label: "Campaigns", value: String(s.campaignsTotal), sub: `${s.campaignsFundingLive} funding live` },
    { icon: "groups", label: "Registered Users", value: String(s.usersTotal), sub: `${s.creatorsTotal} creators · ${s.subscribersTotal} subscribed` },
    { icon: "account_balance", label: "Total Raised", value: formatMoney(s.totalRaised), sub: `${formatMoney(s.totalRaised30d)} in last 30 days` },
    { icon: "payments", label: "Successful Payments", value: String(s.paymentsSucceeded), sub: `${s.paymentsFailed} failed · ${s.paymentsRefunded} refunded` },
  ];

  return (
    <>
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-white/10">
        <div>
          <h1 className="font-headline-md text-headline-md text-on-surface">Platform Overview</h1>
          <p className="font-body-md text-body-md text-on-surface-variant mt-2">
            Live figures from the database — campaigns, users, and confirmed payments.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-label-caps text-label-caps text-on-surface-variant bg-surface-container py-2 px-4 rounded border border-white/5">
            Updated {new Date(data.generatedAt).toLocaleTimeString(LOCALE)}
          </span>
          <button
            onClick={load}
            className="flex items-center gap-2 font-label-caps text-label-caps text-on-surface hover:text-primary border border-white/10 hover:border-primary/40 py-2 px-4 rounded transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">refresh</span>
            Refresh
          </button>
        </div>
      </header>

      {/* KPI row */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {kpis.map((k) => (
          <div key={k.label} className="bg-[#0F1115] border border-white/10 rounded-xl p-6 relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            <div className="flex justify-between items-start mb-4 relative z-10">
              <span className="font-label-caps text-label-caps text-on-surface-variant">{k.label}</span>
              <span className="material-symbols-outlined text-primary/80">{k.icon}</span>
            </div>
            <div className="relative z-10">
              <span className="font-headline-md text-headline-md text-on-surface">{k.value}</span>
              <p className="text-[11px] text-on-surface-variant/70 mt-1">{k.sub}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Money health strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Platform Fees Earned", value: formatMoney(s.platformFees), tone: "text-primary" },
          { label: "Refunded", value: formatMoney(s.refundedTotal), tone: s.refundedTotal > 0 ? "text-error" : "text-on-surface" },
          { label: "Pending Transactions", value: String(s.transactionsPending), tone: s.transactionsPending > 0 ? "text-[#e09468]" : "text-on-surface" },
          { label: "Value Awaiting Confirmation", value: formatMoney(s.pendingValue), tone: s.pendingValue > 0 ? "text-[#e09468]" : "text-on-surface" },
        ].map((m) => (
          <div key={m.label} className="bg-surface-container/40 border border-white/5 rounded-xl p-5">
            <p className="font-label-caps text-[10px] uppercase tracking-widest text-on-surface-variant mb-2">{m.label}</p>
            <p className={`text-xl font-bold ${m.tone}`}>{m.value}</p>
          </div>
        ))}
      </section>

      {s.transactionsPending > 0 && (
        <div className="bg-[#e09468]/10 border border-[#e09468]/30 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[#e09468] text-[20px]">warning</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-on-surface font-semibold text-xs sm:text-sm">
                {s.transactionsPending} unconfirmed contribution{s.transactionsPending === 1 ? "" : "s"} ({formatMoney(s.pendingValue)})
              </span>
              <InfoTooltip
                content="These payment attempts were started but never confirmed by Stripe webhooks, so their amounts are excluded from campaign totals. Verify that your Stripe webhook endpoints are active."
              />
            </div>
          </div>
        </div>
      )}

      {/* Volume chart + review queue */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-[#0F1115] border border-white/10 rounded-xl p-6 flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h2 className="font-headline-sm text-headline-sm text-on-surface">Contribution Volume — 30 Days</h2>
            <span className="font-label-caps text-label-caps text-primary">{formatMoney(s.totalRaised30d)}</span>
          </div>

          {s.totalRaised30d === 0 ? (
            <div className="flex-1 min-h-[220px] flex flex-col items-center justify-center text-center">
              <span className="material-symbols-outlined text-4xl text-on-surface-variant/20 mb-2">bar_chart</span>
              <p className="text-sm text-on-surface-variant/50">No confirmed contributions in the last 30 days.</p>
            </div>
          ) : (
            <>
              <div className="flex-1 min-h-[220px] flex items-end gap-1">
                {data.volumeSeries.map((d) => {
                  const pct = (d.total / maxVolume) * 100;
                  return (
                    <div key={d.date} className="flex-1 h-full flex flex-col justify-end items-center group relative">
                      {d.total > 0 && (
                        <div className="absolute bottom-full mb-1.5 hidden group-hover:block bg-surface-container border border-white/10 rounded px-2 py-1 text-[10px] text-primary font-bold whitespace-nowrap z-10">
                          {formatMoney(d.total)}
                        </div>
                      )}
                      <div
                        className={`w-full rounded-t transition-all ${d.total > 0 ? "bg-gradient-to-t from-primary/50 to-primary" : "bg-white/5"}`}
                        style={{ height: d.total > 0 ? `${Math.max(pct, 4)}%` : "2px" }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between text-[10px] text-on-surface-variant/50 font-label-caps mt-3">
                <span>{formatDate(data.volumeSeries[0]?.date ?? null)}</span>
                <span>{formatDate(data.volumeSeries[data.volumeSeries.length - 1]?.date ?? null)}</span>
              </div>
            </>
          )}
        </div>

        {/* Review queue */}
        <div className="bg-[#0F1115] border border-white/10 rounded-xl p-6 flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h2 className="font-headline-sm text-headline-sm text-on-surface">Review Queue</h2>
            <span className="font-label-caps text-label-caps text-on-surface-variant bg-surface px-2 py-1 rounded border border-white/10">
              {s.campaignsAwaitingReview} pending
            </span>
          </div>

          {data.reviewQueue.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10">
              <span className="material-symbols-outlined text-4xl text-on-surface-variant/20 mb-2">inbox</span>
              <p className="text-sm text-on-surface-variant/50">Nothing awaiting review.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-3 flex-1 overflow-y-auto pr-1 max-h-[320px]">
              {data.reviewQueue.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-lg bg-surface border border-white/5 hover:border-primary/30 transition-colors group"
                >
                  <div className="flex justify-between items-start gap-3 mb-2">
                    <Link
                      href={`/campaigns/${c.id}`}
                      className="font-button-text text-button-text text-on-surface hover:text-primary transition-colors line-clamp-1"
                    >
                      {c.title}
                    </Link>
                    <span className={`font-label-caps text-label-caps px-2 py-0.5 rounded border whitespace-nowrap ${statusTone(c.status)}`}>
                      {c.status}
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant mb-2">
                    Goal {formatMoney(c.goalAmount)} · raised {formatMoney(c.raisedAmount)}
                  </p>
                  <div className="flex justify-between items-center text-[11px] text-on-surface-variant/70 mb-3">
                    <span className="font-label-caps line-clamp-1">By {c.creatorName}</span>
                    <span className="font-label-caps whitespace-nowrap">{formatDate(c.createdAt)}</span>
                  </div>

                  {/* Review decision. The backend re-checks that the reviewer is
                      an admin and is not the campaign's own creator; this is only
                      the control surface. */}
                  <div className="flex flex-wrap gap-2 pt-3 border-t border-white/5">
                    <button
                      onClick={() => decide(c.id, "Approved")}
                      disabled={deciding === c.id}
                      className="flex-1 min-w-[92px] text-[11px] font-bold uppercase tracking-wider py-2 px-3 rounded border border-primary/40 text-primary hover:bg-primary/10 disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => decide(c.id, "Funding Live")}
                      disabled={deciding === c.id}
                      className="flex-1 min-w-[92px] text-[11px] font-bold uppercase tracking-wider py-2 px-3 rounded border border-green-500/40 text-green-400 hover:bg-green-500/10 disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      Go Live
                    </button>
                    <button
                      onClick={() => decide(c.id, "Rejected")}
                      disabled={deciding === c.id}
                      className="flex-1 min-w-[92px] text-[11px] font-bold uppercase tracking-wider py-2 px-3 rounded border border-error/40 text-error hover:bg-error/10 disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Campaign monitoring */}
      <section className="bg-[#0F1115] border border-white/10 rounded-xl overflow-hidden flex flex-col">
        <div className="p-6 border-b border-white/10 bg-surface-container/20">
          <h2 className="font-headline-sm text-headline-sm text-on-surface">Campaign Monitoring</h2>
        </div>
        {data.campaigns.length === 0 ? (
          <p className="p-8 text-center text-sm text-on-surface-variant/60">No campaigns have been created yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[720px]">
              <thead>
                <tr className="bg-surface/50 border-b border-white/10">
                  {["Campaign", "Creator", "Status", "Progress", "Backers", "Deadline"].map((h) => (
                    <th key={h} className="p-4 font-label-caps text-label-caps text-on-surface-variant whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-body-md text-body-md text-on-surface">
                {data.campaigns.map((c) => {
                  const pct = c.goalAmount > 0 ? Math.min(100, Math.round((c.raisedAmount / c.goalAmount) * 100)) : 0;
                  return (
                    <tr key={c.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="p-4 font-semibold">
                        <Link href={`/campaigns/${c.id}`} className="hover:text-primary transition-colors">{c.title}</Link>
                      </td>
                      <td className="p-4 text-on-surface-variant text-sm">{c.creatorName}</td>
                      <td className="p-4">
                        <span className={`font-label-caps text-label-caps border px-2 py-1 rounded whitespace-nowrap ${statusTone(c.status)}`}>
                          {c.status}
                        </span>
                      </td>
                      <td className="p-4 min-w-[160px]">
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-on-surface">{formatMoney(c.raisedAmount)}</span>
                          <span className="text-on-surface-variant">{pct}%</span>
                        </div>
                        <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-primary/50 to-primary rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                        <p className="text-[10px] text-on-surface-variant/50 mt-1">of {formatMoney(c.goalAmount)}</p>
                      </td>
                      <td className="p-4 text-sm tabular-nums">{c.backersCount}</td>
                      <td className="p-4 text-on-surface-variant text-xs whitespace-nowrap">{formatDate(c.deadline)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent payments */}
      <section className="bg-[#0F1115] border border-white/10 rounded-xl overflow-hidden flex flex-col">
        <div className="p-6 border-b border-white/10 bg-surface-container/20">
          <h2 className="font-headline-sm text-headline-sm text-on-surface">Recent Payments</h2>
        </div>
        {data.recentPayments.length === 0 ? (
          <p className="p-8 text-center text-sm text-on-surface-variant/60">No payments recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="bg-surface/50 border-b border-white/10">
                  {["Supporter", "Campaign", "Amount", "Status", "Date"].map((h) => (
                    <th key={h} className="p-4 font-label-caps text-label-caps text-on-surface-variant whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-body-md text-body-md text-on-surface">
                {data.recentPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="p-4">
                      <span className="font-semibold">{p.donorName}</span>
                      {p.country && <span className="block text-[10px] text-on-surface-variant/50">{p.country}</span>}
                    </td>
                    <td className="p-4 text-on-surface-variant text-sm line-clamp-1">{p.campaignTitle}</td>
                    <td className="p-4 font-bold text-primary whitespace-nowrap">{formatMoney(p.amount)}</td>
                    <td className="p-4">
                      <span className={`font-label-caps text-label-caps border px-2 py-1 rounded ${
                        p.status === "success" ? "text-green-400 bg-green-500/10 border-green-500/20"
                        : p.status === "refunded" ? "text-[#e09468] bg-[#e09468]/10 border-[#e09468]/20"
                        : "text-error bg-error/10 border-error/20"
                      }`}>
                        {p.status}
                      </span>
                    </td>
                    <td className="p-4 text-on-surface-variant text-xs whitespace-nowrap">{formatDate(p.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ── Creator Payout & Withdrawal Requests ────────────────────────────── */}
      <section className="bg-[#0F1115] border border-white/10 rounded-xl overflow-hidden flex flex-col">
        <div className="p-6 border-b border-white/10 flex flex-col sm:flex-row justify-between items-start sm:items-center bg-surface-container/20 gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-xl">payments</span>
              <h2 className="font-headline-sm text-headline-sm text-on-surface">Campaign Settlements &amp; Invoices</h2>
              {payouts.filter((p) => p.status === "pending").length > 0 && (
                <span className="bg-primary/20 text-primary text-xs font-bold px-2 py-0.5 rounded-full">
                  {payouts.filter((p) => p.status === "pending").length} Pending Disbursement
                </span>
              )}
            </div>
            <p className="text-xs text-on-surface-variant/70 mt-1">
              Authoritative financial records for closed campaigns. 1% platform fee is retained; the owner processes creator payments manually via external bank remittance.
            </p>
          </div>
        </div>

        {payouts.length === 0 ? (
          <p className="p-8 text-center text-sm text-on-surface-variant/60">
            No campaign settlements recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[840px]">
              <thead>
                <tr className="bg-surface/50 border-b border-white/10 text-xs">
                  {["Campaign", "Creator", "Gross Raised", "Stripe Fees", "1% Commission", "Creator Payable", "Bank Destination", "Settlement Status", "Invoice"].map((h) => (
                    <th key={h} className="p-4 font-label-caps text-label-caps text-on-surface-variant whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-body-md text-sm text-on-surface">
                {payouts.map((p) => {
                  const isPaid = p.status === "paid";

                  return (
                    <tr key={p.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="p-4">
                        <span className="font-semibold text-white block truncate max-w-[180px]">
                          {p.campaigns?.title || p.campaign_id.slice(0, 8)}
                        </span>
                        <span className="text-[10px] text-on-surface-variant/60 font-mono">
                          Closed: {formatDate(p.requested_at)}
                        </span>
                      </td>
                      <td className="p-4">
                        <span className="text-white block font-medium">
                          {p.profiles?.full_name || "Creator"}
                        </span>
                        <span className="text-[11px] text-on-surface-variant/60 block">
                          {p.profiles?.email || "—"}
                        </span>
                      </td>
                      <td className="p-4 font-bold text-white whitespace-nowrap">
                        {formatMoney(p.gross_amount)}
                      </td>
                      <td className="p-4 text-xs whitespace-nowrap">
                        {p.gateway_processing_fees > 0 ? (
                          <span className="text-on-surface-variant font-medium">{formatMoney(p.gateway_processing_fees)} (info)</span>
                        ) : (
                          <span className="text-on-surface-variant/40">—</span>
                        )}
                      </td>
                      <td className="p-4 text-error font-medium whitespace-nowrap">
                        − {formatMoney(p.platform_commission_amount)}
                      </td>
                      <td className="p-4 font-bold text-primary whitespace-nowrap text-base">
                        {formatMoney(p.net_payout_amount)}
                      </td>
                      <td className="p-4 text-xs">
                        <span className="text-white font-medium block">{p.payout_bank_name}</span>
                        <span className="text-on-surface-variant font-mono block">
                          Acc: {p.payout_account_number}
                        </span>
                        <span className="text-[11px] text-on-surface-variant/60 block">
                          {p.payout_sort_code ? `Sort: ${p.payout_sort_code}` : `IFSC: ${p.payout_ifsc_code || "—"}`} ({p.payout_country_code})
                        </span>
                        {p.payout_bank_name === "Stripe Connect" && (
                          <button
                            onClick={() => handleViewCreatorStripe(p.creator_id, p.profiles?.full_name || "Creator", p.profiles?.email || "")}
                            className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#635BFF]/20 text-[#9b96ff] hover:bg-[#635BFF]/30 hover:text-white border border-[#635BFF]/40 transition-colors cursor-pointer"
                            title="Inspect live Stripe Connected Account capabilities, verification, and balance"
                          >
                            <span className="material-symbols-outlined text-[13px]">account_balance</span>
                            View Stripe Account
                          </button>
                        )}
                      </td>
                      <td className="p-4 whitespace-nowrap">
                        <span className={`text-[10px] font-bold uppercase px-2.5 py-1 rounded-full ${
                          isPaid ? "bg-green-500/20 text-green-400 border border-green-500/30" :
                          "bg-primary/20 text-primary border border-primary/30"
                        }`}>
                          {isPaid ? "Paid" : "Pending Disbursement"}
                        </span>
                        {p.bank_transfer_reference && (
                          <span className="text-[10px] text-on-surface-variant/70 block mt-1 font-mono">
                            Ref: {p.bank_transfer_reference}
                          </span>
                        )}
                      </td>
                      <td className="p-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleDownloadInvoice(p.id, p.campaigns?.title)}
                            disabled={downloadingInvoiceId === p.id}
                            className="px-2.5 py-1 bg-white/5 border border-white/10 text-white hover:text-primary hover:border-primary/40 text-xs rounded transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            title="Direct PDF Download — Settlement Statement & Invoice"
                          >
                            <span className="material-symbols-outlined text-[14px]">
                              {downloadingInvoiceId === p.id ? "hourglass_empty" : "download"}
                            </span>
                            {downloadingInvoiceId === p.id ? "PDF..." : "Invoice"}
                          </button>
                          {!isPaid && (
                            <button
                              onClick={() => handleMarkPaid(p.id)}
                              disabled={actionInProgress === p.id}
                              className="px-2.5 py-1 bg-green-500/20 border border-green-500/40 text-green-400 hover:bg-green-500/30 font-bold text-xs rounded transition-all disabled:opacity-50 cursor-pointer"
                              title="Record UTR reference after external bank transfer"
                            >
                              Mark Paid
                            </button>
                          )}
                          {isPaid && (
                            <span className="text-xs text-green-400 flex items-center gap-1">
                              <span className="material-symbols-outlined text-[15px]">check_circle</span>
                              Disbursed
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* User registry */}
      <section className="bg-[#0F1115] border border-white/10 rounded-xl overflow-hidden flex flex-col">
        <div className="p-6 border-b border-white/10 flex flex-col sm:flex-row justify-between items-start sm:items-center bg-surface-container/20 gap-4">
          <h2 className="font-headline-sm text-headline-sm text-on-surface">User Registry</h2>
          <div className="relative w-full sm:w-auto">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">search</span>
            <input
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              className="bg-surface border border-white/10 rounded pl-10 pr-4 py-2 text-sm font-body-md text-on-surface focus:outline-none focus:border-primary/50 w-full sm:w-64 transition-all"
              placeholder="Search name, email or role…"
              type="text"
            />
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <p className="p-8 text-center text-sm text-on-surface-variant/60">
            {data.users.length === 0 ? "No users have registered yet." : "No users match that search."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[720px]">
              <thead>
                <tr className="bg-surface/50 border-b border-white/10">
                  {["Name", "Email", "Role", "Membership", "Campaigns", "Contributed", "Joined"].map((h) => (
                    <th key={h} className="p-4 font-label-caps text-label-caps text-on-surface-variant whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-body-md text-body-md text-on-surface">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="p-4 font-semibold">{u.fullName || "—"}</td>
                    <td className="p-4 text-on-surface-variant text-sm">{u.email}</td>
                    <td className="p-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-label-caps text-label-caps border border-white/10 bg-white/5 px-2 py-1 rounded capitalize">
                          {u.role || "user"}
                        </span>
                        {u.role === "creator" && (
                          <button
                            onClick={() => handleViewCreatorStripe(u.id, u.fullName || "Creator", u.email)}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#635BFF]/20 text-[#a5a0ff] hover:text-white hover:bg-[#635BFF]/30 border border-[#635BFF]/30 transition-colors cursor-pointer"
                            title="Inspect creator's Stripe Connected Account"
                          >
                            <span className="material-symbols-outlined text-[12px]">account_balance</span>
                            Stripe
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="p-4">
                      {u.isSubscribed ? (
                        <span className="font-label-caps text-label-caps text-primary border border-primary/20 bg-primary/5 px-2 py-1 rounded">
                          Premium
                        </span>
                      ) : (
                        <span className="text-on-surface-variant/50 text-xs">Free</span>
                      )}
                    </td>
                    <td className="p-4 tabular-nums text-sm">{u.campaignCount}</td>
                    <td className="p-4 tabular-nums text-sm">
                      {u.contributedTotal > 0 ? formatMoney(u.contributedTotal) : "—"}
                    </td>
                    <td className="p-4 text-on-surface-variant text-xs whitespace-nowrap">{formatDate(u.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ── Stripe Connect Account Modal for Admin ── */}
      {selectedCreatorStripe && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0F1115] border border-white/10 rounded-2xl max-w-2xl w-full p-6 shadow-2xl overflow-y-auto max-h-[90vh] relative">
            <div className="flex items-start justify-between pb-4 border-b border-white/10">
              <div>
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#635BFF] text-2xl">account_balance</span>
                  <h3 className="text-lg font-bold text-white">Stripe Connected Account</h3>
                </div>
                <p className="text-xs text-on-surface-variant mt-1">
                  Creator: <span className="text-white font-medium">{selectedCreatorStripe.creatorName}</span> ({selectedCreatorStripe.creatorEmail})
                </p>
              </div>
              <button
                onClick={() => setSelectedCreatorStripe(null)}
                className="p-1 rounded-lg text-on-surface-variant hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <div className="py-4 space-y-4">
              {selectedCreatorStripe.loading && (
                <div className="py-12 flex flex-col items-center justify-center gap-3">
                  <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs text-on-surface-variant">Retrieving live Stripe Connect status…</p>
                </div>
              )}

              {selectedCreatorStripe.error && (
                <div className="p-4 rounded-xl bg-error/10 border border-error/30 text-error text-xs flex items-center gap-2">
                  <span className="material-symbols-outlined text-base">error</span>
                  <span>{selectedCreatorStripe.error}</span>
                </div>
              )}

              {!selectedCreatorStripe.loading && !selectedCreatorStripe.error && !selectedCreatorStripe.details && (
                <div className="py-8 text-center">
                  <span className="material-symbols-outlined text-4xl text-on-surface-variant/30 mb-2">link_off</span>
                  <p className="text-sm text-white font-medium">No Stripe Connect Account</p>
                  <p className="text-xs text-on-surface-variant mt-1">This creator has not initiated or linked a Stripe Connected Account yet.</p>
                </div>
              )}

              {!selectedCreatorStripe.loading && selectedCreatorStripe.details && (
                <>
                  {/* Account Overview Header */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-white/[0.02] border border-white/5">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-on-surface-variant tracking-wider">Account ID</span>
                      <p className="font-mono text-xs text-white font-semibold mt-0.5">{selectedCreatorStripe.details.id}</p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-on-surface-variant tracking-wider">Status</span>
                      <div className="mt-0.5">
                        <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                          selectedCreatorStripe.statusResult?.onboardingStatus === "connected"
                            ? "bg-green-500/20 text-green-400 border border-green-500/30"
                            : selectedCreatorStripe.statusResult?.onboardingStatus === "restricted"
                            ? "bg-error/20 text-error border border-error/30"
                            : "bg-primary/20 text-primary border border-primary/30"
                        }`}>
                          <span className="w-1.5 h-1.5 rounded-full bg-current" />
                          {selectedCreatorStripe.statusResult?.onboardingStatus?.replace("_", " ")}
                        </span>
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-on-surface-variant tracking-wider">Display Name</span>
                      <p className="text-xs text-white mt-0.5">{selectedCreatorStripe.details.displayName || "—"}</p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-on-surface-variant tracking-wider">Country & Currency</span>
                      <p className="text-xs text-white mt-0.5">
                        {selectedCreatorStripe.details.country || "—"} ({selectedCreatorStripe.details.defaultCurrency?.toUpperCase() || "USD"})
                      </p>
                    </div>
                  </div>

                  {/* Capabilities & Verification */}
                  <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-2">
                    <span className="text-[10px] uppercase font-bold text-on-surface-variant tracking-wider block">Live Capabilities</span>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="p-2.5 rounded-lg bg-surface/50 border border-white/5">
                        <span className="text-[10px] text-on-surface-variant block">Charges</span>
                        <span className={`text-xs font-bold ${selectedCreatorStripe.details.chargesEnabled ? "text-green-400" : "text-on-surface-variant"}`}>
                          {selectedCreatorStripe.details.chargesEnabled ? "✓ Enabled" : "✗ Disabled"}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-surface/50 border border-white/5">
                        <span className="text-[10px] text-on-surface-variant block">Payouts</span>
                        <span className={`text-xs font-bold ${selectedCreatorStripe.details.payoutsEnabled ? "text-green-400" : "text-on-surface-variant"}`}>
                          {selectedCreatorStripe.details.payoutsEnabled ? "✓ Enabled" : "✗ Disabled"}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-surface/50 border border-white/5">
                        <span className="text-[10px] text-on-surface-variant block">Details</span>
                        <span className={`text-xs font-bold ${selectedCreatorStripe.details.detailsSubmitted ? "text-green-400" : "text-amber-400"}`}>
                          {selectedCreatorStripe.details.detailsSubmitted ? "✓ Submitted" : "Pending"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Financial Balances (if accessible) */}
                  {selectedCreatorStripe.details.balances?.accessible && (
                    <div className="p-4 rounded-xl bg-gradient-to-r from-primary/10 to-transparent border border-primary/20 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-primary tracking-wider block">Stripe Available Balance</span>
                        <span className="text-lg font-bold text-white mt-0.5 font-mono">
                          ${(selectedCreatorStripe.details.balances.available || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {selectedCreatorStripe.details.balances.currency}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] uppercase font-bold text-on-surface-variant tracking-wider block">Pending Balance</span>
                        <span className="text-sm font-semibold text-on-surface-variant mt-0.5 font-mono">
                          ${(selectedCreatorStripe.details.balances.pending || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {selectedCreatorStripe.details.balances.currency}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Outstanding Requirements */}
                  {selectedCreatorStripe.details.requirements?.currentlyDue?.length > 0 && (
                    <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs">
                      <div className="flex items-center gap-1.5 text-amber-400 font-bold mb-2">
                        <span className="material-symbols-outlined text-sm">warning</span>
                        <span>Pending Requirements ({selectedCreatorStripe.details.requirements.currentlyDue.length})</span>
                      </div>
                      <ul className="list-disc list-inside space-y-1 text-on-surface-variant">
                        {selectedCreatorStripe.details.requirements.currentlyDue.map((reqKey) => (
                          <li key={reqKey} className="font-mono text-[11px]">{reqKey}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Disabled Reason */}
                  {selectedCreatorStripe.details.disabledReason && (
                    <div className="p-4 rounded-xl bg-error/10 border border-error/30 text-xs">
                      <div className="flex items-center gap-1.5 text-error font-bold mb-1">
                        <span className="material-symbols-outlined text-sm">block</span>
                        <span>Account Restriction</span>
                      </div>
                      <p className="text-on-surface-variant font-mono text-[11px]">
                        Reason: {selectedCreatorStripe.details.disabledReason}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="pt-4 border-t border-white/10 flex justify-end">
              <button
                onClick={() => setSelectedCreatorStripe(null)}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { getDaysLeft } from "@/lib/campaign";
import { formatMoney, formatDate, convertCurrency } from "@/lib/money";
import { useCurrency } from "@/context/CurrencyContext";

type Payment = {
  id: string;
  campaign_id: string | null;
  amount: number;
  platform_fee: number | null;
  currency: string;
  accounting_amount?: number | null;
  accounting_currency?: string | null;
  exchange_rate?: number | null;
  status: string;
  anonymous: boolean;
  supporter_message: string | null;
  created_at: string;
};

type Campaign = {
  id: string;
  title: string;
  cover_image_url: string | null;
  status: string;
  goal_amount: number;
  raised_amount: number;
  backers_count: number;
  deadline: string | null;
  days_left: number | null;
  created_at: string;
};




export default function UserDashboardPage() {
  const { currency } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [fullName, setFullName] = useState("");
  const [payments, setPayments] = useState<Payment[]>([]);
  const [campaigns, setCampaigns] = useState<Record<string, Campaign>>({});

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) return; // the dashboard layout handles redirecting

        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", session.user.id)
          .maybeSingle();
        if (active && profile?.full_name) setFullName(profile.full_name);

        // Only this user's own contributions. RLS scopes this to donor_id anyway.
        const { data: paymentRows, error: payErr } = await supabase
          .from("payments")
          .select("id, campaign_id, amount, platform_fee, currency, accounting_amount, accounting_currency, exchange_rate, status, anonymous, supporter_message, created_at")
          .eq("donor_id", session.user.id)
          .order("created_at", { ascending: false });
        if (payErr) throw payErr;

        const rows = (paymentRows || []) as Payment[];
        if (active) setPayments(rows);

        // Fetch the campaigns behind those contributions.
        const ids = [...new Set(rows.map((p) => p.campaign_id).filter(Boolean))] as string[];
        if (ids.length > 0) {
          const { data: campaignRows } = await supabase
            .from("campaigns")
            .select("id, title, cover_image_url, status, goal_amount, raised_amount, backers_count, deadline, days_left, created_at")
            .in("id", ids);

          if (active) {
            const map: Record<string, Campaign> = {};
            (campaignRows || []).forEach((c) => { map[c.id] = c as Campaign; });
            setCampaigns(map);
          }
        }
      } catch (err: unknown) {
        console.error("Failed to load supporter dashboard:", err);
        if (active) setError("We couldn't load your contributions. Please refresh to try again.");
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => { active = false; };
  }, []);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mb-4" />
        <p className="font-body-md text-on-surface-variant">Loading your contributions…</p>
      </div>
    );
  }

  const succeeded = payments.filter((p) => p.status === "success");
  const refunded = payments.filter((p) => p.status === "refunded");
  const getUsdAccounting = (p: Payment) => (p.accounting_amount !== null && p.accounting_amount !== undefined ? Number(p.accounting_amount) : convertCurrency(p.amount, p.currency || "USD", "USD"));
  const totalContributedUsd = succeeded.reduce((a, p) => a + getUsdAccounting(p), 0);
  const supportedCampaignIds = [...new Set(succeeded.map((p) => p.campaign_id).filter(Boolean))] as string[];
  const largestUsd = succeeded.length ? Math.max(...succeeded.map((p) => getUsdAccounting(p))) : 0;

  const kpis = [
    { icon: "volunteer_activism", label: "Total Contributed", value: formatMoney(totalContributedUsd, 0, currency, "USD"), sub: `${succeeded.length} contribution${succeeded.length === 1 ? "" : "s"}` },
    { icon: "movie", label: "Projects Supported", value: String(supportedCampaignIds.length), sub: "unique campaigns" },
    { icon: "emoji_events", label: "Largest Contribution", value: largestUsd > 0 ? formatMoney(largestUsd, 0, currency, "USD") : "—", sub: "single contribution" },
    { icon: "receipt_long", label: "Refunds", value: String(refunded.length), sub: refunded.length ? formatMoney(refunded.reduce((a, p) => a + getUsdAccounting(p), 0), 0, currency, "USD") : "none" },
  ];

  return (
    <>
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-white/5">
        <div>
          <p className="font-label-caps text-label-caps text-primary mb-2">
            {fullName ? `Welcome back, ${fullName}` : "Your account"}
          </p>
          <h1 className="font-headline-md text-headline-md text-on-surface tracking-tight">
            Your Contributions
          </h1>
        </div>
        <Link
          href="/campaigns"
          className="bg-transparent border border-white/10 hover:border-primary text-on-surface hover:text-primary transition-all duration-200 font-button-text text-button-text px-6 py-3 rounded flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-[18px]">explore</span>
          Discover Projects
        </Link>
      </header>

      {error && (
        <div className="p-4 bg-error/15 border border-error/30 text-error text-sm rounded-lg flex items-center gap-2">
          <span className="material-symbols-outlined text-base">error</span>
          <span>{error}</span>
        </div>
      )}

      {/* Empty state */}
      {payments.length === 0 && !error ? (
        <div className="bg-[#1C1F26]/40 backdrop-blur-[20px] border border-white/5 rounded-xl p-12 flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center text-primary mb-5">
            <span className="material-symbols-outlined text-3xl">volunteer_activism</span>
          </div>
          <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold mb-2">
            You haven&apos;t backed a project yet
          </h2>
          <p className="text-sm text-on-surface-variant max-w-sm mb-6 leading-relaxed">
            When you contribute to a film campaign, your history and the projects you&apos;ve supported will
            appear here.
          </p>
          <Link
            href="/campaigns"
            className="bg-primary text-[#0F1115] font-bold px-8 py-3 rounded-lg hover:brightness-110 transition-all"
          >
            Browse Campaigns →
          </Link>
        </div>
      ) : (
        <>
          {/* KPI row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {kpis.map((k) => (
              <div key={k.label} className="bg-[#1C1F26]/40 backdrop-blur-[20px] border border-white/5 rounded-xl p-6 flex flex-col gap-3 relative overflow-hidden group hover:border-primary/20 transition-all duration-300">
                <div className="flex items-center justify-between">
                  <span className="material-symbols-outlined text-[18px] text-primary">{k.icon}</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-primary/40 group-hover:bg-primary transition-colors" />
                </div>
                <div>
                  <p className="font-label-caps text-[10px] text-on-surface-variant uppercase tracking-widest mb-1">{k.label}</p>
                  <p className="text-2xl font-bold text-on-surface tracking-tight">{k.value}</p>
                  <p className="text-[11px] text-on-surface-variant/60 mt-0.5">{k.sub}</p>
                </div>
                <div className="absolute -bottom-4 -right-4 w-16 h-16 bg-primary/5 rounded-full blur-xl pointer-events-none" />
              </div>
            ))}
          </div>

          {/* Supported projects */}
          <div>
            <h2 className="font-headline-sm text-headline-sm text-on-surface mb-4">Projects You&apos;ve Supported</h2>
            {supportedCampaignIds.length === 0 ? (
              <p className="text-sm text-on-surface-variant/60 bg-[#1C1F26]/40 border border-white/5 rounded-xl p-6">
                None of your contributions have been confirmed yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {supportedCampaignIds.map((cid) => {
                  const c = campaigns[cid];
                  const myTotalUsd = succeeded
                    .filter((p) => p.campaign_id === cid)
                    .reduce((a, p) => a + getUsdAccounting(p), 0);

                  if (!c) {
                    return (
                      <div key={cid} className="bg-[#1C1F26]/40 border border-white/5 rounded-xl p-6">
                        <p className="text-on-surface-variant text-sm mb-1">Campaign no longer available</p>
                        <p className="text-primary font-bold">{formatMoney(myTotalUsd, 0, currency, "USD")} contributed</p>
                      </div>
                    );
                  }

                  const pct = c.goal_amount > 0 ? Math.min(100, Math.round((c.raised_amount / c.goal_amount) * 100)) : 0;
                  const daysLeft = getDaysLeft(c);

                  return (
                    <Link
                      key={cid}
                      href={`/campaigns/${cid}`}
                      className="bg-[#1C1F26]/40 backdrop-blur-[20px] border border-white/5 hover:border-primary/30 rounded-xl overflow-hidden flex flex-col transition-all group"
                    >
                      <div className="h-36 bg-surface relative overflow-hidden">
                        {c.cover_image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={c.cover_image_url} alt={c.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-primary/10 to-transparent flex items-center justify-center">
                            <span className="material-symbols-outlined text-4xl text-primary/30">movie</span>
                          </div>
                        )}
                        <span className="absolute top-3 left-3 font-label-caps text-label-caps px-2 py-1 rounded border border-primary/30 bg-black/60 text-primary backdrop-blur-sm">
                          {c.status}
                        </span>
                      </div>

                      <div className="p-5 flex flex-col gap-3 flex-1">
                        <h3 className="font-button-text text-on-surface font-semibold group-hover:text-primary transition-colors line-clamp-1">
                          {c.title}
                        </h3>

                        <div>
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-on-surface">{formatMoney(c.raised_amount, 0, currency)}</span>
                            <span className="text-on-surface-variant">{pct}%</span>
                          </div>
                          <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-primary/50 to-primary rounded-full transition-all duration-700" style={{ width: `${pct}%` }} />
                          </div>
                          <p className="text-[10px] text-on-surface-variant/50 mt-1">
                            of {formatMoney(c.goal_amount, 0, currency)} · {c.backers_count} backers · {daysLeft} days left
                          </p>
                        </div>

                        <div className="mt-auto pt-3 border-t border-white/5 flex justify-between items-center">
                          <span className="text-[10px] font-label-caps uppercase tracking-widest text-on-surface-variant">You gave</span>
                          <span className="text-primary font-bold">{formatMoney(myTotalUsd, 0, currency, "USD")}</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Contribution history */}
          <div className="bg-[#1C1F26]/40 backdrop-blur-[20px] border border-white/5 rounded-xl flex flex-col overflow-hidden">
            <div className="p-6 border-b border-white/5 flex justify-between items-center bg-white/[0.01]">
              <h3 className="font-label-caps text-label-caps text-on-surface-variant flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-primary">receipt_long</span>
                Contribution History
              </h3>
              <span className="text-[11px] font-label-caps text-on-surface-variant">
                {payments.length} record{payments.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="border-b border-white/5 bg-white/[0.01]">
                    {["Project", "Amount", "Status", "Your Message", "Date"].map((h) => (
                      <th key={h} className="p-4 font-label-caps text-[10px] text-on-surface-variant font-medium whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="font-body-md text-sm">
                  {payments.map((p) => (
                    <tr key={p.id} className="border-b border-white/[0.03] last:border-0 hover:bg-white/[0.01] transition-colors">
                      <td className="p-4">
                        {p.campaign_id && campaigns[p.campaign_id] ? (
                          <Link href={`/campaigns/${p.campaign_id}`} className="text-on-surface hover:text-primary font-semibold transition-colors">
                            {campaigns[p.campaign_id].title}
                          </Link>
                        ) : (
                          <span className="text-on-surface-variant/60">Campaign removed</span>
                        )}
                        {p.anonymous && (
                          <span className="block text-[10px] text-on-surface-variant/50">given anonymously</span>
                        )}
                      </td>
                      <td className="p-4 text-on-surface font-bold whitespace-nowrap">
                        <div>
                          <span>{formatMoney(Number(p.amount), 0, p.currency || "USD", p.currency || "USD")}</span>
                          {p.currency && p.currency.toUpperCase() !== "USD" && p.accounting_amount && (
                            <span className="block text-[10px] text-on-surface-variant font-normal">
                              (${Number(p.accounting_amount).toFixed(2)} USD acct)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-4">
                        <span className={`inline-block border px-2.5 py-0.5 rounded-sm font-label-caps text-[9px] ${
                          p.status === "success" ? "bg-green-500/10 border-green-500/30 text-green-400"
                          : p.status === "refunded" ? "bg-[#e09468]/10 border-[#e09468]/30 text-[#e09468]"
                          : "bg-error/10 border-error/30 text-error"
                        }`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="p-4 text-on-surface-variant text-xs max-w-[200px]">
                        {p.supporter_message
                          ? <span className="line-clamp-1 italic">&ldquo;{p.supporter_message}&rdquo;</span>
                          : <span className="text-on-surface-variant/30">—</span>}
                      </td>
                      <td className="p-4 text-on-surface-variant text-xs whitespace-nowrap">{formatDate(p.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </>
  );
}

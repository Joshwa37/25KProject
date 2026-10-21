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
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary mb-4" />
        <p className="text-xs font-mono uppercase tracking-wider text-[#9DA3AE]">Loading your contributions…</p>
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
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-white/[0.08]">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-primary mb-1">
            {fullName ? `Patron Account · ${fullName}` : "Patron Account"}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F0F0F3] tracking-tight">
            Your Contributions
          </h1>
          <p className="text-xs text-champagne/90 mt-1.5">
            Overview of films you backed, pledge receipts, and creative updates.
          </p>
        </div>
        <Link
          href="/campaigns"
          className="border border-white/10 hover:border-white/20 bg-white/[0.02] hover:bg-white/[0.06] text-[#F0F0F3] text-xs font-semibold px-5 py-2.5 rounded-md transition-colors flex items-center gap-2 shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]">explore</span>
          Discover Projects
        </Link>
      </header>

      {error && (
        <div className="p-3.5 bg-error/10 border border-error/25 text-error text-xs rounded-md flex items-center gap-2">
          <span className="material-symbols-outlined text-base">error</span>
          <span>{error}</span>
        </div>
      )}

      {/* Empty state */}
      {payments.length === 0 && !error ? (
        <div className="bg-[#0F1115] border border-white/[0.08] rounded-xl p-12 flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-primary mb-4">
            <span className="material-symbols-outlined text-2xl">volunteer_activism</span>
          </div>
          <h2 className="text-lg font-bold text-[#F0F0F3] mb-1.5">
            You haven&apos;t backed a project yet
          </h2>
          <p className="text-xs text-[#9DA3AE] max-w-sm mb-6 leading-relaxed">
            When you contribute to a film campaign, your history and the projects you&apos;ve supported will
            appear here.
          </p>
          <Link
            href="/campaigns"
            className="bg-primary text-[#08090B] font-semibold text-xs px-6 py-2.5 rounded-md hover:bg-gold-hover transition-colors"
          >
            Browse Campaigns →
          </Link>
        </div>
      ) : (
        <>
          {/* KPI row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {kpis.map((k) => (
              <div key={k.label} className="bg-[#0F1115] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between gap-3 hover:border-white/20 transition-colors">
                <div className="flex items-center justify-between">
                  <span className="material-symbols-outlined text-primary text-xl">{k.icon}</span>
                  <span className="font-mono text-[10px] uppercase text-[#6B7280]">USD</span>
                </div>
                <div>
                  <p className="font-mono text-[11px] text-[#9DA3AE] uppercase tracking-wider mb-1">{k.label}</p>
                  <p className="text-xl sm:text-2xl font-bold font-mono text-[#F0F0F3] tracking-tight">{k.value}</p>
                  <p className="text-[11px] text-[#6B7280] mt-0.5">{k.sub}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Supported projects */}
          <div>
            <h2 className="text-lg font-bold text-[#F0F0F3] mb-4 tracking-tight">Projects You&apos;ve Supported</h2>
            {supportedCampaignIds.length === 0 ? (
              <p className="text-xs text-[#9DA3AE] bg-[#0F1115] border border-white/[0.08] rounded-xl p-6">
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
                      <div key={cid} className="bg-[#0F1115] border border-white/[0.08] rounded-xl p-5">
                        <p className="text-[#9DA3AE] text-xs mb-1">Campaign no longer available</p>
                        <p className="text-primary font-mono font-semibold">{formatMoney(myTotalUsd, 0, currency, "USD")} contributed</p>
                      </div>
                    );
                  }

                  const pct = c.goal_amount > 0 ? Math.min(100, Math.round((c.raised_amount / c.goal_amount) * 100)) : 0;
                  const daysLeft = getDaysLeft(c);

                  return (
                    <Link
                      key={cid}
                      href={`/campaigns/${cid}`}
                      className="bg-[#0F1115] border border-white/[0.08] hover:border-white/20 rounded-xl overflow-hidden flex flex-col transition-all group"
                    >
                      <div className="h-40 bg-[#08090B] relative overflow-hidden">
                        {c.cover_image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={c.cover_image_url} alt={c.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        ) : (
                          <div className="w-full h-full bg-[#08090B] flex items-center justify-center">
                            <span className="material-symbols-outlined text-4xl text-white/10">movie</span>
                          </div>
                        )}
                        <span className="absolute top-3 left-3 font-mono text-[10px] font-semibold px-2 py-0.5 rounded-md border border-primary/20 bg-[#08090B]/85 text-primary backdrop-blur-sm uppercase tracking-wider">
                          {c.status}
                        </span>
                      </div>

                      <div className="p-5 flex flex-col gap-3 flex-1 justify-between">
                        <div>
                          <h3 className="text-sm font-semibold text-[#F0F0F3] group-hover:text-primary transition-colors line-clamp-1 mb-2">
                            {c.title}
                          </h3>

                          <div>
                            <div className="flex justify-between text-xs mb-1.5 font-mono">
                              <span className="text-[#F0F0F3] font-medium">{formatMoney(c.raised_amount, 0, currency)}</span>
                              <span className="text-[#9DA3AE]">{pct}%</span>
                            </div>
                            <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                              <div className="h-full bg-primary rounded-full transition-all duration-700" style={{ width: `${pct}%` }} />
                            </div>
                            <p className="text-[11px] text-[#6B7280] font-mono mt-1.5">
                              of {formatMoney(c.goal_amount, 0, currency)} · {c.backers_count} backers · {daysLeft}d left
                            </p>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-white/[0.06] flex justify-between items-center text-xs">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-[#9DA3AE]">You pledged</span>
                          <span className="text-primary font-mono font-semibold">{formatMoney(myTotalUsd, 0, currency, "USD")}</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Contribution history */}
          <div className="bg-[#0F1115] border border-white/[0.08] rounded-xl flex flex-col overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-white/[0.08] flex justify-between items-center">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-lg">receipt_long</span>
                <h3 className="text-sm font-semibold text-[#F0F0F3]">
                  Contribution History
                </h3>
              </div>
              <span className="text-xs font-mono text-[#9DA3AE]">
                {payments.length} record{payments.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="border-b border-white/[0.06] bg-[#0C0E12]">
                    {["Project", "Amount", "Status", "Your Message", "Date"].map((h) => (
                      <th key={h} className="py-3 px-5 font-mono text-[10px] uppercase tracking-wider text-[#9DA3AE] font-medium whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="text-xs">
                  {payments.map((p) => (
                    <tr key={p.id} className="border-b border-white/[0.04] last:border-0 hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-5">
                        {p.campaign_id && campaigns[p.campaign_id] ? (
                          <Link href={`/campaigns/${p.campaign_id}`} className="text-[#F0F0F3] hover:text-primary font-medium transition-colors">
                            {campaigns[p.campaign_id].title}
                          </Link>
                        ) : (
                          <span className="text-[#6B7280]">Campaign removed</span>
                        )}
                        {p.anonymous && (
                          <span className="block text-[10px] text-[#6B7280] font-mono mt-0.5">anonymous pledge</span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 font-mono font-semibold text-[#F0F0F3] whitespace-nowrap">
                        <div>
                          <span>{formatMoney(Number(p.amount), 0, p.currency || "USD", p.currency || "USD")}</span>
                          {p.currency && p.currency.toUpperCase() !== "USD" && p.accounting_amount && (
                            <span className="block text-[10px] text-[#6B7280] font-normal font-mono">
                              (${Number(p.accounting_amount).toFixed(2)} USD acct)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-5">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full font-mono text-[10px] font-semibold uppercase tracking-wider ${
                          p.status === "success" ? "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400"
                          : p.status === "refunded" ? "bg-amber-500/10 border border-amber-500/20 text-amber-300"
                          : "bg-error/10 border border-error/20 text-error"
                        }`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-[#9DA3AE] text-xs max-w-[200px]">
                        {p.supporter_message
                          ? <span className="line-clamp-1 italic text-white/80">&ldquo;{p.supporter_message}&rdquo;</span>
                          : <span className="text-[#6B7280]">—</span>}
                      </td>
                      <td className="py-3.5 px-5 text-[#9DA3AE] font-mono text-[11px] whitespace-nowrap">{formatDate(p.created_at)}</td>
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



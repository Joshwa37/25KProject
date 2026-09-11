"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { errorMessage } from "@/lib/types";
import type { Profile, Payment } from "@/lib/types";
import { formatMoney, LOCALE } from "@/lib/money";
import { useCurrency } from "@/context/CurrencyContext";

type VelocityRange = "7D" | "30D" | "ALL";

export default function CreatorAnalyticsPage() {
  const { currency, config, formatDirect } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [velocityRange, setVelocityRange] = useState<VelocityRange>("30D");

  const fetchAnalyticsData = async (userId: string) => {
    try {
      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();
      setProfile(profileData);

      // Fetch all successful payments for this creator
      const { data: paymentData } = await supabase
        .from("payments")
        .select("*")
        .eq("creator_id", userId)
        .eq("status", "success")
        .order("created_at", { ascending: false });

      setPayments(paymentData || []);
    } catch (err) {
      console.error("Error fetching analytics data:", errorMessage(err));
      setPayments([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) fetchAnalyticsData(session.user.id);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) fetchAnalyticsData(session.user.id);
    });
    return () => subscription.unsubscribe();
  }, []);

  // ─── Computed Stats ───────────────────────────────────────────────────────
  const totalFunds = payments.reduce((acc, p) => acc + (p.amount || 0), 0);
  const uniqueEmails = new Set(payments.map((p) => p.donor_email || p.donor_name).filter(Boolean));
  const totalBackers = uniqueEmails.size || payments.length;
  const avgDonation = payments.length ? totalFunds / payments.length : 0;
  const maxDonation = payments.length ? Math.max(...payments.map((p) => p.amount || 0)) : 0;
  const recentPayments = [...payments].slice(0, 8);

  // ─── Velocity Chart Data ──────────────────────────────────────────────────
  const now = new Date();
  const velocityDays = velocityRange === "7D" ? 7 : velocityRange === "30D" ? 30 : 365;
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - velocityDays);

  const filteredForVelocity =
    velocityRange === "ALL"
      ? payments
      : payments.filter((p) => p.created_at && new Date(p.created_at) >= cutoff);

  // Group by date string
  const dailyMap: Record<string, number> = {};
  filteredForVelocity.forEach((p) => {
    if (!p.created_at) return;
    const day = new Date(p.created_at).toLocaleDateString("en-CA"); // YYYY-MM-DD
    dailyMap[day] = (dailyMap[day] || 0) + (p.amount || 0);
  });

  // Fill all days in range (for continuous bar chart)
  const chartDays: { label: string; total: number }[] = [];
  if (velocityRange === "ALL") {
    Object.entries(dailyMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .forEach(([day, total]) => {
        chartDays.push({
          label: new Date(day).toLocaleDateString(LOCALE, { day: "numeric", month: "short" }),
          total,
        });
      });
  } else {
    for (let i = velocityDays - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const key = d.toLocaleDateString("en-CA");
      chartDays.push({
        label: d.toLocaleDateString(LOCALE, { day: "numeric", month: "short" }),
        total: dailyMap[key] || 0,
      });
    }
  }

  const maxBarValue = Math.max(...chartDays.map((d) => d.total), 1);

  // ─── Demographics ─────────────────────────────────────────────────────────
  const countryMap: Record<string, number> = {};
  payments.forEach((p) => {
    if (p.donor_country) {
      countryMap[p.donor_country] = (countryMap[p.donor_country] || 0) + (p.amount || 0);
    }
  });
  const topCountries = Object.entries(countryMap)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5);
  const maxCountryAmount = topCountries.length ? topCountries[0][1] : 1;

  

  // ─── Render ───────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center w-full relative z-10 py-40">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mb-4" />
        <p className="font-body-md text-on-surface-variant">Loading workspace analytics...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in text-left">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-white/5">
        <div>
          <p className="font-label-caps text-label-caps text-primary mb-2">
            Workspace: {profile?.role?.toUpperCase()} ({profile?.full_name})
          </p>
          <h1 className="font-headline-md text-headline-md text-on-surface tracking-tight">
            Audience & Payout Analytics
          </h1>
        </div>
      </header>


      {/* ── KPI Row ────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            icon: "monetization_on",
            label: "Total Funds Raised",
            value: formatDirect(totalFunds),
            sub: `${payments.length} payment${payments.length !== 1 ? "s" : ""}`,
          },
          {
            icon: "group",
            label: "Total Backers",
            value: totalBackers.toString(),
            sub: "unique supporters",
          },
          {
            icon: "avg_pace",
            label: "Avg Donation",
            value: avgDonation > 0 ? formatDirect(avgDonation) : "—",
            sub: "per backer",
          },
          {
            icon: "emoji_events",
            label: "Largest Donation",
            value: maxDonation > 0 ? formatDirect(maxDonation) : "—",
            sub: "single contribution",
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-[#1C1F26]/40 backdrop-blur-[20px] border border-white/5 rounded-xl p-6 flex flex-col gap-3 relative overflow-hidden group hover:border-primary/20 transition-all duration-300"
          >
            <div className="flex items-center justify-between">
              <span className="material-symbols-outlined text-[18px] text-primary">{kpi.icon}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-primary/40 group-hover:bg-primary transition-colors" />
            </div>
            <div>
              <p className="font-label-caps text-[10px] text-on-surface-variant uppercase tracking-widest mb-1">
                {kpi.label}
              </p>
              <p className="text-2xl font-bold text-on-surface tracking-tight">{kpi.value}</p>
              <p className="text-[11px] text-on-surface-variant/60 mt-0.5">{kpi.sub}</p>
            </div>
            {/* Subtle glow */}
            <div className="absolute -bottom-4 -right-4 w-16 h-16 bg-primary/5 rounded-full blur-xl pointer-events-none" />
          </div>
        ))}
      </div>

      {/* ── Accumulated Commission & Payout Summary (Option B) ─────────── */}
      <div className="bg-gradient-to-r from-primary/10 via-surface-container/60 to-surface-container/30 border border-primary/20 rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-wider">
            <span className="material-symbols-outlined text-[18px]">account_balance_wallet</span>
            <span>Settlement &amp; Commission Model (Option B)</span>
          </div>
          <p className="text-sm text-on-surface-variant max-w-xl">
            Individual backer contributions fund your campaign at 100% gross value. Upon creator withdrawal, the 1% Arishu Films platform commission and payment gateway processing fees are deducted from the accumulated total.
          </p>
        </div>

        <div className="flex items-center gap-4 sm:gap-6 divide-x divide-white/10 bg-[#12141a]/80 px-5 py-3 rounded-lg border border-white/5 shrink-0 overflow-x-auto">
          <div>
            <span className="text-[10px] uppercase font-label-caps text-on-surface-variant block">Gross Raised</span>
            <span className="text-base font-bold text-white">{formatDirect(totalFunds)}</span>
          </div>
          <div className="pl-4 sm:pl-6">
            <span className="text-[10px] uppercase font-label-caps text-on-surface-variant block">Stripe Fees (~2%)</span>
            <span className="text-base font-bold text-error/80">− {formatDirect(Math.round(totalFunds * 0.02 * 100) / 100)}</span>
          </div>
          <div className="pl-4 sm:pl-6">
            <span className="text-[10px] uppercase font-label-caps text-on-surface-variant block">Platform Commission (1%)</span>
            <span className="text-base font-bold text-error/80">− {formatDirect(Math.round(totalFunds * 0.01 * 100) / 100)}</span>
          </div>
          <div className="pl-4 sm:pl-6">
            <span className="text-[10px] uppercase font-label-caps text-primary block">Estimated Net Payout</span>
            <span className="text-base font-bold text-primary">{formatDirect(Math.round(totalFunds * 0.97 * 100) / 100)}</span>
          </div>
        </div>
      </div>

      {/* ── Velocity Chart + Demographics ────────────────────────────────── */}
      <div className="grid grid-cols-12 gap-gutter">

        {/* Velocity Chart */}
        <div className="col-span-12 lg:col-span-8 bg-[#1C1F26]/40 backdrop-blur-[20px] border border-white/5 rounded-xl p-8 flex flex-col min-h-[280px]">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-label-caps text-label-caps text-on-surface-variant flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-primary">show_chart</span>
              Donation Velocity
            </h3>
            <div className="flex gap-1">
              {(["7D", "30D", "ALL"] as VelocityRange[]).map((r) => (
                <button
                  key={r}
                  onClick={() => setVelocityRange(r)}
                  className={`font-label-caps text-[10px] px-2.5 py-1 rounded transition-all ${
                    velocityRange === r
                      ? "text-primary border border-primary/50 bg-primary/5"
                      : "text-on-surface-variant hover:text-primary"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {chartDays.every((d) => d.total === 0) ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center">
              <span className="material-symbols-outlined text-4xl text-on-surface-variant/20 mb-2">bar_chart</span>
              <p className="text-sm text-on-surface-variant/50">No donations yet in this period.</p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-end">
              {/* Bar chart */}
              <div className="relative flex items-end gap-0.5" style={{ height: "120px" }}>
                {chartDays.map((day, i) => {
                  const heightPct = maxBarValue > 0 ? (day.total / maxBarValue) * 100 : 0;
                  const barH = day.total > 0 ? Math.max(Math.round(heightPct), 6) : 2;
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center justify-end h-full group relative">
                      {/* Hover tooltip */}
                      {day.total > 0 && (
                        <div className="absolute bottom-full mb-1.5 left-1/2 -translate-x-1/2 hidden group-hover:flex bg-surface-container border border-white/10 rounded px-2 py-1 text-[10px] text-primary font-bold whitespace-nowrap shadow-lg z-10">
                          {formatDirect(day.total)}
                        </div>
                      )}
                      <div
                        className={`w-full rounded-t transition-all duration-500 ${
                          day.total > 0
                            ? "bg-gradient-to-t from-primary/50 to-primary"
                            : "bg-white/5"
                        }`}
                        style={{ height: `${barH}%` }}
                      />
                    </div>
                  );
                })}
              </div>
              {/* X-axis labels */}
              <div className="flex justify-between text-[9px] text-on-surface-variant/50 font-label-caps mt-2">
                {chartDays.length <= 14 ? (
                  chartDays.map((d, i) => (
                    <span key={i} className="flex-1 text-center truncate">{d.label}</span>
                  ))
                ) : (
                  <>
                    <span>{chartDays[0]?.label}</span>
                    <span>{chartDays[Math.floor(chartDays.length / 2)]?.label}</span>
                    <span>{chartDays[chartDays.length - 1]?.label}</span>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Demographics */}
        <div className="col-span-12 lg:col-span-4 bg-[#1C1F26]/40 backdrop-blur-[20px] border border-white/5 rounded-xl p-8 flex flex-col min-h-[280px]">
          <h3 className="font-label-caps text-label-caps text-on-surface-variant flex items-center gap-2 mb-6">
            <span className="material-symbols-outlined text-[18px] text-primary">public</span>
            Backer Demographics
          </h3>

          {topCountries.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center">
              <span className="material-symbols-outlined text-4xl text-on-surface-variant/20 mb-2">bar_chart</span>
              <p className="text-sm text-on-surface-variant/50 max-w-[160px]">
                Demographics will appear once your campaign receives backers.
              </p>
            </div>
          ) : (
            <div className="space-y-3 flex-1">
              {topCountries.map(([country, amount], i) => (
                <div key={country}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-on-surface font-medium">{country}</span>
                    <span className="text-primary font-bold">{formatDirect(amount)}</span>
                  </div>
                  <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-primary/50 to-primary rounded-full transition-all duration-700"
                      style={{ width: `${(amount / maxCountryAmount) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
              <p className="text-[10px] text-on-surface-variant/40 pt-2">
                Top {topCountries.length} countries by amount donated
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── Recent Supporters Table ──────────────────────────────────────── */}
      <div className="col-span-12 bg-[#1C1F26]/40 backdrop-blur-[20px] border border-white/5 rounded-xl flex flex-col overflow-hidden">
        <div className="p-6 border-b border-white/5 flex justify-between items-center bg-white/[0.01]">
          <h3 className="font-label-caps text-label-caps text-on-surface-variant flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-primary">receipt_long</span>
            Recent Supporter Pledges
          </h3>
          <span className="text-[11px] font-label-caps text-on-surface-variant">
            Total Backers: {totalBackers}
          </span>
        </div>

        <div className="overflow-x-auto">
          {recentPayments.length === 0 ? (
            <div className="text-center py-16">
              <span className="material-symbols-outlined text-4xl text-on-surface-variant/30 mb-3 block">inbox</span>
              <p className="text-sm text-on-surface-variant/60">
                No backers yet. Share your campaign to get your first supporter!
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/5 bg-white/[0.01]">
                  <th className="p-4 pl-6 font-label-caps text-[10px] text-on-surface-variant font-medium">Backer</th>
                  <th className="p-4 font-label-caps text-[10px] text-on-surface-variant font-medium">Amount</th>
                  <th className="p-4 font-label-caps text-[10px] text-on-surface-variant font-medium">Location</th>
                  <th className="p-4 font-label-caps text-[10px] text-on-surface-variant font-medium">Message</th>
                  <th className="p-4 pr-6 font-label-caps text-[10px] text-on-surface-variant font-medium text-right">Date</th>
                </tr>
              </thead>
              <tbody className="font-body-md text-sm">
                {recentPayments.map((tx, idx) => (
                  <tr
                    key={idx}
                    className="border-b border-white/[0.03] last:border-0 hover:bg-white/[0.01] transition-colors group"
                  >
                    <td className="p-4 pl-6">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg border border-white/10 overflow-hidden shrink-0 flex items-center justify-center text-on-surface bg-white/5 text-[10px] font-bold font-label-caps uppercase">
                          {(tx.anonymous ? "AN" : (tx.donor_name || "?").substring(0, 2))}
                        </div>
                        <div>
                          <span className="text-on-surface group-hover:text-primary font-semibold transition-colors block">
                            {tx.anonymous ? "Anonymous" : (tx.donor_name || "Anonymous")}
                          </span>
                          {tx.donor_email && !tx.anonymous && (
                            <span className="text-[10px] text-on-surface-variant/50">{tx.donor_email}</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="text-on-surface font-bold">{formatMoney(tx.amount || 0, 0, tx.currency || currency)}</span>
                    </td>
                    <td className="p-4 text-on-surface-variant text-xs">
                      {[tx.donor_state, tx.donor_country].filter(Boolean).join(", ") || "—"}
                    </td>
                    <td className="p-4 text-on-surface-variant text-xs max-w-[180px]">
                      {tx.supporter_message ? (
                        <span className="line-clamp-1 italic">&ldquo;{tx.supporter_message}&rdquo;</span>
                      ) : (
                        <span className="text-on-surface-variant/30">—</span>
                      )}
                    </td>
                    <td className="p-4 pr-6 text-on-surface-variant text-right text-xs whitespace-nowrap">
                      {tx.created_at
                        ? new Date(tx.created_at).toLocaleDateString(LOCALE, {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

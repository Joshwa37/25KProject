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
  const { currency, config, format } = useCurrency();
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
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary mb-4" />
        <p className="text-xs font-mono uppercase tracking-wider text-[#9DA3AE]">Loading production analytics...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in text-left">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-white/[0.08]">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-primary mb-1">
            Studio Accounting · {profile?.role ? profile.role.toUpperCase() : "CREATOR"} ({profile?.full_name || "Profile"})
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F0F0F3] tracking-tight">
            Audience & Payout Analytics
          </h1>
          <p className="text-xs text-champagne/90 mt-1.5">
            Production contributions, donor velocity, and global supporter breakdown.
          </p>
        </div>
      </header>


      {/* ── KPI Row ────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            icon: "payments",
            label: "Total Raised",
            value: format(totalFunds),
            sub: `${payments.length} pledge${payments.length !== 1 ? "s" : ""}`,
          },
          {
            icon: "group",
            label: "Total Backers",
            value: totalBackers.toString(),
            sub: "unique patrons",
          },
          {
            icon: "avg_pace",
            label: "Avg Contribution",
            value: avgDonation > 0 ? format(avgDonation) : "—",
            sub: "per backer",
          },
          {
            icon: "star",
            label: "Largest Pledge",
            value: maxDonation > 0 ? format(maxDonation) : "—",
            sub: "single pledge",
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-[#0F1115] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between gap-3 hover:border-white/20 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="material-symbols-outlined text-primary text-xl">{kpi.icon}</span>
              <span className="font-mono text-[10px] uppercase text-[#6B7280]">USD</span>
            </div>
            <div>
              <p className="font-mono text-[11px] text-[#9DA3AE] uppercase tracking-wider mb-1">
                {kpi.label}
              </p>
              <p className="text-xl sm:text-2xl font-bold font-mono text-[#F0F0F3] tracking-tight">{kpi.value}</p>
              <p className="text-[11px] text-[#6B7280] mt-0.5">{kpi.sub}</p>
            </div>
          </div>
        ))}
      </div>



      {/* ── Velocity Chart + Demographics ────────────────────────────────── */}
      <div className="grid grid-cols-12 gap-6">

        {/* Velocity Chart */}
        <div className="col-span-12 lg:col-span-8 bg-[#0F1115] border border-white/[0.08] rounded-xl p-6 sm:p-7 flex flex-col min-h-[300px]">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/[0.08]">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-lg">show_chart</span>
              <h3 className="text-sm font-semibold text-[#F0F0F3]">
                Pledge Velocity
              </h3>
            </div>
            <div className="flex gap-1.5">
              {(["7D", "30D", "ALL"] as VelocityRange[]).map((r) => (
                <button
                  key={r}
                  onClick={() => setVelocityRange(r)}
                  className={`font-mono text-xs px-3 py-1 rounded-md transition-all cursor-pointer ${
                    velocityRange === r
                      ? "bg-primary text-[#08090B] font-semibold"
                      : "border border-white/10 text-[#9DA3AE] hover:text-[#F0F0F3] bg-white/[0.02]"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {chartDays.every((d) => d.total === 0) ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
              <span className="material-symbols-outlined text-4xl text-white/10 mb-2">bar_chart</span>
              <p className="text-xs text-[#6B7280]">No pledges recorded for this timeframe.</p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-end pt-4">
              {/* Bar chart */}
              <div className="relative flex items-end gap-1" style={{ height: "130px" }}>
                {chartDays.map((day, i) => {
                  const heightPct = maxBarValue > 0 ? (day.total / maxBarValue) * 100 : 0;
                  const barH = day.total > 0 ? Math.max(Math.round(heightPct), 6) : 2;
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center justify-end h-full group relative">
                      {/* Hover tooltip */}
                      {day.total > 0 && (
                        <div className="absolute bottom-full mb-1.5 left-1/2 -translate-x-1/2 hidden group-hover:flex bg-[#121419] border border-white/15 rounded-md px-2.5 py-1 text-[11px] text-primary font-mono font-semibold whitespace-nowrap shadow-xl z-10">
                          {format(day.total)}
                        </div>
                      )}
                      <div
                        className={`w-full rounded-t transition-colors ${
                          day.total > 0
                            ? "bg-primary hover:bg-gold-hover cursor-pointer"
                            : "bg-white/5"
                        }`}
                        style={{ height: `${barH}%` }}
                      />
                    </div>
                  );
                })}
              </div>
              {/* X-axis labels */}
              <div className="flex justify-between text-[10px] text-[#6B7280] font-mono mt-3 pt-2 border-t border-white/[0.04]">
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
        <div className="col-span-12 lg:col-span-4 bg-[#0F1115] border border-white/[0.08] rounded-xl p-6 sm:p-7 flex flex-col min-h-[300px]">
          <div className="flex items-center gap-2 mb-6 pb-4 border-b border-white/[0.08]">
            <span className="material-symbols-outlined text-primary text-lg">public</span>
            <h3 className="text-sm font-semibold text-[#F0F0F3]">
              Backer Demographics
            </h3>
          </div>

          {topCountries.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
              <span className="material-symbols-outlined text-4xl text-white/10 mb-2">public</span>
              <p className="text-xs text-[#6B7280] max-w-[180px]">
                Regional data will appear as contributions are received.
              </p>
            </div>
          ) : (
            <div className="space-y-4 flex-1">
              {topCountries.map(([country, amount]) => (
                <div key={country}>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-[#F0F0F3] font-medium">{country}</span>
                    <span className="text-primary font-mono font-semibold">{format(amount)}</span>
                  </div>
                  <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-700"
                      style={{ width: `${(amount / maxCountryAmount) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
              <p className="text-[11px] text-[#6B7280] pt-2">
                Top {topCountries.length} countries by contribution amount
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── Recent Supporters Table ──────────────────────────────────────── */}
      <div className="bg-[#0F1115] border border-white/[0.08] rounded-xl flex flex-col overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-white/[0.08] flex justify-between items-center">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-lg">receipt_long</span>
            <h3 className="text-sm font-semibold text-[#F0F0F3]">
              Recent Supporter Pledges
            </h3>
          </div>
          <span className="text-xs font-mono text-[#9DA3AE]">
            Total Backers: <strong className="text-[#F0F0F3]">{totalBackers}</strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          {recentPayments.length === 0 ? (
            <div className="text-center py-16">
              <span className="material-symbols-outlined text-4xl text-white/10 mb-2 block">inbox</span>
              <p className="text-xs text-[#6B7280]">
                No backers recorded yet. Share your campaign to receive your first pledge.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.06] bg-[#0C0E12]">
                  <th className="py-3 px-5 font-mono text-[10px] uppercase tracking-wider text-[#9DA3AE] font-medium">Backer</th>
                  <th className="py-3 px-5 font-mono text-[10px] uppercase tracking-wider text-[#9DA3AE] font-medium">Amount</th>
                  <th className="py-3 px-5 font-mono text-[10px] uppercase tracking-wider text-[#9DA3AE] font-medium">Location</th>
                  <th className="py-3 px-5 font-mono text-[10px] uppercase tracking-wider text-[#9DA3AE] font-medium">Message</th>
                  <th className="py-3 px-5 font-mono text-[10px] uppercase tracking-wider text-[#9DA3AE] font-medium text-right">Date</th>
                </tr>
              </thead>
              <tbody className="text-xs">
                {recentPayments.map((tx, idx) => (
                  <tr
                    key={idx}
                    className="border-b border-white/[0.04] last:border-0 hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-md border border-white/10 overflow-hidden shrink-0 flex items-center justify-center text-[#F0F0F3] bg-white/5 text-[10px] font-mono uppercase">
                          {(tx.anonymous ? "AN" : (tx.donor_name || "?").substring(0, 2))}
                        </div>
                        <div>
                          <span className="text-[#F0F0F3] font-medium block">
                            {tx.anonymous ? "Anonymous Patron" : (tx.donor_name || "Anonymous")}
                          </span>
                          {tx.donor_email && !tx.anonymous && (
                            <span className="text-[10px] text-[#6B7280]">{tx.donor_email}</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="font-mono font-semibold text-[#F0F0F3]">{formatMoney(tx.amount || 0, 0)}</span>
                    </td>
                    <td className="py-3.5 px-5 text-[#9DA3AE]">
                      {[tx.donor_state, tx.donor_country].filter(Boolean).join(", ") || "—"}
                    </td>
                    <td className="py-3.5 px-5 text-[#9DA3AE] max-w-[200px]">
                      {tx.supporter_message ? (
                        <span className="line-clamp-1 italic text-white/80">&ldquo;{tx.supporter_message}&rdquo;</span>
                      ) : (
                        <span className="text-[#6B7280]">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-[#9DA3AE] text-right font-mono text-[11px] whitespace-nowrap">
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

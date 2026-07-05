"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";

export default function CreatorAnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [transactions, setTransactions] = useState<any[]>([]);

  const fetchAnalyticsData = async (userId: string) => {
    try {
      // 1. Fetch current creator profile
      const { data: profileData, error: profileErr } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();

      if (profileErr) throw profileErr;
      setProfile(profileData);

      // 2. Fetch real donations from DB (donations table)
      const { data: donationsData } = await supabase
        .from("donations")
        .select("*")
        .eq("creator_id", userId)
        .order("created_at", { ascending: false })
        .limit(20);

      setTransactions(donationsData || []);
    } catch (err: any) {
      console.error("Error fetching analytics data:", err.message);
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        fetchAnalyticsData(session.user.id);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        fetchAnalyticsData(session.user.id);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center w-full relative z-10 py-40">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mb-4"></div>
        <p className="font-body-md text-on-surface-variant">Loading workspace analytics...</p>
      </div>
    );
  }

  // Calculate total from real transactions only
  const calculatedTotalRevenue = transactions.reduce((acc: number, curr: any) => {
    return acc + (curr.amount || 0);
  }, 0);

  return (
    <div className="space-y-8 animate-fade-in text-left">
      {/* Header Area */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-white/5">
        <div>
          <p className="font-label-caps text-label-caps text-primary mb-2">
            Workspace: {profile?.role?.toUpperCase()} ({profile?.full_name})
          </p>
          <h1 className="font-headline-md text-headline-md text-on-surface tracking-tight">
            Audience & Payout Analytics
          </h1>
        </div>
        <Link
          href="/membership"
          title="Payout requests will be available once your campaign reaches its funding goal."
          className="bg-transparent border border-white/10 hover:border-primary text-on-surface hover:text-primary transition-all duration-200 font-button-text text-button-text px-6 py-3 rounded flex items-center gap-2 group cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">receipt_long</span>
          Manage Membership
        </Link>
      </header>

      {/* Bento Grid Content */}
      <div className="grid grid-cols-12 gap-gutter">
        {/* Total Funds Raised */}
        <div className="col-span-12 lg:col-span-4 bg-[#1C1F26]/40 backdrop-blur-[20px] border border-white/5 rounded-xl p-8 flex flex-col justify-between relative overflow-hidden group transition-all duration-500 min-h-[220px]">
          <div className="relative z-10 flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <h3 className="font-label-caps text-label-caps text-on-surface-variant flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-primary">monetization_on</span>
                Total Funds Raised
              </h3>
              <span className="border border-primary/40 text-primary font-label-caps text-[10px] px-2 py-0.5 rounded bg-primary/5">
                ACTIVE COHORT
              </span>
            </div>
            <div className="my-6">
              <span className="font-display-lg text-display-lg text-on-surface tracking-tight">
                ₹{calculatedTotalRevenue.toLocaleString("en-IN")}
              </span>
            </div>
            <p className="font-body-md text-body-md text-primary flex items-center gap-1">
              <span className="material-symbols-outlined text-[18px] text-primary">trending_up</span>
              +{transactions.length} new backers in DB
            </p>
          </div>
          <div className="absolute bottom-0 right-0 w-48 h-20 opacity-30 pointer-events-none z-0">
            <svg className="w-full h-full text-primary" viewBox="0 0 100 45" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M0 40 C30 38, 60 15, 100 8" stroke="currentColor" strokeWidth="1.5" />
              <path d="M0 35 C30 33, 60 10, 100 3" stroke="currentColor" strokeWidth="0.75" strokeDasharray="2 2" />
            </svg>
          </div>
        </div>

        {/* Donation Velocity (Last 30 Days) */}
        <div className="col-span-12 lg:col-span-8 bg-[#1C1F26]/40 backdrop-blur-[20px] border border-white/5 rounded-xl p-8 flex flex-col relative overflow-hidden min-h-[220px]">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-label-caps text-label-caps text-on-surface-variant flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-primary">show_chart</span>
              Donation Velocity (Last 30 Days)
            </h3>
            <div className="flex gap-2">
              <button className="font-label-caps text-[10px] text-on-surface-variant hover:text-primary transition-colors px-2 py-0.5">
                1W
              </button>
              <button className="font-label-caps text-[10px] text-primary border border-primary/50 bg-primary/5 px-2 py-0.5 rounded">
                1M
              </button>
              <button className="font-label-caps text-[10px] text-on-surface-variant hover:text-primary transition-colors px-2 py-0.5">
                ALL
              </button>
            </div>
          </div>
          
          <div className="flex-1 flex flex-col justify-end mt-4">
            <div className="relative w-full h-24 flex items-end">
              <div className="absolute left-0 top-0 bottom-0 flex flex-col justify-between text-on-surface-variant text-[10px] font-label-caps text-left pointer-events-none z-10">
                <span>₹10K</span>
                <span>₹5K</span>
                <span>₹0</span>
              </div>
              
              <div className="flex-grow h-full ml-10 relative">
                <div className="absolute inset-x-0 top-0 border-t border-white/[0.05] border-dashed"></div>
                <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t border-white/[0.05] border-dashed"></div>
                <div className="absolute inset-x-0 bottom-0 border-t border-white/[0.05] border-dashed"></div>
                
                <div className="absolute inset-x-0 bottom-0 h-[2px] flex items-center justify-between px-2">
                  <div className="w-full h-full bg-primary relative">
                    <div className="absolute left-[5%] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-primary border-2 border-[#1C1F26] shadow-[0_0_8px_rgba(242,202,80,0.5)]"></div>
                    <div className="absolute left-[50%] -translate-x-1/2 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-primary border-2 border-[#1C1F26] shadow-[0_0_8px_rgba(242,202,80,0.5)]"></div>
                    <div className="absolute right-[5%] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-primary border-2 border-[#1C1F26] shadow-[0_0_8px_rgba(242,202,80,0.5)]"></div>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="flex justify-between mt-3 pl-12 pr-4 font-label-caps text-[10px] text-on-surface-variant">
              <span>{new Date(new Date().getFullYear(), new Date().getMonth(), 1).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
              <span>{new Date(new Date().getFullYear(), new Date().getMonth(), 15).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
              <span>{new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
            </div>
          </div>
        </div>

        <div className="col-span-12 lg:col-span-4 bg-[#1C1F26]/40 backdrop-blur-[20px] border border-white/5 rounded-xl p-8 flex flex-col justify-between min-h-[380px]">
          <div>
            <h3 className="font-label-caps text-label-caps text-on-surface-variant flex items-center gap-2 mb-6">
              <span className="material-symbols-outlined text-[18px] text-primary">public</span>
              Backer Demographics
            </h3>
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <span className="material-symbols-outlined text-4xl text-on-surface-variant/30 mb-3">bar_chart</span>
              <p className="text-sm text-on-surface-variant/60 max-w-[180px]">
                Demographics will appear once your campaign receives backers.
              </p>
            </div>
          </div>
          <button className="mt-8 w-full border border-primary/45 text-primary hover:text-primary hover:border-primary hover:bg-primary/5 font-button-text text-button-text py-2.5 rounded-lg active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer">
            View Full Analytics
            <span className="material-symbols-outlined text-[16px] text-primary">arrow_outward</span>
          </button>
        </div>

        {/* Recent Transactions Table */}
        <div className="col-span-12 lg:col-span-8 bg-[#1C1F26]/40 backdrop-blur-[20px] border border-white/5 rounded-xl flex flex-col justify-between overflow-hidden min-h-[380px]">
          <div>
            <div className="p-6 border-b border-white/5 flex justify-between items-center bg-white/[0.01]">
              <h3 className="font-label-caps text-label-caps text-on-surface-variant flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-primary">receipt_long</span>
                Recent Supporter Pledges
              </h3>
              <span className="text-[11px] font-label-caps text-on-surface-variant">
                Total Backers: {transactions.length}
              </span>
            </div>
            
            <div className="overflow-x-auto">
              {transactions.length === 0 ? (
                <div className="text-center py-16">
                  <span className="material-symbols-outlined text-4xl text-on-surface-variant/30 mb-3 block">inbox</span>
                  <p className="text-sm text-on-surface-variant/60">No backers yet. Share your campaign to get your first supporter!</p>
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/5 bg-white/[0.01]">
                      <th className="p-4 pl-6 font-label-caps text-[10px] text-on-surface-variant font-medium">Backer</th>
                      <th className="p-4 font-label-caps text-[10px] text-on-surface-variant font-medium">Amount</th>
                      <th className="p-4 font-label-caps text-[10px] text-on-surface-variant font-medium">Reward Tier / Subscription</th>
                      <th className="p-4 pr-6 font-label-caps text-[10px] text-on-surface-variant font-medium text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="font-body-md text-sm">
                    {transactions.map((tx: any, idx: number) => (
                      <tr
                        key={idx}
                        className="border-b border-white/[0.03] last:border-0 hover:bg-white/[0.01] transition-colors group"
                      >
                        <td className="p-4 pl-6 flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg border border-white/10 overflow-hidden shrink-0 flex items-center justify-center text-on-surface bg-white/5 text-[10px] font-bold font-label-caps uppercase">
                            {(tx.backer_name || tx.name || "?").substring(0, 2)}
                          </div>
                          <span className="text-on-surface group-hover:text-primary font-semibold transition-colors">
                            {tx.backer_name || tx.name || "Anonymous"}
                          </span>
                        </td>
                        <td className="p-4 text-on-surface font-medium">
                          ₹{(tx.amount || 0).toLocaleString("en-IN")}
                        </td>
                        <td>
                          <span className="inline-block border px-2.5 py-0.5 rounded-sm font-label-caps text-[9px] bg-primary/10 border-primary/30 text-primary">
                            {tx.tier || tx.reward_tier || "Backer"}
                          </span>
                        </td>
                        <td className="p-4 pr-6 text-on-surface-variant text-right text-xs">
                          {tx.created_at ? new Date(tx.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : tx.date || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

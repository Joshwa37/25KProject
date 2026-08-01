"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState("All");

  useEffect(() => {
    const fetchCampaigns = async () => {
      try {
        const { data, error } = await supabase
          .from("campaigns")
          .select("*")
          .order("created_at", { ascending: false });

        if (error) throw error;
        setCampaigns(data || []);
      } catch (err: any) {
        console.error("Failed to fetch campaigns:", err.message);
        setCampaigns([]);
      } finally {
        setLoading(false);
      }
    };

    fetchCampaigns();
  }, []);

  // Compute live days remaining from deadline (or created_at + days_left)
  const getDaysLeft = (c: any) => {
    if (c.deadline) {
      const diff = new Date(c.deadline).getTime() - Date.now();
      return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
    }
    if (c.created_at) {
      const created = new Date(c.created_at).getTime();
      const daysAllowed = c.days_left || 30;
      const deadlineTime = created + daysAllowed * 24 * 60 * 60 * 1000;
      const diff = deadlineTime - Date.now();
      return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
    }
    return c.days_left ?? 0;
  };

  const categories = ["All", "Feature Films", "Documentary", "Short Films", "Web Series", "VFX & Animation"];

  // Filter out closed or expired campaigns (days_left === 0 or status === 'Closed')
  const activeCampaignsOnly = campaigns.filter((c) => c.status !== "Closed" && getDaysLeft(c) > 0);

  const filtered = activeFilter === "All"
    ? activeCampaignsOnly
    : activeCampaignsOnly.filter((c) =>
        (c.genre || []).some((g: string) => g.toLowerCase().includes(activeFilter.toLowerCase()))
      );

  const formatAmount = (amount: number) => {
    if (!amount) return "₹0";
    return `₹${amount.toLocaleString("en-IN")}`;
  };

  const getProgress = (raised: number, goal: number) => {
    if (!goal) return 0;
    return Math.min(Math.round((raised / goal) * 100), 100);
  };


  return (
    <div className="flex-grow pb-24">
      {/* 1. Cinematic Header Banner */}
      <section className="w-full relative overflow-hidden bg-[#090a0c] border-b border-white/5 py-16 md:py-24 mb-12">
        <div className="absolute right-0 top-0 bottom-0 w-full md:w-1/2 h-full z-0 hidden md:block">
          <img
            className="object-cover object-center w-full h-full opacity-70"
            alt="Director's chair and studio spotlight set"
            src="/campaigns_banner_bg.png"
          />
          <div className="absolute inset-y-0 left-0 w-32 bg-gradient-to-r from-[#090a0c] to-transparent"></div>
        </div>

        <div className="relative z-10 max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop w-full flex flex-col gap-4">
          <div className="text-primary font-label-caps text-xs tracking-widest uppercase flex items-center gap-2">
            Discover Campaigns <span className="w-6 h-[1px] bg-primary/40"></span>
          </div>
          <h1 className="font-display-lg text-4xl md:text-5xl text-on-surface font-extrabold tracking-tight uppercase leading-tight max-w-2xl">
            Invest in <span className="text-primary">Stories</span> That Matter.
          </h1>
          <p className="font-body-lg text-body-lg text-on-surface-variant/80 max-w-xl leading-relaxed">
            Explore film projects from visionary creators across multiple disciplines and support the stories that inspire.
          </p>
        </div>
      </section>

      {/* 2. Content Section */}
      <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full relative z-10">
        {/* Header & Filters */}
        <header className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-white/5">
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveFilter(cat)}
                className={`font-label-caps text-[11px] tracking-wider border rounded-full px-4 py-2 hover:border-primary transition-all duration-300 ${
                  activeFilter === cat
                    ? "bg-primary/10 border-primary text-primary"
                    : "bg-surface-container/40 border-white/10 text-on-surface-variant hover:text-primary"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-sm text-on-surface-variant/60 font-label-caps">
            {loading ? "Loading..." : `${filtered.length} campaign${filtered.length !== 1 ? "s" : ""}`}
          </div>
        </header>

        {/* Loading State */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-32">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary mb-4"></div>
            <p className="text-on-surface-variant text-sm">Loading campaigns...</p>
          </div>
        )}

        {/* Empty State */}
        {!loading && campaigns.length === 0 && (
          <div className="text-center py-32 bg-surface-container/10 rounded-2xl border border-white/5">
            <span className="material-symbols-outlined text-5xl text-on-surface-variant mb-4 block">movie_creation</span>
            <h3 className="font-headline-sm text-on-surface mb-2">No Campaigns Yet</h3>
            <p className="text-sm text-on-surface-variant max-w-sm mx-auto mb-8">
              Be the first to launch a film campaign and get backed by supporters who believe in your story.
            </p>
            <Link
              href="/login"
              className="bg-primary text-[#0F1115] font-button-text text-button-text px-6 py-3 rounded hover:bg-surface-tint transition-all inline-flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              Launch Your Campaign
            </Link>
          </div>
        )}

        {/* Campaign Grid */}
        {!loading && filtered.length > 0 && (
          <div className="relative">
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 relative z-10">
              {filtered.map((camp) => {
                const progress = getProgress(camp.raised_amount, camp.goal_amount);
                return (
                  <Link
                    href={`/campaigns/${camp.id}`}
                    key={camp.id}
                    className="group glass-panel border border-white/5 hover:border-primary/15 rounded-2xl overflow-hidden flex flex-col hover:shadow-[0_4px_24px_rgba(242,202,80,0.05)] transition-all duration-300 relative cursor-pointer"
                  >
                    {/* Card Image */}
                    <div className="relative w-full aspect-[4/3] md:aspect-[1.4] overflow-hidden">
                      <div className="absolute top-3 left-3 z-10 bg-background/80 border border-primary/30 text-primary rounded-full px-3 py-1 flex items-center gap-1 shadow-md backdrop-blur-sm">
                        <span className="material-symbols-outlined text-xs">schedule</span>
                        <span className="font-label-caps text-[9px] font-bold tracking-wider">
                          {getDaysLeft(camp)} Days Left
                        </span>

                      </div>
                      <div className="absolute top-3 right-3 z-10 bg-black/50 backdrop-blur-md text-primary w-8 h-8 rounded-full flex items-center justify-center border border-white/10 hover:text-white cursor-pointer transition-colors shadow-md">
                        <span className="material-symbols-outlined text-[16px]">bookmark</span>
                      </div>
                      {camp.cover_image_url ? (
                        <div
                          className="w-full h-full bg-cover bg-center group-hover:scale-102 transition-transform duration-500 opacity-80 group-hover:opacity-100"
                          style={{ backgroundImage: `url('${camp.cover_image_url}')` }}
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-primary/10 to-surface-container flex items-center justify-center">
                          <span className="material-symbols-outlined text-4xl text-on-surface-variant/30">movie</span>
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-surface-container via-surface-container/20 to-transparent"></div>
                    </div>

                    {/* Card Body */}
                    <div className="p-5 flex-grow flex flex-col justify-between">
                      <div>
                        {/* Genre tags */}
                        <div className="flex gap-2 mb-3 flex-wrap">
                          {(camp.genre || []).slice(0, 2).map((g: string) => (
                            <span key={g} className="bg-surface/50 border border-primary/20 rounded px-2 py-0.5 font-label-caps text-[9px] text-primary tracking-wider font-bold">
                              {g}
                            </span>
                          ))}
                        </div>
                        <h2 className="font-headline-sm text-base md:text-lg text-on-surface line-clamp-1 mb-1 font-bold group-hover:text-primary transition-colors uppercase">
                          {camp.title}
                        </h2>
                        {camp.creator_name && (
                          <div className="flex items-center gap-1.5 mt-1.5">
                            <span className="font-body-md text-xs text-on-surface-variant/80">by {camp.creator_name}</span>
                            <span className="material-symbols-outlined text-primary text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>
                          </div>
                        )}
                        {camp.description && (
                          <p className="font-body-md text-xs text-on-surface-variant/80 mt-3 line-clamp-2 leading-relaxed">
                            {camp.description}
                          </p>
                        )}
                      </div>

                      <div className="mt-6">
                        <div className="flex justify-between font-label-caps text-[10px] text-on-surface-variant mb-2 font-bold uppercase tracking-wider">
                          <span>{formatAmount(camp.raised_amount)} raised</span>
                          <span className="text-primary">{progress}% funded</span>
                        </div>
                        <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden border border-white/5 mb-6">
                          <div
                            className="h-full bg-gradient-to-r from-secondary to-primary rounded-full transition-all duration-500"
                            style={{ width: `${progress}%` }}
                          ></div>
                        </div>
                        <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-4 text-center">
                          <div className="flex flex-col items-center gap-1.5 pr-1 border-r border-white/10">
                            <span className="material-symbols-outlined text-primary text-[18px]">group</span>
                            <span className="font-bold text-on-surface text-xs mt-0.5">{camp.backers_count ?? 0}</span>
                            <span className="font-label-caps text-[9px] text-on-surface-variant/80 tracking-wider">Backers</span>
                          </div>
                          <div className="flex flex-col items-center gap-1.5 px-1 border-r border-white/10">
                            <span className="material-symbols-outlined text-primary text-[18px]">schedule</span>
                            <span className="font-bold text-on-surface text-xs mt-0.5">{camp.days_left ?? 0}</span>
                            <span className="font-label-caps text-[9px] text-on-surface-variant/80 tracking-wider">Days Left</span>
                          </div>
                          <div className="flex flex-col items-center gap-1.5 pl-1">
                            <span className="material-symbols-outlined text-primary text-[18px]">track_changes</span>
                            <span className="font-bold text-on-surface text-xs mt-0.5">{formatAmount(camp.goal_amount)}</span>
                            <span className="font-label-caps text-[9px] text-on-surface-variant/80 tracking-wider">Goal</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </section>
          </div>
        )}

        {/* Bottom CTA Panel */}
        <div className="mt-16 border border-white/10 rounded-2xl bg-surface-container/10 p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-4 text-left">
            <div className="w-12 h-12 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary flex-shrink-0">
              <svg viewBox="0 0 24 24" className="w-6 h-6 text-primary flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="6" width="20" height="14" rx="2" />
                <path d="M2 10h20" />
              </svg>
            </div>
            <div>
              <h3 className="font-bold text-on-surface text-lg">Have a project to fund?</h3>
              <p className="text-sm text-on-surface-variant/80 mt-1 max-w-xl">
                Submit your campaign and get discovered by backers who believe in your vision.
              </p>
            </div>
          </div>
          <Link
            href="/login"
            className="px-6 py-3 border border-primary/40 hover:border-primary text-primary hover:bg-primary/5 transition-all duration-300 font-button-text text-button-text font-bold rounded-lg flex items-center gap-2 flex-shrink-0"
          >
            Submit Your Campaign
            <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

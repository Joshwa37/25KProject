"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { getDaysLeft, getProgress } from "@/lib/campaign";
import { useCurrency } from "@/context/CurrencyContext";
import { errorMessage } from "@/lib/types";
import type { Campaign } from "@/lib/types";
import type { User } from "@supabase/supabase-js";

/** A campaign row plus the creator's display name, resolved by join. */
type CampaignWithCreator = Campaign & {
  creator_name?: string | null;
  profiles?: { full_name: string | null } | null;
};

export default function CampaignsPage() {
  const { format } = useCurrency();
  const [campaigns, setCampaigns] = useState<CampaignWithCreator[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState("All");
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const fetchCampaigns = async () => {
      try {
        // The creator's name is joined from profiles — the card used to read a
        // nonexistent `creator_name` column on campaigns directly, so the
        // author line was always blank.
        const { data, error } = await supabase
          .from("campaigns")
          .select("*, profiles:creator_id ( full_name )")
          .eq("status", "Funding Live")
          .order("created_at", { ascending: false });

        if (error) throw error;
        const normalized = (data || []).map((row) => ({
          ...row,
          creator_name: row.profiles?.full_name ?? null,
        }));
        setCampaigns(normalized);
      } catch (err) {
        console.error("Failed to fetch campaigns:", errorMessage(err));
        setCampaigns([]);
      } finally {
        setLoading(false);
      }
    };

    fetchCampaigns();
  }, []);

  // Compute live days remaining from deadline (or created_at + days_left)

  const categories = ["All", "Feature Films", "Documentary", "Short Films", "Web Series", "VFX & Animation"];

  // Filter out closed or expired campaigns (days_left === 0 or status === 'Closed')
  const activeCampaignsOnly = campaigns.filter((c) => c.status !== "Closed" && getDaysLeft(c) > 0);

  const filtered = activeFilter === "All"
    ? activeCampaignsOnly
    : activeCampaignsOnly.filter((c) =>
        (c.genre || []).some((g: string) => g.toLowerCase().includes(activeFilter.toLowerCase()))
      );

  return (
    <div className="flex-grow flex flex-col bg-[#08090B] text-on-surface antialiased pb-20">
      {/* 1. Cinematic Header Banner */}
      <section className="w-full relative overflow-hidden bg-[#0E1014] border-b border-white/[0.08] py-10 sm:py-12 md:py-16 mb-8 sm:mb-10">
        <div className="absolute right-0 top-0 bottom-0 w-full md:w-1/2 h-full z-0 hidden md:block pointer-events-none">
          <img
            className="object-cover object-center w-full h-full opacity-40 brightness-75"
            alt="Director's chair and studio spotlight set"
            src="/campaigns_banner_bg.png"
          />
          <div className="absolute inset-y-0 left-0 w-32 bg-gradient-to-r from-[#0E1014] to-transparent"></div>
        </div>

        <div className="relative z-10 max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop w-full flex flex-col gap-3">
          <div className="text-primary font-mono text-[11px] tracking-[0.2em] uppercase flex items-center gap-2 font-semibold">
            <span>Discover Campaigns</span>
            <span className="w-8 h-px bg-primary/30"></span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl text-on-surface font-normal tracking-tight leading-tight max-w-2xl">
            Back <span className="italic text-primary">Stories</span> That Matter.
          </h1>
          <p className="font-sans text-text-secondary text-xs sm:text-sm md:text-base max-w-xl leading-relaxed">
            Directly fund independent filmmakers, creators, and cinema visionaries. Back real projects and receive behind-the-scenes rewards and official screening credits.
          </p>
        </div>
      </section>

      {/* 2. Content Section */}
      <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full relative z-10">
        {/* Header & Filters */}
        <header className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveFilter(cat)}
                className={`font-mono text-xs tracking-wider border rounded-md px-3.5 py-1.5 transition-colors cursor-pointer ${
                  activeFilter === cat
                    ? "bg-white/[0.08] border-primary/60 text-primary font-semibold"
                    : "bg-[#0E1014] border-white/10 text-text-secondary hover:text-on-surface hover:border-white/20"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-xs text-text-muted font-mono font-medium">
            {loading ? "Loading..." : `${filtered.length} active campaign${filtered.length !== 1 ? "s" : ""}`}
          </div>
        </header>

        {/* Loading State */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-24">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary mb-3"></div>
            <p className="text-text-secondary text-xs font-mono">Loading productions...</p>
          </div>
        )}

        {/* Empty State */}
        {!loading && campaigns.length === 0 && (
          <div className="text-center py-20 bg-[#0E1014] rounded-xl border border-white/[0.08] p-8 max-w-lg mx-auto">
            <span className="material-symbols-outlined text-4xl text-text-muted mb-3 block">movie</span>
            <h3 className="font-serif text-on-surface text-xl font-normal mb-2">No Active Campaigns</h3>
            <p className="text-xs text-text-secondary max-w-sm mx-auto mb-6 leading-relaxed">
              Be the first to launch an independent film campaign and connect with backers who believe in your artistic vision.
            </p>
            <Link
              href={user ? "/creator/campaigns" : "/login?redirectTo=/creator/campaigns"}
              className="bg-primary text-[#08090B] font-mono text-xs uppercase tracking-wider font-semibold px-5 py-2.5 rounded-md hover:bg-gold-hover transition-colors inline-flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-base">add</span>
              Launch Your Campaign
            </Link>
          </div>
        )}

        {/* Campaign Grid */}
        {!loading && filtered.length > 0 && (
          <div className="relative">
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8 relative z-10">
              {filtered.map((camp) => {
                const progress = getProgress(camp.raised_amount, camp.goal_amount);
                const daysLeft = getDaysLeft(camp);

                return (
                  <Link
                    key={camp.id}
                    href={`/campaigns/${camp.id}`}
                    className="group bg-[#0E1014] rounded-xl overflow-hidden hover:border-primary/40 transition-colors flex flex-col h-full border border-white/[0.08] block"
                  >
                    {/* Media Thumbnail */}
                    <div className="aspect-[16/10] w-full relative overflow-hidden bg-[#121418]">
                      {camp.cover_image_url ? (
                        <img
                          src={camp.cover_image_url}
                          alt={camp.title}
                          className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-all duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-[#121418]">
                          <span className="material-symbols-outlined text-3xl text-text-muted">movie</span>
                        </div>
                      )}
                      <span className="absolute top-3 left-3 bg-black/75 backdrop-blur-sm text-[10px] font-mono text-primary px-2 py-0.5 rounded border border-white/10 uppercase tracking-wider font-semibold">
                        {camp.project_type || "Film"}
                      </span>
                      <span className="absolute top-3 right-3 bg-black/75 backdrop-blur-sm text-[10px] font-mono text-on-surface px-2 py-0.5 rounded border border-white/10 uppercase tracking-wider font-semibold">
                        {daysLeft > 0 ? `${daysLeft}d left` : "Closed"}
                      </span>
                    </div>

                    {/* Body */}
                    <div className="p-6 flex flex-col justify-between flex-1">
                      <div>
                        {camp.creator_name && (
                          <p className="text-[11px] font-mono text-champagne/90 uppercase tracking-wider mb-1 font-medium truncate">
                            by {camp.creator_name}
                          </p>
                        )}
                        <h2 className="font-serif text-lg md:text-xl text-on-surface font-normal line-clamp-1 mb-2 group-hover:text-primary transition-colors">
                          {camp.title}
                        </h2>
                        <p className="text-xs text-text-secondary line-clamp-2 leading-relaxed mb-4 font-sans">
                          {camp.description || "Support this independent cinema production and bring bold artistic visions to the screen."}
                        </p>
                      </div>

                      <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
                        <div className="flex justify-between font-mono text-xs font-semibold">
                          <span className="text-on-surface">{format(camp.raised_amount)} raised</span>
                          <span className="text-primary">{progress}% funded</span>
                        </div>
                        <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary rounded-full transition-all duration-500"
                            style={{ width: `${Math.min(progress, 100)}%` }}
                          ></div>
                        </div>
                        <div className="flex justify-between items-center text-[11px] text-text-muted font-mono pt-1">
                          <span>Goal: {format(camp.goal_amount)}</span>
                          <span>{camp.backers_count ?? 0} backers</span>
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
        <div className="mt-14 border border-white/[0.08] rounded-xl bg-[#0E1014] p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-4 text-left">
            <div className="w-10 h-10 rounded-md bg-white/[0.04] border border-white/10 flex items-center justify-center text-primary flex-shrink-0">
              <span className="material-symbols-outlined text-xl">movie</span>
            </div>
            <div>
              <h3 className="font-serif text-xl text-on-surface font-normal">Have a project to fund?</h3>
              <p className="text-xs sm:text-sm text-text-secondary mt-0.5 max-w-xl font-sans">
                Submit your campaign and get discovered by backers who believe in your artistic vision.
              </p>
            </div>
          </div>
          <Link
            href={user ? "/creator/campaigns" : "/login?redirectTo=/creator/campaigns"}
            className="px-5 py-2.5 bg-primary text-[#08090B] hover:bg-gold-hover font-mono text-xs uppercase tracking-wider font-semibold rounded-md flex items-center gap-1.5 flex-shrink-0 transition-colors"
          >
            <span>Submit Your Campaign</span>
            <span className="material-symbols-outlined text-sm">arrow_forward</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

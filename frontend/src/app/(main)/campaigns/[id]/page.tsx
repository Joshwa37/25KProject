"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { getDaysLeft, getProgress } from "@/lib/campaign";
import { useCurrency } from "@/context/CurrencyContext";
import { formatMoney, formatDate } from "@/lib/money";
import { errorMessage } from "@/lib/types";
import type { Campaign } from "@/lib/types";

type CampaignWithCreator = Campaign & {
  profiles?: {
    id: string;
    full_name: string;
    role: string | null;
    bio: string | null;
  } | null;
};

type SupporterNote = {
  id: string;
  donor_name: string;
  amount: number;
  currency: string;
  supporter_message: string | null;
  created_at: string;
};

export default function CampaignDetailPage() {
  const params = useParams();
  const id = params?.id as string;
  const { format, currency } = useCurrency();

  const [campaign, setCampaign] = useState<CampaignWithCreator | null>(null);
  const [backers, setBackers] = useState<SupporterNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    const fetchCampaign = async () => {
      try {
        const { data, error: err } = await supabase
          .from("campaigns")
          .select("*, profiles:creator_id ( id, full_name, role, bio )")
          .eq("id", id)
          .maybeSingle();

        if (err) throw err;
        if (!data) {
          setError("Campaign not found or has been removed.");
        } else {
          setCampaign(data as CampaignWithCreator);
        }

        // Fetch recent public backers
        const { data: backerRows } = await supabase
          .from("payments")
          .select("id, donor_name, amount, currency, supporter_message, created_at")
          .eq("campaign_id", id)
          .eq("status", "success")
          .eq("anonymous", false)
          .order("created_at", { ascending: false })
          .limit(8);

        if (backerRows) {
          setBackers(backerRows as SupporterNote[]);
        }
      } catch (e) {
        console.error("Failed to fetch campaign:", errorMessage(e));
        setError("Failed to load campaign.");
      } finally {
        setLoading(false);
      }
    };
    fetchCampaign();
  }, [id]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary mb-4"></div>
        <p className="text-on-surface-variant text-sm font-label-caps">Loading campaign...</p>
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
        <span className="material-symbols-outlined text-5xl text-on-surface-variant/40 mb-4">movie_off</span>
        <h1 className="font-headline-sm text-on-surface mb-2">{error || "Campaign not found"}</h1>
        <p className="text-sm text-on-surface-variant max-w-sm mb-6">
          This campaign may have been removed or the link might be incorrect.
        </p>
        <Link
          href="/campaigns"
          className="bg-primary text-[#0F1115] font-button-text text-button-text px-6 py-2.5 rounded hover:bg-surface-tint transition-all"
        >
          Browse All Campaigns
        </Link>
      </div>
    );
  }

  const daysLeft = getDaysLeft(campaign);
  const progress = getProgress(campaign.raised_amount, campaign.goal_amount);
  const isClosed = campaign.status === "Closed" || daysLeft === 0;

  const effectiveDeadline = campaign.deadline
    ? campaign.deadline
    : campaign.created_at
    ? new Date(new Date(campaign.created_at).getTime() + (campaign.days_left ?? 30) * 86400000).toISOString()
    : null;

  return (
    <div className="flex-grow pb-16 text-left">
      {/* Back Link */}
      <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop pt-4 pb-2">
        <Link
          href="/campaigns"
          className="inline-flex items-center gap-2 text-sm font-label-caps text-on-surface-variant hover:text-primary transition-colors"
        >
          <span className="material-symbols-outlined text-sm">arrow_back</span>
          All Campaigns
        </Link>
      </div>

      {/* Campaign Hero Banner */}
      <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-2 sm:py-4">
        <div className="glass-panel rounded-2xl overflow-hidden border border-white/5 grid grid-cols-1 lg:grid-cols-12 gap-8 p-6 md:p-8">
          {/* Left: Info */}
          <div className="lg:col-span-7 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <span className="bg-primary/10 border border-primary/20 text-primary text-[10px] font-label-caps px-2.5 py-1 rounded">
                  {campaign.project_type || "Film"}
                </span>
                {(campaign.genre || []).map((g: string) => (
                  <span key={g} className="bg-white/5 border border-white/10 text-on-surface-variant text-[10px] font-label-caps px-2.5 py-1 rounded">
                    {g}
                  </span>
                ))}
                <span className={`text-[10px] font-label-caps font-bold px-2.5 py-1 rounded-full uppercase ml-auto flex items-center gap-1.5 ${
                  campaign.status === "Funding Live" && !isClosed
                    ? "bg-green-500/20 text-green-400 border border-green-500/30"
                    : isClosed
                    ? "bg-white/10 text-on-surface-variant border border-white/10"
                    : "bg-primary/20 text-primary border border-primary/30"
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${campaign.status === "Funding Live" && !isClosed ? "bg-green-400 animate-pulse" : "bg-on-surface-variant"}`} />
                  {isClosed ? "Campaign Closed" : campaign.status || "Funding Live"}
                </span>
              </div>
              <h1 className="font-display-lg text-2xl md:text-4xl text-primary font-bold uppercase tracking-tight mb-4">
                {campaign.title}
              </h1>
              {campaign.description && (
                <p className="font-body-md text-on-surface-variant leading-relaxed text-sm md:text-base mb-6">
                  {campaign.description}
                </p>
              )}
            </div>

            <div className="space-y-4">
              {campaign.location && (
                <div className="flex items-center gap-2 text-xs font-label-caps text-on-surface-variant/70 border-t border-white/5 pt-4">
                  <span className="material-symbols-outlined text-sm text-primary">location_on</span>
                  {campaign.location}
                </div>
              )}

              {/* Primary Donation / Contribution Action */}
              {!isClosed ? (
                <div className="pt-2">
                  <Link
                    href={`/campaigns/${id}/fund`}
                    className="inline-flex items-center gap-2 bg-primary text-[#0F1115] font-button-text text-button-text px-7 py-3 rounded-lg font-bold hover:brightness-110 shadow-[0_0_20px_rgba(242,202,80,0.25)] transition-all cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">volunteer_activism</span>
                    Back This Campaign
                  </Link>
                </div>
              ) : (
                <div className="pt-2">
                  <span className="inline-block px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-xs font-label-caps text-on-surface-variant">
                    Campaign has ended · Contributions are closed
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right: Cover Image / Key Art Poster */}
          <div className="lg:col-span-5 aspect-video lg:aspect-auto rounded-xl overflow-hidden bg-[#1c1d22] relative min-h-[240px] border border-white/5 shadow-2xl">
            {campaign.cover_image_url ? (
              <img
                className="w-full h-full object-cover"
                alt={`${campaign.title} Campaign Poster`}
                src={campaign.cover_image_url}
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-surface-container flex items-center justify-center">
                <span className="material-symbols-outlined text-6xl text-on-surface-variant/20">movie</span>
              </div>
            )}
            <span className="absolute bottom-3 left-3 bg-black/80 backdrop-blur-md text-[10px] font-label-caps text-primary px-2.5 py-1 rounded border border-primary/30 uppercase tracking-wider flex items-center gap-1 font-semibold">
              <span className="material-symbols-outlined text-[13px]">movie</span>
              Official Key Art
            </span>
          </div>
        </div>
      </div>

      {/* Funding Stats Bar */}
      <div className="bg-surface-container/30 border-b border-white/5">
        <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-6 grid grid-cols-2 md:grid-cols-5 gap-6">
          <div className="text-center">
            <p className="font-display-lg text-2xl md:text-3xl text-primary font-bold">{format(campaign.raised_amount)}</p>
            <p className="font-label-caps text-[10px] text-on-surface-variant/70 mt-1 tracking-wider">
              RAISED {currency !== "USD" ? "(EST.)" : "(USD)"}
            </p>
          </div>
          <div className="text-center">
            <p className="font-display-lg text-2xl md:text-3xl text-on-surface font-bold">{format(campaign.goal_amount)}</p>
            <p className="font-label-caps text-[10px] text-on-surface-variant/70 mt-1 tracking-wider">
              FUNDING GOAL
            </p>
          </div>
          <div className="text-center">
            <p className="font-display-lg text-2xl md:text-3xl text-primary font-bold">{progress}%</p>
            <p className="font-label-caps text-[10px] text-on-surface-variant/70 mt-1 tracking-wider">FUNDED</p>
          </div>
          <div className="text-center">
            <p className="font-display-lg text-2xl md:text-3xl text-on-surface font-bold">{campaign.backers_count ?? 0}</p>
            <p className="font-label-caps text-[10px] text-on-surface-variant/70 mt-1 tracking-wider">BACKERS</p>
          </div>
          <div className="text-center col-span-2 md:col-span-1">
            <p className={`font-display-lg text-2xl md:text-3xl font-bold ${daysLeft === 0 ? "text-error" : "text-primary"}`}>
              {daysLeft}
            </p>
            <p className="font-label-caps text-[10px] text-on-surface-variant/70 mt-1 tracking-wider">
              {daysLeft === 0 ? "CAMPAIGN ENDED" : "DAYS REMAINING"}
            </p>
            {effectiveDeadline && (
              <p className="text-[9px] font-label-caps text-on-surface-variant/50 mt-0.5">
                Closes: {formatDate(effectiveDeadline)}
              </p>
            )}
          </div>
        </div>
        {/* Progress bar */}
        <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop pb-4">
          <div className="w-full h-2.5 bg-white/5 rounded-full overflow-hidden border border-white/5">
            <div
              className="h-full bg-gradient-to-r from-secondary via-primary to-secondary rounded-full transition-all duration-700 shadow-[0_0_12px_rgba(242,202,80,0.4)]"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
          <div className="flex justify-between text-[10px] font-label-caps text-on-surface-variant/60 mt-1.5">
            <span className="text-primary font-semibold">
              {format(campaign.raised_amount)} raised {currency !== "USD" && <span className="opacity-75">(Authoritative: ${Number(campaign.raised_amount || 0).toLocaleString()} USD)</span>}
            </span>
            <span>
              Goal: {format(campaign.goal_amount)} {currency !== "USD" && <span className="opacity-75">(${Number(campaign.goal_amount || 0).toLocaleString()} USD)</span>}
            </span>
          </div>
        </div>
      </div>

      {/* Campaign Synopsis & Story */}
      {campaign.long_description && (
        <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-12">
          <div className="glass-panel rounded-2xl p-8 border border-white/5">
            <span className="text-primary font-label-caps tracking-widest text-[10px] font-bold uppercase block mb-1">
              Creative Vision
            </span>
            <h2 className="font-headline-sm text-headline-sm text-primary mb-4 font-bold">About This Project</h2>
            <p className="font-body-md text-on-surface-variant leading-relaxed whitespace-pre-line text-sm md:text-base">{campaign.long_description}</p>
          </div>
        </div>
      )}

      {/* Campaign Updates & Milestones */}
      <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop pb-8">
        <div className="glass-panel rounded-2xl p-8 border border-white/5">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
            <div>
              <span className="text-primary font-label-caps tracking-widest text-[10px] font-bold uppercase block mb-1">
                Production &amp; Timeline
              </span>
              <h2 className="font-headline-sm text-xl text-primary font-bold">
                Campaign Updates &amp; Milestones
              </h2>
            </div>
            <span className="bg-primary/10 text-primary border border-primary/30 text-[10px] font-label-caps px-2.5 py-1 rounded font-bold uppercase">
              {campaign.status || "Funding Live"}
            </span>
          </div>

          <div className="space-y-4">
            {/* Milestone 1: Launch */}
            <div className="flex gap-4 p-4 rounded-xl bg-surface-container/30 border border-white/5">
              <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                <span className="material-symbols-outlined text-xl">campaign</span>
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-bold text-sm text-white">Campaign Officially Launched</h4>
                  <span className="text-[10px] font-label-caps text-on-surface-variant/70">
                    {formatDate(campaign.created_at)}
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
                  Fundraising initiated on Arishu Films Creators Hub. Seeking {format(campaign.goal_amount)} to fund production and bring &ldquo;{campaign.title}&rdquo; to the screen.
                </p>
              </div>
            </div>

            {/* Milestone 2: Progress Update */}
            {Number(campaign.raised_amount || 0) > 0 && (
              <div className="flex gap-4 p-4 rounded-xl bg-surface-container/30 border border-white/5">
                <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                  <span className="material-symbols-outlined text-xl">trending_up</span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-bold text-sm text-white">Funding Momentum · {progress}% Reached</h4>
                    <span className="text-[10px] font-label-caps text-primary font-bold">
                      {format(campaign.raised_amount)} Raised
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
                    Backed by {campaign.backers_count ?? 0} community supporter{campaign.backers_count === 1 ? "" : "s"}. Every contribution directly advances production milestones.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Creator Spotlight */}
      <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop pb-8">
        <div className="glass-panel rounded-2xl p-8 border border-white/5">
          <span className="text-primary font-label-caps tracking-widest text-[10px] font-bold uppercase block mb-3">
            Creator Spotlight
          </span>
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex items-start md:items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold text-xl uppercase font-label-caps shrink-0">
                {campaign.profiles?.full_name ? campaign.profiles.full_name.substring(0, 2) : "CR"}
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-headline-sm text-lg text-white font-bold">
                    {campaign.profiles?.full_name || "Independent Filmmaker"}
                  </h3>
                  <span className="bg-primary/10 text-primary border border-primary/30 text-[10px] font-label-caps px-2 py-0.5 rounded uppercase">
                    {campaign.profiles?.role || "Director"}
                  </span>
                </div>
                <p className="text-on-surface-variant text-xs md:text-sm max-w-xl leading-relaxed">
                  {campaign.profiles?.bio || "Passionate filmmaker sharing untold stories through independent cinema on Arishu Creators Hub."}
                </p>
              </div>
            </div>
          </div>
          {campaign.profiles?.id && (
            <Link
              href={`/talent/${campaign.profiles.id}`}
              className="border border-white/10 hover:border-primary text-on-surface hover:text-primary font-label-caps text-xs px-5 py-2.5 rounded-lg transition-all flex items-center gap-1.5 shrink-0"
            >
              <span className="material-symbols-outlined text-sm">badge</span>
              View Creator Profile
            </Link>
          )}
        </div>
      </div>

      {/* Community Backers Wall */}
      <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop pb-12">
        <div className="glass-panel rounded-2xl p-8 border border-white/5">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
            <div>
              <span className="text-gold-accent font-label-caps tracking-widest text-[10px] font-bold uppercase block mb-1">
                Supporters &amp; Patrons
              </span>
              <h3 className="font-headline-sm text-xl text-white font-bold">
                Community Backers Wall
              </h3>
            </div>
            <span className="text-xs text-on-surface-variant font-label-caps">
              {backers.length} public supporter{backers.length === 1 ? "" : "s"}
            </span>
          </div>

          {backers.length === 0 ? (
            <div className="py-8 text-center text-on-surface-variant/60">
              <span className="material-symbols-outlined text-3xl mb-2 text-primary/40 block">volunteer_activism</span>
              <p className="text-sm font-body-md">Be the first to back this vision and leave your note on the community wall!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {backers.map((b) => (
                <div key={b.id} className="bg-surface-container/30 border border-white/5 rounded-xl p-4 flex flex-col justify-between hover:border-primary/20 transition-all">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-sm text-white line-clamp-1">{b.donor_name}</span>
                      <span className="text-xs text-primary font-bold">{formatMoney(b.amount, 0)}</span>
                    </div>
                    {b.supporter_message && (
                      <p className="text-xs text-on-surface-variant italic line-clamp-3 mb-3">
                        &ldquo;{b.supporter_message}&rdquo;
                      </p>
                    )}
                  </div>
                  <span className="text-[10px] text-on-surface-variant/50 font-label-caps block pt-2 border-t border-white/5">
                    {formatDate(b.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Back CTA */}
      <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop pb-16">
        <div className="glass-panel rounded-2xl p-8 flex flex-col md:flex-row items-center justify-between gap-6 border border-primary/10">
          <div>
            <h3 className="font-headline-sm text-on-surface font-bold mb-1">Ready to back this film?</h3>
            <p className="text-sm text-on-surface-variant">Your support helps bring this story to life.</p>
          </div>
          {!isClosed ? (
            <Link
              href={`/campaigns/${id}/fund`}
              className="bg-primary text-[#0F1115] font-button-text text-button-text px-8 py-3 rounded-lg font-bold hover:brightness-110 transition-all flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">volunteer_activism</span>
              Back This Campaign
            </Link>
          ) : (
            <span className="text-on-surface-variant text-sm italic">This campaign is no longer accepting donations.</span>
          )}
        </div>
      </div>
    </div>
  );
}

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
    <div className="flex-grow flex flex-col bg-[#08090B] text-on-surface antialiased pb-20 text-left">
      {/* Back Link */}
      <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop pt-6 pb-2 w-full">
        <Link
          href="/campaigns"
          className="inline-flex items-center gap-1.5 text-xs font-label-caps text-text-secondary hover:text-primary transition-colors uppercase tracking-wider"
        >
          <span className="material-symbols-outlined text-sm">arrow_back</span>
          All Campaigns
        </Link>
      </div>

      {/* Campaign Hero Banner */}
      <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-4 w-full">
        <div className="bg-[#0F1115] rounded-2xl overflow-hidden border border-white/[0.08] grid grid-cols-1 lg:grid-cols-12 gap-8 p-6 md:p-8">
          {/* Left: Info */}
          <div className="lg:col-span-7 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <span className="bg-white/[0.04] border border-white/10 text-primary text-[10px] font-label-caps px-2.5 py-1 rounded font-semibold uppercase tracking-wider">
                  {campaign.project_type || "Film"}
                </span>
                {(campaign.genre || []).map((g: string) => (
                  <span key={g} className="bg-white/[0.02] border border-white/10 text-text-secondary text-[10px] font-label-caps px-2.5 py-1 rounded">
                    {g}
                  </span>
                ))}
                <span className={`text-[10px] font-label-caps font-semibold px-2.5 py-1 rounded uppercase ml-auto flex items-center gap-1.5 border ${
                  campaign.status === "Funding Live" && !isClosed
                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                    : isClosed
                    ? "bg-white/5 text-text-muted border-white/10"
                    : "bg-white/5 text-primary border-white/10"
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${campaign.status === "Funding Live" && !isClosed ? "bg-emerald-400" : "bg-text-muted"}`} />
                  {isClosed ? "Campaign Closed" : campaign.status || "Funding Live"}
                </span>
              </div>
              <h1 className="font-display-md text-2xl md:text-4xl text-on-surface font-bold uppercase tracking-tight mb-3">
                {campaign.title}
              </h1>
              {campaign.description && (
                <p className="font-body-md text-text-secondary leading-relaxed text-xs sm:text-sm md:text-base mb-6">
                  {campaign.description}
                </p>
              )}
            </div>

            <div className="space-y-4">
              {campaign.location && (
                <div className="flex items-center gap-1.5 text-xs font-label-caps text-text-muted border-t border-white/[0.08] pt-4">
                  <span className="material-symbols-outlined text-sm text-primary">location_on</span>
                  <span>{campaign.location}</span>
                </div>
              )}

              {/* Primary Donation / Contribution Action */}
              {!isClosed ? (
                <div className="pt-2">
                  <Link
                    href={`/campaigns/${id}/fund`}
                    className="inline-flex items-center gap-2 bg-primary text-[#08090B] font-semibold text-xs uppercase tracking-wider px-6 py-3 rounded-md hover:bg-gold-hover transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-base">volunteer_activism</span>
                    Back This Campaign
                  </Link>
                </div>
              ) : (
                <div className="pt-2">
                  <span className="inline-block px-4 py-2 rounded-md bg-white/[0.04] border border-white/10 text-xs font-label-caps text-text-muted">
                    Campaign has ended · Contributions are closed
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right: Cover Image / Key Art Poster */}
          <div className="lg:col-span-5 aspect-video lg:aspect-auto rounded-xl overflow-hidden bg-[#161920] relative min-h-[240px] border border-white/[0.08]">
            {campaign.cover_image_url ? (
              <img
                className="w-full h-full object-cover"
                alt={`${campaign.title} Campaign Poster`}
                src={campaign.cover_image_url}
              />
            ) : (
              <div className="absolute inset-0 bg-[#161920] flex items-center justify-center">
                <span className="material-symbols-outlined text-5xl text-text-muted">movie</span>
              </div>
            )}
            <span className="absolute bottom-3 left-3 bg-black/80 text-[10px] font-label-caps text-on-surface px-2.5 py-1 rounded border border-white/10 uppercase tracking-wider flex items-center gap-1 font-semibold">
              <span className="material-symbols-outlined text-xs text-primary">movie</span>
              Official Key Art
            </span>
          </div>
        </div>
      </div>

      {/* Funding Stats Bar */}
      <div className="bg-[#0F1115] border-y border-white/[0.08] my-4">
        <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-6 grid grid-cols-2 md:grid-cols-5 gap-6">
          <div className="text-center">
            <p className="font-display-md text-2xl md:text-3xl text-on-surface font-bold">{format(campaign.raised_amount)}</p>
            <p className="font-label-caps text-[10px] text-text-muted mt-1 tracking-wider uppercase font-medium">
              RAISED {currency !== "USD" ? "(EST.)" : "(USD)"}
            </p>
          </div>
          <div className="text-center">
            <p className="font-display-md text-2xl md:text-3xl text-on-surface font-bold">{format(campaign.goal_amount)}</p>
            <p className="font-label-caps text-[10px] text-text-muted mt-1 tracking-wider uppercase font-medium">
              FUNDING GOAL
            </p>
          </div>
          <div className="text-center">
            <p className="font-display-md text-2xl md:text-3xl text-primary font-bold">{progress}%</p>
            <p className="font-label-caps text-[10px] text-text-muted mt-1 tracking-wider uppercase font-medium">FUNDED</p>
          </div>
          <div className="text-center">
            <p className="font-display-md text-2xl md:text-3xl text-on-surface font-bold">{campaign.backers_count ?? 0}</p>
            <p className="font-label-caps text-[10px] text-text-muted mt-1 tracking-wider uppercase font-medium">BACKERS</p>
          </div>
          <div className="text-center col-span-2 md:col-span-1">
            <p className={`font-display-md text-2xl md:text-3xl font-bold ${daysLeft === 0 ? "text-error" : "text-primary"}`}>
              {daysLeft}
            </p>
            <p className="font-label-caps text-[10px] text-text-muted mt-1 tracking-wider uppercase font-medium">
              {daysLeft === 0 ? "CAMPAIGN ENDED" : "DAYS REMAINING"}
            </p>
            {effectiveDeadline && (
              <p className="text-[10px] font-label-caps text-text-muted mt-0.5">
                Closes: {formatDate(effectiveDeadline)}
              </p>
            )}
          </div>
        </div>
        {/* Progress bar */}
        <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop pb-4">
          <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-500"
              style={{ width: `${Math.min(progress, 100)}%` }}
            ></div>
          </div>
          <div className="flex justify-between text-[11px] font-label-caps text-text-muted mt-1.5">
            <span className="text-primary font-medium">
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
        <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-8 w-full">
          <div className="bg-[#0F1115] rounded-xl p-6 sm:p-8 border border-white/[0.08]">
            <span className="text-primary font-label-caps tracking-widest text-[10px] font-semibold uppercase block mb-1">
              Creative Vision
            </span>
            <h2 className="font-headline-sm text-xl text-on-surface mb-4 font-semibold">About This Project</h2>
            <p className="font-body-md text-text-secondary leading-relaxed whitespace-pre-line text-xs sm:text-sm md:text-base">{campaign.long_description}</p>
          </div>
        </div>
      )}

      {/* Campaign Updates & Milestones */}
      <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop pb-8 w-full">
        <div className="bg-[#0F1115] rounded-xl p-6 sm:p-8 border border-white/[0.08]">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/[0.08]">
            <div>
              <span className="text-primary font-label-caps tracking-widest text-[10px] font-semibold uppercase block mb-1">
                Production &amp; Timeline
              </span>
              <h2 className="font-headline-sm text-xl text-on-surface font-semibold">
                Campaign Updates &amp; Milestones
              </h2>
            </div>
            <span className="bg-white/[0.04] text-primary border border-white/10 text-[10px] font-label-caps px-2.5 py-1 rounded font-semibold uppercase">
              {campaign.status || "Funding Live"}
            </span>
          </div>

          <div className="space-y-3">
            {/* Milestone 1: Launch */}
            <div className="flex gap-4 p-4 rounded-lg bg-[#161920] border border-white/[0.06]">
              <div className="w-9 h-9 rounded-md bg-white/[0.04] border border-white/10 flex items-center justify-center text-primary shrink-0">
                <span className="material-symbols-outlined text-lg">campaign</span>
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-semibold text-xs sm:text-sm text-on-surface">Campaign Officially Launched</h4>
                  <span className="text-[10px] font-label-caps text-text-muted">
                    {formatDate(campaign.created_at)}
                  </span>
                </div>
                <p className="text-xs text-text-secondary mt-1 leading-relaxed">
                  Fundraising initiated on Arishu Films Creators Hub. Seeking {format(campaign.goal_amount)} to fund production and bring &ldquo;{campaign.title}&rdquo; to the screen.
                </p>
              </div>
            </div>

            {/* Milestone 2: Progress Update */}
            {Number(campaign.raised_amount || 0) > 0 && (
              <div className="flex gap-4 p-4 rounded-lg bg-[#161920] border border-white/[0.06]">
                <div className="w-9 h-9 rounded-md bg-white/[0.04] border border-white/10 flex items-center justify-center text-primary shrink-0">
                  <span className="material-symbols-outlined text-lg">trending_up</span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-semibold text-xs sm:text-sm text-on-surface">Funding Momentum · {progress}% Reached</h4>
                    <span className="text-[10px] font-label-caps text-primary font-semibold">
                      {format(campaign.raised_amount)} Raised
                    </span>
                  </div>
                  <p className="text-xs text-text-secondary mt-1 leading-relaxed">
                    Backed by {campaign.backers_count ?? 0} community supporter{campaign.backers_count === 1 ? "" : "s"}. Every contribution directly advances production milestones.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Creator Spotlight */}
      <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop pb-8 w-full">
        <div className="bg-[#0F1115] rounded-xl p-6 sm:p-8 border border-white/[0.08]">
          <span className="text-primary font-label-caps tracking-widest text-[10px] font-semibold uppercase block mb-3">
            Creator Spotlight
          </span>
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex items-start md:items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-[#161920] border border-white/10 flex items-center justify-center text-primary font-semibold text-lg uppercase font-label-caps shrink-0">
                {campaign.profiles?.full_name ? campaign.profiles.full_name.substring(0, 2) : "CR"}
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-headline-sm text-base md:text-lg text-on-surface font-semibold">
                    {campaign.profiles?.full_name || "Independent Filmmaker"}
                  </h3>
                  <span className="bg-white/[0.04] text-text-secondary border border-white/10 text-[10px] font-label-caps px-2 py-0.5 rounded uppercase">
                    {campaign.profiles?.role || "Director"}
                  </span>
                </div>
                <p className="text-text-secondary text-xs sm:text-sm max-w-xl leading-relaxed">
                  {campaign.profiles?.bio || "Passionate filmmaker sharing untold stories through independent cinema on Arishu Creators Hub."}
                </p>
              </div>
            </div>
          </div>
          {campaign.profiles?.id && (
            <div className="mt-4 pt-4 border-t border-white/[0.08]">
              <Link
                href={`/talent/${campaign.profiles.id}`}
                className="border border-white/10 hover:border-white/20 text-on-surface hover:text-primary font-label-caps text-xs px-4 py-2 rounded-md transition-colors inline-flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-sm">badge</span>
                View Creator Profile
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Community Backers Wall */}
      <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop pb-8 w-full">
        <div className="bg-[#0F1115] rounded-xl p-6 sm:p-8 border border-white/[0.08]">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/[0.08]">
            <div>
              <span className="text-primary font-label-caps tracking-widest text-[10px] font-semibold uppercase block mb-1">
                Supporters &amp; Patrons
              </span>
              <h3 className="font-headline-sm text-xl text-on-surface font-semibold">
                Community Backers Wall
              </h3>
            </div>
            <span className="text-xs text-text-muted font-label-caps">
              {backers.length} public supporter{backers.length === 1 ? "" : "s"}
            </span>
          </div>

          {backers.length === 0 ? (
            <div className="py-8 text-center text-text-muted">
              <span className="material-symbols-outlined text-3xl mb-2 text-text-muted block">volunteer_activism</span>
              <p className="text-xs sm:text-sm font-body-md">Be the first to back this vision and leave your note on the community wall!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {backers.map((b) => (
                <div key={b.id} className="bg-[#161920] border border-white/[0.06] rounded-lg p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-xs sm:text-sm text-on-surface line-clamp-1">{b.donor_name}</span>
                      <span className="text-xs text-primary font-semibold">{formatMoney(b.amount, 0)}</span>
                    </div>
                    {b.supporter_message && (
                      <p className="text-xs text-text-secondary italic line-clamp-3 mb-3">
                        &ldquo;{b.supporter_message}&rdquo;
                      </p>
                    )}
                  </div>
                  <span className="text-[10px] text-text-muted font-label-caps block pt-2 border-t border-white/[0.06]">
                    {formatDate(b.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Back CTA */}
      <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop pb-16 w-full">
        <div className="bg-[#0F1115] rounded-xl p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 border border-white/[0.08]">
          <div>
            <h3 className="font-headline-sm text-on-surface font-semibold text-base md:text-lg mb-1">Ready to back this film?</h3>
            <p className="text-xs sm:text-sm text-text-secondary">Your support helps bring this story to life.</p>
          </div>
          {!isClosed ? (
            <Link
              href={`/campaigns/${id}/fund`}
              className="bg-primary text-[#08090B] hover:bg-gold-hover font-semibold text-xs uppercase tracking-wider px-6 py-2.5 rounded-md transition-colors flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-base">volunteer_activism</span>
              Back This Campaign
            </Link>
          ) : (
            <span className="text-text-muted text-xs italic">This campaign is no longer accepting contributions.</span>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";

export default function CampaignDetailPage() {
  const params = useParams();
  const id = params?.id as string;

  const [campaign, setCampaign] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    const fetchCampaign = async () => {
      try {
        const { data, error: err } = await supabase
          .from("campaigns")
          .select("*")
          .eq("id", id)
          .maybeSingle();

        if (err) throw err;
        if (!data) {
          setError("Campaign not found or has been removed.");
        } else {
          setCampaign(data);
        }
      } catch (e: any) {
        console.error("Failed to fetch campaign:", e.message);
        setError("Failed to load campaign.");
      } finally {
        setLoading(false);
      }
    };
    fetchCampaign();
  }, [id]);

  const formatAmount = (amount: number) => {
    if (!amount) return "₹0";
    return `₹${amount.toLocaleString("en-IN")}`;
  };

  const getProgress = (raised: number, goal: number) => {
    if (!goal) return 0;
    return Math.min(Math.round((raised / goal) * 100), 100);
  };

  // Compute live days remaining from deadline column (falls back to stored days_left)
  const getDaysLeft = (c: any) => {
    if (c.deadline) {
      const diff = new Date(c.deadline).getTime() - Date.now();
      return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
    }
    return c.days_left ?? 0;
  };

  if (loading) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mb-4"></div>
        <p className="text-on-surface-variant text-sm">Loading campaign...</p>
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center text-center p-8">
        <span className="material-symbols-outlined text-5xl text-error mb-4">movie_off</span>
        <h2 className="font-headline-md text-on-surface mb-2">Campaign Unavailable</h2>
        <p className="text-on-surface-variant max-w-md mb-8">{error || "This campaign is no longer active."}</p>
        <Link href="/campaigns" className="bg-primary text-[#0F1115] font-button-text text-button-text px-6 py-3 rounded">
          Browse Campaigns
        </Link>
      </div>
    );
  }

  const progress = getProgress(campaign.raised_amount, campaign.goal_amount);
  const daysLeft = getDaysLeft(campaign);
  const isClosed = campaign.status === "Closed" || daysLeft === 0;

  return (
    <div className="flex-grow pt-4">
      {/* Top Banner / Hero Section */}
      <div className="w-full relative border-b border-white/5 bg-[#090A0C] overflow-hidden">
        <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-12 md:py-20 grid grid-cols-1 md:grid-cols-12 gap-8 items-center relative z-10">
          {/* Left Column */}
          <div className="col-span-12 md:col-span-6 flex flex-col items-start text-left">
            <span className="inline-block px-3 py-1 border border-primary/40 text-primary rounded-full text-[10px] font-label-caps tracking-widest uppercase mb-6 bg-primary/5">
              {campaign.status || "Active Campaign"}
            </span>
            <h1 className="font-headline-md text-headline-md md:text-5xl text-on-surface mb-4 leading-tight">
              {campaign.title}
            </h1>
            {campaign.description && (
              <p className="font-body-md text-on-surface-variant mb-6 text-sm md:text-base leading-relaxed max-w-xl">
                {campaign.description}
              </p>
            )}
            {/* Genre tags */}
            {(campaign.genre || []).length > 0 && (
              <div className="flex flex-wrap gap-2 mb-6">
                {campaign.genre.map((tag: string) => (
                  <span key={tag} className="px-2.5 py-1 border border-white/5 bg-white/[0.03] text-on-surface text-[10px] font-label-caps rounded-sm">
                    {tag}
                  </span>
                ))}
              </div>
            )}
            {/* Meta row */}
            <div className="flex flex-wrap gap-6 text-on-surface-variant text-xs mb-8">
              {campaign.location && (
                <span className="flex items-center gap-1.5 font-label-caps">
                  <span className="material-symbols-outlined text-[16px] text-on-surface-variant">location_on</span>
                  {campaign.location}
                </span>
              )}
              {campaign.status && (
                <span className="flex items-center gap-1.5 font-label-caps">
                  <span className="w-2 h-2 rounded-full bg-primary inline-block"></span>
                  {campaign.status}
                </span>
              )}
            </div>
            {/* Action buttons */}
            <div className="flex gap-4 flex-wrap">
              {campaign.teaser_url && (
                <a
                  href={campaign.teaser_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 border border-primary/55 text-primary hover:bg-primary/5 hover:border-primary px-6 py-3 rounded font-button-text text-button-text active:scale-95 transition-all"
                >
                  <span className="material-symbols-outlined text-[18px]">play_circle</span>
                  Watch Teaser
                </a>
              )}
              {isClosed ? (
                <span className="flex items-center gap-2 bg-surface-variant/30 border border-white/10 text-on-surface-variant px-6 py-3 rounded font-button-text text-button-text cursor-not-allowed">
                  <span className="material-symbols-outlined text-[18px]">lock</span>
                  {campaign.status === "Closed" ? "Campaign Closed" : "Campaign Ended"}
                </span>
              ) : (
                <Link
                  href={`/campaigns/${campaign.id}/fund`}
                  className="flex items-center gap-2 bg-primary text-[#0F1115] hover:bg-surface-tint px-6 py-3 rounded font-button-text text-button-text font-bold active:scale-95 transition-all"
                >
                  <span className="material-symbols-outlined text-[18px]">volunteer_activism</span>
                  Back This Film
                </Link>
              )}
            </div>
          </div>

          {/* Right Column: Campaign Cover */}
          <div className="col-span-12 md:col-span-6 relative w-full h-[300px] md:h-[450px] rounded-xl overflow-hidden border border-white/5 group shadow-2xl">
            <div className="absolute inset-0 bg-gradient-to-r from-[#090A0C] via-transparent to-transparent z-10 pointer-events-none"></div>
            {campaign.cover_image_url ? (
              <img
                className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:opacity-95 transition-opacity duration-500"
                alt={campaign.title}
                src={campaign.cover_image_url}
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-surface-container flex items-center justify-center">
                <span className="material-symbols-outlined text-6xl text-on-surface-variant/20">movie</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Funding Stats Bar */}
      <div className="bg-surface-container/30 border-b border-white/5">
        <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-6 grid grid-cols-2 md:grid-cols-4 gap-6">
          <div className="text-center">
            <p className="font-display-lg text-2xl md:text-3xl text-primary font-bold">{formatAmount(campaign.raised_amount)}</p>
            <p className="font-label-caps text-[10px] text-on-surface-variant/70 mt-1 tracking-wider">RAISED</p>
          </div>
          <div className="text-center">
            <p className="font-display-lg text-2xl md:text-3xl text-on-surface font-bold">{progress}%</p>
            <p className="font-label-caps text-[10px] text-on-surface-variant/70 mt-1 tracking-wider">FUNDED</p>
          </div>
          <div className="text-center">
            <p className="font-display-lg text-2xl md:text-3xl text-on-surface font-bold">{campaign.backers_count ?? 0}</p>
            <p className="font-label-caps text-[10px] text-on-surface-variant/70 mt-1 tracking-wider">BACKERS</p>
          </div>
          <div className="text-center">
            <p className={`font-display-lg text-2xl md:text-3xl font-bold ${daysLeft === 0 ? "text-error" : "text-on-surface"}`}>
              {daysLeft}
            </p>
            <p className="font-label-caps text-[10px] text-on-surface-variant/70 mt-1 tracking-wider">
              {daysLeft === 0 ? "ENDED" : "DAYS LEFT"}
            </p>
          </div>
        </div>
        {/* Progress bar */}
        <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop pb-4">
          <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden border border-white/5">
            <div
              className="h-full bg-gradient-to-r from-secondary to-primary rounded-full transition-all duration-700"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
          <div className="flex justify-between text-[10px] font-label-caps text-on-surface-variant/60 mt-1">
            <span>{formatAmount(campaign.raised_amount)} raised</span>
            <span>Goal: {formatAmount(campaign.goal_amount)}</span>
          </div>
        </div>
      </div>

      {/* Campaign Details */}
      {campaign.long_description && (
        <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-12">
          <div className="glass-panel rounded-2xl p-8">
            <h2 className="font-headline-sm text-headline-sm text-on-surface mb-4 font-bold">About This Project</h2>
            <p className="font-body-md text-on-surface-variant leading-relaxed whitespace-pre-line">{campaign.long_description}</p>
          </div>
        </div>
      )}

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

"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { errorMessage } from "@/lib/types";
import type { Profile, ActorProfile } from "@/lib/types";

export default function TalentProfilePage() {
  const params = useParams();
  const id = params?.id as string;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [actorProfile, setActorProfile] = useState<ActorProfile | null>(null);

  const fetchProfile = async (profileId: string) => {
    try {
      // Only accept valid UUIDs — reject fake/hardcoded IDs
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(profileId);
      if (!isUuid) {
        setError("Invalid profile ID.");
        setLoading(false);
        return;
      }

      // Fetch real profile from Supabase
      const { data: profileData, error: profileErr } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", profileId)
        .maybeSingle();

      if (profileErr) throw profileErr;

      const { data: actorData, error: actorErr } = await supabase
        .from("actor_profiles")
        .select("*")
        .eq("user_id", profileId)
        .maybeSingle();

      if (actorErr) throw actorErr;

      if (!profileData) {
        setError("This creator profile could not be found or has been deleted.");
        setLoading(false);
        return;
      }

      setProfile(profileData);
      setActorProfile(actorData);
    } catch (err) {
      console.error("Error loading profile:", errorMessage(err));
      setError("Failed to load creator profile.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchProfile(id);
    }
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center w-full relative z-10 py-16 sm:py-24">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mb-4"></div>
        <p className="font-body-md text-on-surface-variant">Accessing talent records...</p>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-8">
        <span className="material-symbols-outlined text-5xl text-error mb-4">person_off</span>
        <h2 className="font-headline-md text-on-surface mb-2">Profile Unavailable</h2>
        <p className="text-on-surface-variant max-w-md mb-8">{error || "The profile is no longer active in our databases."}</p>
        <Link href="/talent" className="bg-primary text-[#0F1115] font-button-text text-button-text px-6 py-3 rounded">
          Return to Directory
        </Link>
      </div>
    );
  }

  const coverBannerUrl = actorProfile?.social_links?.title_card_url || "";
  const hasSocials = actorProfile?.social_links?.instagram || actorProfile?.social_links?.twitter || actorProfile?.social_links?.imdb;
  const hasCastingSpecs = actorProfile?.height || actorProfile?.weight || actorProfile?.skin_tone || actorProfile?.gender;
  const deploymentUrl = actorProfile?.social_links?.deployment_url || "";
  const deploymentName = actorProfile?.social_links?.deployment_name || "";

  return (
    <div className="flex-grow pt-4 sm:pt-6 pb-16 sm:pb-20 text-left">
      {/* Hero Header Section */}
      <section className="relative w-full h-[512px] min-h-[400px]">
        {/* Cover Banner Photo background */}
        <div className="absolute inset-0 bg-[#0c0e12]">
          {coverBannerUrl ? (
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: `url('${coverBannerUrl}')` }}
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-[#13151b] to-black opacity-60" />
          )}
          {/* Dark Glassy Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/85 to-transparent"></div>
        </div>

        {/* Profile Details overlay container */}
        <div className="relative h-full max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop flex items-end pb-12">
          <div className="bg-[#0E1014]/90 backdrop-blur-md border border-white/[0.08] w-full rounded-xl p-8 flex flex-col md:flex-row items-center md:items-end gap-8 relative overflow-hidden group">
            {/* Subtle glow */}
            <div className="absolute -inset-10 bg-primary/5 blur-3xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-1000 pointer-events-none"></div>

            {/* Profile image photo avatar */}
            <div className="relative flex-shrink-0 z-10">
              {actorProfile?.photo_url ? (
                <img
                  className="w-32 h-32 md:w-48 md:h-48 rounded-full border border-primary/40 object-cover shadow-2xl"
                  alt={`${profile.full_name} profile avatar`}
                  src={actorProfile.photo_url}
                />
              ) : (
                <div className="w-32 h-32 md:w-48 md:h-48 rounded-full border border-primary/40 bg-[#161920] flex items-center justify-center text-on-surface shadow-2xl">
                  <span className="material-symbols-outlined text-[64px] text-text-muted">person</span>
                </div>
              )}
              {actorProfile?.availability_status === "available" && (
                <div className="absolute bottom-2 right-2 w-4 h-4 bg-emerald-500 rounded-full border-2 border-[#0E1014] shadow-lg" title="Currently Available"></div>
              )}
            </div>

            {/* Meta Identity */}
            <div className="flex-grow text-center md:text-left z-10">
              <div className="flex flex-col md:flex-row md:items-center gap-4 mb-2">
                <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl text-white font-normal tracking-tight">
                  {profile.full_name}
                </h1>
                {actorProfile?.actor_type && (
                  <span className="font-mono text-[10px] uppercase bg-primary/10 text-primary px-3 py-1 border border-primary/20 rounded-full self-center md:self-auto backdrop-blur-md tracking-wider">
                    {actorProfile.actor_type}
                  </span>
                )}
              </div>

              {profile.bio && (
                <p className="font-sans text-xs sm:text-sm md:text-base text-text-secondary max-w-2xl mb-6 leading-relaxed">
                  {profile.bio}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-center md:justify-start gap-4">
                {actorProfile?.email && (
                  <a
                    href={`mailto:${actorProfile.email}`}
                    className="bg-primary text-[#08090B] font-mono text-xs uppercase tracking-wider font-semibold px-6 py-2.5 rounded-md hover:bg-gold-hover transition-colors flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-base">
                      mail
                    </span>
                    Contact Creator
                  </a>
                )}
                {deploymentUrl && (
                  <a
                    href={deploymentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="border border-white/15 bg-white/[0.02] hover:bg-white/[0.06] text-champagne font-mono text-xs uppercase tracking-wider px-5 py-2.5 rounded-md transition-colors flex items-center gap-2 shadow-sm"
                  >
                    <span className="material-symbols-outlined text-base">open_in_new</span>
                    View Portfolio
                  </a>
                )}
                {hasSocials && (
                  <div className="flex gap-2">
                    {actorProfile?.social_links?.instagram && (
                      <a
                        href={actorProfile.social_links.instagram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-10 h-10 bg-white/[0.03] border border-white/10 hover:border-primary/50 text-text-secondary hover:text-primary rounded-md flex items-center justify-center transition-colors"
                      >
                        <span className="material-symbols-outlined text-base">photo_camera</span>
                      </a>
                    )}
                    {actorProfile?.social_links?.twitter && (
                      <a
                        href={actorProfile.social_links.twitter}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-10 h-10 bg-white/[0.03] border border-white/10 hover:border-primary/50 text-text-secondary hover:text-primary rounded-md flex items-center justify-center transition-colors"
                      >
                        <span className="material-symbols-outlined text-base">alternate_email</span>
                      </a>
                    )}
                    {actorProfile?.social_links?.imdb && (
                      <a
                        href={actorProfile.social_links.imdb}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-10 h-10 bg-white/[0.03] border border-white/10 hover:border-primary/50 text-text-secondary hover:text-primary rounded-md flex items-center justify-center transition-colors"
                      >
                        <span className="material-symbols-outlined text-base">movie</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Quick Stats sidebar (Desktop Only) */}
            <div className="hidden lg:flex flex-col gap-6 pl-8 border-l border-white/[0.08] z-10 text-xs text-left">
              {actorProfile?.availability_status && (
                <div>
                  <p className="font-mono text-[10px] text-text-muted uppercase tracking-wider mb-1">Status</p>
                  <p className="font-mono text-xs text-primary flex items-center gap-1.5 uppercase font-semibold">
                    <span className="material-symbols-outlined text-sm text-primary">event_available</span>
                    {actorProfile.availability_status}
                  </p>
                </div>
              )}
              {actorProfile?.location && (
                <div>
                  <p className="font-mono text-[10px] text-text-muted uppercase tracking-wider mb-1">Base Location</p>
                  <p className="font-mono text-xs text-champagne flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-sm text-primary">location_on</span>
                    {actorProfile.location}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Grid Content */}
      <section className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop mt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter">
          {/* Left Column */}
          <div className="lg:col-span-4 flex flex-col gap-gutter">
            {/* Casting Specs Card */}
            {hasCastingSpecs && (
              <div className="bg-[#0E1014] border border-white/[0.08] p-6 rounded-xl flex flex-col gap-4">
                <div className="flex items-center gap-2 border-b border-white/[0.08] pb-4">
                  <span className="material-symbols-outlined text-primary text-lg">person_search</span>
                  <h2 className="font-serif text-lg text-on-surface font-normal">Casting Specifications</h2>
                </div>
                <div className="space-y-3 font-sans text-xs text-text-secondary">
                  {actorProfile?.gender && (
                    <div className="flex justify-between items-center border-b border-white/[0.06] pb-2">
                      <span className="font-mono text-[11px] text-text-muted uppercase">Gender</span>
                      <span className="text-on-surface font-medium capitalize">{actorProfile.gender}</span>
                    </div>
                  )}
                  {actorProfile?.height && (
                    <div className="flex justify-between items-center border-b border-white/[0.06] pb-2">
                      <span className="font-mono text-[11px] text-text-muted uppercase">Height</span>
                      <span className="text-on-surface font-medium">{actorProfile.height} cm</span>
                    </div>
                  )}
                  {actorProfile?.weight && (
                    <div className="flex justify-between items-center border-b border-white/[0.06] pb-2">
                      <span className="font-mono text-[11px] text-text-muted uppercase">Weight</span>
                      <span className="text-on-surface font-medium">{actorProfile.weight}</span>
                    </div>
                  )}
                  {actorProfile?.skin_tone && (
                    <div className="flex justify-between items-center pb-1">
                      <span className="font-mono text-[11px] text-text-muted uppercase">Skin Tone</span>
                      <span className="text-on-surface font-medium capitalize">{actorProfile.skin_tone}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Skills disciplines Card */}
            {actorProfile?.skills && actorProfile.skills.length > 0 && (
              <div className="bg-[#0E1014] border border-white/[0.08] p-6 rounded-xl flex flex-col gap-4">
                <div className="flex items-center gap-2 border-b border-white/[0.08] pb-4">
                  <span className="material-symbols-outlined text-primary text-lg">psychology</span>
                  <h2 className="font-serif text-lg text-on-surface font-normal">Core Disciplines</h2>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {actorProfile.skills.map((skill: string, index: number) => (
                    <span
                      key={index}
                      className="border border-white/10 text-champagne/90 font-mono text-[10px] px-3 py-1.5 rounded-full hover:border-primary/50 transition-colors cursor-default bg-white/[0.02]"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Languages spoken card */}
            {actorProfile?.languages && actorProfile.languages.length > 0 && (
              <div className="bg-[#0E1014] border border-white/[0.08] p-6 rounded-xl flex flex-col gap-4">
                <div className="flex items-center gap-2 border-b border-white/[0.08] pb-4">
                  <span className="material-symbols-outlined text-primary text-lg">translate</span>
                  <h2 className="font-serif text-lg text-on-surface font-normal">Languages Spoken</h2>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {actorProfile.languages.map((lang: string, index: number) => (
                    <span
                      key={index}
                      className="border border-white/10 text-champagne/90 font-mono text-[10px] px-3 py-1 rounded-full bg-white/[0.02]"
                    >
                      {lang}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column */}
          <div className="lg:col-span-8 flex flex-col gap-gutter">
            
            {/* Visual Portfolio gallery items */}
            {actorProfile?.photos && (actorProfile.photos ?? []).length > 0 && (
              <div className="bg-[#0E1014] border border-white/[0.08] p-6 rounded-xl">
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-4 mb-6">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-lg">movie_filter</span>
                    <h2 className="font-serif text-lg sm:text-xl text-on-surface font-normal">Curated Gallery</h2>
                  </div>
                  {actorProfile?.showreel_url && (
                    <a
                      href={actorProfile.showreel_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-xs text-primary hover:text-gold-hover transition-colors flex items-center gap-1 uppercase tracking-wider font-semibold"
                    >
                      View Showreel <span className="material-symbols-outlined text-sm">arrow_forward</span>
                    </a>
                  )}
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {(actorProfile.photos ?? []).map((photoUrl: string, idx: number) => (
                    <div
                      key={idx}
                      className={`relative rounded-md overflow-hidden group border border-white/[0.08] aspect-square ${
                        idx === 0 && (actorProfile.photos ?? []).length > 2 ? "col-span-2 row-span-2 aspect-video md:aspect-auto" : ""
                      }`}
                    >
                      <img
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        alt={`Curated gallery snapshot #${idx + 1}`}
                        src={photoUrl}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Project Website Link (LinkedIn Style Attachment Card) */}
            {deploymentUrl && (
              <div className="bg-[#0E1014] border border-white/[0.08] p-6 rounded-xl">
                <div className="flex items-center gap-2 border-b border-white/[0.08] pb-4 mb-6">
                  <span className="material-symbols-outlined text-primary text-lg">link</span>
                  <h2 className="font-serif text-lg sm:text-xl text-on-surface font-normal">Portfolio Project Link</h2>
                </div>

                <a
                  href={deploymentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block bg-[#121418] border border-white/[0.08] hover:border-primary/40 rounded-xl overflow-hidden shadow-xl hover:shadow-2xl transition-all duration-300 group"
                >
                  <div className="flex flex-col md:flex-row items-stretch">
                    {/* Left Side: Thumbnail Preview or Link Icon */}
                    <div className="w-full md:w-48 bg-[#181a1f] border-b md:border-b-0 md:border-r border-white/5 relative aspect-video md:aspect-auto flex items-center justify-center shrink-0 overflow-hidden">
                      <iframe
                        src={deploymentUrl}
                        className="w-full h-full border-0 pointer-events-none scale-75 origin-center opacity-60 group-hover:opacity-85 transition-opacity min-h-[120px]"
                        title="Web preview"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-black/10 group-hover:bg-transparent transition-colors"></div>
                    </div>

                    {/* Right Side: Metadata Description */}
                    <div className="flex-1 p-5 flex flex-col justify-between space-y-3">
                      <div>
                        <h5 className="font-serif text-base text-on-surface group-hover:text-primary transition-colors mb-1 line-clamp-1">
                          {deploymentName || "My Project Live Site"}
                        </h5>
                        <p className="text-xs text-text-secondary line-clamp-2 leading-relaxed font-sans">
                          Explore the interactive casting portfolio and creative works. Click to open the live deployed site in a new browser window.
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-primary font-mono truncate">
                        <span className="material-symbols-outlined text-xs">link</span>
                        {deploymentUrl.replace(/(^\w+:|^)\/\//, "")}
                      </div>
                    </div>
                  </div>
                </a>
              </div>
            )}

            {/* Experience / Industry record */}
            {actorProfile?.previous_work_links && actorProfile.previous_work_links.length > 0 && (
              <div className="bg-[#0E1014] border border-white/[0.08] p-6 rounded-xl">
                <div className="flex items-center gap-2 border-b border-white/[0.08] pb-4 mb-6">
                  <span className="material-symbols-outlined text-primary text-lg">history</span>
                  <h2 className="font-serif text-lg sm:text-xl text-on-surface font-normal">Industry Record & Projects</h2>
                </div>
                <div className="pl-4 border-l border-white/10 relative space-y-4 pb-2">
                  {actorProfile.previous_work_links.map((link: string, idx: number) => (
                    <div key={idx} className="relative pl-6">
                      <div className="absolute w-2 h-2 bg-primary rounded-full -left-[5px] top-2"></div>
                      <a
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs sm:text-sm font-mono text-champagne hover:text-primary flex items-center gap-2 py-0.5"
                      >
                        <span className="material-symbols-outlined text-sm">link</span>
                        Project Link #{idx + 1}
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Awards & recognitions */}
            {actorProfile?.awards && actorProfile.awards.length > 0 && (
              <div className="bg-[#0E1014] border border-white/[0.08] p-6 rounded-xl">
                <div className="flex items-center gap-2 border-b border-white/[0.08] pb-4 mb-6">
                  <span className="material-symbols-outlined text-primary text-lg">emoji_events</span>
                  <h2 className="font-serif text-lg sm:text-xl text-on-surface font-normal">Accolades & Recognition</h2>
                </div>
                <ul className="space-y-3">
                  {actorProfile.awards.map((award: string, idx: number) => (
                    <li
                      key={idx}
                      className="flex items-center gap-3 text-xs sm:text-sm text-text-secondary bg-[#14161C] border border-white/[0.06] p-3 rounded-lg"
                    >
                      <span className="material-symbols-outlined text-primary text-base">military_tech</span>
                      <span className="font-medium text-on-surface">{award}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

          </div>
        </div>
      </section>
    </div>
  );
}

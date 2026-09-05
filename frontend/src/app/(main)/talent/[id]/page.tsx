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

      // Auto-redirect if creator set external portfolio as main public profile with valid HTTP/HTTPS scheme
      const useExt = actorData?.social_links?.use_external_portfolio === true;
      const extUrl = actorData?.social_links?.deployment_url?.trim();
      const isValidHttpUrl = extUrl && /^https?:\/\//i.test(extUrl);

      if (useExt && isValidHttpUrl) {
        window.location.href = extUrl;
      }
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
      <div className="min-h-[80vh] flex flex-col items-center justify-center w-full relative z-10 py-40">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mb-4"></div>
        <p className="font-body-md text-on-surface-variant">Accessing talent records...</p>
      </div>
    );
  }

  // Redirecting Screen if external portfolio is active and valid
  const rawExtUrl = actorProfile?.social_links?.deployment_url?.trim();
  const isExtActive = actorProfile?.social_links?.use_external_portfolio && rawExtUrl && /^https?:\/\//i.test(rawExtUrl);

  if (isExtActive && rawExtUrl) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center w-full relative z-10 py-40 text-center px-4">
        <div className="w-16 h-16 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center text-primary mb-6 animate-pulse">
          <span className="material-symbols-outlined text-3xl">open_in_new</span>
        </div>
        <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold mb-2">
          Opening Creator&rsquo;s Custom Portfolio...
        </h2>
        <p className="text-sm text-on-surface-variant max-w-md mx-auto mb-6 leading-relaxed">
          {actorProfile.name || "This creator"} has set their external website as their primary public profile. You are being redirected...
        </p>
        <a
          href={rawExtUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-primary text-[#0F1115] font-bold hover:brightness-110 transition-all shadow-lg"
        >
          Click Here if Not Redirected Automatically →
        </a>
      </div>
    );
  }


  if (error || !profile) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center text-center p-8">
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
    <div className="flex-grow pt-8 pb-32 text-left">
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
          <div className="glass-panel w-full rounded-xl p-8 flex flex-col md:flex-row items-center md:items-end gap-8 relative overflow-hidden group">
            {/* Subtle glow */}
            <div className="absolute -inset-10 bg-primary/5 blur-3xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-1000 pointer-events-none"></div>

            {/* Profile image photo avatar */}
            <div className="relative flex-shrink-0 z-10">
              {actorProfile?.photo_url ? (
                <img
                  className="w-32 h-32 md:w-48 md:h-48 rounded-full border-2 border-primary/30 object-cover shadow-2xl"
                  alt={`${profile.full_name} profile avatar`}
                  src={actorProfile.photo_url}
                />
              ) : (
                <div className="w-32 h-32 md:w-48 md:h-48 rounded-full border-2 border-primary/30 bg-[#1C1F26] flex items-center justify-center text-on-surface shadow-2xl">
                  <span className="material-symbols-outlined text-[64px] text-on-surface-variant">person</span>
                </div>
              )}
              {actorProfile?.availability_status === "available" && (
                <div className="absolute bottom-2 right-2 w-4.5 h-4.5 bg-success rounded-full border-2 border-surface-container shadow-lg" title="Currently Available"></div>
              )}
            </div>

            {/* Meta Identity */}
            <div className="flex-grow text-center md:text-left z-10">
              <div className="flex flex-col md:flex-row md:items-center gap-4 mb-2">
                <h1 className="font-display-lg-mobile md:font-display-lg text-display-lg-mobile md:text-display-lg text-white text-glow tracking-tight font-bold">
                  {profile.full_name}
                </h1>
                {actorProfile?.actor_type && (
                  <span className="font-label-caps text-[10px] uppercase bg-primary/10 text-primary px-3 py-1 border border-primary/20 rounded-full self-center md:self-auto backdrop-blur-md">
                    {actorProfile.actor_type}
                  </span>
                )}
              </div>

              {profile.bio && (
                <p className="font-body-lg text-body-lg text-on-surface-variant max-w-2xl mb-6">
                  {profile.bio}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-center md:justify-start gap-4">
                {actorProfile?.email && (
                  <a
                    href={`mailto:${actorProfile.email}`}
                    className="bg-primary text-on-primary font-button-text text-button-text px-8 py-3 rounded hover:bg-primary-fixed transition-colors flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
                      mail
                    </span>
                    Contact Creator
                  </a>
                )}
                {hasSocials && (
                  <div className="flex gap-2">
                    {actorProfile?.social_links?.instagram && (
                      <a
                        href={actorProfile.social_links.instagram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-11 h-11 bg-white/5 border border-white/10 hover:border-primary text-on-surface hover:text-primary rounded flex items-center justify-center transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px]">photo_camera</span>
                      </a>
                    )}
                    {actorProfile?.social_links?.twitter && (
                      <a
                        href={actorProfile.social_links.twitter}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-11 h-11 bg-white/5 border border-white/10 hover:border-primary text-on-surface hover:text-primary rounded flex items-center justify-center transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px]">alternate_email</span>
                      </a>
                    )}
                    {actorProfile?.social_links?.imdb && (
                      <a
                        href={actorProfile.social_links.imdb}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-11 h-11 bg-white/5 border border-white/10 hover:border-primary text-on-surface hover:text-primary rounded flex items-center justify-center transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px]">movie</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Quick Stats sidebar (Desktop Only) */}
            <div className="hidden lg:flex flex-col gap-6 pl-8 border-l border-white/10 z-10 text-xs text-left">
              {actorProfile?.availability_status && (
                <div>
                  <p className="font-label-caps text-on-surface-variant uppercase mb-1">Status</p>
                  <p className="font-body-md text-primary flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px] text-primary">event_available</span>
                    {actorProfile.availability_status.toUpperCase()}
                  </p>
                </div>
              )}
              {actorProfile?.location && (
                <div>
                  <p className="font-label-caps text-on-surface-variant uppercase mb-1">Base Location</p>
                  <p className="font-body-md text-on-surface flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px]">location_on</span>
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
              <div className="glass-panel p-6 rounded-lg flex flex-col gap-4">
                <div className="flex items-center gap-2 border-b border-white/5 pb-4">
                  <span className="material-symbols-outlined text-primary">person_search</span>
                  <h2 className="font-headline-sm text-headline-sm text-on-surface">Casting Specifications</h2>
                </div>
                <div className="space-y-3 font-body-md text-sm text-on-surface-variant">
                  {actorProfile?.gender && (
                    <div className="flex justify-between items-center border-b border-white/5 pb-2">
                      <span>Gender</span>
                      <span className="text-on-surface font-semibold capitalize">{actorProfile.gender}</span>
                    </div>
                  )}
                  {actorProfile?.height && (
                    <div className="flex justify-between items-center border-b border-white/5 pb-2">
                      <span>Height</span>
                      <span className="text-on-surface font-semibold">{actorProfile.height} cm</span>
                    </div>
                  )}
                  {actorProfile?.weight && (
                    <div className="flex justify-between items-center border-b border-white/5 pb-2">
                      <span>Weight</span>
                      <span className="text-on-surface font-semibold">{actorProfile.weight}</span>
                    </div>
                  )}
                  {actorProfile?.skin_tone && (
                    <div className="flex justify-between items-center pb-1">
                      <span>Skin Tone</span>
                      <span className="text-on-surface font-semibold capitalize">{actorProfile.skin_tone}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Skills disciplines Card */}
            {actorProfile?.skills && actorProfile.skills.length > 0 && (
              <div className="glass-panel p-6 rounded-lg flex flex-col gap-4">
                <div className="flex items-center gap-2 border-b border-white/5 pb-4">
                  <span className="material-symbols-outlined text-primary">psychology</span>
                  <h2 className="font-headline-sm text-headline-sm text-on-surface">Core Disciplines</h2>
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  {actorProfile.skills.map((skill: string, index: number) => (
                    <span
                      key={index}
                      className="border border-white/10 text-on-surface-variant font-label-caps text-[10px] px-3 py-1.5 rounded-full hover:border-primary/50 transition-colors cursor-default"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Languages spoken card */}
            {actorProfile?.languages && actorProfile.languages.length > 0 && (
              <div className="glass-panel p-6 rounded-lg flex flex-col gap-4">
                <div className="flex items-center gap-2 border-b border-white/5 pb-4">
                  <span className="material-symbols-outlined text-primary">translate</span>
                  <h2 className="font-headline-sm text-headline-sm text-on-surface">Languages Spoken</h2>
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  {actorProfile.languages.map((lang: string, index: number) => (
                    <span
                      key={index}
                      className="border border-white/10 text-on-surface-variant font-label-caps text-[10px] px-3 py-1 rounded bg-white/[0.01]"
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
              <div className="glass-panel p-6 rounded-lg">
                <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-6">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary">movie_filter</span>
                    <h2 className="font-headline-sm text-headline-sm text-on-surface">Curated Gallery</h2>
                  </div>
                  {actorProfile?.showreel_url && (
                    <a
                      href={actorProfile.showreel_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-button-text text-button-text text-primary hover:text-primary-fixed transition-colors flex items-center gap-1 text-sm"
                    >
                      View Showreel <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                    </a>
                  )}
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {(actorProfile.photos ?? []).map((photoUrl: string, idx: number) => (
                    <div
                      key={idx}
                      className={`relative rounded overflow-hidden group border border-white/5 aspect-square ${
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
              <div className="glass-panel p-6 rounded-lg">
                <div className="flex items-center gap-2 border-b border-white/5 pb-4 mb-6">
                  <span className="material-symbols-outlined text-primary text-[20px]">link</span>
                  <h2 className="font-headline-sm text-headline-sm text-on-surface">Portfolio Project Link</h2>
                </div>

                <a
                  href={deploymentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block bg-[#0c0e12] border border-white/5 hover:border-primary/30 rounded-xl overflow-hidden shadow-xl hover:shadow-2xl transition-all duration-300 group"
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
                        <h5 className="font-semibold text-on-surface group-hover:text-primary transition-colors text-sm mb-1 line-clamp-1">
                          {deploymentName || "My Project Live Site"}
                        </h5>
                        <p className="text-xs text-on-surface-variant line-clamp-2 leading-relaxed">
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
              <div className="glass-panel p-6 rounded-lg">
                <div className="flex items-center gap-2 border-b border-white/5 pb-4 mb-6">
                  <span className="material-symbols-outlined text-primary">history</span>
                  <h2 className="font-headline-sm text-headline-sm text-on-surface">Industry Record & Projects</h2>
                </div>
                <div className="pl-4 border-l border-white/10 relative space-y-4 pb-2">
                  {actorProfile.previous_work_links.map((link: string, idx: number) => (
                    <div key={idx} className="relative pl-6">
                      <div className="absolute w-2 h-2 bg-primary rounded-full -left-[5px] top-2 shadow-[0_0_8px_rgba(242,202,80,0.5)]"></div>
                      <a
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-semibold text-primary hover:underline flex items-center gap-2 py-0.5"
                      >
                        <span className="material-symbols-outlined text-[16px]">link</span>
                        Project Link #{idx + 1}
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Awards & recognitions */}
            {actorProfile?.awards && actorProfile.awards.length > 0 && (
              <div className="glass-panel p-6 rounded-lg">
                <div className="flex items-center gap-2 border-b border-white/5 pb-4 mb-6">
                  <span className="material-symbols-outlined text-primary">emoji_events</span>
                  <h2 className="font-headline-sm text-headline-sm text-on-surface">Accolades & Recognition</h2>
                </div>
                <ul className="space-y-3">
                  {actorProfile.awards.map((award: string, idx: number) => (
                    <li
                      key={idx}
                      className="flex items-center gap-3 text-sm text-on-surface-variant bg-white/[0.01] border border-white/5 p-3 rounded-lg"
                    >
                      <span className="material-symbols-outlined text-primary text-[20px]">military_tech</span>
                      <span className="font-semibold text-on-surface">{award}</span>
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

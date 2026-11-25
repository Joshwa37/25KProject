"use client";

import Link from "next/link";
import BrandedMedia from "@/components/BrandedMedia";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useCurrency } from "@/context/CurrencyContext";
import type { Campaign } from "@/lib/types";
import { getProgress, getDaysLeft } from "@/lib/campaign";
import {
  STILL_STAGE_HOST,
  STILL_PANEL_QA,
  STILL_COMMUNITY_GROUP,
  STILL_FESTIVAL_GALLERY,
  STILL_SCREENING_HALL,
  STILL_PANEL_KEYNOTE,
  STILL_AUDIENCE_REACTION,
  STILL_EVENT_SECOND_EDITION,
  STILL_EVENT_INAUGURAL,
} from "@/data/cinemaStillsData";

interface ProjectDetail {
  id: string;
  title: string;
  badge: string;
  genre: string;
  year: string;
  tagline: string;
  shortDesc: string;
  poster: string;
  director: string;
  fullStory: string[];
  quote: string;
  cast: { role: string; name: string }[];
  crew: { role: string; name: string }[];
  watchUrl?: string;
  statusText?: string;
  gallery: { url: string; caption: string }[];
}

const PROJECTS: ProjectDetail[] = [
  {
    id: "four-days-left",
    title: "Four Days Left",
    badge: "Featured",
    genre: "Drama · Short Film",
    year: "2025",
    tagline: "A deeply personal story about silence, emotional pressure, and resilience.",
    shortDesc:
      "A deeply personal story about silence, emotional pressure, resilience, and the difficult choices that quietly shape our lives.",
    poster: "https://i.postimg.cc/qM5QTMhL/C86E4E99-A1AC-407B-A6E9-AE4D7611A12C.png",
    director: "Written & Directed by Hariprasath Venkatesan",
    fullStory: [
      "Four Days Left is a film born from real emotion — the kind that builds slowly, quietly, under the surface of everyday life.",
      "It's about the feeling of being stuck between two worlds. The pressure of timelines, rules, and choices that no one prepares you for. The loneliness that comes with keeping it all together while everything feels like it's falling apart.",
      "I made this film for those navigating uncertain paths. For those who've had to make life-changing decisions with no clear right answer. And for those who understand that sometimes, strength is quiet.",
    ],
    quote:
      "This isn't a film filled with spectacle. It's filled with silence, hesitation, unspoken love, and the weight of decisions made in small rooms.",
    cast: [
      { role: "Illa", name: "Ahamed Azharudeen Rafeeq Abdulkhader" },
      { role: "Ms Emily", name: "Max Day" },
      { role: "Karen", name: "Karen Elizabeth Bucknall" },
      { role: "Ravi", name: "Shamas Munzoor Khan" },
      { role: "Maran", name: "Surj Kumar" },
    ],
    crew: [
      { role: "Producer", name: "Arishu Films" },
      { role: "Assistant Director", name: "Aishwarya Kumana Kumar" },
      { role: "Director of Photography", name: "James Peakman" },
      { role: "Sound Recordist & Mixer", name: "Andrew Simpson" },
      { role: "Editor", name: "Jimu Zhang" },
      { role: "Production Assistant", name: "Danyan Zhang" },
      { role: "Music", name: "Pixabay" },
    ],
    watchUrl: "https://youtu.be/O0oVAz4v6BE?si=MOI9C1E_RpVDeBJ6",
    gallery: [
      { url: "https://i.postimg.cc/8zTv92tQ/image.png", caption: "Frame 01 · Quiet tension" },
      { url: "https://i.postimg.cc/ZKSvvGGG/image.png", caption: "Frame 02 · Late night" },
      { url: "https://i.postimg.cc/nLgCFgYn/image.png", caption: "Frame 03 · The weight" },
    ],
  },
  {
    id: "if-you-say-yes",
    title: "If You Say Yes",
    badge: "Released",
    genre: "Screenlife Romantic Drama",
    year: "2025",
    tagline: "A modern romance unfolding through screens, where every message carries weight.",
    shortDesc:
      "A modern romance unfolding through screens, where every message carries the weight of a lifetime.",
    poster: "https://i.postimg.cc/ZKCFVt7v/image.png",
    director: "Written & Directed by Hariprasath Venkatesan",
    fullStory: [
      "If You Say Yes is a screenlife romantic short film that unfolds entirely through video calls, chats, and glowing laptop screens. When Sam finally confesses his love to his best friend Max, what starts as a simple text spirals into a tense, funny, and deeply intimate night of waiting.",
      "As Sam anxiously replays every moment and Max wrestles with her feelings, their friends become silent witnesses to a modern love story shaped by distance, memory, and vulnerability.",
      "Quiet, heartfelt, and relatable, If You Say Yes captures how today's relationships live and breathe through screens, yet still carry the same timeless emotions.",
    ],
    quote:
      "Told in real time through digital windows, the film explores the fragile space between friendship and love — the fear of rejection, the comfort of familiarity, and the courage it takes to say yes.",
    cast: [
      { role: "Henry", name: "Sam Cooper" },
      { role: "Max", name: "Max Day" },
      { role: "Sam", name: "Shamas Munzoor Khan" },
      { role: "Demi", name: "Demi Savva" },
    ],
    crew: [
      { role: "Written & Directed", name: "Hariprasath Venkatesan" },
      { role: "First Assistant Director", name: "Aishwarya Kumana Kumar" },
      { role: "Cinematographer", name: "James Peakman" },
      { role: "Composer", name: "Joshua Graesser" },
      { role: "Sound Recordist & Mixer", name: "Andrew Simpson" },
    ],
    watchUrl: "https://www.youtube.com/watch?v=v7Mzvcw1Agc&t=190s",
    gallery: [
      { url: "https://i.postimg.cc/rFjs0KCb/image.png", caption: "Screenlife Frame" },
      { url: "https://i.postimg.cc/mrHTwDCx/image.png", caption: "Late Night Chat" },
      { url: "https://i.postimg.cc/ZKbKSJt9/image.png", caption: "Emotional Moment" },
      { url: "https://i.postimg.cc/RCbbMT2t/image.png", caption: "Official Certificate" },
      { url: "https://i.postimg.cc/J4FncSvt/Untitled-design-(50).png", caption: "Award Badge" },
    ],
  },
  {
    id: "just-a-ride",
    title: "Just a Ride",
    badge: "In Dev",
    genre: "Drama",
    year: "2026",
    tagline: "A raw, emotional journey of self-discovery set against a cross-country road trip.",
    shortDesc:
      "A raw, emotional journey of self-discovery set against the backdrop of a cross-country road trip.",
    poster: "/just-a-ride-two-people.jpg",
    director: "by Hariprasath Venkatesan",
    fullStory: [
      "Just a Ride is a quiet reflection on connection, discomfort, and the quiet power of conversation. It's about what happens when two people from different worlds share a few moments of honesty on a silent night.",
      "No drama. No preaching. Just a reminder: we're all trying to find our way. And sometimes, the road teaches us more than the destination ever could.",
    ],
    quote: "Some journeys don't need distance — just a change in perspective.",
    cast: [
      { role: "Cast", name: "To Be Announced" },
    ],
    crew: [
      { role: "Writer & Director", name: "Hariprasath Venkatesan" },
      { role: "Production", name: "Arishu Films" },
      { role: "Status", name: "In Development" },
      { role: "Release", name: "To Be Announced" },
    ],
    statusText: "In Development",
    gallery: [
      { url: "/just-a-ride-two-people.jpg", caption: "Teaser Poster" },
    ],
  },
  {
    id: "behind-the-actor",
    title: "Behind the Actor",
    badge: "Coming Soon",
    genre: "Short Film · Upcoming",
    year: "2026",
    tagline: "Every performance has a story beyond the camera. A journey of passion and dedication.",
    shortDesc:
      "Every performance has a story beyond the camera. A journey of passion, collaboration, and dedication.",
    poster: "https://i.postimg.cc/8cxs9bmP/55059DDE-D327-49EC-BCF4-5E0A3BAEAA7A.png",
    director: "Produced by Arishu Films",
    fullStory: [
      "Behind the Actor strips away the lights and makeup to reveal the vulnerability, perseverance, and truth of stepping into someone else's life.",
      "An introspective short documentary and narrative hybrid exploring the unseen sacrifices behind compelling screen craft.",
    ],
    quote: "The camera captures the character, but the soul belongs to the actor.",
    cast: [
      { role: "Cast", name: "Featured Actors & Creators" },
    ],
    crew: [
      { role: "Production", name: "Arishu Films" },
      { role: "Format", name: "Cinematic Short / Doc Hybrid" },
      { role: "Status", name: "Pre-Production" },
    ],
    statusText: "Coming Soon",
    gallery: [
      { url: "https://i.postimg.cc/8cxs9bmP/55059DDE-D327-49EC-BCF4-5E0A3BAEAA7A.png", caption: "Behind the Scenes" },
    ],
  },
];

export default function HomePage() {
  const [selectedProject, setSelectedProject] = useState<ProjectDetail | null>(null);
  const [liveCampaigns, setLiveCampaigns] = useState<(Campaign & { profiles?: { full_name: string } | null })[]>([]);
  const [campaignsLoading, setCampaignsLoading] = useState(true);
  const { format } = useCurrency();

  useEffect(() => {
    let active = true;
    const fetchCampaigns = async () => {
      try {
        const { data, error } = await supabase
          .from("campaigns")
          .select("*, profiles:creator_id ( full_name )")
          .eq("status", "Funding Live")
          .order("created_at", { ascending: false });

        if (!error && active && data) {
          // Exclude any ended or expired campaigns — only show genuinely active campaigns
          const activeOnly = (data as (Campaign & { profiles?: { full_name: string } | null })[])
            .filter((c) => getDaysLeft(c) > 0 && c.status !== "Closed" && c.status !== "Completed")
            .slice(0, 3);
          setLiveCampaigns(activeOnly);
        }
      } catch (err) {
        console.error("Failed to fetch live campaigns on homepage:", err);
      } finally {
        if (active) setCampaignsLoading(false);
      }
    };

    fetchCampaigns();
    return () => { active = false; };
  }, []);

  return (
    <div className="flex-grow flex flex-col bg-[#08090B] text-on-surface antialiased overflow-x-hidden selection:bg-primary selection:text-[#08090B]">
      {/* ── 1. Hero Section ── */}
      <header className="relative min-h-[90vh] md:min-h-screen w-full overflow-hidden flex items-center justify-start px-margin-mobile md:px-margin-desktop pt-24 pb-16 sm:pt-28 md:pt-32">
        <div className="absolute inset-0 z-0">
          <div
            className="w-full h-full zoom-effect bg-center bg-cover brightness-[0.4]"
            style={{
              backgroundImage: "url('/hero-bg.png')",
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/70 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#08090B] via-transparent to-transparent" />
        </div>

        <div className="relative z-10 max-w-5xl">
          <span className="text-primary font-label-caps tracking-[0.35em] md:tracking-[0.45em] uppercase mb-5 sm:mb-6 block text-xs md:text-sm font-semibold">
            Independent Film Studio • Creativity without border
          </span>

          <h1 className="font-display-lg text-4xl sm:text-6xl md:text-7xl lg:text-8xl text-white font-extrabold leading-[0.95] mb-6 md:mb-8 flex flex-col tracking-tight uppercase">
            <span>WHERE</span>
            <span className="text-stroke">STORIES</span>
            <span>COME ALIVE.</span>
          </h1>

          {/* Official Client Introductory Copy & Motto — PRESERVED EXACTLY */}
          <div className="max-w-2xl space-y-3.5 mb-8 md:mb-10 pl-4 border-l-2 border-primary/40 font-body-md">
            <p className="text-base sm:text-lg text-white/95 leading-relaxed font-normal">
              Arishu Films is a community of filmmakers, artists and storytellers who believe that art has the power to connect people beyond borders and barriers.
            </p>
            <p className="text-sm sm:text-base text-text-secondary leading-relaxed font-normal">
              Our mission is to create a space where stories, talent and ideas can come together, connecting people across cultures and countries.
            </p>
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-md bg-white/[0.04] border border-primary/30 text-primary text-xs sm:text-sm font-semibold tracking-wide">
              <span>Our motto: Create a community without borders and barriers.</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-5 sm:gap-8">
            <Link
              href="/projects"
              className="group relative inline-flex items-center justify-center px-8 md:px-10 py-3.5 sm:py-4 bg-primary text-[#08090B] font-label-caps uppercase tracking-[0.2em] text-xs md:text-sm font-bold rounded-full transition-all duration-500 hover:bg-gold-hover hover:scale-[1.02] shadow-[0_0_30px_rgba(242,202,80,0.25)] cursor-pointer"
            >
              Explore Our Films
              <span className="material-symbols-outlined ml-2 text-sm transition-transform group-hover:translate-x-1">arrow_forward</span>
            </Link>
            <a
              href="#film-festival"
              className="flex items-center gap-4 group cursor-pointer justify-center sm:justify-start"
            >
              <div className="w-12 h-12 md:w-14 md:h-14 rounded-full border border-white/20 flex items-center justify-center transition-all duration-500 group-hover:border-primary group-hover:bg-primary/10">
                <span className="material-symbols-outlined text-primary text-lg md:text-xl transition-transform duration-500 group-hover:translate-x-1">
                  play_arrow
                </span>
              </div>
              <span className="font-label-caps tracking-[0.2em] uppercase text-white/70 text-xs md:text-sm font-semibold transition-all duration-500 group-hover:text-white">
                Our Events
              </span>
            </a>
          </div>
        </div>
      </header>

      {/* ── 1.5. Four Platform Pillars (Editorial Chapters) ── */}
      <section className="py-10 sm:py-12 md:py-16 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full relative z-20">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-8 md:mb-10 border-b border-white/[0.08] pb-5">
          <div>
            <span className="text-primary font-label-caps tracking-widest uppercase text-xs font-semibold block mb-1.5">
              The Platform Ecosystem
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl text-on-surface font-bold tracking-tight uppercase">
              Chapters of <span className="font-serif italic font-normal text-primary lowercase first-letter:uppercase">Independent Cinema</span>
            </h2>
          </div>
          <p className="text-champagne/90 text-xs sm:text-sm max-w-md mt-3 sm:mt-0 font-body-md leading-relaxed">
            Four interconnected gateways uniting cinema production, global festival curation, artist discovery, and community funding.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-5 md:gap-6">
          {/* Pillar 1: OUR FILMS */}
          <Link
            href="/projects"
            className="group lg:col-span-6 rounded-xl bg-[#0F1115] border border-white/[0.08] hover:border-white/20 p-6 sm:p-8 flex flex-col justify-between transition-all min-h-[220px] sm:min-h-[240px] cursor-pointer"
          >
            <div className="flex justify-between items-start relative z-10">
              <span className="font-mono text-[11px] font-semibold tracking-wider text-text-muted uppercase">
                01 · Studio Slate
              </span>
              <span className="material-symbols-outlined text-text-muted text-base transition-transform group-hover:translate-x-1 group-hover:text-primary">
                arrow_forward
              </span>
            </div>
            <div className="relative z-10 pt-6">
              <h3 className="font-serif text-2xl sm:text-3xl font-normal text-on-surface tracking-tight mb-2 group-hover:text-primary transition-colors">
                Our Films
              </h3>
              <p className="text-text-secondary text-xs sm:text-sm leading-relaxed max-w-md">
                Original short films, festival award-winners, and screenlife dramas crafted with uncompromising directorial vision.
              </p>
            </div>
          </Link>

          {/* Pillar 2: EVENTS */}
          <Link
            href="/festival"
            className="group lg:col-span-6 rounded-xl bg-[#0F1115] border border-white/[0.08] hover:border-white/20 p-6 sm:p-8 flex flex-col justify-between transition-all min-h-[220px] sm:min-h-[240px] cursor-pointer"
          >
            <div className="flex justify-between items-start relative z-10">
              <span className="font-mono text-[11px] font-semibold tracking-wider text-text-muted uppercase">
                02 · Showcase
              </span>
              <span className="material-symbols-outlined text-text-muted text-base transition-transform group-hover:translate-x-1 group-hover:text-primary">
                arrow_forward
              </span>
            </div>
            <div className="relative z-10 pt-6">
              <h3 className="font-serif text-2xl sm:text-3xl font-normal text-on-surface tracking-tight mb-2 group-hover:text-primary transition-colors">
                Events &amp; Festivals
              </h3>
              <p className="text-text-secondary text-xs sm:text-sm leading-relaxed max-w-md">
                The Short Spotlight editions, theatre screenings, filmmaker panels, and international networking gatherings.
              </p>
            </div>
          </Link>

          {/* Pillar 3: TALENT DISCOVERY */}
          <Link
            href="/talent"
            className="group lg:col-span-6 rounded-xl bg-[#0F1115] border border-white/[0.08] hover:border-white/20 p-6 sm:p-8 flex flex-col justify-between transition-all min-h-[220px] sm:min-h-[240px] cursor-pointer"
          >
            <div className="flex justify-between items-start relative z-10">
              <span className="font-mono text-[11px] font-semibold tracking-wider text-text-muted uppercase">
                03 · Creative Roster
              </span>
              <span className="material-symbols-outlined text-text-muted text-base transition-transform group-hover:translate-x-1 group-hover:text-primary">
                arrow_forward
              </span>
            </div>
            <div className="relative z-10 pt-6">
              <h3 className="font-serif text-2xl sm:text-3xl font-normal text-on-surface tracking-tight mb-2 group-hover:text-primary transition-colors">
                Talent Discovery
              </h3>
              <p className="text-text-secondary text-xs sm:text-sm leading-relaxed max-w-md">
                Verified actors, directors, screenwriters, and cinematographers ready for bold new independent casting calls.
              </p>
            </div>
          </Link>

          {/* Pillar 4: CAMPAIGNS */}
          <Link
            href="/campaigns"
            className="group lg:col-span-6 rounded-xl bg-[#0F1115] border border-white/[0.08] hover:border-white/20 p-6 sm:p-8 flex flex-col justify-between transition-all min-h-[220px] sm:min-h-[240px] cursor-pointer"
          >
            <div className="flex justify-between items-start relative z-10">
              <span className="font-mono text-[11px] font-semibold tracking-wider text-text-muted uppercase">
                04 · Community Backing
              </span>
              <span className="material-symbols-outlined text-text-muted text-base transition-transform group-hover:translate-x-1 group-hover:text-primary">
                arrow_forward
              </span>
            </div>
            <div className="relative z-10 pt-6">
              <h3 className="font-serif text-2xl sm:text-3xl font-normal text-on-surface tracking-tight mb-2 group-hover:text-primary transition-colors">
                Campaigns
              </h3>
              <p className="text-text-secondary text-xs sm:text-sm leading-relaxed max-w-md">
                Community-funded cinema. Back creators directly and receive behind-the-scenes rewards and official screening credits.
              </p>
            </div>
          </Link>
        </div>
      </section>

      {/* ── 2. Manifesto Section: Authentic Vision ── */}
      <section className="py-12 sm:py-16 md:py-20 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
        <div className="lg:col-span-5">
          <div className="w-full aspect-[4/5] md:aspect-[3/4] rounded-xl overflow-hidden border border-white/10 relative group bg-[#0F1115]">
            <BrandedMedia
              src="/arishu-manifesto-team.png"
              alt="Arishu Films Team - The Visionaries"
              className="w-full h-full object-cover object-top brightness-95 group-hover:brightness-100 transition-all duration-500"
            />
          </div>
        </div>
        <div className="lg:col-span-7">
          <span className="text-primary font-label-caps tracking-widest mb-3 block uppercase text-xs font-semibold">
            Artistic Manifesto
          </span>
          <h2 className="font-serif text-3xl md:text-5xl mb-6 text-on-surface font-normal leading-tight italic">
            Stories That Transcend Borders &amp; Barriers.
          </h2>
          <div className="border-l-2 border-primary/50 pl-4 py-1 italic text-sm sm:text-base text-primary mb-6">
            &ldquo;Create a community without borders and barriers.&rdquo;
          </div>
          <p className="font-body-md text-text-secondary max-w-2xl mb-8 text-base md:text-lg leading-relaxed">
            Driven by an independent spirit and an unwavering commitment to cinematic craft, Arishu Films bridges the gap between auteur vision and universal emotion. We treat every frame as an intentional canvas, connecting diverse storytellers and audiences across cultures and countries.
          </p>
          <div className="flex items-center gap-4">
            <div className="w-12 h-px bg-primary" />
            <span className="font-label-caps text-primary uppercase tracking-wider text-xs font-semibold">
              The Visionaries
            </span>
          </div>
        </div>
      </section>

      {/* ── 3. Featured Projects / Filmography (Film-Poster Style) ── */}
      <section id="featured-projects" className="py-12 sm:py-16 md:py-20 bg-[#0F1115] border-y border-white/[0.08]">
        <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 md:mb-10 pb-4 border-b border-white/[0.08]">
            <div>
              <span className="text-primary font-label-caps tracking-widest mb-1.5 block uppercase text-xs font-semibold">
                Our Filmography
              </span>
              <h2 className="text-3xl md:text-4xl text-on-surface uppercase font-bold tracking-tight">
                Featured <span className="font-serif italic font-normal text-primary lowercase first-letter:uppercase">Films</span>
              </h2>
            </div>
            <Link
              href="/projects"
              className="text-text-secondary font-label-caps tracking-wider text-xs font-semibold hover:text-primary transition-colors mt-4 md:mt-0 group inline-flex items-center gap-2"
            >
              Explore Full Slate
              <span className="material-symbols-outlined text-sm transition-transform group-hover:translate-x-1">
                arrow_forward
              </span>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-7">
            {PROJECTS.map((project) => (
              <div
                key={project.id}
                onClick={() => setSelectedProject(project)}
                className="poster-card group p-3 sm:p-3.5 cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="poster-zoom relative overflow-hidden rounded-lg aspect-[2/3] mb-3.5 bg-[#161920] border border-white/[0.06]">
                    <img
                      src={project.poster}
                      alt={project.title}
                      className="w-full h-full object-cover transition-opacity duration-300 opacity-90 group-hover:opacity-100"
                    />
                    <div className="absolute top-2.5 right-2.5">
                      <span className="text-on-surface text-[10px] font-mono uppercase tracking-wider bg-black/80 backdrop-blur-sm border border-white/10 px-2 py-0.5 rounded">
                        {project.badge}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <p className="text-[11px] font-mono text-primary/90 uppercase tracking-wider truncate font-medium">
                      {project.director}
                    </p>
                    <h3 className="font-serif text-xl sm:text-2xl text-on-surface font-normal tracking-tight group-hover:text-primary transition-colors">
                      {project.title}
                    </h3>
                    <p className="font-mono text-[11px] text-[#6B7280]">
                      {project.genre} · {project.year}
                    </p>
                    <p className="text-text-secondary text-xs leading-relaxed line-clamp-2 pt-1">
                      {project.tagline}
                    </p>
                  </div>
                </div>

                <div className="pt-3.5 mt-2 border-t border-white/[0.06] flex items-center justify-between text-xs text-primary font-semibold group-hover:text-gold-hover transition-colors">
                  <span>View Details</span>
                  <span className="material-symbols-outlined text-sm transition-transform group-hover:translate-x-1">arrow_forward</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 3.5. Active Indie Campaigns (Dynamic Crowdfunding) ── */}
      {(!campaignsLoading || liveCampaigns.length > 0) && (
        <section id="live-campaigns" className="py-12 sm:py-16 md:py-20 bg-[#08090B] border-b border-white/[0.08] relative">
          <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto relative z-10">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 md:mb-10 pb-4 border-b border-white/[0.08]">
              <div>
                <span className="text-primary font-label-caps tracking-widest mb-1 block uppercase text-xs font-semibold">
                  Support Independent Cinema
                </span>
                <h2 className="font-display-md text-3xl md:text-4xl text-on-surface uppercase font-bold tracking-tight">
                  Active Indie <span className="text-primary">Campaigns</span>
                </h2>
                <p className="text-champagne/90 text-xs sm:text-sm max-w-xl mt-2 leading-relaxed">
                  Directly fund independent filmmakers, creators, and cinema visionaries. Back real projects and bring stories to life.
                </p>
              </div>
              <Link
                href="/campaigns"
                className="text-text-secondary font-label-caps tracking-wider text-xs font-semibold hover:text-primary transition-colors mt-4 md:mt-0 group inline-flex items-center gap-2"
              >
                Explore All Campaigns
                <span className="material-symbols-outlined text-sm transition-transform group-hover:translate-x-1">
                  arrow_forward
                </span>
              </Link>
            </div>

            {campaignsLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="bg-[#0F1115] border border-white/[0.08] rounded-xl h-96 animate-pulse" />
                ))}
              </div>
            ) : liveCampaigns.length === 0 ? (
              <div className="bg-[#0F1115] rounded-xl border border-white/[0.08] p-10 text-center max-w-xl mx-auto">
                <span className="material-symbols-outlined text-3xl text-text-muted mb-3">movie</span>
                <h3 className="text-on-surface font-semibold text-base mb-2">Be The First Creator</h3>
                <p className="text-text-secondary text-xs mb-6">
                  No active crowdfunding campaigns at this moment. Launch your project and get discovered by backers worldwide.
                </p>
                <Link
                  href="/creator/campaigns"
                  className="bg-primary text-[#08090B] font-semibold px-5 py-2.5 rounded-md text-xs hover:bg-gold-hover transition-colors inline-flex items-center gap-2"
                >
                  Start A Campaign →
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-7">
                {liveCampaigns.map((camp) => {
                  const progress = getProgress(camp.raised_amount, camp.goal_amount);
                  const daysLeft = getDaysLeft(camp);
                  const creatorName = camp.profiles?.full_name || "Independent Filmmaker";

                  return (
                    <div
                      key={camp.id}
                      className="group flex flex-col bg-[#0F1115] rounded-xl overflow-hidden border border-white/[0.08] hover:border-white/20 transition-colors"
                    >
                      {/* Image Thumbnail */}
                      <Link href={`/campaigns/${camp.id}`} className="block relative aspect-[16/10] overflow-hidden bg-[#161920]">
                        {camp.cover_image_url ? (
                          <img
                            src={camp.cover_image_url}
                            alt={camp.title}
                            className="w-full h-full object-cover transition-opacity duration-300 opacity-90 group-hover:opacity-100"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-[#161920]">
                            <span className="material-symbols-outlined text-3xl text-text-muted">movie</span>
                          </div>
                        )}
                        <div className="absolute top-3 left-3 flex items-center gap-2">
                          <span className="bg-black/80 px-2.5 py-0.5 rounded text-primary font-label-caps text-[10px] font-semibold uppercase tracking-wider border border-white/10">
                            {camp.project_type || "Film"}
                          </span>
                        </div>
                        <div className="absolute top-3 right-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-label-caps font-semibold uppercase tracking-wider border ${daysLeft === 0
                              ? "bg-error/10 text-error border-error/30"
                              : "bg-black/80 text-on-surface border-white/10"
                            }`}>
                            {daysLeft === 0 ? "Ended" : `${daysLeft}d left`}
                          </span>
                        </div>
                      </Link>

                      {/* Content */}
                      <div className="p-6 flex flex-col justify-between flex-1">
                        <div>
                          <p className="text-[11px] font-label-caps text-text-muted uppercase tracking-wider mb-1.5 font-medium">
                            by {creatorName}
                          </p>
                          <Link href={`/campaigns/${camp.id}`}>
                            <h3 className="font-headline-sm text-base md:text-lg text-on-surface font-semibold tracking-tight line-clamp-1 group-hover:text-primary transition-colors">
                              {camp.title}
                            </h3>
                          </Link>
                          <p className="text-text-secondary text-xs mt-2 line-clamp-2 leading-relaxed">
                            {camp.description || "Support this independent cinema production and bring bold artistic visions to the screen."}
                          </p>
                        </div>

                        {/* Progress and Financials */}
                        <div className="mt-6 pt-4 border-t border-white/[0.08] space-y-2.5">
                          <div className="flex justify-between items-center text-xs font-label-caps">
                            <span className="text-on-surface font-semibold">{format(camp.raised_amount)}</span>
                            <span className="text-primary font-semibold">{progress}% funded</span>
                          </div>
                          <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary rounded-full transition-all duration-500"
                              style={{ width: `${Math.min(progress, 100)}%` }}
                            />
                          </div>
                          <div className="flex justify-between items-center text-[11px] text-text-muted font-label-caps">
                            <span>Goal: {format(camp.goal_amount)}</span>
                            <span>{camp.backers_count ?? 0} backers</span>
                          </div>

                          {/* CTA Row */}
                          <div className="pt-3 grid grid-cols-2 gap-2">
                            <Link
                              href={`/campaigns/${camp.id}/fund`}
                              className="bg-primary text-[#08090B] hover:bg-gold-hover font-semibold text-xs py-2 px-3 rounded-md text-center transition-colors flex items-center justify-center gap-1.5"
                            >
                              <span className="material-symbols-outlined text-sm">volunteer_activism</span>
                              Back Film
                            </Link>
                            <Link
                              href={`/campaigns/${camp.id}`}
                              className="border border-white/10 hover:border-white/20 text-on-surface hover:text-primary font-medium text-xs py-2 px-3 rounded-md text-center transition-colors flex items-center justify-center gap-1"
                            >
                              Details →
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ── 4. Film Festival Section ── */}
      <section id="film-festival" className="py-12 sm:py-16 md:py-20 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto">
        <div className="text-center mb-8 md:mb-12">
          <span className="text-primary font-label-caps tracking-widest mb-2 block uppercase text-xs font-semibold">
            Global Stage
          </span>
          <h2 className="font-display-md text-3xl md:text-5xl text-on-surface font-bold uppercase tracking-tight">
            THE SHORT <span className="text-primary">SPOTLIGHT</span>
          </h2>
          <p className="text-champagne/90 text-xs sm:text-sm max-w-xl mx-auto mt-3 leading-relaxed">
            Celebrating visionary independent short films from across the globe through public screenings and filmmaker networking.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-10">
          {/* Event Card 1 */}
          <div className="group flex flex-col bg-[#0F1115] overflow-hidden rounded-xl border border-white/[0.08] hover:border-white/20 transition-colors">
            <div className="w-full aspect-[16/10] overflow-hidden bg-[#161920] relative">
              <BrandedMedia
                src={STILL_EVENT_SECOND_EDITION}
                className="w-full h-full object-cover object-center transition-opacity duration-300 opacity-95 group-hover:opacity-100"
                alt="Short Spotlight Second Edition panel discussion with speakers on stage"
                label="Short Spotlight — Second Edition"
              />
              <div className="absolute top-4 left-4 bg-black/80 px-3 py-1 rounded text-text-secondary font-label-caps text-xs border border-white/10">
                Submissions Closed
              </div>
            </div>
            <div className="p-6 sm:p-8 flex flex-col justify-between flex-1">
              <div>
                <div className="flex items-center gap-2 text-primary mb-3">
                  <span className="material-symbols-outlined text-base">calendar_today</span>
                  <span className="font-label-caps text-xs tracking-wider font-semibold">FRI 18 SEPT</span>
                </div>
                <h3 className="font-headline-md text-xl sm:text-2xl mb-2 text-on-surface font-semibold leading-snug">
                  SHORT SPOTLIGHT<br />
                  <span className="text-primary">SECOND EDITION</span>
                </h3>
                <p className="font-body-md text-text-secondary mb-6 text-xs sm:text-sm leading-relaxed">
                  Submissions are officially closed for Short Spotlight – Second Edition. Thank you to all independent filmmakers who shared their work.
                </p>
                <div className="flex items-center gap-2 text-text-muted font-label-caps text-xs">
                  <span className="material-symbols-outlined text-base text-primary">location_on</span>
                  <span className="tracking-wider font-medium">MIDLANDS ARTS CENTRE</span>
                </div>
              </div>

              <div className="flex items-center justify-between mt-8 pt-6 border-t border-white/[0.08]">
                <span className="text-xs text-text-muted font-label-caps uppercase tracking-wider font-medium">
                  Submissions Closed
                </span>
                <span className="text-xs text-text-muted font-label-caps uppercase font-semibold">
                  Edition Concluded
                </span>
              </div>
            </div>
          </div>

          {/* Event Card 2 */}
          <div className="group flex flex-col bg-[#0F1115] overflow-hidden rounded-xl border border-white/[0.08] hover:border-white/20 transition-colors">
            <div className="w-full aspect-[16/10] overflow-hidden bg-[#161920] relative">
              <BrandedMedia
                src={STILL_EVENT_INAUGURAL}
                className="w-full h-full object-cover object-center transition-opacity duration-300 opacity-95 group-hover:opacity-100"
                alt="Short Spotlights Film Festival Inaugural Edition cinema screening with audience"
                label="Short Spotlights Film Festival"
              />
              <div className="absolute top-4 left-4 bg-black/80 px-3 py-1 rounded text-text-secondary font-label-caps text-xs border border-white/10">
                Inaugural Edition
              </div>
            </div>
            <div className="p-6 sm:p-8 flex flex-col justify-between flex-1">
              <div>
                <div className="flex items-center gap-2 text-primary mb-3">
                  <span className="material-symbols-outlined text-base">calendar_today</span>
                  <span className="font-label-caps text-xs tracking-wider font-semibold">TUE 11 FEB</span>
                </div>
                <h3 className="font-headline-md text-xl sm:text-2xl mb-2 text-on-surface font-semibold leading-snug">
                  SHORT SPOTLIGHTS<br />
                  <span className="text-primary">FILM FESTIVAL</span>
                </h3>
                <p className="font-body-md text-text-secondary mb-6 text-xs sm:text-sm leading-relaxed">
                  Arishu Short Film Spotlight is the signature edition created to showcase independent short films, discover bold directors, and spark collaboration.
                </p>
                <div className="flex items-center gap-2 text-text-muted font-label-caps text-xs">
                  <span className="material-symbols-outlined text-base text-primary">location_on</span>
                  <span className="tracking-wider font-medium">BIRMINGHAM</span>
                </div>
              </div>

              <div className="flex items-center justify-between mt-8 pt-6 border-t border-white/[0.08]">
                <span className="text-xs text-text-muted font-label-caps uppercase tracking-wider font-medium">
                  Archived Edition
                </span>
                <span className="text-xs text-text-muted font-label-caps uppercase font-semibold">
                  Past Showcase
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 5. Editorial Gallery: Cinema Stills ── */}
      <section className="py-12 sm:py-16 md:py-20 bg-[#08090B] overflow-hidden border-t border-white/[0.08]">
        <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto">
          <div className="mb-8 md:mb-10 pb-4 border-b border-white/[0.08]">
            <span className="text-primary font-label-caps tracking-widest mb-1 block uppercase text-xs font-semibold">
              Editorial Gallery
            </span>
            <h2 className="font-display-md text-3xl md:text-4xl text-on-surface font-bold uppercase tracking-tight">
              CINEMA STILLS <span className="text-stroke">VOL. 01</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* 1. Main Featured Still: The Art of Production */}
            <div className="md:col-span-8 gallery-item">
              <div className="h-[320px] sm:h-[380px] md:h-[440px] rounded-xl overflow-hidden relative group bg-[#0F1115] border border-white/[0.08]">
                <BrandedMedia
                  src="https://i.postimg.cc/G3Nf6b33/image.png"
                  alt="Behind the scenes on set"
                  className="w-full h-full object-cover object-[center_20%] transition-opacity duration-300 opacity-95 group-hover:opacity-100"
                />
                <div className="absolute top-4 left-4 bg-black/80 px-3 py-1 rounded text-text-secondary font-label-caps text-[10px] font-semibold border border-white/10">
                  #PROD_001
                </div>
                <div className="absolute bottom-5 left-5 right-5 z-10">
                  <span className="text-primary font-label-caps tracking-wider mb-1 block text-xs font-semibold">
                    ON SET
                  </span>
                  <h4 className="font-headline-md text-on-surface text-base sm:text-xl font-semibold leading-snug">
                    THE ART OF PRODUCTION
                  </h4>
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent pointer-events-none" />
              </div>
            </div>

            {/* 2. Secondary Still: Studio Composition & Lighting */}
            <div className="md:col-span-4 gallery-item">
              <div className="h-[320px] sm:h-[380px] md:h-[440px] rounded-xl overflow-hidden relative group bg-[#0F1115] border border-white/[0.08]">
                <BrandedMedia
                  src="https://i.postimg.cc/Bvn94NrS/FD11AC44-6712-4EC3-BB23-1710445E1C05.png"
                  alt="Studio composition and lighting setup"
                  className="w-full h-full object-cover grayscale hover:grayscale-0 transition-all duration-500"
                />
                <div className="absolute top-4 left-4 bg-black/80 px-3 py-1 rounded text-text-secondary font-label-caps text-[10px] font-semibold border border-white/10">
                  #MACRO_042
                </div>
                <div className="absolute bottom-5 left-5 right-5 z-10">
                  <span className="text-primary font-label-caps tracking-wider mb-1 block text-xs font-semibold">
                    STUDIO COMPOSITION
                  </span>
                  <h4 className="font-headline-md text-on-surface text-base sm:text-lg font-semibold leading-snug">
                    FRAMES &amp; LIGHTING
                  </h4>
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent pointer-events-none" />
              </div>
            </div>

            {/* 3. Festival Panel: Filmmaker Q&A */}
            <div className="md:col-span-7 gallery-item">
              <div className="h-[300px] sm:h-[360px] md:h-[400px] rounded-xl overflow-hidden relative group bg-[#0F1115] border border-white/[0.08]">
                <BrandedMedia
                  src={STILL_PANEL_QA}
                  alt="Filmmakers and directors on stage for festival panel Q&A"
                  className="w-full h-full object-cover transition-opacity duration-300 opacity-95 group-hover:opacity-100"
                />
                <div className="absolute top-4 left-4 bg-black/80 px-3 py-1 rounded text-text-secondary font-label-caps text-[10px] font-semibold border border-white/10">
                  #FILMMAKER_QA
                </div>
                <div className="absolute bottom-5 left-5 right-5 z-10">
                  <span className="text-primary font-label-caps tracking-wider mb-1 block text-xs font-semibold">
                    PANEL DISCUSSION
                  </span>
                  <h4 className="font-headline-md text-on-surface text-base sm:text-lg font-semibold leading-snug">
                    DIRECTORS &amp; CREATORS Q&amp;A
                  </h4>
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent pointer-events-none" />
              </div>
            </div>

            {/* 4. Screening Hall: The Auditorium */}
            <div className="md:col-span-5 gallery-item">
              <div className="h-[300px] sm:h-[360px] md:h-[400px] rounded-xl overflow-hidden relative group bg-[#0F1115] border border-white/[0.08]">
                <BrandedMedia
                  src={STILL_SCREENING_HALL}
                  alt="Audience inside cinema auditorium watching the big screen"
                  className="w-full h-full object-cover object-center transition-opacity duration-300 opacity-95 group-hover:opacity-100"
                />
                <div className="absolute top-4 left-4 bg-black/80 px-3 py-1 rounded text-text-secondary font-label-caps text-[10px] font-semibold border border-white/10">
                  #SCREENING_HALL
                </div>
                <div className="absolute bottom-5 left-5 right-5 z-10">
                  <span className="text-primary font-label-caps tracking-wider mb-1 block text-xs font-semibold">
                    THE AUDITORIUM
                  </span>
                  <h4 className="font-headline-md text-on-surface text-base sm:text-lg font-semibold leading-snug">
                    CINEMA SCREENING EXPERIENCE
                  </h4>
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent pointer-events-none" />
              </div>
            </div>

            {/* 5. Spotlight Host: Second Edition Stage */}
            <div className="md:col-span-5 gallery-item">
              <div className="h-[320px] sm:h-[380px] md:h-[420px] rounded-xl overflow-hidden relative group bg-[#0F1115] border border-white/[0.08]">
                <BrandedMedia
                  src={STILL_STAGE_HOST}
                  alt="Opening remarks at Short Spotlight Second Edition"
                  className="w-full h-full object-cover object-top transition-opacity duration-300 opacity-95 group-hover:opacity-100"
                />
                <div className="absolute top-4 left-4 bg-black/80 px-3 py-1 rounded text-text-secondary font-label-caps text-[10px] font-semibold border border-white/10">
                  #STAGE_OPENING
                </div>
                <div className="absolute bottom-5 left-5 right-5 z-10">
                  <span className="text-primary font-label-caps tracking-wider mb-1 block text-xs font-semibold">
                    SPOTLIGHT STAGE
                  </span>
                  <h4 className="font-headline-md text-on-surface text-base sm:text-lg font-semibold leading-snug">
                    SHORT SPOTLIGHT SECOND EDITION
                  </h4>
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent pointer-events-none" />
              </div>
            </div>

            {/* 6. Filmmakers Collective: Creative Community */}
            <div className="md:col-span-7 gallery-item">
              <div className="h-[320px] sm:h-[380px] md:h-[420px] rounded-xl overflow-hidden relative group bg-[#0F1115] border border-white/[0.08]">
                <BrandedMedia
                  src={STILL_COMMUNITY_GROUP}
                  alt="Filmmakers and festival organizers gathered at Short Spotlight"
                  className="w-full h-full object-cover object-center transition-opacity duration-300 opacity-95 group-hover:opacity-100"
                />
                <div className="absolute top-4 left-4 bg-black/80 px-3 py-1 rounded text-text-secondary font-label-caps text-[10px] font-semibold border border-white/10">
                  #CREATORS_HUB
                </div>
                <div className="absolute bottom-5 left-5 right-5 z-10">
                  <span className="text-primary font-label-caps tracking-wider mb-1 block text-xs font-semibold">
                    FILMMAKERS NETWORK
                  </span>
                  <h4 className="font-headline-md text-on-surface text-base sm:text-lg font-semibold leading-snug">
                    INDEPENDENT VOICES COLLECTIVE
                  </h4>
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent pointer-events-none" />
              </div>
            </div>

            {/* 7. Screening Audience: Community Premiere */}
            <div className="md:col-span-7 gallery-item">
              <div className="h-[320px] sm:h-[380px] md:h-[420px] rounded-xl overflow-hidden relative group bg-[#0F1115] border border-white/[0.08]">
                <BrandedMedia
                  src={STILL_AUDIENCE_REACTION}
                  alt="Engaged audience enjoying independent film screening at Midlands Arts Centre"
                  className="w-full h-full object-cover object-center transition-opacity duration-300 opacity-95 group-hover:opacity-100"
                />
                <div className="absolute top-4 left-4 bg-black/80 px-3 py-1 rounded text-text-secondary font-label-caps text-[10px] font-semibold border border-white/10">
                  #AUDIENCE_REACTION
                </div>
                <div className="absolute bottom-5 left-5 right-5 z-10">
                  <span className="text-primary font-label-caps tracking-wider mb-1 block text-xs font-semibold">
                    SCREENING AUDIENCE
                  </span>
                  <h4 className="font-headline-md text-on-surface text-base sm:text-lg font-semibold leading-snug">
                    COMMUNITY PREMIERE EXPERIENCE
                  </h4>
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent pointer-events-none" />
              </div>
            </div>

            {/* 8. Spotlight Keynote: Creator & Industry Q&A */}
            <div className="md:col-span-5 gallery-item">
              <div className="h-[320px] sm:h-[380px] md:h-[420px] rounded-xl overflow-hidden relative group bg-[#0F1115] border border-white/[0.08]">
                <BrandedMedia
                  src={STILL_PANEL_KEYNOTE}
                  alt="Keynote speakers and filmmakers discussing cinema production on stage"
                  className="w-full h-full object-cover object-[center_15%] transition-opacity duration-300 opacity-95 group-hover:opacity-100"
                />
                <div className="absolute top-4 left-4 bg-black/80 px-3 py-1 rounded text-text-secondary font-label-caps text-[10px] font-semibold border border-white/10">
                  #CREATOR_DIALOGUE
                </div>
                <div className="absolute bottom-5 left-5 right-5 z-10">
                  <span className="text-primary font-label-caps tracking-wider mb-1 block text-xs font-semibold">
                    PANEL SPOTLIGHT
                  </span>
                  <h4 className="font-headline-md text-on-surface text-base sm:text-lg font-semibold leading-snug">
                    VOICES OF INDEPENDENT CINEMA
                  </h4>
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent pointer-events-none" />
              </div>
            </div>

            {/* 9. Exhibition Showcase: MAC Birmingham */}
            <div className="md:col-span-6 gallery-item">
              <div className="h-[300px] sm:h-[340px] md:h-[360px] rounded-xl overflow-hidden relative group bg-[#0F1115] border border-white/[0.08]">
                <BrandedMedia
                  src={STILL_FESTIVAL_GALLERY}
                  alt="Arishu Films festival banner and photography exhibition"
                  className="w-full h-full object-cover object-top transition-opacity duration-300 opacity-95 group-hover:opacity-100"
                />
                <div className="absolute top-4 left-4 bg-black/80 px-3 py-1 rounded text-text-secondary font-label-caps text-[10px] font-semibold border border-white/10">
                  #MAC_BIRMINGHAM
                </div>
                <div className="absolute bottom-5 left-5 right-5 z-10">
                  <span className="text-primary font-label-caps tracking-wider mb-1 block text-xs font-semibold">
                    EXHIBITION SHOWCASE
                  </span>
                  <h4 className="font-headline-md text-on-surface text-base sm:text-lg font-semibold leading-snug">
                    MIDLANDS ARTS CENTRE GALLERY
                  </h4>
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent pointer-events-none" />
              </div>
            </div>

            {/* 10. Callout Box: Collaborate With Us */}
            <div className="md:col-span-6 gallery-item">
              <div className="h-[300px] sm:h-[340px] md:h-[360px] rounded-xl overflow-hidden relative bg-[#0F1115] flex flex-col items-center justify-center p-8 text-center border border-white/[0.08] hover:border-primary/40 transition-colors">
                <div className="w-10 h-10 rounded-full bg-primary/10 border border-primary/25 flex items-center justify-center text-primary mb-3">
                  <span className="material-symbols-outlined text-xl">handshake</span>
                </div>
                <h5 className="font-display-md text-2xl sm:text-3xl mb-2.5 text-on-surface font-bold uppercase tracking-tight">
                  COLLABORATE WITH US
                </h5>
                <p className="font-body-md text-text-secondary text-xs sm:text-sm max-w-sm mb-5 leading-relaxed">
                  Bringing your premium brand stories to the cinematic screen with unparalleled visual quality and creative vision.
                </p>
                <a
                  className="font-label-caps text-primary border-b border-primary pb-1 tracking-wider hover:text-gold-hover hover:border-gold-hover transition-colors text-xs font-semibold inline-flex items-center gap-1.5"
                  href="https://wa.me/447365331346"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  GET IN TOUCH VIA WHATSAPP →
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 6. Festival Highlights Video (YouTube) ── */}
      <section
        id="festival-highlights"
        className="py-12 sm:py-16 md:py-20 bg-[#0F1115] border-t border-white/[0.08]"
      >
        <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 md:mb-10 pb-4 border-b border-white/[0.08] gap-4">
            <div>
              <span className="text-primary font-label-caps tracking-widest mb-1.5 block uppercase text-xs font-semibold">
                Official Screening Recap • Birmingham
              </span>
              <h2 className="font-display-md text-3xl md:text-4xl text-on-surface font-bold uppercase tracking-tight">
                SHORT SPOTLIGHT{" "}
                <span className="font-serif italic font-normal text-primary lowercase first-letter:uppercase">
                  Highlights
                </span>
              </h2>
            </div>
            <p className="font-body-md text-text-secondary text-xs sm:text-sm max-w-md leading-relaxed">
              Watch the official festival highlight reel from Birmingham showcasing independent filmmakers, live Q&amp;As, and audience moments.
            </p>
          </div>

          <div className="max-w-5xl mx-auto">
            <div className="rounded-xl overflow-hidden border border-white/[0.08] bg-[#08090B] shadow-2xl">
              <div className="relative w-full aspect-video bg-black">
                <iframe
                  className="absolute inset-0 w-full h-full border-0"
                  src="https://www.youtube.com/embed/UOlqG9svuxo?rel=0"
                  title="Short Spotlight Festival 2026 | Official Highlights | Birmingham | SAN TV x Arishu Films"
                  loading="lazy"
                  allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              </div>
              <div className="px-4 sm:px-6 py-3.5 border-t border-white/[0.08] bg-[#0C0E12] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-text-secondary">
                  SAN TV × Arishu Films &bull; Midlands Arts Centre, Birmingham
                </span>
                <a
                  href="https://youtu.be/UOlqG9svuxo"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-label-caps text-xs font-semibold text-primary hover:text-gold-hover transition-colors inline-flex items-center gap-1.5 w-fit"
                >
                  Watch on YouTube
                  <span className="material-symbols-outlined text-sm" aria-hidden="true">
                    open_in_new
                  </span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 7. Project Detail Modal ── */}
      {selectedProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 md:p-8 animate-fade-in"
          onClick={() => setSelectedProject(null)}
        >
          <div
            className="bg-[#121419] border border-white/10 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 md:p-10 relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button
              onClick={() => setSelectedProject(null)}
              className="absolute top-6 right-6 text-text-secondary hover:text-on-surface p-2 rounded-md border border-white/10 hover:border-white/20 transition-colors"
            >
              <span className="material-symbols-outlined text-xl block">close</span>
            </button>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
              {/* Left Column: Poster & Quick Info */}
              <div className="md:col-span-5 flex flex-col gap-4">
                <div className="rounded-xl overflow-hidden aspect-[10/14] border border-white/10 bg-[#08090B]">
                  <img
                    src={selectedProject.poster}
                    alt={selectedProject.title}
                    className="w-full h-full object-cover"
                  />
                </div>

                {selectedProject.watchUrl ? (
                  <a
                    href={selectedProject.watchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-primary text-[#08090B] font-label-caps text-xs tracking-wider uppercase font-semibold py-3 px-5 rounded-md text-center hover:bg-gold-hover transition-colors flex items-center justify-center gap-2"
                  >
                    <span className="material-symbols-outlined text-base">play_circle</span>
                    Watch Full Movie
                  </a>
                ) : (
                  <div className="bg-[#161920] border border-white/10 text-text-muted font-label-caps text-xs tracking-wider uppercase font-medium py-3 px-5 rounded-md text-center flex items-center justify-center gap-2">
                    <span className="material-symbols-outlined text-base">schedule</span>
                    {selectedProject.statusText || "In Development"}
                  </div>
                )}
              </div>

              {/* Right Column: Story, Cast & Crew */}
              <div className="md:col-span-7 flex flex-col gap-6">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-primary text-[10px] font-label-caps uppercase tracking-wider bg-white/[0.04] border border-white/10 px-2 py-0.5 rounded">
                      {selectedProject.badge}
                    </span>
                    <span className="text-xs text-text-muted font-label-caps">
                      {selectedProject.genre} • {selectedProject.year}
                    </span>
                  </div>
                  <h2 className="font-headline-md text-2xl sm:text-3xl text-on-surface font-semibold tracking-tight">
                    {selectedProject.title}
                  </h2>
                  <p className="text-xs text-primary font-medium mt-1">
                    {selectedProject.director}
                  </p>
                </div>

                {/* Synopsis */}
                <div className="space-y-3 text-xs sm:text-sm text-text-secondary leading-relaxed">
                  {selectedProject.fullStory.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>

                {/* Quote */}
                {selectedProject.quote && (
                  <div className="border-l-2 border-primary pl-4 py-1 italic text-xs sm:text-sm text-on-surface">
                    &ldquo;{selectedProject.quote}&rdquo;
                  </div>
                )}

                {/* Cast */}
                {selectedProject.cast && selectedProject.cast.length > 0 && (
                  <div>
                    <h4 className="text-[11px] uppercase tracking-wider font-semibold text-on-surface mb-2 font-label-caps">
                      Cast
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {selectedProject.cast.map((c, i) => (
                        <div
                          key={i}
                          className="bg-[#161920] border border-white/[0.06] rounded-md px-3 py-2 flex justify-between gap-2"
                        >
                          <span className="text-primary font-medium">{c.role}</span>
                          <span className="text-text-secondary text-right truncate">{c.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Crew */}
                {selectedProject.crew && selectedProject.crew.length > 0 && (
                  <div>
                    <h4 className="text-[11px] uppercase tracking-wider font-semibold text-on-surface mb-2 font-label-caps">
                      Crew
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {selectedProject.crew.map((cr, i) => (
                        <div
                          key={i}
                          className="bg-[#161920] border border-white/[0.06] rounded-md px-3 py-2 flex justify-between gap-2"
                        >
                          <span className="text-text-muted">{cr.role}</span>
                          <span className="text-on-surface font-medium text-right truncate">{cr.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Gallery Frames */}
                {selectedProject.gallery && selectedProject.gallery.length > 0 && (
                  <div>
                    <h4 className="text-[11px] uppercase tracking-wider font-semibold text-on-surface mb-2 font-label-caps">
                      Gallery Frames
                    </h4>
                    <div className="grid grid-cols-3 gap-2">
                      {selectedProject.gallery.map((g, i) => (
                        <div
                          key={i}
                          className="rounded-md overflow-hidden border border-white/10 aspect-video bg-black"
                        >
                          <img
                            src={g.url}
                            alt={g.caption}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

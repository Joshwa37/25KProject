"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useCurrency } from "@/context/CurrencyContext";
import type { Campaign } from "@/lib/types";
import { getProgress, getDaysLeft } from "@/lib/campaign";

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
    poster: "https://i.postimg.cc/bJy1nKSw/image.png",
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
      { url: "https://i.postimg.cc/bJy1nKSw/image.png", caption: "Teaser Poster" },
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
  const { formatDirect } = useCurrency();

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
    <div className="flex-grow flex flex-col bg-[#090909] text-on-surface antialiased overflow-x-hidden selection:bg-gold-accent selection:text-black">
      {/* ── 1. Hero Section ── */}
      <header className="relative min-h-[90vh] md:min-h-[100vh] w-full overflow-hidden flex items-center justify-start px-margin-mobile md:px-margin-desktop pt-28 pb-16">
        <div className="absolute inset-0 z-0">
          <div
            className="w-full h-full zoom-effect bg-center bg-cover brightness-[0.4]"
            style={{
              backgroundImage:
                "url('https://lh3.googleusercontent.com/aida-public/AB6AXuDsFlPiotni8UbOi4L_4kK250zakg-hw0-qbATsf7BwoqpNoRNa5Csp3pQ5l5JS3e5uMtBptn8x81vrEEEno4OqSo8x6CSfQmkkFZs0Yw3a8XLhje4R1GHtn1BEQ9ImD11H8kfuZenZGALDJA2ekvNcKR5TFayY9c9zAyXU60kjxZDBAe2DB7806X7Bt_BTEbiw446p9NAu_sYY9m5ujfiSYj368vSKBpxXsLRaTX6bC4OAoUXzYQm-19khyefFBKEMlzP7yUStASI')",
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/70 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#090909] via-transparent to-transparent" />
        </div>

        <div className="relative z-10 max-w-5xl">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-gold-accent/30 text-gold-accent font-label-caps tracking-[0.25em] md:tracking-[0.35em] uppercase mb-6 text-xs md:text-sm font-bold shadow-[0_0_20px_rgba(212,175,55,0.15)]">
            <span className="w-2 h-2 rounded-full bg-gold-accent animate-pulse" />
            ARISHU FILMS • INDEPENDENT STUDIO &amp; CREATORS HUB
          </div>

          <h1 className="font-display-lg text-4xl sm:text-6xl md:text-7xl lg:text-8xl text-white font-extrabold leading-[0.95] mb-6 md:mb-8 flex flex-col tracking-tight uppercase">
            <span>WHERE</span>
            <span className="text-stroke">STORIES</span>
            <span>COME ALIVE.</span>
          </h1>

          <p className="max-w-xl text-base md:text-lg text-white/75 leading-relaxed mb-10 md:mb-12 font-body-md">
            We create original short films, host creative events, and celebrate independent filmmakers through storytelling, collaboration, and unforgettable cinematic experiences.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-5 sm:gap-8">
            <Link
              href="/projects"
              className="group relative inline-flex items-center justify-center px-8 md:px-10 py-4 bg-primary text-black font-label-caps uppercase tracking-[0.2em] text-xs md:text-sm font-bold rounded-full transition-all duration-500 hover:bg-gold-accent hover:scale-[1.02] shadow-[0_0_30px_rgba(242,202,80,0.25)] cursor-pointer"
            >
              Explore Our Films
              <span className="material-symbols-outlined ml-2 text-sm transition-transform group-hover:translate-x-1">arrow_forward</span>
            </Link>
            <a
              href="#film-festival"
              className="flex items-center gap-4 group cursor-pointer justify-center sm:justify-start"
            >
              <div className="w-12 h-12 md:w-14 md:h-14 rounded-full border border-white/20 flex items-center justify-center transition-all duration-500 group-hover:border-gold-accent group-hover:bg-gold-accent/10">
                <span className="material-symbols-outlined text-gold-accent text-lg md:text-xl transition-transform duration-500 group-hover:translate-x-1">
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

      {/* ── 1.5. Bento Navigation: Four Platform Pillars ── */}
      <section className="py-12 md:py-20 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full relative z-20">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-8 md:mb-12 border-b border-white/5 pb-6">
          <div>
            <span className="text-gold-accent font-label-caps tracking-[0.3em] md:tracking-[0.4em] uppercase text-xs font-bold block mb-2">
              The Platform Ecosystem
            </span>
            <h2 className="font-display-lg text-2xl sm:text-4xl md:text-5xl text-white uppercase font-extrabold tracking-tight">
              Explore Our <span className="text-gold-accent">Pillars</span>
            </h2>
          </div>
          <p className="text-on-surface-variant/70 text-xs sm:text-sm max-w-md mt-3 sm:mt-0 font-body-md">
            Four interconnected gateways uniting cinema production, global festivals, verified artists, and crowdfunded storytelling.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-5 md:gap-6">
          {/* Pillar 1: OUR FILMS */}
          <Link
            href="/projects"
            className="group lg:col-span-6 relative overflow-hidden rounded-[24px] bg-[#0c0d12] border border-white/10 hover:border-gold-accent/60 p-7 sm:p-9 flex flex-col justify-between transition-all duration-500 hover:shadow-[0_15px_40px_rgba(212,175,55,0.15)] min-h-[240px] sm:min-h-[260px] cursor-pointer"
          >
            <div className="absolute top-0 right-0 w-48 h-48 bg-primary/5 rounded-full blur-3xl pointer-events-none group-hover:bg-primary/10 transition-colors" />
            <div className="flex justify-between items-start relative z-10">
              <div className="w-12 h-12 rounded-xl bg-gold-accent/10 border border-gold-accent/20 flex items-center justify-center text-gold-accent group-hover:bg-gold-accent group-hover:text-black transition-all duration-300">
                <span className="material-symbols-outlined text-2xl">movie</span>
              </div>
              <span className="font-label-caps text-[11px] font-bold tracking-widest text-white/40 uppercase group-hover:text-gold-accent transition-colors flex items-center gap-1">
                01 · Studio
                <span className="material-symbols-outlined text-sm transition-transform group-hover:translate-x-1">arrow_forward</span>
              </span>
            </div>
            <div className="relative z-10 pt-8">
              <h3 className="font-display-lg text-2xl sm:text-3xl font-extrabold text-white uppercase tracking-tight mb-2 group-hover:text-gold-accent transition-colors">
                OUR FILMS
              </h3>
              <p className="text-on-surface-variant/80 text-xs sm:text-sm leading-relaxed max-w-md">
                Original short films, festival award-winners, and screenlife dramas crafted with uncompromising directorial vision.
              </p>
            </div>
          </Link>

          {/* Pillar 2: EVENTS */}
          <Link
            href="/festival"
            className="group lg:col-span-6 relative overflow-hidden rounded-[24px] bg-[#0c0d12] border border-white/10 hover:border-gold-accent/60 p-7 sm:p-9 flex flex-col justify-between transition-all duration-500 hover:shadow-[0_15px_40px_rgba(212,175,55,0.15)] min-h-[240px] sm:min-h-[260px] cursor-pointer"
          >
            <div className="absolute top-0 right-0 w-48 h-48 bg-primary/5 rounded-full blur-3xl pointer-events-none group-hover:bg-primary/10 transition-colors" />
            <div className="flex justify-between items-start relative z-10">
              <div className="w-12 h-12 rounded-xl bg-gold-accent/10 border border-gold-accent/20 flex items-center justify-center text-gold-accent group-hover:bg-gold-accent group-hover:text-black transition-all duration-300">
                <span className="material-symbols-outlined text-2xl">festival</span>
              </div>
              <span className="font-label-caps text-[11px] font-bold tracking-widest text-white/40 uppercase group-hover:text-gold-accent transition-colors flex items-center gap-1">
                02 · Showcase
                <span className="material-symbols-outlined text-sm transition-transform group-hover:translate-x-1">arrow_forward</span>
              </span>
            </div>
            <div className="relative z-10 pt-8">
              <h3 className="font-display-lg text-2xl sm:text-3xl font-extrabold text-white uppercase tracking-tight mb-2 group-hover:text-gold-accent transition-colors">
                EVENTS &amp; FESTIVALS
              </h3>
              <p className="text-on-surface-variant/80 text-xs sm:text-sm leading-relaxed max-w-md">
                The Short Spotlight editions, theatre screenings, filmmaker panels, and international networking gatherings.
              </p>
            </div>
          </Link>

          {/* Pillar 3: TALENT DISCOVERY */}
          <Link
            href="/talent"
            className="group lg:col-span-6 relative overflow-hidden rounded-[24px] bg-[#0c0d12] border border-white/10 hover:border-gold-accent/60 p-7 sm:p-9 flex flex-col justify-between transition-all duration-500 hover:shadow-[0_15px_40px_rgba(212,175,55,0.15)] min-h-[240px] sm:min-h-[260px] cursor-pointer"
          >
            <div className="absolute top-0 right-0 w-48 h-48 bg-primary/5 rounded-full blur-3xl pointer-events-none group-hover:bg-primary/10 transition-colors" />
            <div className="flex justify-between items-start relative z-10">
              <div className="w-12 h-12 rounded-xl bg-gold-accent/10 border border-gold-accent/20 flex items-center justify-center text-gold-accent group-hover:bg-gold-accent group-hover:text-black transition-all duration-300">
                <span className="material-symbols-outlined text-2xl">stars</span>
              </div>
              <span className="font-label-caps text-[11px] font-bold tracking-widest text-white/40 uppercase group-hover:text-gold-accent transition-colors flex items-center gap-1">
                03 · Artists
                <span className="material-symbols-outlined text-sm transition-transform group-hover:translate-x-1">arrow_forward</span>
              </span>
            </div>
            <div className="relative z-10 pt-8">
              <h3 className="font-display-lg text-2xl sm:text-3xl font-extrabold text-white uppercase tracking-tight mb-2 group-hover:text-gold-accent transition-colors">
                TALENT DISCOVERY
              </h3>
              <p className="text-on-surface-variant/80 text-xs sm:text-sm leading-relaxed max-w-md">
                Verified actors, directors, screenwriters, and cinematographers ready for bold new independent casting calls.
              </p>
            </div>
          </Link>

          {/* Pillar 4: CAMPAIGNS */}
          <Link
            href="/campaigns"
            className="group lg:col-span-6 relative overflow-hidden rounded-[24px] bg-[#0c0d12] border border-white/10 hover:border-gold-accent/60 p-7 sm:p-9 flex flex-col justify-between transition-all duration-500 hover:shadow-[0_15px_40px_rgba(212,175,55,0.15)] min-h-[240px] sm:min-h-[260px] cursor-pointer"
          >
            <div className="absolute top-0 right-0 w-48 h-48 bg-primary/5 rounded-full blur-3xl pointer-events-none group-hover:bg-primary/10 transition-colors" />
            <div className="flex justify-between items-start relative z-10">
              <div className="w-12 h-12 rounded-xl bg-gold-accent/10 border border-gold-accent/20 flex items-center justify-center text-gold-accent group-hover:bg-gold-accent group-hover:text-black transition-all duration-300">
                <span className="material-symbols-outlined text-2xl">campaign</span>
              </div>
              <span className="font-label-caps text-[11px] font-bold tracking-widest text-white/40 uppercase group-hover:text-gold-accent transition-colors flex items-center gap-1">
                04 · Crowdfunding
                <span className="material-symbols-outlined text-sm transition-transform group-hover:translate-x-1">arrow_forward</span>
              </span>
            </div>
            <div className="relative z-10 pt-8">
              <h3 className="font-display-lg text-2xl sm:text-3xl font-extrabold text-white uppercase tracking-tight mb-2 group-hover:text-gold-accent transition-colors">
                CAMPAIGNS
              </h3>
              <p className="text-on-surface-variant/80 text-xs sm:text-sm leading-relaxed max-w-md">
                Community-funded cinema. Back creators directly and receive behind-the-scenes rewards and official screening credits.
              </p>
            </div>
          </Link>
        </div>
      </section>

      {/* ── 2. About Section: Artistry in Motion ── */}
      <section className="py-24 md:py-36 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-20 items-center">
        <div className="lg:col-span-5">
          <div className="w-full aspect-[4/5] md:aspect-[3/4] rounded-[20px] overflow-hidden border border-white/10 relative shadow-2xl group">
            <img
              className="w-full h-full object-cover grayscale brightness-75 group-hover:grayscale-0 group-hover:brightness-100 transition-all duration-700 ease-out"
              src="https://i.postimg.cc/6p6ybdBz/image.png"
              alt="Vintage 35mm film reel"
            />
            <div className="absolute inset-0 border-[12px] md:border-[16px] border-black/30 pointer-events-none" />
          </div>
        </div>
        <div className="lg:col-span-7">
          <span className="text-gold-accent font-label-caps tracking-[0.3em] md:tracking-[0.4em] mb-6 block uppercase text-xs font-bold">
            Artistry in Motion
          </span>
          <h2 className="font-headline-lg text-3xl md:text-5xl mb-8 italic text-white font-bold leading-tight">
            &ldquo;Cinema is a mirror that can focus on the soul.&rdquo;
          </h2>
          <p className="font-body-lg text-on-surface-variant/80 max-w-2xl mb-8 md:mb-10 text-base md:text-lg leading-relaxed">
            Driven by an independent spirit and a commitment to uncompromising quality, Arishu Films bridges the gap between avant-garde vision and universal emotion. We treat every frame as a canvas, every sound as a whisper from the heart.
          </p>
          <div className="flex items-center gap-6">
            <div className="w-16 md:w-20 h-[2px] bg-gold-accent" />
            <span className="font-label-caps text-gold-accent uppercase tracking-[0.25em] text-xs font-bold">
              The Visionaries
            </span>
          </div>
        </div>
      </section>

      {/* ── 3. Featured Projects / Filmography ── */}
      <section id="featured-projects" className="py-24 md:py-36 bg-[#0c0c0c] border-y border-white/5">
        <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-16 md:mb-20">
            <div>
              <span className="text-gold-accent font-label-caps tracking-[0.3em] md:tracking-[0.4em] mb-3 block uppercase text-xs font-bold">
                Our Filmography
              </span>
              <h2 className="font-display-lg text-3xl md:text-5xl text-white uppercase font-extrabold">
                Featured <span className="text-gold-accent">Films</span>
              </h2>
            </div>
            <Link
              href="/projects"
              className="text-gold-accent font-label-caps tracking-[0.25em] text-xs font-semibold hover:text-white transition-all duration-300 pb-2 border-b border-gold-accent/40 hover:border-white/40 mt-6 md:mt-0 group inline-flex items-center"
            >
              Explore Our Films
              <span className="material-symbols-outlined align-middle ml-2 group-hover:translate-x-2 transition-transform text-sm">
                arrow_forward
              </span>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 md:gap-10">
            {PROJECTS.map((project) => (
              <div
                key={project.id}
                onClick={() => setSelectedProject(project)}
                className="group block cursor-pointer"
              >
                <div className="relative overflow-hidden rounded-[20px] aspect-[10/14] mb-6 perspective-grid bg-surface-container border border-white/5 transition-all duration-500 group-hover:border-gold-accent/40 group-hover:shadow-[0_10px_40px_rgba(212,175,55,0.15)]">
                  <img
                    src={project.poster}
                    alt={project.title}
                    className="w-full h-full object-cover transition-all duration-700 group-hover:scale-105 brightness-90 group-hover:brightness-100"
                  />
                  {/* Hover Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-black/30 opacity-0 group-hover:opacity-100 transition-all duration-500 flex flex-col items-center justify-center text-center backdrop-blur-sm p-6">
                    <span className="material-symbols-outlined text-gold-accent text-5xl mb-4 group-hover:scale-110 transition-transform">
                      play_circle
                    </span>
                    <h4 className="text-white text-xl font-bold mb-2">View Project</h4>
                    <div className="w-12 h-[2px] bg-gold-accent mb-3" />
                    <p className="text-white/70 text-xs max-w-xs leading-relaxed">
                      Explore the story, cast, crew &amp; behind the scenes of <strong className="text-white">{project.title}</strong>.
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-headline-sm text-lg md:text-xl text-white font-bold tracking-tight group-hover:text-gold-accent transition-colors">
                      {project.title}
                    </h3>
                    <span className="text-gold-accent text-[11px] font-label-caps uppercase tracking-[0.15em] bg-gold-accent/10 border border-gold-accent/20 px-2.5 py-0.5 rounded-full">
                      {project.badge}
                    </span>
                  </div>
                  <p className="font-label-caps text-xs text-on-surface-variant/60 uppercase tracking-[0.15em]">
                    {project.genre} • {project.year}
                  </p>
                  <p className="text-on-surface-variant/80 text-sm leading-relaxed line-clamp-2">
                    {project.tagline}
                  </p>
                  <div className="pt-2 inline-flex items-center gap-2 text-gold-accent group-hover:text-white transition-colors text-xs font-semibold uppercase tracking-wider">
                    Read More <span className="material-symbols-outlined text-sm">arrow_forward</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 3.5. Active Indie Campaigns (Dynamic Crowdfunding) ── */}
      {(!campaignsLoading || liveCampaigns.length > 0) && (
        <section id="live-campaigns" className="py-24 md:py-32 bg-[#080809] border-b border-white/5 relative overflow-hidden">
          <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-96 h-96 bg-primary/5 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-10 right-10 w-80 h-80 bg-gold-accent/5 rounded-full blur-3xl pointer-events-none" />

          <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto relative z-10">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-14 md:mb-16">
              <div>
                <span className="text-gold-accent font-label-caps tracking-[0.3em] md:tracking-[0.4em] mb-3 block uppercase text-xs font-bold">
                  Support Independent Cinema
                </span>
                <h2 className="font-display-lg text-3xl md:text-5xl text-white uppercase font-extrabold">
                  Active Indie <span className="text-gold-accent">Campaigns</span>
                </h2>
                <p className="text-on-surface-variant/70 text-sm md:text-base max-w-xl mt-3 leading-relaxed">
                  Directly fund independent filmmakers, creators, and cinema visionaries. Back real projects and bring stories to life.
                </p>
              </div>
              <Link
                href="/campaigns"
                className="text-on-surface-variant/70 font-label-caps tracking-[0.25em] text-xs font-semibold hover:text-gold-accent transition-all duration-300 pb-2 border-b border-white/10 mt-6 md:mt-0 group inline-flex items-center"
              >
                EXPLORE ALL CAMPAIGNS
                <span className="material-symbols-outlined align-middle ml-2 group-hover:translate-x-2 transition-transform text-sm">
                  arrow_forward
                </span>
              </Link>
            </div>

            {campaignsLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="bg-surface-container/20 border border-white/5 rounded-2xl h-96 animate-pulse" />
                ))}
              </div>
            ) : liveCampaigns.length === 0 ? (
              <div className="glass-card rounded-2xl border border-white/10 p-12 text-center max-w-xl mx-auto">
                <span className="material-symbols-outlined text-4xl text-gold-accent/60 mb-3">movie</span>
                <h3 className="text-white font-bold text-lg mb-2">Be The First Creator</h3>
                <p className="text-on-surface-variant/70 text-sm mb-6">
                  No active crowdfunding campaigns at this moment. Launch your project and get discovered by backers worldwide.
                </p>
                <Link
                  href="/creator/campaigns"
                  className="bg-primary text-[#0F1115] font-bold px-6 py-2.5 rounded-lg text-sm hover:brightness-110 transition-all inline-flex items-center gap-2"
                >
                  Start A Campaign →
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {liveCampaigns.map((camp) => {
                  const progress = getProgress(camp.raised_amount, camp.goal_amount);
                  const daysLeft = getDaysLeft(camp);
                  const creatorName = camp.profiles?.full_name || "Independent Filmmaker";

                  return (
                    <div
                      key={camp.id}
                      className="group flex flex-col glass-card rounded-[22px] overflow-hidden border border-white/10 hover:border-gold-accent/40 transition-all duration-500 hover:shadow-[0_12px_40px_rgba(0,0,0,0.8)]"
                    >
                      {/* Image Thumbnail */}
                      <Link href={`/campaigns/${camp.id}`} className="block relative aspect-[16/10] overflow-hidden bg-surface-container">
                        {camp.cover_image_url ? (
                          <img
                            src={camp.cover_image_url}
                            alt={camp.title}
                            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/10 to-surface-container">
                            <span className="material-symbols-outlined text-4xl text-primary/30">movie</span>
                          </div>
                        )}
                        <div className="absolute top-3 left-3 flex items-center gap-2">
                          <span className="bg-black/70 backdrop-blur-md px-2.5 py-0.5 rounded-full border border-white/20 text-gold-accent font-label-caps text-[10px] font-bold uppercase tracking-wider">
                            {camp.project_type || "Film"}
                          </span>
                        </div>
                        <div className="absolute top-3 right-3">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-label-caps font-bold uppercase tracking-wider backdrop-blur-md border ${
                            daysLeft === 0
                              ? "bg-error/20 text-error border-error/30"
                              : "bg-black/70 text-white/80 border-white/20"
                          }`}>
                            {daysLeft === 0 ? "Ended" : `${daysLeft}d left`}
                          </span>
                        </div>
                      </Link>

                      {/* Content */}
                      <div className="p-6 flex flex-col justify-between flex-1">
                        <div>
                          <p className="text-[11px] font-label-caps text-gold-accent uppercase tracking-widest mb-1.5 font-semibold">
                            by {creatorName}
                          </p>
                          <Link href={`/campaigns/${camp.id}`}>
                            <h3 className="font-headline-sm text-lg text-white font-bold tracking-tight line-clamp-1 group-hover:text-gold-accent transition-colors">
                              {camp.title}
                            </h3>
                          </Link>
                          <p className="text-on-surface-variant/80 text-xs mt-2 line-clamp-2 leading-relaxed">
                            {camp.description || "Support this independent cinema production and bring bold artistic visions to the screen."}
                          </p>
                        </div>

                        {/* Progress and Financials */}
                        <div className="mt-6 pt-4 border-t border-white/5 space-y-3">
                          <div className="flex justify-between items-center text-xs font-label-caps">
                            <span className="text-white font-bold">{formatDirect(camp.raised_amount)}</span>
                            <span className="text-gold-accent font-bold">{progress}% funded</span>
                          </div>
                          <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-secondary to-primary rounded-full transition-all duration-700"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                          <div className="flex justify-between items-center text-[10px] text-on-surface-variant/60 font-label-caps">
                            <span>Goal: {formatDirect(camp.goal_amount)}</span>
                            <span>{camp.backers_count ?? 0} backers</span>
                          </div>

                          {/* CTA Row */}
                          <div className="pt-3 grid grid-cols-2 gap-2">
                            <Link
                              href={`/campaigns/${camp.id}/fund`}
                              className="bg-primary text-[#0F1115] hover:brightness-110 font-bold text-xs py-2.5 px-3 rounded-lg text-center transition-all flex items-center justify-center gap-1.5"
                            >
                              <span className="material-symbols-outlined text-sm">volunteer_activism</span>
                              Back Film
                            </Link>
                            <Link
                              href={`/campaigns/${camp.id}`}
                              className="border border-white/10 hover:border-gold-accent text-white hover:text-gold-accent font-medium text-xs py-2.5 px-3 rounded-lg text-center transition-all flex items-center justify-center gap-1"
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
      <section id="film-festival" className="py-24 md:py-36 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto">
        <div className="text-center mb-16 md:mb-20">
          <span className="text-gold-accent font-label-caps tracking-[0.4em] md:tracking-[0.5em] mb-4 block uppercase text-xs font-bold">
            Global Stage
          </span>
          <h2 className="font-display-lg text-3xl md:text-5xl text-white font-extrabold uppercase tracking-tight">
            THE SHORT <span className="text-gold-accent">SPOTLIGHT</span>
          </h2>
          <p className="text-on-surface-variant/70 text-sm md:text-base max-w-xl mx-auto mt-4">
            Celebrating visionary independent short films from across the globe through public screenings and filmmaker networking.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-12">
          {/* Event Card 1 */}
          <div className="flex flex-col glass-card overflow-hidden rounded-[24px] border border-white/10 transition-all duration-500 hover:shadow-[0_15px_50px_rgba(0,0,0,0.8)]">
            <div className="w-full aspect-[16/10] overflow-hidden bg-surface-container relative">
              <img
                className="w-full h-full object-cover"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuAGNHms0rNuqKFIkDbJqrSJYnCEqvAas52ZKhBQ4e5ADE2gyqaqvXC0ln-O8hD3kkpOv8tr2RPjvKEQQZ2dx4Z-2Q4QMBUs_HnqfsMn8grLvJUBY-_5VYZJF-yMoAKD5soGPUqyOVpK5q2H6UVsoWYcgK8L0p-rwHxbwwa-NB3Oe1aKAN7lq-dmq11Vzdgiiio0v8ixk4TEE8lx2TNQ3_DEbpV71T0tZvJQoivnTMbkzrsR0nAtK9khZvXXrHeVbDTvCVX8aVEFCrE"
                alt="Short Spotlight Second Edition"
                loading="lazy"
              />
              <div className="absolute top-4 left-4 bg-black/70 backdrop-blur-md px-3.5 py-1 rounded-full border border-white/20 text-white/70 font-label-caps text-xs">
                Submissions Closed
              </div>
            </div>
            <div className="p-6 sm:p-8 flex flex-col justify-between flex-1">
              <div>
                <div className="flex items-center gap-2 text-gold-accent mb-3">
                  <span className="material-symbols-outlined text-base">calendar_today</span>
                  <span className="font-label-caps text-xs tracking-[0.15em] font-bold">FRI 18 SEPT</span>
                </div>
                <h3 className="font-headline-md text-xl sm:text-2xl mb-3 text-white font-bold leading-snug">
                  SHORT SPOTLIGHT<br />
                  <span className="text-gold-accent">SECOND EDITION</span>
                </h3>
                <p className="font-body-md text-on-surface-variant/80 mb-6 text-sm leading-relaxed">
                  Submissions are officially closed for Short Spotlight – Second Edition. Thank you to all independent filmmakers who shared their work.
                </p>
                <div className="flex items-center gap-2 text-on-surface-variant/60 font-label-caps text-xs">
                  <span className="material-symbols-outlined text-base text-gold-accent">location_on</span>
                  <span className="tracking-widest font-semibold">MIDLANDS ARTS CENTRE</span>
                </div>
              </div>

              <div className="flex items-center justify-between mt-8 pt-6 border-t border-white/5">
                <span className="text-xs text-white/50 font-label-caps uppercase tracking-wider font-semibold">
                  Submissions Closed
                </span>
                <span className="text-xs text-white/40 font-label-caps uppercase font-bold">
                  Edition Concluded
                </span>
              </div>
            </div>
          </div>

          {/* Event Card 2 */}
          <div className="flex flex-col glass-card overflow-hidden rounded-[24px] border border-white/10 transition-all duration-500 hover:shadow-[0_15px_50px_rgba(0,0,0,0.8)]">
            <div className="w-full aspect-[16/10] overflow-hidden bg-surface-container relative">
              <img
                className="w-full h-full object-cover"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuBLS6uG5g4udfBrbGLvaX7IIiOzC3Iq8iprehi_ox3-Crt8tOxwUhXbJNs7HUnKffvi0oj0XZjJ5AiQNMGL-iwBtgL5Xtz2EJSVjTxsUmxPT_JHdj30bhC7l8oR3DOM8Uso2NAoIpNUc5JvEUpeTXy3-85520zfFhIgSYMgPqJrz6bmf8K0UTMlXBGgV7c-KLK5gtwuB1eIEWCxFPBReuyvFpImNs7QoO54w6cRuhEB0ITUJ9JbMCRkX3KlLNXS_Y1Lu8fe-S3g0bg"
                alt="Short Spotlights Film Festival"
                loading="lazy"
              />
              <div className="absolute top-4 left-4 bg-black/70 backdrop-blur-md px-3.5 py-1 rounded-full border border-white/20 text-white/70 font-label-caps text-xs">
                Inaugural Edition
              </div>
            </div>
            <div className="p-6 sm:p-8 flex flex-col justify-between flex-1">
              <div>
                <div className="flex items-center gap-2 text-gold-accent mb-3">
                  <span className="material-symbols-outlined text-base">calendar_today</span>
                  <span className="font-label-caps text-xs tracking-[0.15em] font-bold">TUE 11 FEB</span>
                </div>
                <h3 className="font-headline-md text-xl sm:text-2xl mb-3 text-white font-bold leading-snug">
                  SHORT SPOTLIGHTS<br />
                  <span className="text-gold-accent">FILM FESTIVAL</span>
                </h3>
                <p className="font-body-md text-on-surface-variant/80 mb-6 text-sm leading-relaxed">
                  Arishu Short Film Spotlight is the signature edition created to showcase independent short films, discover bold directors, and spark collaboration.
                </p>
                <div className="flex items-center gap-2 text-on-surface-variant/60 font-label-caps text-xs">
                  <span className="material-symbols-outlined text-base text-gold-accent">location_on</span>
                  <span className="tracking-widest font-semibold">BIRMINGHAM</span>
                </div>
              </div>

              <div className="flex items-center justify-between mt-8 pt-6 border-t border-white/5">
                <span className="text-xs text-white/50 font-label-caps uppercase tracking-wider font-semibold">
                  Archived Edition
                </span>
                <span className="text-xs text-white/40 font-label-caps uppercase font-bold">
                  Past Showcase
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 5. Editorial Gallery: Cinema Stills ── */}
      <section className="py-24 md:py-36 bg-black overflow-hidden border-t border-white/5">
        <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto">
          <div className="mb-16 md:mb-20">
            <span className="text-gold-accent font-label-caps tracking-[0.4em] mb-3 block uppercase text-xs font-bold">
              Editorial Gallery
            </span>
            <h2 className="font-display-lg text-3xl md:text-5xl text-white font-extrabold uppercase">
              CINEMA STILLS <span className="text-stroke">VOL. 01</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Main Featured Stills */}
            <div className="md:col-span-8 gallery-item">
              <div className="h-[350px] sm:h-[450px] md:h-[520px] rounded-[20px] overflow-hidden relative group bg-surface-container border border-white/5">
                <img
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  src="https://i.postimg.cc/G3Nf6b33/image.png"
                  alt="Behind the scenes"
                />
                <div className="absolute bottom-6 left-6 z-10">
                  <span className="text-gold-accent font-label-caps tracking-widest mb-1 block text-xs font-bold">
                    ON SET
                  </span>
                  <h4 className="font-headline-md text-white text-xl sm:text-2xl font-bold">
                    THE ART OF PRODUCTION
                  </h4>
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
              </div>
            </div>

            {/* Secondary Still 1 */}
            <div className="md:col-span-4 gallery-item">
              <div className="h-[280px] sm:h-[350px] md:h-[520px] rounded-[20px] overflow-hidden relative group bg-surface-container border border-white/5">
                <img
                  className="w-full h-full object-cover grayscale hover:grayscale-0 transition-all duration-700 group-hover:scale-105"
                  src="https://i.postimg.cc/Bvn94NrS/FD11AC44-6712-4EC3-BB23-1710445E1C05.png"
                  alt="Prism refraction"
                />
                <div className="absolute top-6 left-6 bg-black/60 backdrop-blur-md px-4 py-1.5 rounded-full border border-white/10">
                  <span className="text-white/80 font-label-caps text-[10px] font-bold">#MACRO_042</span>
                </div>
              </div>
            </div>

            {/* Callout Box: Collaborate */}
            <div className="md:col-span-6 gallery-item">
              <div className="h-[320px] sm:h-[380px] rounded-[20px] overflow-hidden relative group bg-[#111] flex flex-col items-center justify-center p-8 text-center border border-white/10 shadow-2xl">
                <h5 className="font-display-lg text-2xl sm:text-3xl mb-4 text-white font-extrabold uppercase">
                  COLLABORATE WITH US
                </h5>
                <p className="font-body-md text-on-surface-variant/70 text-sm max-w-sm mb-8 leading-relaxed">
                  Bringing your premium brand stories to the cinematic screen with unparalleled visual quality and creative vision.
                </p>
                <a
                  className="font-label-caps text-gold-accent border-b-2 border-gold-accent pb-1 tracking-[0.2em] hover:text-white hover:border-white transition-all text-xs font-bold"
                  href="https://wa.me/447365331346"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  GET IN TOUCH VIA WHATSAPP →
                </a>
              </div>
            </div>

            {/* Secondary Still 2 */}
            <div className="md:col-span-6 gallery-item">
              <div className="h-[320px] sm:h-[380px] rounded-[20px] overflow-hidden relative group bg-surface-container border border-white/5">
                <img
                  alt="Lighting Setup"
                  className="w-full h-full object-cover brightness-50 group-hover:brightness-75 transition-all duration-700"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuC_YukGkFH9kPr050MVGb30JLHcnf4sumeKLdmxyQtIpHQbTgJHt47HN3qsOmA9NbRcHGsJOzSYhBUov1qy04RI26guh31n6397D59YhzMrRLXMn_u_2UVoS_rWZjYui2oM4Da-oOGsHHJl7LMEpbTD-iBCrc5bnJcsOpGZHO81e0usZSxAHWMrvNRXSExelmdUSHXF1msNnip7hWpuf3MrXzHT1dmSo1_PdQVQ46QGKc0kvEBgqTvmrxOl6TCXZwFQlsf6HBpm4_4"
                />
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border border-white/20 flex items-center justify-center backdrop-blur-xl group-hover:border-gold-accent group-hover:scale-110 transition-all">
                    <span className="material-symbols-outlined text-white text-2xl">play_arrow</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 6. Project Detail Modal ── */}
      {selectedProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 md:p-8 animate-fade-in"
          onClick={() => setSelectedProject(null)}
        >
          <div
            className="bg-[#101115] border border-gold-accent/20 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 sm:p-8 md:p-10 relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button
              onClick={() => setSelectedProject(null)}
              className="absolute top-6 right-6 text-on-surface-variant hover:text-gold-accent p-2 rounded-full border border-white/10 hover:border-gold-accent/30 transition-colors"
            >
              <span className="material-symbols-outlined text-xl block">close</span>
            </button>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
              {/* Left Column: Poster & Quick Info */}
              <div className="md:col-span-5 flex flex-col gap-4">
                <div className="rounded-xl overflow-hidden aspect-[10/14] border border-white/10 bg-black/40">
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
                    className="bg-gold-accent text-black font-label-caps text-xs tracking-wider uppercase font-bold py-3.5 px-6 rounded-xl text-center hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-2 shadow-lg"
                  >
                    <span className="material-symbols-outlined text-lg">play_circle</span>
                    Watch Full Movie
                  </a>
                ) : (
                  <div className="bg-surface-container border border-white/10 text-on-surface-variant/60 font-label-caps text-xs tracking-wider uppercase font-semibold py-3.5 px-6 rounded-xl text-center flex items-center justify-center gap-2">
                    <span className="material-symbols-outlined text-lg">schedule</span>
                    {selectedProject.statusText || "In Development"}
                  </div>
                )}
              </div>

              {/* Right Column: Story, Cast & Crew */}
              <div className="md:col-span-7 flex flex-col gap-6">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-gold-accent text-xs font-label-caps uppercase tracking-widest bg-gold-accent/10 border border-gold-accent/20 px-2.5 py-0.5 rounded-full">
                      {selectedProject.badge}
                    </span>
                    <span className="text-xs text-on-surface-variant/60 font-label-caps">
                      {selectedProject.genre} • {selectedProject.year}
                    </span>
                  </div>
                  <h2 className="font-headline-md text-2xl sm:text-3xl text-white font-bold tracking-tight">
                    {selectedProject.title}
                  </h2>
                  <p className="text-xs text-gold-accent font-semibold mt-1">
                    {selectedProject.director}
                  </p>
                </div>

                {/* Synopsis */}
                <div className="space-y-3 text-sm text-on-surface-variant/80 leading-relaxed">
                  {selectedProject.fullStory.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>

                {/* Quote */}
                {selectedProject.quote && (
                  <div className="border-l-2 border-gold-accent pl-4 py-1 italic text-sm text-white/90">
                    &ldquo;{selectedProject.quote}&rdquo;
                  </div>
                )}

                {/* Cast */}
                {selectedProject.cast && selectedProject.cast.length > 0 && (
                  <div>
                    <h4 className="text-xs uppercase tracking-widest font-bold text-white mb-2">
                      Cast
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {selectedProject.cast.map((c, i) => (
                        <div
                          key={i}
                          className="bg-white/5 border border-white/5 rounded-lg px-3 py-2 flex justify-between gap-2"
                        >
                          <span className="text-gold-accent font-semibold">{c.role}</span>
                          <span className="text-on-surface-variant text-right truncate">{c.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Crew */}
                {selectedProject.crew && selectedProject.crew.length > 0 && (
                  <div>
                    <h4 className="text-xs uppercase tracking-widest font-bold text-white mb-2">
                      Crew
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {selectedProject.crew.map((cr, i) => (
                        <div
                          key={i}
                          className="bg-white/5 border border-white/5 rounded-lg px-3 py-2 flex justify-between gap-2"
                        >
                          <span className="text-on-surface-variant/70">{cr.role}</span>
                          <span className="text-white font-medium text-right truncate">{cr.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Gallery Frames */}
                {selectedProject.gallery && selectedProject.gallery.length > 0 && (
                  <div>
                    <h4 className="text-xs uppercase tracking-widest font-bold text-white mb-2">
                      Gallery Frames
                    </h4>
                    <div className="grid grid-cols-3 gap-2">
                      {selectedProject.gallery.map((g, i) => (
                        <div
                          key={i}
                          className="rounded-lg overflow-hidden border border-white/10 aspect-video bg-black/50"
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

"use client";

import Link from "next/link";
import { useState } from "react";

interface ProjectItem {
  id: string;
  title: string;
  badge: string;
  genre: string;
  year: string;
  tagline: string;
  poster: string;
  director: string;
  story: string[];
  quote: string;
  cast: { role: string; name: string }[];
  crew: { role: string; name: string }[];
  watchUrl?: string;
  statusText?: string;
  gallery: { url: string; caption: string }[];
}

const ALL_PROJECTS: ProjectItem[] = [
  {
    id: "four-days-left",
    title: "Four Days Left",
    badge: "Featured",
    genre: "Drama · Short Film",
    year: "2025",
    tagline:
      "A deeply personal story about silence, emotional pressure, resilience, and the difficult choices that quietly shape our lives.",
    poster: "https://i.postimg.cc/qM5QTMhL/C86E4E99-A1AC-407B-A6E9-AE4D7611A12C.png",
    director: "Written & Directed by Hariprasath Venkatesan",
    story: [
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
    tagline:
      "A modern romance unfolding through screens, where every message carries the weight of a lifetime.",
    poster: "https://i.postimg.cc/ZKCFVt7v/image.png",
    director: "Written & Directed by Hariprasath Venkatesan",
    story: [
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
    tagline:
      "A raw, emotional journey of self-discovery set against the backdrop of a cross-country road trip.",
    poster: "https://i.postimg.cc/bJy1nKSw/image.png",
    director: "by Hariprasath Venkatesan",
    story: [
      "Just a Ride is a quiet reflection on connection, discomfort, and the quiet power of conversation. It's about what happens when two people from different worlds share a few moments of honesty on a silent night.",
      "No drama. No preaching. Just a reminder: we're all trying to find our way. And sometimes, the road teaches us more than the destination ever could.",
    ],
    quote: "Some journeys don't need distance — just a change in perspective.",
    cast: [{ role: "Cast", name: "To Be Announced" }],
    crew: [
      { role: "Writer & Director", name: "Hariprasath Venkatesan" },
      { role: "Production", name: "Arishu Films" },
      { role: "Status", name: "In Development" },
      { role: "Release", name: "To Be Announced" },
    ],
    statusText: "In Development",
    gallery: [{ url: "https://i.postimg.cc/bJy1nKSw/image.png", caption: "Teaser Poster" }],
  },
  {
    id: "behind-the-actor",
    title: "Behind the Actor",
    badge: "Coming Soon",
    genre: "Short Film · Upcoming",
    year: "2026",
    tagline:
      "Every performance has a story beyond the camera. A journey of passion, collaboration, and dedication.",
    poster: "https://i.postimg.cc/8cxs9bmP/55059DDE-D327-49EC-BCF4-5E0A3BAEAA7A.png",
    director: "Produced by Arishu Films",
    story: [
      "Behind the Actor strips away the lights and makeup to reveal the vulnerability, perseverance, and truth of stepping into someone else's life.",
      "An introspective short documentary and narrative hybrid exploring the unseen sacrifices behind compelling screen craft.",
    ],
    quote: "The camera captures the character, but the soul belongs to the actor.",
    cast: [{ role: "Cast", name: "Featured Actors & Creators" }],
    crew: [
      { role: "Production", name: "Arishu Films" },
      { role: "Format", name: "Cinematic Short / Doc Hybrid" },
      { role: "Status", name: "Pre-Production" },
    ],
    statusText: "Coming Soon",
    gallery: [
      {
        url: "https://i.postimg.cc/8cxs9bmP/55059DDE-D327-49EC-BCF4-5E0A3BAEAA7A.png",
        caption: "Behind the Scenes",
      },
    ],
  },
];

export default function ProjectsPage() {
  const [activeProject, setActiveProject] = useState<ProjectItem | null>(null);

  return (
    <div className="flex-grow flex flex-col bg-[#08090B] text-on-surface antialiased pt-8 sm:pt-10 md:pt-12 pb-16 sm:pb-20 px-margin-mobile md:px-margin-desktop">
      <div className="max-w-container-max mx-auto w-full">
        {/* Header */}
        <div className="mb-10 sm:mb-12 pb-6 border-b border-white/[0.08]">
          <Link
            href="/"
            className="text-xs text-text-secondary hover:text-primary font-mono uppercase tracking-wider inline-flex items-center gap-1.5 mb-4 transition-colors"
          >
            <span className="material-symbols-outlined text-sm">arrow_back</span>
            Back to Home
          </Link>
          <div className="text-primary font-mono text-[11px] uppercase tracking-[0.2em] mb-2 flex items-center gap-2">
            <span>Our Filmography</span>
            <span className="w-8 h-px bg-primary/30" />
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl text-on-surface font-normal tracking-tight">
            Studio <span className="italic text-primary">Slate</span>
          </h1>
          <p className="text-text-secondary text-xs sm:text-sm md:text-base max-w-xl mt-3 leading-relaxed">
            Original short films, festival releases, and narrative productions crafted with uncompromising directorial vision.
          </p>
        </div>

        {/* Theatrical Poster Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-8">
          {ALL_PROJECTS.map((proj) => (
            <div
              key={proj.id}
              onClick={() => setActiveProject(proj)}
              className="group cursor-pointer block flex flex-col justify-between"
            >
              <div>
                {/* Theatrical One-Sheet 2:3 Poster Frame */}
                <div className="relative overflow-hidden rounded-md aspect-[2/3] mb-3.5 bg-[#121418] border border-white/[0.08] poster-card group-hover:border-primary/40 transition-colors">
                  <img
                    src={proj.poster}
                    alt={proj.title}
                    className="w-full h-full object-cover poster-zoom opacity-90 group-hover:opacity-100"
                  />
                  <div className="absolute top-2.5 right-2.5">
                    <span className="text-on-surface text-[10px] font-mono uppercase tracking-wider bg-black/75 backdrop-blur-sm border border-white/10 px-2 py-0.5 rounded">
                      {proj.badge}
                    </span>
                  </div>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60 group-hover:opacity-30 transition-opacity pointer-events-none" />
                </div>

                <div className="space-y-1.5">
                  <h3 className="font-serif text-lg md:text-xl text-on-surface font-normal tracking-tight group-hover:text-primary transition-colors">
                    {proj.title}
                  </h3>
                  <p className="text-[11px] text-champagne/90 font-medium tracking-wide truncate">
                    {proj.director}
                  </p>
                  <p className="font-mono text-[10px] text-text-muted uppercase tracking-wider">
                    {proj.genre} • {proj.year}
                  </p>
                  <p className="text-text-secondary text-xs leading-relaxed line-clamp-2 pt-1 font-sans">
                    {proj.tagline}
                  </p>
                </div>
              </div>

              <div className="pt-3.5 inline-flex items-center gap-1.5 text-primary text-xs font-semibold group-hover:text-gold-hover transition-colors">
                <span className="font-mono text-[11px] uppercase tracking-wider">View Slate Details</span>
                <span className="material-symbols-outlined text-sm">arrow_forward</span>
              </div>
            </div>
          ))}
        </div>

        {/* Selected Project Full Drawer / Modal */}
        {activeProject && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 md:p-8 animate-fade-in"
            onClick={() => setActiveProject(null)}
          >
            <div
              className="bg-[#0E1014] border border-white/10 rounded-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 md:p-10 relative shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setActiveProject(null)}
                className="absolute top-5 right-5 text-text-secondary hover:text-on-surface p-2 rounded-md border border-white/10 hover:border-white/20 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <span className="material-symbols-outlined text-xl block">close</span>
              </button>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
                {/* Left Column: Poster & Watch CTA */}
                <div className="md:col-span-5 flex flex-col gap-4">
                  <div className="rounded-lg overflow-hidden aspect-[2/3] border border-white/[0.08] bg-[#08090B]">
                    <img
                      src={activeProject.poster}
                      alt={activeProject.title}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {activeProject.watchUrl ? (
                    <a
                      href={activeProject.watchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-primary text-[#08090B] font-mono text-xs tracking-wider uppercase font-semibold py-3 px-5 rounded-md text-center hover:bg-gold-hover transition-colors flex items-center justify-center gap-2"
                    >
                      <span className="material-symbols-outlined text-base">play_circle</span>
                      Watch Full Movie
                    </a>
                  ) : (
                    <div className="bg-[#14161C] border border-white/10 text-text-muted font-mono text-xs tracking-wider uppercase font-medium py-3 px-5 rounded-md text-center flex items-center justify-center gap-2">
                      <span className="material-symbols-outlined text-base">schedule</span>
                      {activeProject.statusText || "In Development"}
                    </div>
                  )}
                </div>

                {/* Right Column: Narrative & Credits */}
                <div className="md:col-span-7 flex flex-col gap-6">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-primary text-[10px] font-mono uppercase tracking-wider bg-white/[0.04] border border-white/10 px-2 py-0.5 rounded">
                        {activeProject.badge}
                      </span>
                      <span className="text-[11px] text-text-muted font-mono uppercase tracking-wider">
                        {activeProject.genre} • {activeProject.year}
                      </span>
                    </div>
                    <h2 className="font-serif text-2xl sm:text-3xl text-on-surface font-normal tracking-tight">
                      {activeProject.title}
                    </h2>
                    <p className="text-xs text-champagne/90 font-medium mt-1">
                      {activeProject.director}
                    </p>
                  </div>

                  <div className="space-y-3 text-xs sm:text-sm text-text-secondary leading-relaxed">
                    {activeProject.story.map((para, i) => (
                      <p key={i}>{para}</p>
                    ))}
                  </div>

                  {activeProject.quote && (
                    <div className="border-l-2 border-primary/70 pl-4 py-2 italic font-serif text-sm sm:text-base text-champagne/95 bg-white/[0.01]">
                      &ldquo;{activeProject.quote}&rdquo;
                    </div>
                  )}

                  {activeProject.cast && activeProject.cast.length > 0 && (
                    <div>
                      <h4 className="text-[11px] uppercase tracking-wider font-semibold text-on-surface mb-2 font-mono">
                        Cast
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {activeProject.cast.map((c, i) => (
                          <div
                            key={i}
                            className="bg-[#14161C] border border-white/[0.06] rounded-md px-3 py-2 flex justify-between gap-2"
                          >
                            <span className="text-primary font-medium">{c.role}</span>
                            <span className="text-text-secondary text-right truncate">
                              {c.name}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeProject.crew && activeProject.crew.length > 0 && (
                    <div>
                      <h4 className="text-[11px] uppercase tracking-wider font-semibold text-on-surface mb-2 font-mono">
                        Crew
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {activeProject.crew.map((cr, i) => (
                          <div
                            key={i}
                            className="bg-[#14161C] border border-white/[0.06] rounded-md px-3 py-2 flex justify-between gap-2"
                          >
                            <span className="text-text-muted">{cr.role}</span>
                            <span className="text-on-surface font-medium text-right truncate">
                              {cr.name}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeProject.gallery && activeProject.gallery.length > 0 && (
                    <div>
                      <h4 className="text-[11px] uppercase tracking-wider font-semibold text-on-surface mb-2 font-mono">
                        Official Gallery
                      </h4>
                      <div className="grid grid-cols-3 gap-2">
                        {activeProject.gallery.map((g, i) => (
                          <div
                            key={i}
                            className="rounded-md overflow-hidden border border-white/10 aspect-video bg-black"
                          >
                            <img src={g.url} alt={g.caption} className="w-full h-full object-cover" />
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
    </div>
  );
}

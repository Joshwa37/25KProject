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
    <div className="flex-grow flex flex-col bg-[#090909] text-on-surface antialiased pt-6 sm:pt-8 md:pt-10 pb-12 sm:pb-16 px-margin-mobile md:px-margin-desktop">
      <div className="max-w-container-max mx-auto w-full">
        {/* Header */}
        <div className="mb-8 sm:mb-10">
          <Link
            href="/"
            className="text-xs text-gold-accent font-label-caps uppercase tracking-widest inline-flex items-center gap-1.5 mb-4 hover:underline"
          >
            <span className="material-symbols-outlined text-sm">arrow_back</span>
            Back to Home
          </Link>
          <span className="text-gold-accent font-label-caps tracking-[0.4em] mb-2 block uppercase text-xs font-bold">
            Our Filmography
          </span>
          <h1 className="font-display-lg text-4xl sm:text-5xl md:text-6xl text-white font-extrabold uppercase">
            Featured <span className="text-gold-accent">Projects</span>
          </h1>
          <p className="text-on-surface-variant/70 text-sm md:text-base max-w-xl mt-3">
            Explore our original short films, festival releases, and works currently in development.
          </p>
        </div>

        {/* Project Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 md:gap-10">
          {ALL_PROJECTS.map((proj) => (
            <div
              key={proj.id}
              onClick={() => setActiveProject(proj)}
              className="group cursor-pointer block"
            >
              <div className="relative overflow-hidden rounded-[20px] aspect-[10/14] mb-6 perspective-grid bg-surface-container border border-white/5 transition-all duration-500 group-hover:border-gold-accent/40 group-hover:shadow-[0_10px_40px_rgba(212,175,55,0.15)]">
                <img
                  src={proj.poster}
                  alt={proj.title}
                  className="w-full h-full object-cover transition-all duration-700 group-hover:scale-105 brightness-90 group-hover:brightness-100"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-black/30 opacity-0 group-hover:opacity-100 transition-all duration-500 flex flex-col items-center justify-center text-center backdrop-blur-sm p-6">
                  <span className="material-symbols-outlined text-gold-accent text-5xl mb-4 group-hover:scale-110 transition-transform">
                    play_circle
                  </span>
                  <h4 className="text-white text-xl font-bold mb-2">View Project</h4>
                  <div className="w-12 h-[2px] bg-gold-accent mb-3" />
                  <p className="text-white/70 text-xs max-w-xs leading-relaxed">
                    Explore the story, cast, crew &amp; behind the scenes.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-headline-sm text-lg md:text-xl text-white font-bold tracking-tight group-hover:text-gold-accent transition-colors">
                    {proj.title}
                  </h3>
                  <span className="text-gold-accent text-[11px] font-label-caps uppercase tracking-[0.15em] bg-gold-accent/10 border border-gold-accent/20 px-2.5 py-0.5 rounded-full">
                    {proj.badge}
                  </span>
                </div>
                <p className="font-label-caps text-xs text-on-surface-variant/60 uppercase tracking-[0.15em]">
                  {proj.genre} • {proj.year}
                </p>
                <p className="text-on-surface-variant/80 text-sm leading-relaxed line-clamp-2">
                  {proj.tagline}
                </p>
                <div className="pt-2 inline-flex items-center gap-2 text-gold-accent group-hover:text-white transition-colors text-xs font-semibold uppercase tracking-wider">
                  Read More <span className="material-symbols-outlined text-sm">arrow_forward</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Selected Project Full Drawer / Modal */}
        {activeProject && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 md:p-8"
            onClick={() => setActiveProject(null)}
          >
            <div
              className="bg-[#101115] border border-gold-accent/20 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 sm:p-8 md:p-10 relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setActiveProject(null)}
                className="absolute top-6 right-6 text-on-surface-variant hover:text-gold-accent p-2 rounded-full border border-white/10 hover:border-gold-accent/30 transition-colors"
              >
                <span className="material-symbols-outlined text-xl block">close</span>
              </button>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
                {/* Left Column */}
                <div className="md:col-span-5 flex flex-col gap-4">
                  <div className="rounded-xl overflow-hidden aspect-[10/14] border border-white/10 bg-black/40">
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
                      className="bg-gold-accent text-black font-label-caps text-xs tracking-wider uppercase font-bold py-3.5 px-6 rounded-xl text-center hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-2 shadow-lg"
                    >
                      <span className="material-symbols-outlined text-lg">play_circle</span>
                      Watch Full Movie
                    </a>
                  ) : (
                    <div className="bg-surface-container border border-white/10 text-on-surface-variant/60 font-label-caps text-xs tracking-wider uppercase font-semibold py-3.5 px-6 rounded-xl text-center flex items-center justify-center gap-2">
                      <span className="material-symbols-outlined text-lg">schedule</span>
                      {activeProject.statusText || "In Development"}
                    </div>
                  )}
                </div>

                {/* Right Column */}
                <div className="md:col-span-7 flex flex-col gap-6">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-gold-accent text-xs font-label-caps uppercase tracking-widest bg-gold-accent/10 border border-gold-accent/20 px-2.5 py-0.5 rounded-full">
                        {activeProject.badge}
                      </span>
                      <span className="text-xs text-on-surface-variant/60 font-label-caps">
                        {activeProject.genre} • {activeProject.year}
                      </span>
                    </div>
                    <h2 className="font-headline-md text-2xl sm:text-3xl text-white font-bold tracking-tight">
                      {activeProject.title}
                    </h2>
                    <p className="text-xs text-gold-accent font-semibold mt-1">
                      {activeProject.director}
                    </p>
                  </div>

                  <div className="space-y-3 text-sm text-on-surface-variant/80 leading-relaxed">
                    {activeProject.story.map((para, i) => (
                      <p key={i}>{para}</p>
                    ))}
                  </div>

                  {activeProject.quote && (
                    <div className="border-l-2 border-gold-accent pl-4 py-1 italic text-sm text-white/90">
                      &ldquo;{activeProject.quote}&rdquo;
                    </div>
                  )}

                  {activeProject.cast && activeProject.cast.length > 0 && (
                    <div>
                      <h4 className="text-xs uppercase tracking-widest font-bold text-white mb-2">
                        Cast
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {activeProject.cast.map((c, i) => (
                          <div
                            key={i}
                            className="bg-white/5 border border-white/5 rounded-lg px-3 py-2 flex justify-between gap-2"
                          >
                            <span className="text-gold-accent font-semibold">{c.role}</span>
                            <span className="text-on-surface-variant text-right truncate">
                              {c.name}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeProject.crew && activeProject.crew.length > 0 && (
                    <div>
                      <h4 className="text-xs uppercase tracking-widest font-bold text-white mb-2">
                        Crew
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {activeProject.crew.map((cr, i) => (
                          <div
                            key={i}
                            className="bg-white/5 border border-white/5 rounded-lg px-3 py-2 flex justify-between gap-2"
                          >
                            <span className="text-on-surface-variant/70">{cr.role}</span>
                            <span className="text-white font-medium text-right truncate">
                              {cr.name}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeProject.gallery && activeProject.gallery.length > 0 && (
                    <div>
                      <h4 className="text-xs uppercase tracking-widest font-bold text-white mb-2">
                        Official Gallery
                      </h4>
                      <div className="grid grid-cols-3 gap-2">
                        {activeProject.gallery.map((g, i) => (
                          <div
                            key={i}
                            className="rounded-lg overflow-hidden border border-white/10 aspect-video bg-black/50"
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

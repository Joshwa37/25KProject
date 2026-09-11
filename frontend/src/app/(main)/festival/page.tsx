"use client";

import Link from "next/link";
import { useState } from "react";

export default function FilmFestivalPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const faqs = [
    {
      q: "What types of films are eligible for The Short Spotlight?",
      a: "We welcome all genres of short films under 30 minutes in runtime, including narrative drama, documentary, animation, experimental, and screenlife formats.",
    },
    {
      q: "How are selections curated?",
      a: "Our programming committee reviews every submission for emotional resonance, directorial voice, cinematography, and creative storytelling integrity.",
    },
    {
      q: "Can international filmmakers submit?",
      a: "Yes, The Short Spotlight is a global festival celebrating cinema without borders. Non-English submissions must include English subtitles.",
    },
    {
      q: "Where does the screening take place?",
      a: "The Second Edition will be hosted at the Midlands Arts Centre (MAC), featuring state-of-the-art projection and sound followed by a filmmaker networking reception.",
    },
  ];

  return (
    <div className="flex-grow flex flex-col bg-[#090a0c] text-on-surface antialiased pt-4 sm:pt-6 pb-20 px-margin-mobile md:px-margin-desktop">
      <div className="max-w-container-max mx-auto w-full">
        {/* Navigation Breadcrumb */}
        <div className="mb-4 sm:mb-5">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs text-white/50 hover:text-primary transition-colors font-label-caps uppercase tracking-widest group"
          >
            <span className="material-symbols-outlined text-sm text-primary group-hover:-translate-x-1 transition-transform">
              arrow_back
            </span>
            Back to Home
          </Link>
        </div>

        {/* Festival Header Hero Banner */}
        <div className="relative rounded-2xl lg:rounded-[28px] overflow-hidden bg-[#0c0d12] border border-white/10 hover:border-primary/25 transition-all p-6 sm:p-10 lg:p-12 mb-16 shadow-[0_24px_60px_rgba(0,0,0,0.7)]">
          {/* Ambient subtle glow */}
          <div
            className="pointer-events-none absolute -top-32 -left-32 w-80 h-80 bg-primary/5 blur-3xl rounded-full"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-32 -right-32 w-96 h-96 bg-primary/5 blur-3xl rounded-full"
            aria-hidden="true"
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center relative z-10">
            {/* LEFT COLUMN: Editorial details & CTAs */}
            <div className="lg:col-span-7 flex flex-col items-start space-y-6">
              {/* Eyebrow */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/25 text-primary text-[11px] font-label-caps tracking-[0.25em] uppercase font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                Arishu Independent Film Festival
              </div>

              {/* Title Hierarchy */}
              <h1 className="font-display-lg text-3xl sm:text-5xl lg:text-[54px] text-white font-extrabold tracking-tight uppercase leading-[1.08]">
                THE SHORT <span className="text-primary">SPOTLIGHT</span>
              </h1>

              {/* Lead Paragraph */}
              <p className="text-white/80 text-sm sm:text-base leading-relaxed font-body-md max-w-xl">
                A curated global celebration of independent short films, designed to champion bold storytellers and connect directors with receptive audiences.
              </p>

              {/* Meta Highlights Row */}
              <div className="flex flex-wrap gap-2.5 pt-1 text-xs font-label-caps text-white/70">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/10">
                  <span className="material-symbols-outlined text-sm text-primary">location_on</span>
                  Midlands Arts Centre (MAC)
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/10">
                  <span className="material-symbols-outlined text-sm text-primary">timer</span>
                  Shorts Under 30 Mins
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/10">
                  <span className="material-symbols-outlined text-sm text-primary">public</span>
                  Global Entries
                </span>
              </div>

              {/* Primary CTA & Status Area */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href="#editions"
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-primary text-[#0c0d12] font-label-caps text-xs tracking-widest uppercase font-bold hover:bg-surface-tint hover:shadow-[0_0_24px_rgba(242,202,80,0.35)] transition-all active:scale-95 cursor-pointer"
                >
                  <span>View Editions</span>
                  <span className="material-symbols-outlined text-sm font-bold">arrow_downward</span>
                </a>

                {/* Informative Status Badge */}
                <div className="inline-flex items-center gap-2.5 px-4 py-3 rounded-full bg-white/[0.03] border border-white/10 text-white/60 font-label-caps text-xs tracking-wider uppercase font-medium">
                  <span className="w-2 h-2 rounded-full bg-amber-500/90 shadow-[0_0_8px_rgba(245,158,11,0.5)]" />
                  Submissions Closed
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Clearly visible cinematic event artwork */}
            <div className="lg:col-span-5 w-full">
              <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-black/60 group shadow-2xl">
                {/* Showcase Artwork Image */}
                <div className="aspect-[4/3] sm:aspect-[16/10] lg:aspect-[4/3] w-full overflow-hidden relative">
                  <img
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuAGNHms0rNuqKFIkDbJqrSJYnCEqvAas52ZKhBQ4e5ADE2gyqaqvXC0ln-O8hD3kkpOv8tr2RPjvKEQQZ2dx4Z-2Q4QMBUs_HnqfsMn8grLvJUBY-_5VYZJF-yMoAKD5soGPUqyOVpK5q2H6UVsoWYcgK8L0p-rwHxbwwa-NB3Oe1aKAN7lq-dmq11Vzdgiiio0v8ixk4TEE8lx2TNQ3_DEbpV71T0tZvJQoivnTMbkzrsR0nAtK9khZvXXrHeVbDTvCVX8aVEFCrE"
                    alt="The Short Spotlight Festival Poster"
                    className="w-full h-full object-cover brightness-95 contrast-105 group-hover:scale-105 transition-transform duration-700"
                  />
                  {/* Controlled subtle gradient at base */}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0c0d12] via-transparent to-transparent opacity-90 pointer-events-none" />
                </div>

                {/* Floating Info Badge Overlay */}
                <div className="absolute bottom-3 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-4 p-3 sm:p-3.5 rounded-xl bg-[#0e1014]/90 backdrop-blur-md border border-white/15 flex items-center justify-between">
                  <div>
                    <span className="block text-[11px] font-label-caps font-bold tracking-wider text-white uppercase">
                      Second Edition Poster
                    </span>
                    <span className="block text-[10px] font-label-caps text-white/50 uppercase tracking-widest">
                      MAC Birmingham Screening
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded text-[10px] font-label-caps font-bold uppercase tracking-wider bg-primary/15 text-primary border border-primary/30">
                    Featured
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Festival Editions Grid */}
        <div id="editions" className="mb-20 scroll-mt-24">
          <div className="mb-10">
            <span className="text-primary font-label-caps text-xs tracking-[0.3em] uppercase font-bold block mb-2">
              Festival Calendar
            </span>
            <h2 className="font-display-lg text-3xl sm:text-4xl text-white font-extrabold uppercase">
              Festival <span className="text-primary">Editions</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-10">
            {/* Edition 1: Second Edition */}
            <div className="glass-card rounded-2xl lg:rounded-[24px] overflow-hidden border border-white/10 hover:border-primary/40 flex flex-col transition-all duration-300">
              <div className="aspect-[16/9] w-full overflow-hidden relative bg-black">
                <img
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuAGNHms0rNuqKFIkDbJqrSJYnCEqvAas52ZKhBQ4e5ADE2gyqaqvXC0ln-O8hD3kkpOv8tr2RPjvKEQQZ2dx4Z-2Q4QMBUs_HnqfsMn8grLvJUBY-_5VYZJF-yMoAKD5soGPUqyOVpK5q2H6UVsoWYcgK8L0p-rwHxbwwa-NB3Oe1aKAN7lq-dmq11Vzdgiiio0v8ixk4TEE8lx2TNQ3_DEbpV71T0tZvJQoivnTMbkzrsR0nAtK9khZvXXrHeVbDTvCVX8aVEFCrE"
                  alt="Second Edition Poster"
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                />
                <span className="absolute top-4 left-4 bg-black/80 backdrop-blur-md text-amber-400 border border-amber-400/30 font-label-caps text-[11px] font-bold px-3 py-1 rounded-full uppercase flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  Submissions Closed
                </span>
              </div>
              <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-primary mb-2 text-xs font-label-caps font-bold">
                    <span className="material-symbols-outlined text-sm">calendar_month</span>
                    FRI 18 SEPT • 6:30 PM BST
                  </div>
                  <h3 className="font-headline-md text-xl sm:text-2xl text-white font-bold mb-3 uppercase">
                    SHORT SPOTLIGHT – SECOND EDITION
                  </h3>
                  <p className="text-sm text-white/70 mb-6 leading-relaxed font-body-md">
                    Hosted at Midlands Arts Centre, Birmingham. Showcasing selected international shorts with live director Q&As, audience awards, and filmmaker networking.
                  </p>
                  <div className="flex items-center gap-2 text-xs text-white/60 font-label-caps">
                    <span className="material-symbols-outlined text-base text-primary">location_on</span>
                    MIDLANDS ARTS CENTRE (MAC), BIRMINGHAM
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t border-white/5 flex items-center justify-between">
                  <span className="text-xs text-white/50 font-semibold font-label-caps uppercase tracking-wider">
                    Submissions Closed
                  </span>
                  <span className="text-xs font-label-caps uppercase text-white/40 font-bold">
                    Edition Concluded
                  </span>
                </div>
              </div>
            </div>

            {/* Edition 2: First Edition */}
            <div className="glass-card rounded-2xl lg:rounded-[24px] overflow-hidden border border-white/10 hover:border-primary/40 flex flex-col transition-all duration-300">
              <div className="aspect-[16/9] w-full overflow-hidden relative bg-black">
                <img
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuBLS6uG5g4udfBrbGLvaX7IIiOzC3Iq8iprehi_ox3-Crt8tOxwUhXbJNs7HUnKffvi0oj0XZjJ5AiQNMGL-iwBtgL5Xtz2EJSVjTxsUmxPT_JHdj30bhC7l8oR3DOM8Uso2NAoIpNUc5JvEUpeTXy3-85520zfFhIgSYMgPqJrz6bmf8K0UTMlXBGgV7c-KLK5gtwuB1eIEWCxFPBReuyvFpImNs7QoO54w6cRuhEB0ITUJ9JbMCRkX3KlLNXS_Y1Lu8fe-S3g0bg"
                  alt="Inaugural Edition Poster"
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                />
                <span className="absolute top-4 left-4 bg-white/10 backdrop-blur-md text-white/80 border border-white/20 font-label-caps text-[11px] font-bold px-3 py-1 rounded-full uppercase flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-white/60" />
                  Completed
                </span>
              </div>
              <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-white/50 mb-2 text-xs font-label-caps font-bold">
                    <span className="material-symbols-outlined text-sm text-primary">event_available</span>
                    TUE 11 FEB • ARCHIVE
                  </div>
                  <h3 className="font-headline-md text-xl sm:text-2xl text-white font-bold mb-3 uppercase">
                    SHORT SPOTLIGHTS – INAUGURAL EDITION
                  </h3>
                  <p className="text-sm text-white/70 mb-6 leading-relaxed font-body-md">
                    The launching edition of Arishu Film Festival, featuring an intimate showcase of exceptional short dramas, romantic stories, and thought-provoking indie creations.
                  </p>
                  <div className="flex items-center gap-2 text-xs text-white/60 font-label-caps">
                    <span className="material-symbols-outlined text-base text-primary">location_on</span>
                    BIRMINGHAM, UK
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t border-white/5 flex items-center justify-between">
                  <span className="text-xs text-white/50 font-semibold font-label-caps uppercase tracking-wider">
                    Edition Archived
                  </span>
                  <span className="text-xs font-label-caps uppercase text-primary font-bold">
                    Highlights on Socials
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Submissions Notice Banner */}
        <div
          id="submit"
          className="rounded-2xl lg:rounded-3xl bg-[#0c0d12] border border-white/10 border-t-2 border-t-primary/50 p-8 sm:p-12 mb-20 relative overflow-hidden text-center shadow-xl"
        >
          <div className="max-w-2xl mx-auto">
            <div className="w-10 h-10 rounded-full bg-primary/10 border border-primary/30 text-primary flex items-center justify-center mx-auto mb-4">
              <span className="material-symbols-outlined text-xl">lock_clock</span>
            </div>
            <span className="text-primary font-label-caps text-xs tracking-[0.3em] uppercase font-bold block mb-2">
              Festival Notice
            </span>
            <h2 className="font-display-lg text-2xl sm:text-3xl lg:text-4xl text-white font-extrabold uppercase mb-4">
              Submissions Are Closed
            </h2>
            <p className="text-white/70 text-sm sm:text-base leading-relaxed font-body-md">
              Submissions for The Short Spotlight are officially closed for this edition. We are not accepting film entries at this time. Stay tuned for future edition announcements, jury reveals, and screening schedules.
            </p>
          </div>
        </div>

        {/* FAQs */}
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-10">
            <span className="text-primary font-label-caps text-xs tracking-[0.3em] uppercase font-bold block mb-2">
              Got Questions?
            </span>
            <h2 className="font-display-lg text-3xl sm:text-4xl text-white font-extrabold uppercase">
              Festival <span className="text-primary">FAQs</span>
            </h2>
          </div>

          <div className="space-y-3.5">
            {faqs.map((faq, i) => (
              <div
                key={i}
                className="border border-white/10 rounded-xl overflow-hidden bg-white/[0.02] hover:border-primary/25 transition-all"
              >
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full text-left px-6 py-4.5 flex items-center justify-between text-white font-semibold text-sm hover:text-primary transition-colors cursor-pointer"
                >
                  <span className="pr-4">{faq.q}</span>
                  <span
                    className={`material-symbols-outlined text-lg text-primary transition-transform duration-200 shrink-0 ${
                      openFaq === i ? "rotate-180" : ""
                    }`}
                  >
                    expand_more
                  </span>
                </button>
                {openFaq === i && (
                  <div className="px-6 pb-5 pt-1 text-sm text-white/70 border-t border-white/5 leading-relaxed font-body-md">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

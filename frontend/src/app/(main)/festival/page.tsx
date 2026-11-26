"use client";

import Link from "next/link";
import BrandedMedia from "@/components/BrandedMedia";
import { useState } from "react";
import {
  STILL_EVENT_SECOND_EDITION,
  STILL_EVENT_INAUGURAL,
} from "@/data/cinemaStillsData";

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
    <div className="flex-grow flex flex-col bg-[#08090B] text-on-surface antialiased pt-6 sm:pt-8 md:pt-10 pb-20 px-margin-mobile md:px-margin-desktop">
      <div className="max-w-container-max mx-auto w-full">
        {/* Navigation Breadcrumb */}
        <div className="mb-4 sm:mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-text-secondary hover:text-primary transition-colors font-mono uppercase tracking-wider group"
          >
            <span className="material-symbols-outlined text-sm text-primary group-hover:-translate-x-1 transition-transform">
              arrow_back
            </span>
            Back to Home
          </Link>
        </div>

        {/* Festival Header Hero Banner */}
        <div className="relative rounded-xl overflow-hidden bg-[#0E1014] border border-white/[0.08] p-6 sm:p-10 lg:p-12 mb-10 sm:mb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center relative z-10">
            {/* LEFT COLUMN: Editorial details & CTAs */}
            <div className="lg:col-span-7 flex flex-col items-start space-y-5">
              {/* Eyebrow */}
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-white/[0.04] border border-white/10 text-primary text-[11px] font-mono tracking-[0.18em] uppercase font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                Arishu Independent Film Festival
              </div>

              {/* Title Hierarchy */}
              <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl text-on-surface font-normal tracking-tight leading-tight">
                The Short <span className="italic text-primary">Spotlight</span>
              </h1>

              {/* Lead Paragraph */}
              <p className="text-champagne/90 text-xs sm:text-sm md:text-base leading-relaxed max-w-xl font-sans">
                A curated global celebration of independent short films, designed to champion bold storytellers and connect directors with receptive audiences.
              </p>

              {/* Meta Highlights Row */}
              <div className="flex flex-wrap gap-2 pt-1 text-xs font-mono text-champagne/90">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#14161C] border border-white/[0.08]">
                  <span className="material-symbols-outlined text-sm text-primary">location_on</span>
                  Midlands Arts Centre (MAC)
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#14161C] border border-white/[0.08]">
                  <span className="material-symbols-outlined text-sm text-primary">timer</span>
                  Shorts Under 30 Mins
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#14161C] border border-white/[0.08]">
                  <span className="material-symbols-outlined text-sm text-primary">public</span>
                  Global Entries
                </span>
              </div>

              {/* Primary CTA & Status Area */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href="#editions"
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-md bg-primary text-[#08090B] font-mono text-xs tracking-wider uppercase font-semibold hover:bg-gold-hover transition-colors cursor-pointer"
                >
                  <span>View Editions</span>
                  <span className="material-symbols-outlined text-sm font-semibold">arrow_downward</span>
                </a>

                {/* Informative Status Badge */}
                <div className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-md bg-[#14161C] border border-white/[0.08] text-text-muted font-mono text-xs tracking-wider uppercase font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-warning" />
                  Submissions Closed
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Clearly visible cinematic event artwork */}
            <div className="lg:col-span-5 w-full">
              <div className="relative rounded-lg overflow-hidden border border-white/[0.08] bg-[#121418] group">
                {/* Showcase Artwork Image */}
                <div className="aspect-[4/3] sm:aspect-[16/10] lg:aspect-[4/3] w-full overflow-hidden relative">
                  <BrandedMedia
                    src={STILL_EVENT_SECOND_EDITION}
                    alt="The Short Spotlight Festival panel discussion at Midlands Arts Centre"
                    label="The Short Spotlight"
                    className="w-full h-full object-cover object-center opacity-95 group-hover:opacity-100 transition-opacity duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#08090B]/90 via-transparent to-transparent pointer-events-none" />
                </div>

                {/* Floating Info Badge Overlay */}
                <div className="absolute bottom-3 left-3 right-3 p-3 rounded-md bg-[#0E1014]/95 border border-white/10 flex items-center justify-between">
                  <div>
                    <span className="block text-xs font-mono font-semibold tracking-wider text-on-surface uppercase">
                      Second Edition Poster
                    </span>
                    <span className="block text-[10px] font-mono text-text-muted uppercase tracking-wider">
                      MAC Birmingham Screening
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase tracking-wider bg-white/[0.04] text-primary border border-white/10">
                    Featured
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Festival Editions Grid */}
        <div id="editions" className="mb-10 sm:mb-14 scroll-mt-24">
          <div className="mb-6 sm:mb-8 pb-4 border-b border-white/[0.08]">
            <div className="text-primary font-mono text-[11px] tracking-[0.2em] uppercase font-semibold flex items-center gap-2 mb-2">
              <span>Festival Calendar</span>
              <span className="w-8 h-px bg-primary/30" />
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl md:text-4xl text-on-surface font-normal tracking-tight">
              Festival <span className="italic text-primary">Editions</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
            {/* Edition 1: Second Edition */}
            <div className="bg-[#0E1014] rounded-xl overflow-hidden border border-white/[0.08] hover:border-primary/40 flex flex-col transition-colors">
              <div className="aspect-[16/9] w-full overflow-hidden relative bg-[#121418]">
                <BrandedMedia
                  src={STILL_EVENT_SECOND_EDITION}
                  alt="Short Spotlight Second Edition panel discussion with speakers on stage"
                  label="Second Edition"
                  className="w-full h-full object-cover object-center opacity-95 hover:opacity-100 transition-opacity duration-300"
                />
                <span className="absolute top-3 left-3 bg-black/80 text-warning border border-warning/30 font-mono text-[10px] font-semibold px-2.5 py-0.5 rounded uppercase flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-warning" />
                  Submissions Closed
                </span>
              </div>
              <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-primary mb-2 text-xs font-mono font-semibold">
                    <span className="material-symbols-outlined text-sm">calendar_month</span>
                    FRI 18 SEPT • 6:30 PM BST
                  </div>
                  <h3 className="font-serif text-xl sm:text-2xl text-on-surface font-normal mb-2 tracking-tight">
                    Short Spotlight – Second Edition
                  </h3>
                  <p className="text-xs sm:text-sm text-text-secondary mb-6 leading-relaxed">
                    Hosted at Midlands Arts Centre, Birmingham. Showcasing selected international shorts with live director Q&As, audience awards, and filmmaker networking.
                  </p>
                  <div className="flex items-center gap-2 text-xs text-champagne/80 font-mono">
                    <span className="material-symbols-outlined text-base text-primary">location_on</span>
                    Midlands Arts Centre (MAC), Birmingham
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t border-white/[0.08] flex items-center justify-between">
                  <span className="text-xs text-text-muted font-medium font-mono uppercase tracking-wider">
                    Submissions Closed
                  </span>
                  <span className="text-xs font-mono uppercase text-text-muted font-semibold">
                    Edition Concluded
                  </span>
                </div>
              </div>
            </div>

            {/* Edition 2: First Edition */}
            <div className="bg-[#0E1014] rounded-xl overflow-hidden border border-white/[0.08] hover:border-primary/40 flex flex-col transition-colors">
              <div className="aspect-[16/9] w-full overflow-hidden relative bg-[#121418]">
                <BrandedMedia
                  src={STILL_EVENT_INAUGURAL}
                  alt="Short Spotlights Inaugural Edition cinema screening with audience"
                  label="Inaugural Edition"
                  className="w-full h-full object-cover object-center opacity-95 hover:opacity-100 transition-opacity duration-300"
                />
                <span className="absolute top-3 left-3 bg-black/80 text-text-secondary border border-white/10 font-mono text-[10px] font-semibold px-2.5 py-0.5 rounded uppercase flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-text-muted" />
                  Completed
                </span>
              </div>
              <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-text-muted mb-2 text-xs font-mono font-semibold">
                    <span className="material-symbols-outlined text-sm text-primary">event_available</span>
                    TUE 11 FEB • ARCHIVE
                  </div>
                  <h3 className="font-serif text-xl sm:text-2xl text-on-surface font-normal mb-2 tracking-tight">
                    Short Spotlights – Inaugural Edition
                  </h3>
                  <p className="text-xs sm:text-sm text-text-secondary mb-6 leading-relaxed">
                    The launching edition of Arishu Film Festival, featuring an intimate showcase of exceptional short dramas, romantic stories, and thought-provoking indie creations.
                  </p>
                  <div className="flex items-center gap-2 text-xs text-champagne/80 font-mono">
                    <span className="material-symbols-outlined text-base text-primary">location_on</span>
                    Birmingham, UK
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t border-white/[0.08] flex items-center justify-between">
                  <span className="text-xs text-text-muted font-medium font-mono uppercase tracking-wider">
                    Edition Archived
                  </span>
                  <span className="text-xs font-mono uppercase text-primary font-semibold">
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
          className="rounded-xl bg-[#0E1014] border border-white/[0.08] border-t-2 border-t-primary/70 p-8 sm:p-10 mb-10 sm:mb-14 relative overflow-hidden text-center"
        >
          <div className="max-w-2xl mx-auto">
            <div className="w-9 h-9 rounded-md bg-white/[0.04] border border-white/10 text-primary flex items-center justify-center mx-auto mb-3">
              <span className="material-symbols-outlined text-lg">lock_clock</span>
            </div>
            <div className="text-primary font-mono text-[11px] tracking-[0.2em] uppercase font-semibold mb-1">
              Festival Notice
            </div>
            <h2 className="font-serif text-xl sm:text-2xl lg:text-3xl text-on-surface font-normal mb-3">
              Submissions Are Closed
            </h2>
            <p className="text-text-secondary text-xs sm:text-sm leading-relaxed font-sans">
              Submissions for The Short Spotlight are officially closed for this edition. We are not accepting film entries at this time. Stay tuned for future edition announcements, jury reveals, and screening schedules.
            </p>
          </div>
        </div>

        {/* FAQs */}
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-8 pb-4 border-b border-white/[0.08]">
            <div className="text-primary font-mono text-[11px] tracking-[0.2em] uppercase font-semibold mb-1">
              Got Questions?
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl text-on-surface font-normal tracking-tight">
              Festival <span className="italic text-primary">FAQs</span>
            </h2>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, i) => (
              <div
                key={i}
                className="border border-white/[0.08] rounded-xl overflow-hidden bg-[#0E1014] hover:border-white/20 transition-colors"
              >
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full text-left px-5 py-4 flex items-center justify-between text-on-surface font-medium text-xs sm:text-sm hover:text-primary transition-colors cursor-pointer"
                >
                  <span className="pr-4">{faq.q}</span>
                  <span
                    className={`material-symbols-outlined text-base text-primary transition-transform duration-200 shrink-0 ${openFaq === i ? "rotate-180" : ""
                      }`}
                  >
                    expand_more
                  </span>
                </button>
                {openFaq === i && (
                  <div className="px-5 pb-4 pt-1 text-xs sm:text-sm text-text-secondary border-t border-white/[0.06] leading-relaxed">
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

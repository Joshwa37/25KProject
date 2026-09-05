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
    <div className="flex-grow flex flex-col bg-[#090909] text-on-surface antialiased py-16 px-margin-mobile md:px-margin-desktop">
      <div className="max-w-container-max mx-auto w-full">
        {/* Navigation Breadcrumb */}
        <Link
          href="/"
          className="text-xs text-gold-accent font-label-caps uppercase tracking-widest inline-flex items-center gap-1.5 mb-6 hover:underline"
        >
          <span className="material-symbols-outlined text-sm">arrow_back</span>
          Back to Home
        </Link>

        {/* Festival Header Banner */}
        <div className="relative rounded-[32px] overflow-hidden p-8 sm:p-14 lg:p-20 mb-16 bg-[#0c0c0c] border border-gold-accent/15 shadow-2xl">
          <div
            className="absolute inset-0 bg-cover bg-center opacity-25 brightness-50"
            style={{
              backgroundImage:
                "url('https://lh3.googleusercontent.com/aida-public/AB6AXuAGNHms0rNuqKFIkDbJqrSJYnCEqvAas52ZKhBQ4e5ADE2gyqaqvXC0ln-O8hD3kkpOv8tr2RPjvKEQQZ2dx4Z-2Q4QMBUs_HnqfsMn8grLvJUBY-_5VYZJF-yMoAKD5soGPUqyOVpK5q2H6UVsoWYcgK8L0p-rwHxbwwa-NB3Oe1aKAN7lq-dmq11Vzdgiiio0v8ixk4TEE8lx2TNQ3_DEbpV71T0tZvJQoivnTMbkzrsR0nAtK9khZvXXrHeVbDTvCVX8aVEFCrE')",
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/80 to-transparent" />

          <div className="relative z-10 max-w-2xl">
            <span className="text-gold-accent font-label-caps text-xs tracking-[0.4em] uppercase font-bold mb-3 block">
              Arishu Independent Film Festival
            </span>
            <h1 className="font-display-lg text-4xl sm:text-6xl md:text-7xl text-white font-extrabold tracking-tight uppercase leading-[1.05] mb-6">
              THE SHORT <span className="text-gold-accent">SPOTLIGHT</span>
            </h1>
            <p className="text-white/75 text-base sm:text-lg leading-relaxed mb-8 font-body-md">
              A curated global celebration of independent short films, designed to champion bold storytellers and connect directors with receptive audiences.
            </p>
            <div className="flex flex-wrap gap-4">
              <a
                href="#submit"
                className="px-8 py-3.5 bg-gold-accent text-black font-label-caps text-xs tracking-widest uppercase font-bold rounded-full hover:brightness-110 active:scale-95 transition-all shadow-lg"
              >
                Submit Your Film
              </a>
              <a
                href="#editions"
                className="px-8 py-3.5 border border-white/20 text-white font-label-caps text-xs tracking-widest uppercase font-bold rounded-full hover:border-gold-accent hover:text-gold-accent transition-all"
              >
                View Editions
              </a>
            </div>
          </div>
        </div>

        {/* Festival Editions Grid */}
        <div id="editions" className="mb-20">
          <div className="mb-10">
            <span className="text-gold-accent font-label-caps text-xs tracking-[0.3em] uppercase font-bold block mb-2">
              Festival Calendar
            </span>
            <h2 className="font-display-lg text-3xl sm:text-4xl text-white font-extrabold uppercase">
              Festival <span className="text-gold-accent">Editions</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-10">
            {/* Edition 1: Second Edition */}
            <div className="glass-card rounded-[24px] overflow-hidden border border-white/10 flex flex-col">
              <div className="aspect-[16/9] w-full overflow-hidden relative bg-black">
                <img
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuAGNHms0rNuqKFIkDbJqrSJYnCEqvAas52ZKhBQ4e5ADE2gyqaqvXC0ln-O8hD3kkpOv8tr2RPjvKEQQZ2dx4Z-2Q4QMBUs_HnqfsMn8grLvJUBY-_5VYZJF-yMoAKD5soGPUqyOVpK5q2H6UVsoWYcgK8L0p-rwHxbwwa-NB3Oe1aKAN7lq-dmq11Vzdgiiio0v8ixk4TEE8lx2TNQ3_DEbpV71T0tZvJQoivnTMbkzrsR0nAtK9khZvXXrHeVbDTvCVX8aVEFCrE"
                  alt="Second Edition Poster"
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-4 left-4 bg-gold-accent text-black font-label-caps text-xs font-bold px-3 py-1 rounded-full uppercase">
                  Submissions Open
                </span>
              </div>
              <div className="p-8 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-gold-accent mb-2 text-xs font-label-caps font-bold">
                    <span className="material-symbols-outlined text-sm">calendar_month</span>
                    FRI 18 SEPT • 6:30 PM BST
                  </div>
                  <h3 className="font-headline-md text-2xl text-white font-bold mb-3">
                    SHORT SPOTLIGHT – SECOND EDITION
                  </h3>
                  <p className="text-sm text-on-surface-variant/80 mb-6 leading-relaxed">
                    Hosted at Midlands Arts Centre, Birmingham. Showcasing selected international shorts with live director Q&As, audience awards, and filmmaker networking.
                  </p>
                  <div className="flex items-center gap-2 text-xs text-on-surface-variant/60 font-label-caps">
                    <span className="material-symbols-outlined text-base text-gold-accent">location_on</span>
                    MIDLANDS ARTS CENTRE (MAC), BIRMINGHAM
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t border-white/5 flex items-center justify-between">
                  <span className="text-xs text-white/70 font-semibold">Late Submissions: Aug 2026</span>
                  <a
                    href="mailto:contact@arishufilms.com?subject=Film%20Submission%20-%20Short%20Spotlight%20Second%20Edition"
                    className="bg-gold-accent text-black px-4 py-2 rounded-full font-label-caps text-xs font-bold uppercase hover:brightness-110 transition-all"
                  >
                    Submit Film
                  </a>
                </div>
              </div>
            </div>

            {/* Edition 2: First Edition */}
            <div className="glass-card rounded-[24px] overflow-hidden border border-white/10 flex flex-col">
              <div className="aspect-[16/9] w-full overflow-hidden relative bg-black">
                <img
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuBLS6uG5g4udfBrbGLvaX7IIiOzC3Iq8iprehi_ox3-Crt8tOxwUhXbJNs7HUnKffvi0oj0XZjJ5AiQNMGL-iwBtgL5Xtz2EJSVjTxsUmxPT_JHdj30bhC7l8oR3DOM8Uso2NAoIpNUc5JvEUpeTXy3-85520zfFhIgSYMgPqJrz6bmf8K0UTMlXBGgV7c-KLK5gtwuB1eIEWCxFPBReuyvFpImNs7QoO54w6cRuhEB0ITUJ9JbMCRkX3KlLNXS_Y1Lu8fe-S3g0bg"
                  alt="Inaugural Edition"
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-4 left-4 bg-white/10 text-white/80 font-label-caps text-xs font-bold px-3 py-1 rounded-full uppercase">
                  Completed
                </span>
              </div>
              <div className="p-8 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-white/50 mb-2 text-xs font-label-caps font-bold">
                    <span className="material-symbols-outlined text-sm">event_available</span>
                    TUE 11 FEB • ARCHIVE
                  </div>
                  <h3 className="font-headline-md text-2xl text-white font-bold mb-3">
                    SHORT SPOTLIGHTS – INAUGURAL EDITION
                  </h3>
                  <p className="text-sm text-on-surface-variant/80 mb-6 leading-relaxed">
                    The launching edition of Arishu Film Festival, featuring an intimate showcase of exceptional short dramas, romantic stories, and thought-provoking indie creations.
                  </p>
                  <div className="flex items-center gap-2 text-xs text-on-surface-variant/60 font-label-caps">
                    <span className="material-symbols-outlined text-base text-gold-accent">location_on</span>
                    BIRMINGHAM, UK
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t border-white/5 flex items-center justify-between">
                  <span className="text-xs text-white/50 font-semibold">Edition Archived</span>
                  <span className="text-xs font-label-caps uppercase text-gold-accent font-bold">
                    Highlights on Socials
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Submission Section */}
        <div
          id="submit"
          className="rounded-[28px] bg-[#111216] border border-gold-accent/20 p-8 sm:p-12 mb-20 relative overflow-hidden"
        >
          <div className="max-w-2xl">
            <span className="text-gold-accent font-label-caps text-xs tracking-[0.3em] uppercase font-bold block mb-2">
              Calling All Filmmakers
            </span>
            <h2 className="font-display-lg text-3xl sm:text-4xl text-white font-extrabold uppercase mb-4">
              Submit to The Short Spotlight
            </h2>
            <p className="text-on-surface-variant/80 text-sm sm:text-base leading-relaxed mb-6">
              Have a short film you want to share with the world? Send us your film details, screener link (Vimeo / YouTube unlisted), and director bio directly.
            </p>
            <div className="flex flex-wrap gap-4 items-center">
              <a
                href="mailto:contact@arishufilms.com?subject=Film%20Festival%20Submission"
                className="bg-gold-accent text-black px-8 py-3.5 rounded-full font-label-caps text-xs font-bold uppercase hover:brightness-110 transition-all shadow-lg inline-flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-base">mail</span>
                Email Submission Package
              </a>
              <a
                href="https://wa.me/447365331346"
                target="_blank"
                rel="noopener noreferrer"
                className="border border-white/20 text-white px-6 py-3.5 rounded-full font-label-caps text-xs font-bold uppercase hover:border-gold-accent hover:text-gold-accent transition-all inline-flex items-center gap-2"
              >
                WhatsApp Inquiries
              </a>
            </div>
          </div>
        </div>

        {/* FAQs */}
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-10">
            <span className="text-gold-accent font-label-caps text-xs tracking-[0.3em] uppercase font-bold block mb-2">
              Got Questions?
            </span>
            <h2 className="font-display-lg text-3xl text-white font-extrabold uppercase">
              Festival FAQs
            </h2>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, i) => (
              <div
                key={i}
                className="border border-white/10 rounded-xl overflow-hidden bg-white/[0.02]"
              >
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full text-left px-6 py-4 flex items-center justify-between text-white font-semibold text-sm hover:text-gold-accent transition-colors"
                >
                  <span>{faq.q}</span>
                  <span className="material-symbols-outlined text-lg">
                    {openFaq === i ? "expand_less" : "expand_more"}
                  </span>
                </button>
                {openFaq === i && (
                  <div className="px-6 pb-5 pt-1 text-sm text-on-surface-variant/80 border-t border-white/5 leading-relaxed">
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

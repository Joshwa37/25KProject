"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { getDaysLeft, getProgress } from "@/lib/campaign";
import { formatMoney } from "@/lib/money";
import type { Campaign } from "@/lib/types";

interface FAQItem {
  question: string;
  answer: string;
}

const disciplines = [
  {
    name: "Actor / Actress",
    icon: (
      <svg className="w-5 h-5 text-primary group-hover:scale-110 transition-transform duration-300" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.182 15.182a4.5 4.5 0 0 1-6.364 0M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9.75 9.75c0 .414-.168.75-.375.75s-.375-.336-.375-.75.168-.75.375-.75.375.336.375.75Zm-.375 0h.008v.015h-.008V9.75Zm5.625 0c0 .414-.168.75-.375.75s-.375-.336-.375-.75.168-.75.375-.75.375.336.375.75Zm-.375 0h.008v.015h-.008V9.75Z" />
      </svg>
    ),
  },
  {
    name: "Director",
    icon: (
      <svg className="w-5 h-5 text-primary group-hover:scale-110 transition-transform duration-300" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 20.25h12A2.25 2.25 0 0020.25 18V6A2.25 2.25 0 0018 3.75H6A2.25 2.25 0 003.75 6v12A2.25 2.25 0 006 20.25z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 9h16.5M7.5 3.75L9.75 9M13.5 3.75L15.75 9M7.5 9l-2.25 5M13.5 9l-2.25 5" />
      </svg>
    ),
  },
  {
    name: "Cinematographer",
    icon: (
      <svg className="w-5 h-5 text-primary group-hover:scale-110 transition-transform duration-300" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.25 7.75h10.5A1.5 1.5 0 0 1 15.25 9.25v5.5a1.5 1.5 0 0 1-1.5 1.5H3.25a1.5 1.5 0 0 1-1.5-1.5v-5.5a1.5 1.5 0 0 1 1.5-1.5z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.25 10.25l4.5-2.5v8.5l-4.5-2.5" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 16.25v2.5M6 18.75h6" />
      </svg>
    ),
  },
  {
    name: "Screenwriter",
    icon: (
      <svg className="w-5 h-5 text-primary group-hover:scale-110 transition-transform duration-300" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487zm0 0L19.5 7.125" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12" />
      </svg>
    ),
  },
  {
    name: "Producer",
    icon: (
      <svg className="w-5 h-5 text-primary group-hover:scale-110 transition-transform duration-300" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="9.75" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="12" cy="12" r="3.75" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="12" cy="7.5" r="1" fill="currentColor" />
        <circle cx="12" cy="16.5" r="1" fill="currentColor" />
        <circle cx="7.5" cy="12" r="1" fill="currentColor" />
        <circle cx="16.5" cy="12" r="1" fill="currentColor" />
      </svg>
    ),
  },
  {
    name: "Film Editor",
    icon: (
      <svg className="w-5 h-5 text-primary group-hover:scale-110 transition-transform duration-300" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <circle cx="6" cy="6" r="3" />
        <circle cx="6" cy="18" r="3" />
        <path d="M20 4L8.5 11M8.5 13L20 20M8.12 12h7.88" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    name: "Sound Designer",
    icon: (
      <svg className="w-5 h-5 text-primary group-hover:scale-110 transition-transform duration-300" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 12h2M7 8v8M11 5v14M15 9v6M19 12h2" />
      </svg>
    ),
  },
  {
    name: "VFX Supervisor",
    icon: (
      <svg className="w-5 h-5 text-primary group-hover:scale-110 transition-transform duration-300" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 21l5.096-.813a10.05 10.05 0 005.096-2.548l3.185-3.185a1.5 1.5 0 00-2.122-2.122l-3.185 3.185a10.05 10.05 0 00-2.548 5.096zM15 3h6m-3-3v6M4 8h3" />
      </svg>
    ),
  }
];

export default function HomePage() {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [featuredCampaigns, setFeaturedCampaigns] = useState<Campaign[]>([]);
  const [campaignsLoading, setCampaignsLoading] = useState(true);

  // Compute live days remaining from deadline (or created_at + days_left)

  useEffect(() => {
    const fetchFeatured = async () => {
      try {
        const { data } = await supabase
          .from("campaigns")
          .select("*")
          .order("created_at", { ascending: false });

        // Filter out closed or expired campaigns
        const activeOnly = (data || []).filter((c) => c.status !== "Closed" && getDaysLeft(c) > 0);
        setFeaturedCampaigns(activeOnly.slice(0, 3));
      } catch {
        setFeaturedCampaigns([]);
      } finally {
        setCampaignsLoading(false);
      }
    };
    fetchFeatured();
  }, []);




  const toggleFaq = (index: number) => {
    setOpenFaqIndex(openFaqIndex === index ? null : index);
  };

  // These answers must describe what the platform actually does. The previous
  // set promised an "Invest" button, reward tiers, film-roll credits, fiscal
  // sponsorship and — most seriously — that funds are "held in escrow and only
  // charged once the project reaches its minimum funding goal". None of that is
  // implemented: contributions are charged immediately through Stripe Checkout,
  // there is no all-or-nothing funding and there are no reward tiers. Describing
  // contributions as investments also contradicts the Terms, which state plainly
  // that a contribution is not an investment and carries no return.
  const faqs: FAQItem[] = [
    {
      question: "How do I contribute to a campaign?",
      answer:
        "Open any live campaign and choose Back This Film. Enter the amount you would like to contribute along with your details, and you will be taken to our payment provider's secure checkout to pay by card.",
    },
    {
      question: "Am I investing in the film?",
      answer:
        "No. A contribution supports the project — it is not an investment. It gives you no ownership, equity, shares, share of profits, interest or guaranteed return of any kind. Please read the Terms & Conditions before contributing.",
    },
    {
      question: "When is my card charged?",
      answer:
        "Immediately, when you complete checkout. Contributions are not held back until a campaign reaches its target, so a campaign can end under its goal and your contribution still stands. Only contributions confirmed by our payment provider count towards a campaign total.",
    },
    {
      question: "Can I contribute anonymously?",
      answer:
        "Yes. Tick the anonymous option at checkout and your name will not be shown publicly alongside your contribution. Your email address and location are never shown publicly either way. You can also leave a message of support for the creator.",
    },
    {
      question: "How will my contribution be used?",
      answer:
        "Campaigns may only raise funds for legitimate filmmaking costs — development, pre-production, production, cast and crew, equipment, post-production, festivals and distribution for that film. Every campaign is reviewed before it can accept money, and creators are responsible for using funds as described.",
    },
    {
      question: "Can I get a refund?",
      answer:
        "Get in touch with your receipt reference and we will look into it. Refunds and disputes may also be assessed by the payment provider. Bear in mind that films can be delayed or left unfinished, so please only contribute what you are comfortable contributing.",
    },
  ];

  return (
    <div className="w-full text-on-surface antialiased flex flex-col items-center">
      {/* 1. Hero Section (Full-width cinematic background without card container) */}
      <section className="w-full relative overflow-hidden py-24 md:py-36 flex flex-col items-center justify-center text-center">
        <div className="absolute inset-0 w-full h-full">
          <img
            className="object-cover object-center w-full h-full opacity-60"
            alt="A cinematic wide-angle shot of a film set"
            src="/hero-bg.png"
          />
          {/* Subtle gradient to fade into background at top and bottom */}
          <div className="absolute inset-0 bg-gradient-to-b from-background via-black/40 to-background"></div>
        </div>
        
        <div className="relative z-10 max-w-4xl px-margin-mobile md:px-margin-desktop flex flex-col items-center gap-6">
          <div className="text-primary font-label-caps text-label-caps tracking-widest bg-primary/10 border border-primary/20 px-4 py-1.5 rounded-full mb-2">
            ⭐ HELP CINEMA THRIVE
          </div>
          
          <h1 className="font-display-lg-mobile text-[40px] leading-[48px] md:text-[72px] md:leading-[80px] text-white font-extrabold tracking-wider text-center flex flex-col uppercase">
            <span>FIND TALENT.</span>
            <span className="text-primary text-glow">FUND PROJECTS.</span>
            <span>CREATE CINEMA.</span>
          </h1>

          <p className="font-body-lg text-body-lg text-on-surface-variant max-w-2xl mx-auto leading-relaxed mt-2">
            A global platform where filmmakers, actors, and creators connect, collaborate, and bring powerful stories to life through talent discovery and crowdfunding.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link
              href="/talent"
              className="bg-primary text-[#0F1115] hover:bg-surface-tint active:scale-95 transition-all font-button-text text-button-text px-8 py-4 rounded-lg shadow-lg inline-flex items-center gap-2 font-bold"
            >
              <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
              Discover Talent
            </Link>
            <Link
              href="/login"
              className="bg-transparent border border-outline text-on-surface hover:border-primary hover:text-primary active:scale-95 transition-all font-button-text text-button-text px-8 py-4 rounded-lg inline-flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>play_arrow</span>
              Start a Project
            </Link>
          </div>
        </div>

        {/* Infinite Scrolling Discipline Slideshow */}
        <div className="w-full relative z-10 mt-16 md:mt-24 overflow-hidden py-4 border-y border-white/5 bg-black/10">
          <style dangerouslySetInnerHTML={{__html: `
            @keyframes marquee {
              0% { transform: translateX(0%); }
              100% { transform: translateX(-50%); }
            }
            .animate-marquee {
              display: flex;
              width: max-content;
              animation: marquee 35s linear infinite;
            }
            .animate-marquee:hover {
              animation-play-state: paused;
            }
          `}} />
          
          <div className="text-center mb-6">
            <span className="font-label-caps text-label-caps text-on-surface-variant opacity-60 tracking-widest text-[10px] md:text-xs">
              EXPLORE CREATIVE DISCIPLINES
            </span>
          </div>

          <div className="relative w-full overflow-hidden">
            {/* Gradient masks to fade out the edges for a premium cinematic transition */}
            <div className="absolute left-0 top-0 bottom-0 w-16 md:w-32 bg-gradient-to-r from-background to-transparent z-10 pointer-events-none"></div>
            <div className="absolute right-0 top-0 bottom-0 w-16 md:w-32 bg-gradient-to-l from-background to-transparent z-10 pointer-events-none"></div>
            
            <div className="animate-marquee flex items-center">
              {/* Loop 1 */}
              {disciplines.map((item, idx) => (
                <Link
                  key={`marq-1-${idx}`}
                  href={`/talent`}
                  className="glass-panel group flex items-center gap-4 py-3.5 px-6 rounded-xl border border-white/5 hover:border-primary/30 hover:bg-white/5 active:scale-95 transition-all shrink-0 mx-3 min-w-[220px] cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary group-hover:bg-primary/20 transition-all duration-300">
                    {item.icon}
                  </div>
                  <div className="text-left">
                    <div className="font-headline-sm text-sm text-on-surface font-semibold group-hover:text-primary transition-colors">
                      {item.name}
                    </div>
                    <div className="text-[9px] text-on-surface-variant font-label-caps tracking-wider opacity-60 mt-0.5">
                      EXPLORE TALENT
                    </div>
                  </div>
                </Link>
              ))}
              
              {/* Loop 2 */}
              {disciplines.map((item, idx) => (
                <Link
                  key={`marq-2-${idx}`}
                  href={`/talent`}
                  className="glass-panel group flex items-center gap-4 py-3.5 px-6 rounded-xl border border-white/5 hover:border-primary/30 hover:bg-white/5 active:scale-95 transition-all shrink-0 mx-3 min-w-[220px] cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary group-hover:bg-primary/20 transition-all duration-300">
                    {item.icon}
                  </div>
                  <div className="text-left">
                    <div className="font-headline-sm text-sm text-on-surface font-semibold group-hover:text-primary transition-colors">
                      {item.name}
                    </div>
                    <div className="text-[9px] text-on-surface-variant font-label-caps tracking-wider opacity-60 mt-0.5">
                      EXPLORE TALENT
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. How It Works Section */}
      <section className="w-full bg-surface-container-lowest/50 py-20 px-margin-mobile md:px-margin-desktop border-y border-white/5">
        <div className="max-w-container-max mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 mb-4 rounded-full border border-primary/20 bg-primary/5 text-primary font-label-caps text-xs tracking-widest uppercase">
              <span className="material-symbols-outlined text-[14px]">movie</span>
              How It Works
            </div>
            <h2 className="font-display-lg-mobile md:font-display-lg text-3xl md:text-5xl text-on-surface font-extrabold tracking-tight uppercase">
              LAUNCH, <span className="text-primary">FUND</span> & GROW
            </h2>
            <p className="font-body-md text-body-md text-on-surface-variant/80 mt-4 max-w-2xl mx-auto leading-relaxed">
              From vision to reality — we help creators launch their projects, reach the right audience and raise the support they deserve.
            </p>
          </div>

          <div className="relative">
            {/* Dotted lines with center gold dots (desktop only) */}
            <div className="hidden md:block absolute top-[64px] left-[16.666%] right-[16.666%] h-[1px] border-t-2 border-dashed border-primary/20 z-0">
              <div className="absolute top-1/2 left-[25%] -translate-x-1/2 -translate-y-1/2 w-2 h-2 rotate-45 bg-primary shadow-[0_0_8px_rgba(242,202,80,0.5)]"></div>
              <div className="absolute top-1/2 left-[75%] -translate-x-1/2 -translate-y-1/2 w-2 h-2 rotate-45 bg-primary shadow-[0_0_8px_rgba(242,202,80,0.5)]"></div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative z-10">
              {/* Step 1 */}
              <div className="glass-panel rounded-2xl p-8 border border-white/5 hover:border-primary/20 hover:shadow-[0_4px_24px_rgba(242,202,80,0.05)] transition-all duration-300 flex flex-col items-center text-center gap-4 relative overflow-hidden group">
                <span className="absolute top-6 left-8 font-bold text-primary opacity-60 text-lg">01</span>
                <div className="w-16 h-16 rounded-full border border-primary/40 flex items-center justify-center bg-primary/5 text-primary mb-2 flex-shrink-0 group-hover:scale-105 transition-transform duration-300">
                  <span className="material-symbols-outlined text-3xl">rocket_launch</span>
                </div>
                <h3 className="font-headline-sm text-base md:text-lg text-on-surface font-bold tracking-wider uppercase">LAUNCH PROJECT</h3>
                <p className="font-body-md text-body-md text-on-surface-variant/80 text-sm leading-relaxed max-w-[240px] flex-grow">
                  Create your film project and share your story with the world.
                </p>
                <Link href="/how-it-works" className="font-button-text text-button-text text-primary hover:text-white transition-colors flex items-center gap-1 mt-2">
                  Learn More <span className="material-symbols-outlined text-sm">arrow_forward</span>
                </Link>
              </div>

              {/* Step 2 */}
              <div className="glass-panel rounded-2xl p-8 border border-white/5 hover:border-primary/20 hover:shadow-[0_4px_24px_rgba(242,202,80,0.05)] transition-all duration-300 flex flex-col items-center text-center gap-4 relative overflow-hidden group">
                <span className="absolute top-6 left-8 font-bold text-primary opacity-60 text-lg">02</span>
                <div className="w-16 h-16 rounded-full border border-primary/40 flex items-center justify-center bg-primary/5 text-primary mb-2 flex-shrink-0 group-hover:scale-105 transition-transform duration-300">
                  <span className="material-symbols-outlined text-3xl">campaign</span>
                </div>
                <h3 className="font-headline-sm text-base md:text-lg text-on-surface font-bold tracking-wider uppercase">PROMOTE CAMPAIGN</h3>
                <p className="font-body-md text-body-md text-on-surface-variant/80 text-sm leading-relaxed max-w-[240px] flex-grow">
                  Get discovered, build momentum and reach the right audience.
                </p>
                <Link href="/how-it-works" className="font-button-text text-button-text text-primary hover:text-white transition-colors flex items-center gap-1 mt-2">
                  Learn More <span className="material-symbols-outlined text-sm">arrow_forward</span>
                </Link>
              </div>

              {/* Step 3 */}
              <div className="glass-panel rounded-2xl p-8 border border-white/5 hover:border-primary/20 hover:shadow-[0_4px_24px_rgba(242,202,80,0.05)] transition-all duration-300 flex flex-col items-center text-center gap-4 relative overflow-hidden group">
                <span className="absolute top-6 left-8 font-bold text-primary opacity-60 text-lg">03</span>
                <div className="w-16 h-16 rounded-full border border-primary/40 flex items-center justify-center bg-primary/5 text-primary mb-2 flex-shrink-0 group-hover:scale-105 transition-transform duration-300">
                  <span className="material-symbols-outlined text-3xl">movie</span>
                </div>
                <h3 className="font-headline-sm text-base md:text-lg text-on-surface font-bold tracking-wider uppercase">FUND PRODUCTION</h3>
                <p className="font-body-md text-body-md text-on-surface-variant/80 text-sm leading-relaxed max-w-[240px] flex-grow">
                  Receive support from fans, backers and film lovers worldwide.
                </p>
                <Link href="/how-it-works" className="font-button-text text-button-text text-primary hover:text-white transition-colors flex items-center gap-1 mt-2">
                  Learn More <span className="material-symbols-outlined text-sm">arrow_forward</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Featured Campaigns Section */}
      <section className="w-full py-20 px-margin-mobile md:px-margin-desktop">
        <div className="max-w-container-max mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 mb-4 rounded-full border border-primary/20 bg-primary/5 text-primary font-label-caps text-xs tracking-widest uppercase">
              <span className="material-symbols-outlined text-[14px]">star</span>
              Featured Campaigns
            </div>
            <h2 className="font-display-lg-mobile md:font-display-lg text-3xl md:text-5xl text-on-surface font-extrabold tracking-tight uppercase">
              PROJECTS SEEKING <span className="text-primary">SUPPORT</span>
            </h2>
            <p className="font-body-md text-body-md text-on-surface-variant/80 mt-4 max-w-2xl mx-auto leading-relaxed">
              Explore creative projects from talented filmmakers and help bring their stories to life.
            </p>
          </div>

          {/* Loading */}
          {campaignsLoading && (
            <div className="flex justify-center py-16">
              <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary"></div>
            </div>
          )}

          {/* Empty state */}
          {!campaignsLoading && featuredCampaigns.length === 0 && (
            <div className="text-center py-24 bg-surface-container/10 rounded-2xl border border-white/5">
              <span className="material-symbols-outlined text-5xl text-on-surface-variant mb-4 block">movie_creation</span>
              <h3 className="font-headline-sm text-on-surface mb-2">No Campaigns Yet</h3>
              <p className="text-sm text-on-surface-variant max-w-sm mx-auto mb-8">
                Be the first to launch a film campaign and get backed by supporters who believe in your story.
              </p>
              <Link href="/login" className="bg-primary text-[#0F1115] font-button-text text-button-text px-6 py-3 rounded hover:bg-surface-tint transition-all inline-flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]">add</span>
                Launch Your Campaign
              </Link>
            </div>
          )}

          {/* Real campaign cards */}
          {!campaignsLoading && featuredCampaigns.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {featuredCampaigns.map((camp) => {
                const progress = getProgress(camp.raised_amount, camp.goal_amount);
                return (
                  <div key={camp.id} className="glass-panel rounded-2xl overflow-hidden border border-white/5 flex flex-col hover:border-primary/15 transition-all duration-300 group">
                    <div className="h-56 relative overflow-hidden">
                      {camp.cover_image_url ? (
                        <img
                          className="w-full h-full object-cover opacity-80 group-hover:opacity-100 group-hover:scale-102 transition-all duration-500"
                          alt={camp.title}
                          src={camp.cover_image_url}
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-primary/10 to-surface-container flex items-center justify-center">
                          <span className="material-symbols-outlined text-4xl text-on-surface-variant/20">movie</span>
                        </div>
                      )}
                      {camp.status && (
                        <div className="absolute top-4 left-4 border border-primary/40 bg-background/80 text-primary px-3 py-1 rounded-full font-label-caps text-[10px] font-bold">
                          {camp.status}
                        </div>
                      )}
                      <div className="absolute top-4 right-4 bg-black/50 backdrop-blur-md text-primary w-8 h-8 rounded-full flex items-center justify-center border border-white/10 hover:text-white cursor-pointer transition-colors z-20">
                        <span className="material-symbols-outlined text-[18px]">bookmark</span>
                      </div>
                    </div>
                    <Link href={`/campaigns/${camp.id}`} className="p-6 flex-1 flex flex-col justify-between">
                      <div>
                        <h3 className="font-headline-sm text-headline-sm text-on-surface mb-1 uppercase font-bold group-hover:text-primary transition-colors">{camp.title}</h3>
                        {camp.description && (
                          <span className="font-body-md text-xs text-on-surface-variant/80 line-clamp-2">{camp.description}</span>
                        )}
                      </div>
                      <div className="mt-6">
                        <div className="flex justify-between font-label-caps text-label-caps text-on-surface-variant text-[11px] mb-2 font-bold uppercase">
                          <span>{formatMoney(camp.raised_amount)} RAISED</span>
                          <span className="text-primary">{progress}% FUNDED</span>
                        </div>
                        <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden mb-6 border border-white/5">
                          <div className="h-full bg-gradient-to-r from-secondary to-primary" style={{ width: `${progress}%` }}></div>
                        </div>
                        <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-4 text-center">
                          <div className="flex flex-col items-center gap-1 pr-1 border-r border-white/10">
                            <span className="material-symbols-outlined text-primary text-[18px]">schedule</span>
                            <span className="font-bold text-on-surface text-xs mt-0.5">{getDaysLeft(camp)}</span>

                            <span className="font-label-caps text-[9px] text-on-surface-variant/80 tracking-wider">DAYS LEFT</span>
                          </div>
                          <div className="flex flex-col items-center gap-1 px-1 border-r border-white/10">
                            <span className="material-symbols-outlined text-primary text-[18px]">group</span>
                            <span className="font-bold text-on-surface text-xs mt-0.5">{camp.backers_count ?? 0}</span>
                            <span className="font-label-caps text-[9px] text-on-surface-variant/80 tracking-wider">BACKERS</span>
                          </div>
                          <div className="flex flex-col items-center gap-1 pl-1">
                            <span className="material-symbols-outlined text-primary text-[18px]">track_changes</span>
                            <span className="font-bold text-on-surface text-xs mt-0.5">{formatMoney(camp.goal_amount)}</span>
                            <span className="font-label-caps text-[9px] text-on-surface-variant/80 tracking-wider">GOAL</span>
                          </div>
                        </div>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          )}

          {/* View All */}
          <div className="flex justify-center mt-16">
            <Link
              href="/campaigns"
              className="px-8 py-3.5 border border-primary/40 hover:border-primary text-primary hover:bg-primary/5 transition-all duration-300 font-button-text text-button-text font-bold rounded-lg flex items-center gap-2"
            >
              VIEW ALL CAMPAIGNS
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </Link>
          </div>
        </div>
      </section>




      {/* 5. Frequently Asked Questions */}
      <section className="w-full py-20 px-margin-mobile md:px-margin-desktop max-w-4xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="font-headline-md text-headline-md text-on-surface">
            Frequently Asked <span className="text-primary">Questions.</span>
          </h2>
        </div>

        <div className="flex flex-col border-t border-white/10">
          {faqs.map((faq, i) => {
            const isOpen = openFaqIndex === i;
            return (
              <div key={i} className="border-b border-white/10 w-full py-4 transition-all duration-300">
                <button
                  onClick={() => toggleFaq(i)}
                  className="w-full flex justify-between items-center text-left py-2 font-headline-sm text-base md:text-lg text-on-surface hover:text-primary transition-colors focus:outline-none"
                >
                  <span>{faq.question}</span>
                  <span className="material-symbols-outlined text-primary text-xl ml-4 font-light">
                    {isOpen ? "remove" : "add"}
                  </span>
                </button>
                <div
                  className={`overflow-hidden transition-all duration-300 ease-in-out ${
                    isOpen ? "max-h-40 mt-3 opacity-100" : "max-h-0 opacity-0"
                  }`}
                >
                  <p className="font-body-md text-body-md text-on-surface-variant text-sm md:text-base leading-relaxed pl-1 pb-2">
                    {faq.answer}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

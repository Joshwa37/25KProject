"use client";

import Link from "next/link";
import { useState } from "react";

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

  const toggleFaq = (index: number) => {
    setOpenFaqIndex(openFaqIndex === index ? null : index);
  };

  const faqs: FAQItem[] = [
    {
      question: "How Can I Make Donation?",
      answer: "You can make a pledge by clicking 'Invest' on any active campaign page, selecting your desired rewards tier, and entering your payment details through our secure checkout wizard.",
    },
    {
      question: "Is My Donation Tax-Deductible?",
      answer: "Depending on the project's legal structure, some campaigns offer tax-deductible donations if partnered with a non-profit fiscal sponsor. Please check each campaign's detailed description for details.",
    },
    {
      question: "Can I Donate In Honor Or Memory Of Someone?",
      answer: "Yes, during the checkout process you can specify if the pledge is made on behalf of someone else, and we will attribute the reward credits and film roll credits accordingly.",
    },
    {
      question: "How Will My Donation Be Used?",
      answer: "Funds are held in escrow and only charged to your account once the project successfully reaches its minimum funding goal. Creators must provide regular production updates and use the funds specifically for film production expenses.",
    },
    {
      question: "Can I Set Up A Recurring Donation?",
      answer: "Currently, Arishu Creators Hub supports project-based one-off pledges and milestone-based backing for high-tier investments, rather than recurring monthly donations.",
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

      {/* 2. Features Section (Launch, Fast As Flash) */}
      <section className="w-full bg-surface-container-lowest py-20 px-margin-mobile md:px-margin-desktop border-y border-white/5">
        <div className="max-w-container-max mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="font-headline-md text-headline-md text-on-surface">
              Launch, Fast As <span className="text-primary">Flash</span>
            </h2>
            <p className="font-body-md text-body-md text-on-surface-variant mt-3">
              Produce at the speed of thought! Elevate your project in just a minute with our lightning-fast talent &amp; funding platform.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Feature 1 */}
            <div className="glass-panel rounded-2xl p-8 border border-white/5 hover:border-primary/20 hover:shadow-[0_4px_24px_rgba(242,202,80,0.05)] transition-all duration-300 flex flex-col items-start gap-4">
              <div className="w-12 h-12 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>flash_on</span>
              </div>
              <h3 className="font-headline-sm text-headline-sm text-on-surface">Ignite Impact</h3>
              <p className="font-body-md text-body-md text-on-surface-variant text-sm leading-relaxed">
                Spark interest by sharing your vision and the positive impact it brings. Clearly explain how contributions will make a meaningful difference.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="glass-panel rounded-2xl p-8 border border-white/5 hover:border-primary/20 hover:shadow-[0_4px_24px_rgba(242,202,80,0.05)] transition-all duration-300 flex flex-col items-start gap-4">
              <div className="w-12 h-12 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>campaign</span>
              </div>
              <h3 className="font-headline-sm text-headline-sm text-on-surface">Spread The Word</h3>
              <p className="font-body-md text-body-md text-on-surface-variant text-sm leading-relaxed">
                Leverage the speed of social media and online networks. Share your fundraising campaign swiftly across various film platforms.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="glass-panel rounded-2xl p-8 border border-white/5 hover:border-primary/20 hover:shadow-[0_4px_24px_rgba(242,202,80,0.05)] transition-all duration-300 flex flex-col items-start gap-4">
              <div className="w-12 h-12 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>public</span>
              </div>
              <h3 className="font-headline-sm text-headline-sm text-on-surface">Connect Globally</h3>
              <p className="font-body-md text-body-md text-on-surface-variant text-sm leading-relaxed">
                Build a strong social network around your project. Encourage supporters to share the campaign within their local cinema communities.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Urgent Campaigns Section */}
      <section className="w-full py-20 px-margin-mobile md:px-margin-desktop">
        <div className="max-w-container-max mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="font-headline-md text-headline-md text-on-surface">
              Urgent <span className="text-primary">Campaigns!</span>
            </h2>
            <p className="font-body-md text-body-md text-on-surface-variant mt-3">
              Time is of the essence! Join our mission NOW to make an immediate impact. Every second counts!
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Campaign 1 */}
            <div className="glass-panel rounded-2xl overflow-hidden border border-white/5 flex flex-col hover:border-primary/10 transition-all duration-300 group">
              <div className="h-56 relative overflow-hidden">
                <img
                  className="w-full h-full object-cover opacity-80 group-hover:opacity-100 group-hover:scale-102 transition-all duration-500"
                  alt="Dystopian landscape"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuCxvFGgcKBe3FMz7IKDKhfvc5fAoHSQVY_gQZOGuftAVXxdH60_OTDNpxW9ukD4vgK9smymKcEB37QIh8kePkVOvftJMllAkAg74i1TPKRSpzwB0wJGj0tMrA0S4yOK-4OKzRUqs2lsMICeopPDmfOMI-hOPjEwWcfVMqqnniYIt4twHE33mn0t96ZgEueVcHmXhbSLYEOd1ujJ6-GtxZ9eJWsx1ogSnZChB8aSBSpz3wnOA6fPBJLWX0geuoBuqoidE-MUfoQ7Juzh"
                />
                <div className="absolute top-4 left-4 bg-primary text-[#0F1115] px-3 py-1 rounded font-label-caps text-[10px] font-bold">
                  Pre-Production
                </div>
              </div>
              <div className="p-6 flex-1 flex flex-col">
                <h3 className="font-headline-sm text-headline-sm text-on-surface mb-2">The Monolith Project</h3>
                <p className="font-body-md text-body-md text-on-surface-variant text-sm mb-6 line-clamp-2 leading-relaxed">
                  A grounded sci-fi thriller exploring consciousness in a collapsing society.
                </p>
                <div className="mt-auto">
                  <div className="flex justify-between font-label-caps text-label-caps text-on-surface-variant text-[11px] mb-2">
                    <span>$0 Raised</span>
                    <span className="text-primary">7 days left</span>
                  </div>
                  <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden mb-6 border border-white/5">
                    <div className="h-full bg-gradient-to-r from-secondary to-primary w-[0%]"></div>
                  </div>
                  <Link
                    href="/campaigns/1"
                    className="w-full bg-transparent border border-primary/20 text-primary hover:bg-primary hover:text-[#0F1115] transition-all duration-300 font-button-text text-button-text py-3 rounded-lg flex items-center justify-center gap-1"
                  >
                    Invest
                    <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Campaign 2 */}
            <div className="glass-panel rounded-2xl overflow-hidden border border-white/5 flex flex-col hover:border-primary/10 transition-all duration-300 group">
              <div className="h-56 relative overflow-hidden">
                <img
                  className="w-full h-full object-cover opacity-80 group-hover:opacity-100 group-hover:scale-102 transition-all duration-500"
                  alt="Diner scene still"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuCQWco89B_zfQApiBnYMggFQrIMQwSsotG4yiLoc17x-mQzpUma0F6Z3V3zhQZkzEiEpzqfEx3FVYFabq51nzstZ2ffbPxtCVBH4KULGgkpV6MqfSl-MB4cLMH-sf4poO99Xhv_WFkDiTF_orXReF9ZEkfS9qQVCv-sL0hypbBZByVTTAfreXqef4kkbpOHgFp-pyUDYeUyt1lLQRjEwopwzsSiAXAYTKTqZw6GEj3z5H_y3dAY_51VCduGEKtAaDiW0tCYBInxX_PJ"
                />
                <div className="absolute top-4 left-4 bg-primary text-[#0F1115] px-3 py-1 rounded font-label-caps text-[10px] font-bold">
                  Funding Met
                </div>
              </div>
              <div className="p-6 flex-1 flex flex-col">
                <h3 className="font-headline-sm text-headline-sm text-on-surface mb-2">Midnight Diner</h3>
                <p className="font-body-md text-body-md text-on-surface-variant text-sm mb-6 line-clamp-2 leading-relaxed">
                  An intimate anthology of stories unfolding over a single night in a small-town diner.
                </p>
                <div className="mt-auto">
                  <div className="flex justify-between font-label-caps text-label-caps text-on-surface-variant text-[11px] mb-2">
                    <span>$0 Raised</span>
                    <span className="text-primary">19 days left</span>
                  </div>
                  <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden mb-6 border border-white/5">
                    <div className="h-full bg-gradient-to-r from-secondary to-primary w-[0%]"></div>
                  </div>
                  <button
                    className="w-full bg-white/5 text-on-surface-variant/40 cursor-not-allowed font-button-text text-button-text py-3 rounded-lg flex items-center justify-center gap-1 border border-white/5"
                    disabled
                  >
                    Closed
                    <span className="material-symbols-outlined text-[16px]">lock</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Campaign 3 */}
            <div className="glass-panel rounded-2xl overflow-hidden border border-white/5 flex flex-col hover:border-primary/10 transition-all duration-300 group">
              <div className="h-56 relative overflow-hidden">
                <img
                  className="w-full h-full object-cover opacity-80 group-hover:opacity-100 group-hover:scale-102 transition-all duration-500"
                  alt="Action racing still"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuCIPdvlYxe-8SHy4NiaNj-TIwplH_AWg0ILKcmXWripIO1_mzsaFIgoFqrX_y8lA7jDr9rRCBXLAiffjd_8UU2UuCqolXU3lEYgzB0kb1Lw4h7kAykP8KiEF1THf548UYuB_X0o1UF10EsKd3nK3koO8kS7w9gVSFQdQdX25DVKSQLtWJmdtiAlnzOUegjwsvQbDB1Yd6J0u5bj-LimMJBzq76josMvfm0JmKY5LVyWEqIQQJLkI-lhoabZiIy__BetC8FI_13PRPzo"
                />
                <div className="absolute top-4 left-4 bg-primary text-[#0F1115] px-3 py-1 rounded font-label-caps text-[10px] font-bold">
                  Development
                </div>
              </div>
              <div className="p-6 flex-1 flex flex-col">
                <h3 className="font-headline-sm text-headline-sm text-on-surface mb-2">Apex Drift</h3>
                <p className="font-body-md text-body-md text-on-surface-variant text-sm mb-6 line-clamp-2 leading-relaxed">
                  A high-stakes street racing drama set in the neon-drenched underbelly of Neo-Tokyo.
                </p>
                <div className="mt-auto">
                  <div className="flex justify-between font-label-caps text-label-caps text-on-surface-variant text-[11px] mb-2">
                    <span>$0 Raised</span>
                    <span className="text-primary">23 days left</span>
                  </div>
                  <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden mb-6 border border-white/5">
                    <div className="h-full bg-gradient-to-r from-secondary to-primary w-[0%]"></div>
                  </div>
                  <Link
                    href="/campaigns/3"
                    className="w-full bg-transparent border border-primary/20 text-primary hover:bg-primary hover:text-[#0F1115] transition-all duration-300 font-button-text text-button-text py-3 rounded-lg flex items-center justify-center gap-1"
                  >
                    Invest
                    <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                  </Link>
                </div>
              </div>
            </div>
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

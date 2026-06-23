"use client";

import Link from "next/link";
import { useState } from "react";

interface FAQItem {
  question: string;
  answer: string;
}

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
      {/* 1. Hero Section (Card layout matching reference mockup) */}
      <section className="w-full max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop pt-28 pb-16">
        <div className="relative w-full rounded-3xl overflow-hidden border border-primary/20 shadow-2xl flex flex-col items-center justify-center text-center p-8 md:p-16 min-h-[720px]">
          <div className="absolute inset-0 w-full h-full">
            <img
              className="object-cover object-top w-full h-full opacity-40"
              alt="A cinematic wide-angle shot of a film set"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuDi0cpCCJ3bRYcPBq_XPnqWu6J9Gz2rKokz3OK_fZqvAVXOj-aqkCpzqWQpH_wAau__Wz1TqCEM6JOjF3aBaLRKT9nmYaNGdMQvD96x3Fx-w79HDzC37CTV9EMEcBlWE89oYmrCUB_I5IluXtbbqSrzxvnayqWb8Qv7J_NcvxFDV7WqeFYM-GoGQ0GnCVx6_oreiOpF7uEXakpTLmU0aSTMryeKIUrssdqmZTDDqz4y1-x9vfYbUF16kQzTSI1IZo1ImXgv3NsWTqe8"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/70 to-black"></div>
          </div>
          
          <div className="relative z-10 max-w-4xl flex flex-col items-center gap-6">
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
                Discover Talent
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </Link>
              <Link
                href="/login"
                className="bg-transparent border border-outline text-on-surface hover:border-primary hover:text-primary active:scale-95 transition-all font-button-text text-button-text px-8 py-4 rounded-lg inline-flex items-center gap-2"
              >
                Start a Project
                <span className="material-symbols-outlined text-[18px]">add_circle</span>
              </Link>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 w-full max-w-4xl border-t border-white/10 pt-10 mt-12">
              <div className="flex flex-col items-center gap-2">
                <div className="flex items-center gap-2 text-primary">
                  <span className="material-symbols-outlined text-2xl md:text-3xl">groups</span>
                  <span className="text-2xl md:text-3xl font-bold font-headline-md text-white">1,200+</span>
                </div>
                <span className="font-label-caps text-[10px] md:text-label-caps text-on-surface-variant uppercase tracking-wider">Creators</span>
              </div>
              
              <div className="flex flex-col items-center gap-2">
                <div className="flex items-center gap-2 text-primary">
                  <span className="material-symbols-outlined text-2xl md:text-3xl">movie</span>
                  <span className="text-2xl md:text-3xl font-bold font-headline-md text-white">850+</span>
                </div>
                <span className="font-label-caps text-[10px] md:text-label-caps text-on-surface-variant uppercase tracking-wider">Projects</span>
              </div>

              <div className="flex flex-col items-center gap-2">
                <div className="flex items-center gap-2 text-primary">
                  <span className="material-symbols-outlined text-2xl md:text-3xl">currency_rupee</span>
                  <span className="text-2xl md:text-3xl font-bold font-headline-md text-white">₹25M+</span>
                </div>
                <span className="font-label-caps text-[10px] md:text-label-caps text-on-surface-variant uppercase tracking-wider">Funds Raised</span>
              </div>

              <div className="flex flex-col items-center gap-2">
                <div className="flex items-center gap-2 text-primary">
                  <span className="material-symbols-outlined text-2xl md:text-3xl">public</span>
                  <span className="text-2xl md:text-3xl font-bold font-headline-md text-white">20+</span>
                </div>
                <span className="font-label-caps text-[10px] md:text-label-caps text-on-surface-variant uppercase tracking-wider">Countries</span>
              </div>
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

      {/* 4. Community/Counter Section */}
      <section className="w-full py-24 bg-surface-container-lowest border-y border-white/5 relative overflow-hidden flex flex-col items-center">
        {/* Grayscale/Gold Background Glows */}
        <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-96 h-96 bg-primary/5 rounded-full blur-[100px] pointer-events-none"></div>
        <div className="absolute top-1/2 right-1/4 -translate-y-1/2 w-96 h-96 bg-secondary/5 rounded-full blur-[100px] pointer-events-none"></div>

        {/* Outer Circular Floating Avatars (Representing Community) */}
        <div className="hidden lg:block absolute left-24 top-16 w-14 h-14 rounded-full border border-primary/20 overflow-hidden opacity-50 grayscale hover:grayscale-0 hover:opacity-100 hover:border-primary transition-all duration-300">
          <img alt="User 1" src="https://lh3.googleusercontent.com/aida-public/AB6AXuBRPss3ZVgt9ZRQPZwSpt0bj1_NruzaFzQYaaOosQWO04QNvCMrkapm1i_1C7g5WDeauX7s9JI6AwT3USyPZ6hmNoCaNFwWY2shwMpr6DLj8Z2rCg4n4YQSHudC0q78YfFJHD6aOzg76kUxcfmsqIZqREGI3nyfocWoL427OH4-1KD_gSYXagGScrN_2BL50pgd2oteOMe9EG4nhj7bu7NH2dYzTsp_Jjfxwllxol5mlpLwB7umiYMSuh9maUoGJI_B130MEJtWhqC1" />
        </div>
        <div className="hidden lg:block absolute left-36 bottom-20 w-16 h-16 rounded-full border border-primary/20 overflow-hidden opacity-60 grayscale hover:grayscale-0 hover:opacity-100 hover:border-primary transition-all duration-300">
          <img alt="User 2" src="https://lh3.googleusercontent.com/aida-public/AB6AXuDSZ01mP_dj8kRq9eNqwRkPhc0HBjy2DBgEPqRjMrtjorEpObIUnWHZN94q_Vz-6HkkGjpywf0aoe5jmHiPc3FRa2uzkK0yHuNOld1Qq72nO5IfylyHYYODTL3ryOSDe7DHhm0pydntNa1A_4GIB-b4dFgfv4c4QG9SGgxq6_HIiqH4Omjvk0u4_cqro4ZBlZylxJaERN_P2p2vhgiCUTWwJJzBH4xt6ifnBY-pDkdahoCdBH5_adnbPELJCNX5oFGlG2hmVaGcPH1W" />
        </div>
        <div className="hidden lg:block absolute right-24 top-20 w-16 h-16 rounded-full border border-primary/20 overflow-hidden opacity-50 grayscale hover:grayscale-0 hover:opacity-100 hover:border-primary transition-all duration-300">
          <img alt="User 3" src="https://lh3.googleusercontent.com/aida-public/AB6AXuDs9z_GQ51nXwa34oCbRqvwXAI08SpZGrdtvsHjDFFdZT8litisKiDr9IQKG-F23e2kDRFUGzqQyWbNdyUuX7mn1MAgwgH0l1erNX4lRbaDaIzJjjuOb4oVN_SGIyqxTWtYfFuSRWaTcZbCrNf8ksxtiV2AA34znxtB0r0PhqR1_7LWnlVKIKAla1GgOgzTnKl3PVPOu3S2T3waivmDJKU8cl_uMn82TjAidf7c4m-wPbIOw__C9E3w870nzzY-O2K0hx8N8aEacnkh" />
        </div>
        <div className="hidden lg:block absolute right-40 bottom-16 w-14 h-14 rounded-full border border-primary/20 overflow-hidden opacity-60 grayscale hover:grayscale-0 hover:opacity-100 hover:border-primary transition-all duration-300">
          <img alt="User 4" src="https://lh3.googleusercontent.com/aida-public/AB6AXuD0BAMyXNPFFupyNQ8ipdHKJ-hcBIdPHepnZbeOW6QkiFgpwuJ10nTjscmlwxd4CufwMz8V-2p-M2srhS_l0JSW3IrVvJhS4rUrwhJpMsvs9zdaMoU5UrASTN5dbDkyvPTHG20ybhksbtEhnLwB7FFld6Rcb5pcowYBFFycvl3WwGVisJK6-v8akvMRJQI2C9nKj31MCxiWsJSsx8irIfDSF-rCx-b3geND4gc74oH2ZYZCog3ulDk8Yquxwp6VCWeL221_jELzwmr-" />
        </div>

        {/* Counter Content */}
        <div className="relative z-10 text-center max-w-xl px-margin-mobile flex flex-col items-center">
          <span className="font-button-text text-button-text text-primary tracking-widest uppercase mb-4">Be The Part Of Arishu Creators Hub</span>
          <h2 className="text-[72px] md:text-[96px] font-black text-on-surface tracking-tighter leading-none font-headline-md my-2">
            217,924+
          </h2>
          <p className="font-body-lg text-body-lg text-on-surface-variant mb-10 max-w-sm">
            People From Around The World Joined Our Creative Network.
          </p>
          <Link
            href="/login"
            className="bg-primary text-[#0F1115] hover:bg-surface-tint active:scale-95 transition-transform duration-200 font-button-text text-button-text px-8 py-3.5 rounded-lg font-bold shadow-xl inline-flex items-center gap-2"
          >
            Actor Login
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </Link>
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

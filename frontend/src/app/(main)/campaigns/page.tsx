import Link from "next/link";

export default function CampaignsPage() {
  const campaigns = [
    {
      id: "1",
      title: "Echoes in the Dust",
      creator: "Julian Vance",
      categories: ["Thriller", "Sci-Fi"],
      timeLeft: "18 Days Left",
      days: 18,
      raised: "₹18,45,000",
      goal: "₹30,00,000",
      progress: 61,
      backers: 256,
      description: "A mysterious signal, a buried secret, and a race against time to save humanity.",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuCn1TTGCTxv-xapEI1HJlUtZKlGpeJKsRXvFSNJsOIuq8uLw5kC0ufaW7kgIYUt70LrczrIKl-gT_pbgJHZ9qmanoZNtWGf1gYYijv51cIEP1BawV3yXbo7pR-qDgH0MTQ5dxVtrjXYRQz-lrglumzGBPoh3wurbSNStIXCD6DVthaYY8iPPMvPNmCdMWbgg3myTP5mEVeTpqB9YcUzAPakHw6U_UIicWZPVUFwJ9RmQGz5RxTcGeL0E7cgvX6RdwbWq0H9PFwLIxAj",
    },
    {
      id: "2",
      title: "The Monolith",
      creator: "Render Studio Inc.",
      categories: ["Sci-Fi", "Epic"],
      timeLeft: "23 Days Left",
      days: 23,
      raised: "₹42,30,000",
      goal: "₹60,00,000",
      progress: 70,
      backers: 412,
      description: "When a colossal monolith appears on Earth, humanity's future changes forever.",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuAUAbLewdFDEGmlrMGTA2mDrsOWKOE54vvfmAP4NOLAGHhU7b-UBfyttCffLufXd5_9Ap4EtG3bqtLncZ5Sfr3fBZTOLggW5-Q-9e2F5YnZMTSvKvQNW2DCKGMUFAlR5AxG6OjbeyptyRYcH5Bga22Fnh_8UZzXBDNb-GP0EcCaMrsqy0XbvMjUUX1x2z93kPYFURWxu94d6q7M39yEtt9bM2msQ2eW_wMyTY5xCVMGHUxiOKzP_DE33RBV8yrq3qmsbebWskX7Q2BI",
    },
    {
      id: "3",
      title: "Brass & Bone",
      creator: "Elena Rostova",
      categories: ["Documentary"],
      timeLeft: "31 Days Left",
      days: 31,
      raised: "₹9,60,000",
      goal: "₹20,00,000",
      progress: 48,
      backers: 484,
      description: "The untold journey of a jazz legend and his fight for what truly matters.",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuDlBWDhEXp34WkIGhxXwqZvpaL2eDXuEOvWt6sG2i2sSMerd5gA6xcWupFwnEycP-OCokQn7XufI6_3ItFkOWAkwj6bYubm99OLhoGhrntTC6m1Qf5GSAkMSUNEgmGAWZLy1fF_u8AshHntqNfsY4nYupvDseEVo0WDx1937f8KG412IlFdo8oPjIeuPFXGfaBJI7nSSlEaPYkIdniaSfT5qtuKMIGwP30UzTkOjEUVwiJRV58czvOghMz5D0GrlXmtsW6uARDaoH0z",
    },
    {
      id: "4",
      title: "Sundown Run",
      creator: "Apex Productions",
      categories: ["Action", "Drama"],
      timeLeft: "12 Days Left",
      days: 12,
      raised: "₹15,80,000",
      goal: "₹20,00,000",
      progress: 79,
      backers: 379,
      description: "One drive. One decision. No turning back.",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuB6mzG1FRoAN6_pxFkYjbPw7iJuYY0ZLff1UlcgP1QRONkK_l7iOIrzEPJ20bAua9UUg2MUQC4xwslpoIfTaDQaue_ZtVZtzg1_g0pHkzBvklGULlzNHwzEmWnuHMGumP4lW8MtfUxilto2m8pz3J0U5dd12ZYZeZY2S6y_2itf5e6guIO5_C2xM4bSKICGM9GLaGZsIfWBqtteg1KMuH_jAQds0EQg_5GbnebCcfRwvir6wH8z2NpDoxoqfWkCzgzbnlY_ZtrFPAfU",
    },
  ];

  return (
    <div className="flex-grow pb-24">
      {/* 1. Cinematic Header Banner */}
      <section className="w-full relative overflow-hidden bg-[#090a0c] border-b border-white/5 py-16 md:py-24 mb-12">
        {/* Banner Background Image on the right side */}
        <div className="absolute right-0 top-0 bottom-0 w-full md:w-1/2 h-full z-0 hidden md:block">
          <img
            className="object-cover object-center w-full h-full opacity-70"
            alt="Director's chair and studio spotlight set"
            src="/campaigns_banner_bg.png"
          />
          {/* Subtle gradient to fade into background on left */}
          <div className="absolute inset-y-0 left-0 w-32 bg-gradient-to-r from-[#090a0c] to-transparent"></div>
        </div>

        <div className="relative z-10 max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop w-full flex flex-col gap-4">
          <div className="text-primary font-label-caps text-xs tracking-widest uppercase flex items-center gap-2">
            Discover Campaigns <span className="w-6 h-[1px] bg-primary/40"></span>
          </div>

          <h1 className="font-display-lg text-4xl md:text-5xl text-on-surface font-extrabold tracking-tight uppercase leading-tight max-w-2xl">
            Invest in <span className="text-primary">Stories</span> That Matter.
          </h1>

          <p className="font-body-lg text-body-lg text-on-surface-variant/80 max-w-xl leading-relaxed">
            Explore handpicked film projects from visionary creators across multiple disciplines and support the stories that inspire.
          </p>
        </div>
      </section>

      {/* 2. Content Section */}
      <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full relative z-10">
        {/* Header & Filters */}
        <header className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-white/5">
          <div className="flex flex-wrap gap-2">
            {["All", "Feature Films", "Documentary", "Short Films", "Web Series", "VFX & Animation"].map((cat) => (
              <button
                key={cat}
                className={`font-label-caps text-[11px] tracking-wider border rounded-full px-4 py-2 hover:border-primary transition-all duration-300 ${
                  cat === "All"
                    ? "bg-primary/10 border-primary text-primary"
                    : "bg-surface-container/40 border-white/10 text-on-surface-variant hover:text-primary"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 font-button-text text-sm">
            <span className="text-on-surface-variant/60">Sort by:</span>
            <button className="text-primary font-bold hover:text-white flex items-center gap-1">
              Newest
              <span className="material-symbols-outlined text-sm">expand_more</span>
            </button>
          </div>
        </header>

        {/* Project Grid */}
        <div className="relative">
          {/* Slider Arrow (Desktop only, positioned on the right edge of grid) */}
          <button className="hidden xl:flex absolute right-0 top-1/2 -translate-y-1/2 translate-x-8 z-30 w-12 h-12 rounded-full border border-primary/30 text-primary bg-background/80 hover:bg-primary/5 hover:border-primary transition-all duration-300 items-center justify-center shadow-lg shadow-black/40">
            <span className="material-symbols-outlined">chevron_right</span>
          </button>

          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 relative z-10">
            {campaigns.map((camp) => (
              <Link
                href={
                  camp.id === "1" ? "/campaigns/1" :
                  camp.id === "2" ? "/campaigns/2" :
                  camp.id === "3" ? "/campaigns/3" :
                  "/campaigns/1"
                }
                key={camp.id}
                className="group glass-panel border border-white/5 hover:border-primary/15 rounded-2xl overflow-hidden flex flex-col hover:shadow-[0_4px_24px_rgba(242,202,80,0.05)] transition-all duration-300 relative cursor-pointer"
              >
                {/* Card Image Wrapper */}
                <div className="relative w-full aspect-[4/3] md:aspect-[1.4] overflow-hidden">
                  {/* Time left tag */}
                  <div className="absolute top-3 left-3 z-10 bg-background/80 border border-primary/30 text-primary rounded-full px-3 py-1 flex items-center gap-1 shadow-md backdrop-blur-sm">
                    <span className="material-symbols-outlined text-xs">schedule</span>
                    <span className="font-label-caps text-[9px] font-bold tracking-wider">{camp.timeLeft}</span>
                  </div>
                  {/* Bookmark tag */}
                  <div className="absolute top-3 right-3 z-10 bg-black/50 backdrop-blur-md text-primary w-8 h-8 rounded-full flex items-center justify-center border border-white/10 hover:text-white cursor-pointer transition-colors shadow-md">
                    <span className="material-symbols-outlined text-[16px]">bookmark</span>
                  </div>
                  <div
                    className="w-full h-full bg-cover bg-center group-hover:scale-102 transition-transform duration-500 opacity-80 group-hover:opacity-100"
                    style={{ backgroundImage: `url('${camp.image}')` }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-surface-container via-surface-container/20 to-transparent"></div>
                </div>

                {/* Card Body */}
                <div className="p-5 flex-grow flex flex-col justify-between">
                  <div>
                    {/* Category Tags */}
                    <div className="flex gap-2 mb-3">
                      {camp.categories.map((c) => (
                        <span key={c} className="bg-surface/50 border border-primary/20 rounded px-2 py-0.5 font-label-caps text-[9px] text-primary tracking-wider font-bold">
                          {c}
                        </span>
                      ))}
                    </div>
                    {/* Title */}
                    <h2 className="font-headline-sm text-base md:text-lg text-on-surface line-clamp-1 mb-1 font-bold group-hover:text-primary transition-colors uppercase">
                      {camp.title}
                    </h2>
                    {/* Creator with Verified Badge */}
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <span className="font-body-md text-xs text-on-surface-variant/80">
                        by {camp.creator}
                      </span>
                      <span className="material-symbols-outlined text-primary text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                        verified
                      </span>
                    </div>
                    {/* Description */}
                    <p className="font-body-md text-xs text-on-surface-variant/80 mt-3 line-clamp-2 leading-relaxed">
                      {camp.description}
                    </p>
                  </div>

                  <div className="mt-6">
                    {/* Raised Info */}
                    <div className="flex justify-between font-label-caps text-[10px] text-on-surface-variant mb-2 font-bold uppercase tracking-wider">
                      <span>{camp.raised} raised</span>
                      <span className="text-primary">{camp.progress}% funded</span>
                    </div>
                    {/* Progress Bar */}
                    <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden border border-white/5 mb-6">
                      <div
                        className="h-full bg-gradient-to-r from-secondary to-primary rounded-full transition-all duration-500"
                        style={{ width: `${camp.progress}%` }}
                      ></div>
                    </div>

                    {/* Stats columns */}
                    <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-4 text-center">
                      <div className="flex flex-col items-center gap-1.5 pr-1 border-r border-white/10">
                        <span className="material-symbols-outlined text-primary text-[18px]">group</span>
                        <span className="font-bold text-on-surface text-xs mt-0.5">{camp.backers}</span>
                        <span className="font-label-caps text-[9px] text-on-surface-variant/80 tracking-wider">Backers</span>
                      </div>
                      <div className="flex flex-col items-center gap-1.5 px-1 border-r border-white/10">
                        <span className="material-symbols-outlined text-primary text-[18px]">schedule</span>
                        <span className="font-bold text-on-surface text-xs mt-0.5">{camp.days}</span>
                        <span className="font-label-caps text-[9px] text-on-surface-variant/80 tracking-wider">Days Left</span>
                      </div>
                      <div className="flex flex-col items-center gap-1.5 pl-1">
                        <span className="material-symbols-outlined text-primary text-[18px]">track_changes</span>
                        <span className="font-bold text-on-surface text-xs mt-0.5">{camp.goal}</span>
                        <span className="font-label-caps text-[9px] text-on-surface-variant/80 tracking-wider">Goal</span>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </section>
        </div>

        {/* Bottom CTA Panel */}
        <div className="mt-16 border border-white/10 rounded-2xl bg-surface-container/10 p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-4 text-left">
            <div className="w-12 h-12 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary flex-shrink-0">
              <svg viewBox="0 0 24 24" className="w-6 h-6 text-primary flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="6" width="20" height="14" rx="2" />
                <path d="M2 10h20" />
                <path d="m6 6 4 4" />
                <path d="m12 6 4 4" />
                <path d="m18 6 4 4" />
              </svg>
            </div>
            <div>
              <h3 className="font-bold text-on-surface text-lg">Have a project to fund?</h3>
              <p className="text-sm text-on-surface-variant/80 mt-1 max-w-xl">
                Submit your campaign and get discovered by backers who believe in your vision.
              </p>
            </div>
          </div>
          <Link
            href="/login"
            className="px-6 py-3 border border-primary/40 hover:border-primary text-primary hover:bg-primary/5 transition-all duration-300 font-button-text text-button-text font-bold rounded-lg flex items-center gap-2 flex-shrink-0"
          >
            Submit Your Campaign
            <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

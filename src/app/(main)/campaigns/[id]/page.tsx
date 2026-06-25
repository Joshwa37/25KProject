import Link from "next/link";

export function generateStaticParams() {
  return [{ id: "1" }, { id: "2" }, { id: "3" }];
}

export default async function CampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return (
    <div className="flex-grow pt-4">
      {/* Top Banner / Hero Section */}
      <div className="w-full relative border-b border-white/5 bg-[#090A0C] overflow-hidden">
        <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-12 md:py-20 grid grid-cols-1 md:grid-cols-12 gap-8 items-center relative z-10">
          {/* Left Column: Info & Details */}
          <div className="col-span-12 md:col-span-6 flex flex-col items-start text-left">
            <span className="inline-block px-3 py-1 border border-primary/40 text-primary rounded-full text-[10px] font-label-caps tracking-widest uppercase mb-6 bg-primary/5">
              Featured Campaign
            </span>
            <h1 className="font-headline-md text-headline-md md:text-5xl text-on-surface mb-4 leading-tight">
              Neon Meridian
            </h1>
            <p className="font-body-md text-on-surface-variant mb-6 text-sm md:text-base leading-relaxed max-w-xl">
              A visually stunning sci-fi thriller exploring the boundaries of consciousness in a neon-lit, unforgiving metropolis. Directed by visionary auteur Elias Thorne.
            </p>
            {/* Genre tags */}
            <div className="flex flex-wrap gap-2 mb-6">
              {["Sci-Fi", "Thriller", "Feature Film"].map((tag) => (
                <span key={tag} className="px-2.5 py-1 border border-white/5 bg-white/[0.03] text-on-surface text-[10px] font-label-caps rounded-sm">
                  {tag}
                </span>
              ))}
            </div>
            {/* Meta details row */}
            <div className="flex flex-wrap gap-6 text-on-surface-variant text-xs mb-8">
              <span className="flex items-center gap-1.5 font-label-caps">
                <span className="material-symbols-outlined text-[16px] text-on-surface-variant">location_on</span>
                Los Angeles, CA
              </span>
              <span className="flex items-center gap-1.5 font-label-caps">
                <span className="w-2 h-2 rounded-full bg-primary inline-block"></span>
                Development Stage
              </span>
            </div>
            {/* Action buttons */}
            <div className="flex gap-4">
              <button className="flex items-center gap-2 border border-primary/55 text-primary hover:bg-primary/5 hover:border-primary px-6 py-3 rounded font-button-text text-button-text active:scale-95 transition-all">
                <span className="material-symbols-outlined text-[18px]">play_circle</span>
                Watch Teaser
              </button>
              <button className="flex items-center gap-2 border border-white/10 hover:border-white/20 text-on-surface hover:bg-white/5 px-6 py-3 rounded font-button-text text-button-text active:scale-95 transition-all">
                <span className="material-symbols-outlined text-[18px]">share</span>
                Share
              </button>
            </div>
          </div>
          
          {/* Right Column: Hero Image with Fade to left */}
          <div className="col-span-12 md:col-span-6 relative w-full h-[300px] md:h-[450px] rounded-xl overflow-hidden border border-white/5 group shadow-2xl">
            <div className="absolute inset-0 bg-gradient-to-r from-[#090A0C] via-transparent to-transparent z-10 pointer-events-none"></div>
            <img
              alt="Neon Meridian Alley Visual"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuD08nqrfGa28dVEqPEoB0SIvyyGzxpD_NxUjViFZH5WNE8o9-7INUEM_uoYKpXil2GMeh43zw1t3PYWEBUiqMJ67oc5VONIwMZIQrsVojIDl1z-5j8RYOxyuzwgrln6_gkE-v0GCGfJ5IsWWHF5DEBQQdXktAFtV8ReCmZXoJSJJqEICb9SCJ0BFbOCZ0cDNBbtLxl_ZSweTIAGSasMSTVs_NSMA2SEhLprRfrjg9R-dNq-wRCrU0hPDx-UqM2ye_GGA-YZfPqGGSg7"
            />
            {/* Red neon vertical text box simulation inside the visual */}
            <div className="absolute right-8 top-1/2 -translate-y-1/2 flex flex-col items-center font-label-caps text-[11px] font-bold text-[#FF3B30] tracking-widest select-none z-10 bg-black/50 backdrop-blur-md px-2.5 py-4 border border-red-500/10 rounded-sm">
              {"NEOMERIDIAN".split("").map((char, index) => (
                <span key={index} className="mb-0.5 last:mb-0 leading-none">{char}</span>
              ))}
            </div>
            {/* Film by Elias Thorne overlay at bottom right */}
            <div className="absolute bottom-4 right-4 font-label-caps text-[9px] text-white/50 tracking-widest z-10 uppercase">
              A Film by Elias Thorne
            </div>
          </div>
        </div>
      </div>

      {/* Content Grid */}
      <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-16 grid grid-cols-1 md:grid-cols-12 gap-gutter">
        {/* Left Column: Story & Details */}
        <div className="col-span-12 md:col-span-8 flex flex-col gap-12">
          {/* The Project */}
          <section>
            <h2 className="font-headline-md text-headline-md text-on-surface mb-6">The Vision</h2>
            <div className="prose prose-invert prose-p:font-body-md prose-p:text-on-surface-variant max-w-none">
              <p className="mb-4">
                <span className="text-primary font-semibold">Neon Meridian</span> is more than a film; it's a sensory experience designed to challenge our perceptions of reality. Set in a future where memories can be traded, stolen, or erased, the story follows a rogue archivist who discovers a truth that could rewrite the fabric of human consciousness.
              </p>
              <p>
                Your support will help us bring this ambitious vision to life with cutting-edge cinematography, immersive sound design, and world-class talent.
              </p>
            </div>
          </section>

          {/* Cinematic Poster / Still */}
          <div className="w-full h-96 rounded-lg overflow-hidden border border-white/10 relative group">
            <img
              alt="Neon Meridian Concept Art"
              className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-500"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuCMLi7sVKRjWkXXDzDyWFpo05GUJjY_B26R_4-vEwq7Ra6O4M9g8VxBqW_89OzxTude66T_D-ppDp0sl_gtWVjbDNbzXNHME1pZFEqWpUTfSeOC64qEaQfeWMYeJoyW1hNbNhbN5z66y-rSFf86_Ba2fbJbihKgbsnPwtL7Z_MHju1xk-dRpts47SQv-1ZQbLIL3KC1oQNEYXXP6Gft7hMmgqebKqmBw8C7Urfh8jW5FdY8NyicBssLPaXZ4NXZpRw7LSgOlfZJT57Q"
            />
            <button className="absolute bottom-4 right-4 border border-primary/40 bg-black/60 text-primary hover:border-primary hover:bg-black/80 transition-colors px-4 py-2 rounded-lg flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[18px]">grid_view</span>
              <span className="font-label-caps text-[10px] text-primary uppercase">View Moodboard</span>
            </button>
          </div>

          {/* Creator Bio */}
          <Link href="/talent/2" className="glass-panel p-8 rounded-xl flex gap-8 items-start cursor-pointer hover:border-white/20 transition-all border border-white/5">
            <div className="w-24 h-24 rounded-full overflow-hidden shrink-0 border border-white/10">
              <img
                alt="Elias Thorne Headshot"
                className="w-full h-full object-cover"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuDvAdbA1IfUraiKOED7ZonsC7thQkTCGdkrRos1TkPdW163tqeV1S8RwWpPxdI2PM6F77IrP4CIU7wUd3aeW5nbcwwlxRM7WH6OSwzCG4r5Ufz97tqpEP3p6anLmxaDUWqb0oSYeVUIZ95SWTwIrzNQB1LXLETXunHTv5R8rhQMkLg0ud98wiyGrLCdiJ0NDYly-A3f1A1foakeqBFOrpcRbaLnXg2TeGslZt4UzRFxpAPg7Px69V37NFU5ZFgCYVlA5TC8kveFfl7A"
              />
            </div>
            <div>
              <div className="flex items-center gap-3 mb-1">
                <h3 className="font-headline-sm text-headline-sm text-on-surface">Elias Thorne</h3>
                <span className="material-symbols-outlined text-primary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>
                  verified
                </span>
              </div>
              <p className="font-body-md text-on-surface-variant text-sm mb-4">Cinematographer / Director</p>
              <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
                An award-winning filmmaker known for visually arresting narratives. Thorne's previous works have premiered at Sundance, Tribeca, and Cannes. With <span className="text-primary font-semibold">Neon Meridian</span>, he pushes the boundaries of sci-fi storytelling, blending philosophy, technology, and human emotion into an unforgettable cinematic experience.
              </p>
            </div>
          </Link>

          {/* Timeline */}
          <section>
            <div className="flex items-center gap-2 mb-8 border-b border-white/5 pb-4">
              <span className="w-1.5 h-6 bg-primary rounded-full"></span>
              <h2 className="font-headline-md text-headline-md text-on-surface">Production Timeline</h2>
            </div>
            
            <div className="flex flex-col gap-6 relative before:absolute before:inset-y-0 before:left-[11px] before:w-px before:bg-white/10">
              {/* Dev */}
              <div className="flex gap-6 relative z-10">
                <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center shrink-0 shadow-[0_0_10px_rgba(242,202,80,0.4)]">
                  <span className="material-symbols-outlined text-background text-[16px] font-bold">check</span>
                </div>
                <div className="glass-panel p-6 rounded-lg flex-grow border border-white/5 bg-white/[0.01]">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-button-text text-button-text text-on-surface">Development</h4>
                    <span className="font-label-caps text-label-caps text-primary">COMPLETED</span>
                  </div>
                  <p className="font-body-md text-body-md text-on-surface-variant text-sm">Script finalization, concept art, and moodboard creation.</p>
                </div>
              </div>
              
              {/* Pre-prod */}
              <div className="flex gap-6 relative z-10">
                <div className="w-6 h-6 rounded-full bg-[#1C1F26] border-2 border-primary flex items-center justify-center shrink-0">
                  <div className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse"></div>
                </div>
                <div className="glass-panel p-6 rounded-lg flex-grow border border-primary/20 bg-primary/[0.02]">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-button-text text-button-text text-on-surface">Pre-production</h4>
                    <span className="font-label-caps text-label-caps text-primary">IN PROGRESS</span>
                  </div>
                  <p className="font-body-md text-body-md text-on-surface-variant text-sm">Casting, location scouting, financing, and production schedule confirmation.</p>
                </div>
              </div>
              
              {/* Production */}
              <div className="flex gap-6 relative z-10">
                <div className="w-6 h-6 rounded-full bg-[#1C1F26] border-2 border-white/10 flex items-center justify-center shrink-0"></div>
                <div className="p-6 rounded-lg flex-grow border border-white/5 bg-[#1C1F26]/20">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-button-text text-button-text text-on-surface-variant">Production</h4>
                    <span className="font-label-caps text-label-caps text-on-surface-variant/50">UPCOMING</span>
                  </div>
                  <p className="font-body-md text-body-md text-on-surface-variant text-sm">Principal photography and moving to the final post / VFX / Sound design.</p>
                </div>
              </div>
            </div>
          </section>

          {/* Recent Backers */}
          <section>
            <div className="flex items-center gap-2 mb-8 border-b border-white/5 pb-4">
              <span className="w-1.5 h-6 bg-primary rounded-full"></span>
              <h2 className="font-headline-md text-headline-md text-on-surface">Recent Backers</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Item 1 */}
              <div className="glass-panel p-5 rounded-lg flex items-center gap-4 border border-white/5">
                <div className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-on-surface-variant font-label-caps font-bold">
                  SJ
                </div>
                <div className="flex-grow">
                  <div className="flex justify-between items-center">
                    <span className="font-button-text text-button-text text-on-surface">Sarah J.</span>
                    <span className="font-label-caps text-label-caps text-primary">$50</span>
                  </div>
                  <span className="font-body-md text-body-md text-on-surface-variant text-xs">Los Angeles, CA</span>
                </div>
              </div>
              
              {/* Item 2 */}
              <div className="glass-panel p-5 rounded-lg flex items-center gap-4 border border-white/5">
                <div className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-on-surface-variant font-label-caps font-bold">
                  M
                </div>
                <div className="flex-grow">
                  <div className="flex justify-between items-center">
                    <span className="font-button-text text-button-text text-on-surface">Mr. Rane</span>
                    <span className="font-label-caps text-label-caps text-primary">$25</span>
                  </div>
                  <span className="font-body-md text-body-md text-on-surface-variant text-xs">Mumbai, IN</span>
                </div>
              </div>
              
              {/* Item 3 */}
              <div className="glass-panel p-5 rounded-lg flex items-center gap-4 border-primary/20 bg-primary/[0.02] border">
                <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center text-primary font-label-caps">
                  <span className="material-symbols-outlined text-[20px] text-primary">star</span>
                </div>
                <div className="flex-grow">
                  <div className="flex justify-between items-center">
                    <span className="font-button-text text-button-text text-on-surface">Anonymous</span>
                    <span className="font-label-caps text-label-caps text-primary">$100</span>
                  </div>
                  <span className="font-body-md text-body-md text-on-surface-variant text-xs">New York, US</span>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Funding & Action Sidebar */}
        <div className="col-span-12 md:col-span-4 flex flex-col gap-8">
          <div className="sticky top-28 flex flex-col gap-8">
            {/* Funding Status Card */}
            <div className="glass-panel p-8 rounded-xl border border-white/5 relative overflow-hidden">
              <div className="absolute -top-20 -right-20 w-40 h-40 bg-primary/5 blur-[50px] rounded-full pointer-events-none"></div>
              <div className="mb-6">
                <div className="flex justify-between items-baseline mb-2">
                  <span className="font-display-lg-mobile text-display-lg-mobile text-primary tracking-tight">$0</span>
                  <span className="font-headline-sm text-headline-sm text-on-surface">0%</span>
                </div>
                <p className="font-body-md text-body-md text-on-surface-variant mb-4">of $250,000 goal</p>
                <div className="w-full h-1.5 bg-white/5 border border-white/5 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-secondary-container to-primary rounded-full" style={{ width: "0%" }}></div>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4 mb-8">
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-on-surface-variant text-[24px]">group</span>
                  <div>
                    <span className="block font-headline-sm text-headline-sm text-on-surface leading-tight">0</span>
                    <span className="font-label-caps text-[9px] text-on-surface-variant uppercase tracking-widest">Backers</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-on-surface-variant text-[24px]">schedule</span>
                  <div>
                    <span className="block font-headline-sm text-headline-sm text-on-surface leading-tight">14</span>
                    <span className="font-label-caps text-[9px] text-on-surface-variant uppercase tracking-widest">Days Left</span>
                  </div>
                </div>
              </div>
              
              <Link
                href="/checkout"
                className="w-full font-button-text text-button-text bg-primary hover:bg-surface-tint text-[#0F1115] py-4 rounded-lg flex items-center justify-center gap-2 active:scale-[0.98] transition-all font-bold"
              >
                Back This Project
                <span className="material-symbols-outlined text-[20px] font-bold">
                  arrow_forward
                </span>
              </Link>
              <p className="text-center font-label-caps text-[10px] text-on-surface-variant mt-4 flex items-center justify-center gap-2">
                <span className="material-symbols-outlined text-[14px]">favorite</span>
                Add to watchlist · 96 watching
              </p>
            </div>

            {/* Reward Tiers */}
            <div>
              <div className="flex items-center gap-2 mb-4 border-b border-white/5 pb-2">
                <span className="w-1 h-4 bg-primary rounded-full"></span>
                <h3 className="font-label-caps text-label-caps text-on-surface uppercase tracking-widest">
                  Support &amp; Earn
                </h3>
              </div>
              
              <div className="flex flex-col gap-4">
                {/* Tier 1 */}
                <Link href="/checkout" className="glass-panel p-6 rounded-lg cursor-pointer hover:border-white/20 transition-all group block border border-white/5 bg-white/[0.01]">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-headline-sm text-headline-sm text-on-surface text-base">Digital Premiere</h4>
                    <span className="font-button-text text-button-text text-primary font-bold">$25</span>
                  </div>
                  <p className="font-body-md text-body-md text-on-surface-variant text-sm mb-4">
                    Get early access to the digital premiere and exclusive behind-the-scenes updates.
                  </p>
                  <span className="font-label-caps text-[10px] text-on-surface-variant/65">
                    • 12 backers
                  </span>
                </Link>

                {/* Tier 2 */}
                <Link href="/checkout" className="glass-panel p-6 rounded-lg cursor-pointer hover:border-white/20 transition-all group block border border-white/5 relative overflow-hidden bg-white/[0.01]">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-headline-sm text-headline-sm text-on-surface text-base">Physical Artifacts</h4>
                    <span className="font-button-text text-button-text text-primary font-bold">$100</span>
                  </div>
                  <p className="font-body-md text-body-md text-on-surface-variant text-sm mb-4">
                    Receive limited edition collectibles and a special thank you in credits.
                  </p>
                  <div className="flex justify-between items-center mt-2">
                    <span className="font-label-caps text-[10px] text-on-surface-variant/65">
                      • 5 backers
                    </span>
                    <span className="font-label-caps text-[8px] text-primary border border-primary/30 bg-primary/5 px-2 py-0.5 rounded-full uppercase tracking-wider">
                      Most Popular
                    </span>
                  </div>
                </Link>
                
                {/* View All Rewards Button */}
                <Link
                  href="/checkout"
                  className="w-full border border-primary/35 text-primary hover:text-primary hover:border-primary hover:bg-primary/5 py-2.5 rounded-lg font-button-text text-button-text flex items-center justify-center gap-2 transition-all mt-2"
                >
                  View All Rewards
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </Link>
              </div>
            </div>
            
            {/* Join the Journey Box */}
            <div className="glass-panel p-8 rounded-xl border border-white/5 relative overflow-hidden bg-gradient-to-b from-[#1C1F26]/30 to-[#0F1115]/50 flex flex-col items-center text-center justify-between min-h-[220px]">
              {/* Background film reel watermark */}
              <div className="absolute right-0 bottom-0 opacity-[0.03] text-primary scale-150 rotate-12 pointer-events-none translate-x-4 translate-y-4">
                <span className="material-symbols-outlined text-[120px]">theaters</span>
              </div>
              
              <span className="material-symbols-outlined text-primary text-3xl mb-4 opacity-80">format_quote</span>
              
              <p className="font-serif italic text-on-surface text-base mb-4 leading-relaxed max-w-[240px]">
                Stories shape the future. Let's build it together.
              </p>
              
              <p className="font-serif italic text-primary text-xl mb-6">
                Elias Thorne
              </p>
              
              <Link
                href="/checkout"
                className="text-primary hover:text-white font-button-text text-sm flex items-center gap-2 transition-colors group"
              >
                Join the Journey
                <span className="material-symbols-outlined text-[16px] group-hover:translate-x-1 transition-transform">arrow_forward</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

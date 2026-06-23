import Link from "next/link";

export function generateStaticParams() {
  return [{ id: "1" }, { id: "2" }, { id: "3" }];
}

export default async function CampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="flex-grow pt-8">
      {/* Top Banner */}
      <div className="w-full h-[512px] relative overflow-hidden border-b border-white/5">
        <div
          className="absolute inset-0 bg-cover bg-center w-full h-full opacity-60"
          style={{
            backgroundImage: `url('https://lh3.googleusercontent.com/aida-public/AB6AXuD08nqrfGa28dVEqPEoB0SIvyyGzxpD_NxUjViFZH5WNE8o9-7INUEM_uoYKpXil2GMeh43zw1t3PYWEBUiqMJ67oc5VONIwMZIQrsVojIDl1z-5j8RYOxyuzwgrln6_gkE-v0GCGfJ5IsWWHF5DEBQQdXktAFtV8ReCmZXoJSJJqEICb9SCJ0BFbOCZ0cDNBbtLxl_ZSweTIAGSasMSTVs_NSMA2SEhLprRfrjg9R-dNq-wRCrU0hPDx-UqM2ye_GGA-YZfPqGGSg7')`,
          }}
        ></div>
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent"></div>
        <div className="absolute bottom-0 left-0 w-full max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop pb-12 flex items-end justify-between">
          <div>
            <span className="inline-block px-3 py-1 bg-surface-variant/50 border border-white/10 rounded text-label-caps font-label-caps text-on-surface-variant mb-4 uppercase tracking-widest backdrop-blur-sm">
              In Pre-Production
            </span>
            <h1 className="font-display-lg text-display-lg text-on-surface mb-2">Neon Meridian</h1>
            <p className="font-body-lg text-body-lg text-on-surface-variant max-w-2xl">
              A visually stunning neo-noir thriller exploring the boundaries of consciousness in a sprawling, unforgiving metropolis. Directed by visionary auteur Elias Thorne.
            </p>
          </div>
          <div className="hidden md:flex gap-4">
            <button className="w-12 h-12 rounded-full glass-panel flex items-center justify-center hover:bg-white/5 transition-colors group">
              <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary transition-colors">share</span>
            </button>
            <button className="w-12 h-12 rounded-full glass-panel flex items-center justify-center hover:bg-white/5 transition-colors group">
              <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary transition-colors">favorite</span>
            </button>
          </div>
        </div>
      </div>

      {/* Content Grid */}
      <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-16 grid grid-cols-1 md:grid-cols-12 gap-gutter">
        {/* Left Column: Story & Details */}
        <div className="md:col-span-8 flex flex-col gap-12">
          {/* The Project */}
          <section>
            <h2 className="font-headline-md text-headline-md text-on-surface mb-6 border-b border-white/5 pb-4">The Vision</h2>
            <div className="prose prose-invert prose-p:font-body-md prose-p:text-on-surface-variant max-w-none">
              <p className="mb-4">
                Neon Meridian is more than a film; it's a sensory experience designed to challenge our perceptions of reality. Set against the backdrop of a decaying, over-industrialized future city, the story follows a rogue archivist who discovers a sequence of memories that don't belong to any living person.
              </p>
              <p>
                We are employing cutting-edge practical effects combined with subtle, high-end digital compositing to create a world that feels tangibly real, yet subtly wrong. The aesthetic is heavily influenced by the chiaroscuro lighting of classic noir, updated with the harsh, synthetic colors of modern technology.
              </p>
            </div>
          </section>

          {/* Cinematic Poster / Still */}
          <div className="w-full h-96 rounded-lg overflow-hidden border border-white/10 relative">
            <img
              alt="Neon Meridian Concept Art"
              className="w-full h-full object-cover"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuCMLi7sVKRjWkXXDzDyWFpo05GUJjY_B26R_4-vEwq7Ra6O4M9g8VxBqW_89OzxTude66T_D-ppDp0sl_gtWVjbDNbzXNHME1pZFEqWpUTfSeOC64qEaQfeWMYeJoyW1hNbNhbN5z66y-rSFf86_Ba2fbJbihKgbsnPwtL7Z_MHju1xk-dRpts47SQv-1ZQbLIL3KC1oQNEYXXP6Gft7hMmgqebKqmBw8C7Urfh8jW5FdY8NyicBssLPaXZ4NXZpRw7LSgOlfZJT57Q"
            />
            <div className="absolute bottom-4 right-4 glass-panel px-4 py-2 rounded flex items-center gap-2">
              <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>
                image
              </span>
              <span className="font-label-caps text-label-caps text-on-surface uppercase">Concept Art 01</span>
            </div>
          </div>

          {/* Creator Bio */}
          <Link href="/talent/2" className="glass-panel p-8 rounded-xl flex gap-8 items-start cursor-pointer hover:border-white/20 transition-all">
            <div className="w-24 h-24 rounded-full overflow-hidden shrink-0 border border-white/10">
              <img
                alt="Elias Thorne Headshot"
                className="w-full h-full object-cover"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuDvAdbA1IfUraiKOED7ZonsC7thQkTCGdkrRos1TkPdW163tqeV1S8RwWpPxdI2PM6F77IrP4CIU7wUd3aeW5nbcwwlxRM7WH6OSwzCG4r5Ufz97tqpEP3p6anLmxaDUWqb0oSYeVUIZ95SWTwIrzNQB1LXLETXunHTv5R8rhQMkLg0ud98wiyGrLCdiJ0NDYly-A3f1A1foakeqBFOrpcRbaLnXg2TeGslZt4UzRFxpAPg7Px69V37NFU5ZFgCYVlA5TC8kveFfl7A"
              />
            </div>
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h3 className="font-headline-sm text-headline-sm text-on-surface">Elias Thorne</h3>
                <span className="material-symbols-outlined text-primary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>
                  verified
                </span>
              </div>
              <p className="font-label-caps text-label-caps text-primary uppercase tracking-widest mb-4">Director / Writer</p>
              <p className="font-body-md text-body-md text-on-surface-variant">
                An award-winning director known for visually arresting narratives. Thorne's previous short film 'Echoes in the Static' won the Grand Jury Prize at the Auteur Independent Festival. Neon Meridian marks his feature-length debut, expanding on the themes of memory and artificiality.
              </p>
            </div>
          </Link>

          {/* Timeline */}
          <section>
            <h2 className="font-headline-md text-headline-md text-on-surface mb-8 border-b border-white/5 pb-4">Production Timeline</h2>
            <div className="flex flex-col gap-6 relative before:absolute before:inset-y-0 before:left-[11px] before:w-px before:bg-white/10">
              <div className="flex gap-6 relative z-10">
                <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center shrink-0 shadow-[0_0_10px_rgba(242,202,80,0.3)]">
                  <div className="w-2 h-2 rounded-full bg-background"></div>
                </div>
                <div className="glass-panel p-6 rounded-lg flex-grow">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-button-text text-button-text text-on-surface">Script Finalization</h4>
                    <span className="font-label-caps text-label-caps text-primary">COMPLETED</span>
                  </div>
                  <p className="font-body-md text-body-md text-on-surface-variant text-sm">Locking in the final draft with script doctors and lead cast.</p>
                </div>
              </div>
              <div className="flex gap-6 relative z-10">
                <div className="w-6 h-6 rounded-full bg-surface-variant border-2 border-primary flex items-center justify-center shrink-0">
                  <div className="w-2 h-2 rounded-full bg-primary animate-pulse"></div>
                </div>
                <div className="glass-panel p-6 rounded-lg flex-grow border-primary/30">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-button-text text-button-text text-on-surface">Principal Photography</h4>
                    <span className="font-label-caps text-label-caps text-secondary-container">IN PROGRESS</span>
                  </div>
                  <p className="font-body-md text-body-md text-on-surface-variant text-sm">Shooting on location in Eastern Europe to capture brutalist architecture.</p>
                </div>
              </div>
              <div className="flex gap-6 relative z-10">
                <div className="w-6 h-6 rounded-full bg-background border-2 border-surface-variant flex items-center justify-center shrink-0"></div>
                <div className="p-6 rounded-lg flex-grow border border-white/5 bg-surface/30">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-button-text text-button-text text-on-surface-variant">Post-Production</h4>
                    <span className="font-label-caps text-label-caps text-on-surface-variant/50">UPCOMING</span>
                  </div>
                  <p className="font-body-md text-body-md text-on-surface-variant text-sm">VFX, sound design, and scoring by the Budapest Film Orchestra.</p>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Funding & Action */}
        <div className="md:col-span-4 flex flex-col gap-8">
          <div className="sticky top-28 flex flex-col gap-8">
            {/* Funding Status Card */}
            <div className="glass-panel p-8 rounded-xl border-primary/20 relative overflow-hidden">
              <div className="absolute -top-20 -right-20 w-40 h-40 bg-primary/10 blur-[50px] rounded-full pointer-events-none"></div>
              <div className="mb-6">
                <div className="flex justify-between items-baseline mb-2">
                  <span className="font-display-lg-mobile text-display-lg-mobile text-primary tracking-tight">$0</span>
                  <span className="font-label-caps text-label-caps text-on-surface-variant">USD</span>
                </div>
                <p className="font-body-md text-body-md text-on-surface-variant mb-4">pledged of $0 goal</p>
                <div className="w-full h-1.5 bg-surface-variant rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-secondary-container to-primary rounded-full" style={{ width: "0%" }}></div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 mb-8">
                <div>
                  <span className="block font-headline-sm text-headline-sm text-on-surface">0</span>
                  <span className="font-label-caps text-label-caps text-on-surface-variant uppercase">Backers</span>
                </div>
                <div>
                  <span className="block font-headline-sm text-headline-sm text-on-surface">14</span>
                  <span className="font-label-caps text-label-caps text-on-surface-variant uppercase">Days Left</span>
                </div>
              </div>
              <Link
                href="/checkout"
                className="w-full font-button-text text-button-text bg-primary text-on-primary py-4 rounded-lg hover:opacity-90 transition-opacity flex items-center justify-center gap-2 active:scale-[0.98]"
              >
                Back This Project
                <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
                  arrow_forward
                </span>
              </Link>
              <p className="text-center font-label-caps text-label-caps text-on-surface-variant/70 mt-4 flex items-center justify-center gap-1">
                <span className="material-symbols-outlined text-[14px]">shield</span>
                All or nothing funding
              </p>
            </div>

            {/* Reward Tiers */}
            <div>
              <h3 className="font-button-text text-button-text text-on-surface uppercase tracking-widest mb-4 pl-2 border-l-2 border-primary">
                Select a Tier
              </h3>
              <div className="flex flex-col gap-4">
                {/* Tier 1 */}
                <Link href="/checkout" className="glass-panel p-6 rounded-lg cursor-pointer hover:border-white/30 transition-colors group block">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-headline-sm text-headline-sm text-on-surface text-lg">Digital Premiere</h4>
                    <span className="font-button-text text-button-text text-primary">$25</span>
                  </div>
                  <p className="font-body-md text-body-md text-on-surface-variant text-sm mb-4">
                    Early access link to stream the film in 4K before theatrical release, plus your name in the digital credits.
                  </p>
                  <span className="font-label-caps text-label-caps text-on-surface-variant/50 group-hover:text-primary transition-colors">
                    Select Tier →
                  </span>
                </Link>

                {/* Tier 2 */}
                <Link href="/checkout" className="glass-panel p-6 rounded-lg cursor-pointer hover:border-white/30 transition-colors group block relative overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                  <div className="flex justify-between items-start mb-2 relative z-10">
                    <h4 className="font-headline-sm text-headline-sm text-on-surface text-lg">Physical Artifacts</h4>
                    <span className="font-button-text text-button-text text-primary">$150</span>
                  </div>
                  <p className="font-body-md text-body-md text-on-surface-variant text-sm mb-4 relative z-10">
                    Includes digital tier + Limited edition embossed script, an exclusive 24x36 poster, and access to director's commentary track.
                  </p>
                  <span className="font-label-caps text-label-caps text-secondary-container bg-secondary-container/10 px-2 py-1 rounded inline-block mb-2 relative z-10">
                    Most Popular
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Donation History Feed */}
      <section className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop pb-24">
        <h2 className="font-headline-md text-headline-md text-on-surface mb-8 border-b border-white/5 pb-4">
          Recent Backers
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Feed Item 1 */}
          <div className="glass-panel p-5 rounded-lg flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-surface-variant flex items-center justify-center text-on-surface-variant font-label-caps">
              JD
            </div>
            <div className="flex-grow">
              <div className="flex justify-between items-center">
                <span className="font-button-text text-button-text text-on-surface">J. Doe</span>
                <span className="font-label-caps text-label-caps text-primary">$0</span>
              </div>
              <span className="font-body-md text-body-md text-on-surface-variant text-xs">2 minutes ago</span>
            </div>
          </div>
          {/* Feed Item 2 */}
          <div className="glass-panel p-5 rounded-lg flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-surface-variant flex items-center justify-center text-on-surface-variant font-label-caps">
              MK
            </div>
            <div className="flex-grow">
              <div className="flex justify-between items-center">
                <span className="font-button-text text-button-text text-on-surface">M. Kors</span>
                <span className="font-label-caps text-label-caps text-primary">$0</span>
              </div>
              <span className="font-body-md text-body-md text-on-surface-variant text-xs">15 minutes ago</span>
            </div>
          </div>
          {/* Feed Item 3 */}
          <div className="glass-panel p-5 rounded-lg flex items-center gap-4 border-primary/20">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-label-caps">
              <span className="material-symbols-outlined text-[18px]">star</span>
            </div>
            <div className="flex-grow">
              <div className="flex justify-between items-center">
                <span className="font-button-text text-button-text text-on-surface">Anonymous</span>
                <span className="font-label-caps text-label-caps text-primary">$0</span>
              </div>
              <span className="font-body-md text-body-md text-on-surface-variant text-xs">1 hour ago</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

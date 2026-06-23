import Link from "next/link";

export function generateStaticParams() {
  return [{ id: "1" }, { id: "2" }, { id: "3" }];
}

export default async function TalentProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="flex-grow pt-8 pb-32">
      {/* Hero Header Section */}
      <section className="relative w-full h-[512px] min-h-[400px]">
        {/* Cinematic Background */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url('https://lh3.googleusercontent.com/aida-public/AB6AXuCXx-jwivRs7apnfgAV-c14_w1nxlnaein_hBXduTDLhhPsh-dxuS_ky-bPAa-iYnomrnJWZJRvuF0lRWqGXSnvS7WICVPswQYuZnB01vHcgFW5aBUGj8-yP7h5Riw4KleLhuua0lA1oQNWc0afhbWHNm2Z8Z-oygqjN6A5BzkbWiaFVy4hc_RgmZDtT0m-pG68ymDF1O7nWMx9hQMb4H9zSlJrTnWTkYR9fq4igFSaSvrh8yb8UAymH-79A95QC43Vk5Wz_gCbTbT3')`,
          }}
        >
          {/* Gradient Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-transparent"></div>
        </div>

        {/* Profile Overview Container (Glassmorphic) */}
        <div className="relative h-full max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop flex items-end pb-12">
          <div className="glass-panel w-full rounded-xl p-8 flex flex-col md:flex-row items-center md:items-end gap-8 relative overflow-hidden group">
            {/* Subtle ambient glow effect */}
            <div className="absolute -inset-10 bg-primary/5 blur-3xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-1000 pointer-events-none"></div>

            {/* Profile Photo */}
            <div className="relative flex-shrink-0 z-10">
              <img
                className="w-32 h-32 md:w-48 md:h-48 rounded-full border-2 border-primary/30 object-cover shadow-2xl"
                alt="Elena Rostova portrait"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuALfroKeK6mDQ0c11Q675lKPYomdetzdIYTmTe2CYi-8L89Aia7pAErapPaFBFw3CcUtCTBOk5t5pnXi0kjV03WRLfWYwRiCnq8TWwgvY7Z1eNXTjN8ts7ftI0MeALYCIms0Pty5PsLtPVqqIcFCVUIcHJcUNQ3R4BYu_Oiii0iXAbSyLjyEZLFAM-IGmqjO4vR_4zXCfL7fD39lKv1ae3YOkD1GeltCRiL1TPsv9EYNJkwztns49O6NdJ98RSYsUldRvxETCS9xIYg"
              />
              <div className="absolute bottom-2 right-2 w-4 h-4 bg-primary rounded-full border-2 border-surface-container animate-pulse"></div>
            </div>

            {/* Identity & Meta */}
            <div className="flex-grow text-center md:text-left z-10">
              <div className="flex flex-col md:flex-row md:items-center gap-4 mb-2">
                <h1 className="font-display-lg-mobile md:font-display-lg text-display-lg-mobile md:text-display-lg text-white text-glow tracking-tight">
                  Elena Rostova
                </h1>
                <span className="font-label-caps text-label-caps uppercase bg-primary/10 text-primary px-3 py-1 border border-primary/20 rounded-full self-center md:self-auto backdrop-blur-md">
                  Directing Auteur
                </span>
              </div>
              <p className="font-body-lg text-body-lg text-on-surface-variant max-w-2xl mb-6">
                Visionary filmmaker specializing in high-concept neo-noir thrillers and character-driven psychological dramas. Cannes Grand Prix nominee.
              </p>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-4">
                <Link
                  href="/login"
                  className="bg-primary text-on-primary font-button-text text-button-text px-8 py-3 rounded-DEFAULT hover:bg-primary-fixed transition-colors flex items-center gap-2"
                >
                  <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
                    mail
                  </span>
                  Contact
                </Link>
                <Link
                  href="/membership"
                  className="bg-transparent border border-outline text-on-surface font-button-text text-button-text px-8 py-3 rounded-DEFAULT hover:border-primary hover:text-primary transition-colors flex items-center gap-2"
                >
                  <span className="material-symbols-outlined">contract</span>
                  View Terms
                </Link>
              </div>
            </div>

            {/* Quick Stats (Desktop Only) */}
            <div className="hidden lg:flex flex-col gap-6 pl-8 border-l border-white/10 z-10">
              <div>
                <p className="font-label-caps text-label-caps text-on-surface-variant uppercase mb-1">Availability</p>
                <p className="font-body-md text-body-md text-primary flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px]">calendar_today</span> Q3 2026
                </p>
              </div>
              <div>
                <p className="font-label-caps text-label-caps text-on-surface-variant uppercase mb-1">Location</p>
                <p className="font-body-md text-body-md text-on-surface flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px]">location_on</span> Berlin / LA
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Body Content Grid */}
      <section className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop mt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter">
          {/* Left Column (Bio & Skills) */}
          <div className="lg:col-span-4 flex flex-col gap-gutter">
            {/* Bio Card */}
            <div className="glass-panel p-6 rounded-lg flex flex-col gap-4">
              <div className="flex items-center gap-2 border-b border-white/5 pb-4">
                <span className="material-symbols-outlined text-primary">fingerprint</span>
                <h2 className="font-headline-sm text-headline-sm text-on-surface">Creative Thesis</h2>
              </div>
              <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
                My work explores the intersection of brutalist architecture and fragile human psychology. I approach production with a rigorous, almost mathematical precision, demanding high technical fidelity while allowing space for raw, unpolished performances.
              </p>
              <div className="mt-2 pt-4 border-t border-white/5">
                <p className="font-label-caps text-label-caps text-outline uppercase mb-2">Primary Focus</p>
                <p className="font-body-md text-body-md text-on-surface">Feature Films, Premium Limited Series</p>
              </div>
            </div>

            {/* Skills Card */}
            <div className="glass-panel p-6 rounded-lg flex flex-col gap-4">
              <div className="flex items-center gap-2 border-b border-white/5 pb-4">
                <span className="material-symbols-outlined text-primary">psychology</span>
                <h2 className="font-headline-sm text-headline-sm text-on-surface">Disciplines</h2>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <span className="border border-white/10 text-on-surface-variant font-label-caps text-label-caps px-3 py-1.5 rounded-full hover:border-primary/50 transition-colors cursor-default">
                  Method Directing
                </span>
                <span className="border border-white/10 text-on-surface-variant font-label-caps text-label-caps px-3 py-1.5 rounded-full hover:border-primary/50 transition-colors cursor-default">
                  Script Deconstruction
                </span>
                <span className="border border-white/10 text-on-surface-variant font-label-caps text-label-caps px-3 py-1.5 rounded-full hover:border-primary/50 transition-colors cursor-default">
                  Chiaroscuro Lighting
                </span>
                <span className="border border-white/10 text-on-surface-variant font-label-caps text-label-caps px-3 py-1.5 rounded-full hover:border-primary/50 transition-colors cursor-default">
                  Stunt Choreography
                </span>
                <span className="border border-white/10 text-on-surface-variant font-label-caps text-label-caps px-3 py-1.5 rounded-full hover:border-primary/50 transition-colors cursor-default">
                  VFX Integration
                </span>
              </div>
            </div>
          </div>

          {/* Right Column (Experience & Portfolio) */}
          <div className="lg:col-span-8 flex flex-col gap-gutter">
            {/* Portfolio Gallery Bento */}
            <div className="glass-panel p-6 rounded-lg">
              <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-6">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary">movie_filter</span>
                  <h2 className="font-headline-sm text-headline-sm text-on-surface">Visual Portfolio</h2>
                </div>
                <button className="font-button-text text-button-text text-primary hover:text-primary-fixed transition-colors flex items-center gap-1">
                  View Reel <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {/* Large Featured Item (Video Placeholder) */}
                <div className="col-span-2 row-span-2 relative rounded-DEFAULT overflow-hidden group border border-white/5 aspect-video md:aspect-auto">
                  <img
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    alt="Director's Reel 2024 frame"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuBE9vXLwAYpQJxXy59jlmVFqLL4TJQhFe5c-34lKfQ2EsMujK9VSid3Bwo8dCgvo8OtAyusWbD1uCuYd21qeaQbKQKs2QRRffvipFffrEfr7pSAARJI2EXdQQRf4NYtNYg2kEtn4GZwgbK8uU-bLK4pZeB6ZHOar7oRY_cn9vkpVVENWP_mxxN3Gd9QUWIww8BKVe2hLdguWxfRcnOd78gIWbxgJXafnASyxFfMSJ5wwQswBSbB6OAsgrqSIp8Qd4Fvi3oz8U2SoB_t"
                  />
                  <div className="absolute inset-0 bg-surface/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <div className="w-16 h-16 rounded-full bg-primary/90 flex items-center justify-center text-on-primary">
                      <span
                        className="material-symbols-outlined"
                        style={{ fontVariationSettings: "'FILL' 1", fontSize: "32px" }}
                      >
                        play_arrow
                      </span>
                    </div>
                  </div>
                  <div className="absolute bottom-0 left-0 w-full p-4 bg-gradient-to-t from-background to-transparent">
                    <p className="font-label-caps text-label-caps text-primary uppercase drop-shadow-md">
                      Director's Reel 2026
                    </p>
                  </div>
                </div>

                {/* Gallery Stills */}
                <div className="relative rounded-DEFAULT overflow-hidden group border border-white/5 aspect-square">
                  <img
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    alt="Cinematic still 1"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuAdO8LQuuSN0qgAFE1BmRaeQ_v2SsLBps-EiUmRNQXXb5-uH0S5FfuyKbQ2EDQOZs6Xk4VqpnEAAx4PkO85HKcPrGSGn3dMDukZ12pNPTcbupuseQkGDHiVFG5GUuitm5P0AT3F7RIxBpq25m3BBb4c_X0c59qUa2ziPtqJwOxOiBQiCnN_NcEgDNZ_61aEoV8k8DW9Ph4gg5us5EBT6tAUbzGFDKJ85Z04TLocMzWw7UIWBJM-nAi7pR5XpJ8BBI6dz1DBtLMPaD_B"
                  />
                </div>
                <div className="relative rounded-DEFAULT overflow-hidden group border border-white/5 aspect-square">
                  <img
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    alt="Cinematic still 2"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuDR4GLOsfcqqHsSfox3ekUWCzByMn1zbaRaNKAL-gBzVw-6wcIVWPxtYKJfpfP3m1LJDM2RZZOp9B5vLq_CjCE2znw4tdYnIU5bTxKFVSEhFsj6a4R3lHB4GM_IVPj-oOm6CeCx_DNzrC5CbZbeqBoDZPDguIOdhgH1sFISaWZQamH6be-JKm1r7mORnL5WDt2NamR4V4Px3xIHWL1Vx_lw-U4_cWoj_Mv0syHIr1ieD3ZVy1On0ZLq_vAjfEz8Kb0j-Czt7PDhybih"
                  />
                </div>
              </div>
            </div>

            {/* Experience Timeline */}
            <div className="glass-panel p-6 rounded-lg">
              <div className="flex items-center gap-2 border-b border-white/5 pb-4 mb-6">
                <span className="material-symbols-outlined text-primary">history</span>
                <h2 className="font-headline-sm text-headline-sm text-on-surface">Industry Record</h2>
              </div>
              <div className="pl-4 border-l border-white/10 relative space-y-8 pb-4">
                {/* Timeline Item 1 */}
                <div className="relative pl-6">
                  <div className="absolute w-2.5 h-2.5 bg-primary rounded-full -left-[5.5px] top-1.5 shadow-[0_0_10px_rgba(242,202,80,0.5)]"></div>
                  <p className="font-label-caps text-label-caps text-primary uppercase mb-1">2025 - Present</p>
                  <h3 className="font-headline-sm text-headline-sm text-on-surface mb-2">
                    "The Glass Protocol" (Feature Film)
                  </h3>
                  <p className="font-body-md text-body-md text-on-surface-variant mb-3">
                    Lead Director. $45M budget. A psychological thriller produced in partnership with Studio A. Currently in post-production.
                  </p>
                  <div className="flex gap-2">
                    <span className="bg-surface text-on-surface-variant text-[10px] uppercase font-label-caps px-2 py-1 rounded border border-white/5">
                      In Post
                    </span>
                    <span className="bg-surface text-on-surface-variant text-[10px] uppercase font-label-caps px-2 py-1 rounded border border-white/5">
                      Studio A
                    </span>
                  </div>
                </div>

                {/* Timeline Item 2 */}
                <div className="relative pl-6">
                  <div className="absolute w-2.5 h-2.5 bg-surface-variant rounded-full -left-[5.5px] top-1.5 border border-white/20"></div>
                  <p className="font-label-caps text-label-caps text-on-surface-variant uppercase mb-1">2023</p>
                  <h3 className="font-headline-sm text-headline-sm text-on-surface mb-2">
                    "Neon Rain" (Limited Series)
                  </h3>
                  <p className="font-body-md text-body-md text-on-surface-variant mb-3">
                    Directed episodes 1, 2, and the finale. Establishing the visual language for the 8-part sci-fi series. Won DGA Award for Outstanding Directorial Achievement.
                  </p>
                  <div className="flex gap-2">
                    <span className="bg-surface text-on-surface-variant text-[10px] uppercase font-label-caps px-2 py-1 rounded border border-white/5">
                      Released
                    </span>
                    <span className="bg-primary/10 text-primary text-[10px] uppercase font-label-caps px-2 py-1 rounded border border-primary/20 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[12px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                        emoji_events
                      </span>{" "}
                      DGA Winner
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

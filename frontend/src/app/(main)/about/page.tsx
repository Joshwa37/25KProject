import Link from "next/link";

export default function AboutPage() {
  return (
    <div className="flex-grow pt-6 sm:pt-8 pb-12 sm:pb-16 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full relative z-10">
      {/* Header Section */}
      <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-12">
        <div className="inline-flex items-center gap-2 px-3 py-1 mb-4 rounded-md border border-white/10 bg-white/[0.04] text-primary font-mono text-[11px] tracking-[0.18em] uppercase font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-primary" />
          About Our Platform
        </div>
        <h1 className="font-serif text-3xl sm:text-5xl md:text-6xl text-on-surface font-normal tracking-tight mb-4 sm:mb-6">
          Architects of <span className="italic text-primary">Modern Cinema</span>.
        </h1>
        <p className="font-sans text-champagne/90 text-sm sm:text-base md:text-lg max-w-2xl mx-auto leading-relaxed">
          Arishu Creators Hub is a global ecosystem built to bridge the gap between creative vision and cinematic execution, empowering filmmakers and the people who back them.
        </p>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 mb-10 sm:mb-14">
        {/* Left Column: About Us */}
        <div className="md:col-span-7 flex flex-col gap-6">
          <div className="bg-[#0E1014] border border-white/[0.08] p-8 rounded-xl flex flex-col gap-5 border-l-2 border-l-primary/80">
            <h2 className="font-serif text-xl sm:text-2xl text-on-surface font-normal flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">movie_filter</span>
              About Us
            </h2>
            <p className="font-sans text-xs sm:text-sm text-text-secondary leading-relaxed">
              Founded by a collective of filmmakers, technologists, and patrons of the arts, our platform provides a decentralized launchpad for projects that break conventional molds. We believe that groundbreaking stories shouldn&rsquo;t be gated by traditional bureaucratic studio systems.
            </p>
            <p className="font-sans text-xs sm:text-sm text-text-secondary leading-relaxed">
              By combining a state-of-the-art Talent Discovery module with a transparent crowdfunding system, we allow creators to retain full ownership of their intellectual property while building an active, engaged audience of backers from day one.
            </p>
            <div className="pt-4 border-t border-white/[0.08] relative z-10">
              <p className="font-mono text-[10px] text-primary uppercase tracking-widest mb-1">Screening Events</p>
              <p className="font-mono text-xs text-champagne leading-relaxed">
                Midlands Arts Centre (MAC), Birmingham &bull; The Short Spotlight Independent Showcase
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Client Information - Arishu Films */}
        <div className="md:col-span-5 flex flex-col gap-6">
          <div className="bg-[#0E1014] border border-white/[0.08] p-8 rounded-xl flex flex-col gap-5 relative overflow-hidden group">
            <h2 className="font-serif text-xl sm:text-2xl text-primary font-normal flex items-center gap-2 relative z-10">
              <span className="material-symbols-outlined">theater_comedy</span>
              Arishu Films
            </h2>
            <p className="font-sans text-xs sm:text-sm text-text-secondary leading-relaxed relative z-10">
              Arishu Films is our primary film production house partner. Specializing in high-concept independent feature films, premium series, and cinematic experiences, Arishu Films provides executive production services, legal infrastructure, and mentorship support to creators on our platform.
            </p>
            <div className="pt-4 border-t border-white/[0.08] relative z-10">
              <p className="font-mono text-[10px] text-primary uppercase tracking-widest mb-1">Main Hub</p>
              <p className="font-mono text-xs text-champagne">Birmingham, UK</p>
            </div>
          </div>
        </div>
      </div>

      {/* Values/Features Section */}
      <div className="mb-16 sm:mb-20">
        <div className="text-center mb-10 pb-4 border-b border-white/[0.08]">
          <div className="text-primary font-mono text-[11px] tracking-[0.2em] uppercase font-semibold mb-1">
            Our Foundation
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl text-on-surface font-normal tracking-tight">
            Our Core <span className="italic text-primary">Principles</span>
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-[#0E1014] border border-white/[0.08] hover:border-primary/40 transition-colors p-6 rounded-xl flex flex-col gap-3">
            <div className="w-10 h-10 rounded-md bg-white/[0.04] border border-white/10 flex items-center justify-center text-primary mb-1">
              <span className="material-symbols-outlined">diversity_3</span>
            </div>
            <h3 className="font-serif text-lg text-on-surface font-normal">Inclusion &amp; Access</h3>
            <p className="font-sans text-xs sm:text-sm text-text-secondary leading-relaxed">
              We democratize filmmaking by giving emerging actors and behind-the-scenes crew equal visibility alongside industry veterans.
            </p>
          </div>

          <div className="bg-[#0E1014] border border-white/[0.08] hover:border-primary/40 transition-colors p-6 rounded-xl flex flex-col gap-3">
            <div className="w-10 h-10 rounded-md bg-white/[0.04] border border-white/10 flex items-center justify-center text-primary mb-1">
              <span className="material-symbols-outlined">assured_workload</span>
            </div>
            <h3 className="font-serif text-lg text-on-surface font-normal">Absolute Transparency</h3>
            <p className="font-sans text-xs sm:text-sm text-text-secondary leading-relaxed">
              Every contribution is clearly accounted for, ensuring that backers and co-producers know exactly how their capital feeds the creative process.
            </p>
          </div>

          <div className="bg-[#0E1014] border border-white/[0.08] hover:border-primary/40 transition-colors p-6 rounded-xl flex flex-col gap-3">
            <div className="w-10 h-10 rounded-md bg-white/[0.04] border border-white/10 flex items-center justify-center text-primary mb-1">
              <span className="material-symbols-outlined">auto_awesome</span>
            </div>
            <h3 className="font-serif text-lg text-on-surface font-normal">Aesthetic Integrity</h3>
            <p className="font-sans text-xs sm:text-sm text-text-secondary leading-relaxed">
              We celebrate bold artistic visions, prioritizing visual flair, unique storytelling, and uncompromising auteur voice.
            </p>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="bg-[#0E1014] border border-white/[0.08] rounded-xl p-10 sm:p-12 text-center max-w-4xl mx-auto relative overflow-hidden">
        <h2 className="font-serif text-2xl sm:text-3xl text-on-surface font-normal mb-3">Ready to Create the Future?</h2>
        <p className="font-sans text-xs sm:text-sm text-text-secondary max-w-xl mx-auto mb-8 leading-relaxed">
          Join Arishu Creators Hub today. Showcase your profile as talent or fund the next masterpiece of independent cinema.
        </p>
        <div className="flex flex-wrap justify-center gap-4">
          <Link
            href="/talent"
            className="bg-primary text-[#08090B] hover:bg-gold-hover transition-colors font-mono font-semibold text-xs uppercase tracking-wider px-6 py-2.5 rounded-md"
          >
            Explore Talent
          </Link>
          <Link
            href="/login"
            className="border border-white/15 bg-white/[0.02] hover:bg-white/[0.06] text-on-surface transition-colors font-mono font-semibold text-xs uppercase tracking-wider px-6 py-2.5 rounded-md"
          >
            Join as Creator
          </Link>
        </div>
      </div>
    </div>
  );
}

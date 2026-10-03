import Link from "next/link";

export default function AboutPage() {
  return (
    <div className="flex-grow pt-6 sm:pt-8 pb-12 sm:pb-16 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full relative z-10">
      {/* Header Section */}
      <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-10">
        <div className="inline-block px-3 py-1 mb-4 sm:mb-6 rounded-full border border-primary/20 bg-primary/5 text-primary font-label-caps text-label-caps tracking-widest uppercase">
          About Our Platform
        </div>
        <h1 className="font-display-lg-mobile md:font-display-lg text-display-lg-mobile md:text-display-lg text-on-surface mb-4 sm:mb-6">
          Architects of Modern Cinema.
        </h1>
        <p className="font-body-lg text-body-lg text-on-surface-variant">
          Arishu Creators Hub is a global ecosystem built to bridge the gap between creative vision and cinematic execution, empowering filmmakers and the people who back them.
        </p>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 mb-10 sm:mb-12">
        {/* Left Column: About Us */}
        <div className="md:col-span-7 flex flex-col gap-6">
          <div className="glass-panel p-8 rounded-xl flex flex-col gap-6 border-l-4 border-l-primary">
            <h2 className="font-headline-md text-headline-md text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">movie_filter</span>
              About Us
            </h2>
            <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
              Founded by a collective of filmmakers, technologists, and patrons of the arts, our platform provides a decentralized launchpad for projects that break conventional molds. We believe that groundbreaking stories shouldn&rsquo;t be gated by traditional bureaucratic studio systems.
            </p>
            <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
              By combining a state-of-the-art Talent Discovery module with a transparent crowdfunding system, we allow creators to retain full ownership of their intellectual property while building an active, engaged audience of backers from day one.
            </p>
          </div>
        </div>

        {/* Right Column: Client Information - Arishu Films */}
        <div className="md:col-span-5 flex flex-col gap-6">
          <div className="glass-panel p-8 rounded-xl flex flex-col gap-6 border border-primary/30 relative overflow-hidden group">
            <div className="absolute -inset-10 bg-primary/5 blur-2xl rounded-full opacity-50 pointer-events-none"></div>
            <h2 className="font-headline-md text-headline-md text-primary flex items-center gap-2 relative z-10">
              <span className="material-symbols-outlined">theater_comedy</span>
              Arishu Films
            </h2>
            <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed relative z-10">
              Arishu Films is our primary film production house partner. Specializing in high-concept independent feature films, premium series, and cinematic experiences, Arishu Films provides executive production services, legal infrastructure, and mentorship support to creators on our platform.
            </p>
            <div className="pt-4 border-t border-white/15 relative z-10">
              <p className="font-label-caps text-label-caps text-primary uppercase mb-1">Production Hub</p>
              <p className="font-body-md text-body-md text-on-surface">Mumbai &bull; Berlin &bull; Tokyo</p>
            </div>
          </div>
        </div>
      </div>

      {/* Values/Features Section */}
      <div className="mb-20">
        <h2 className="font-headline-md text-headline-md text-on-surface text-center mb-12">Our Core Principles</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="glass-panel p-6 rounded-lg flex flex-col gap-3">
            <div className="w-10 h-10 rounded bg-primary/10 flex items-center justify-center text-primary mb-2">
              <span className="material-symbols-outlined">diversity_3</span>
            </div>
            <h3 className="font-headline-sm text-headline-sm text-on-surface text-lg">Inclusion & Access</h3>
            <p className="font-body-md text-body-md text-on-surface-variant text-sm leading-relaxed">
              We democratize filmmaking by giving emerging actors and behind-the-scenes crew equal visibility alongside industry veterans.
            </p>
          </div>

          <div className="glass-panel p-6 rounded-lg flex flex-col gap-3">
            <div className="w-10 h-10 rounded bg-primary/10 flex items-center justify-center text-primary mb-2">
              <span className="material-symbols-outlined">assured_workload</span>
            </div>
            <h3 className="font-headline-sm text-headline-sm text-on-surface text-lg">Absolute Transparency</h3>
            <p className="font-body-md text-body-md text-on-surface-variant text-sm leading-relaxed">
              Every rupee raised is tracked, ensuring that backers and co-producers know exactly how their capital feeds the creative process.
            </p>
          </div>

          <div className="glass-panel p-6 rounded-lg flex flex-col gap-3">
            <div className="w-10 h-10 rounded bg-primary/10 flex items-center justify-center text-primary mb-2">
              <span className="material-symbols-outlined">auto_awesome</span>
            </div>
            <h3 className="font-headline-sm text-headline-sm text-on-surface text-lg">Aesthetic Integrity</h3>
            <p className="font-body-md text-body-md text-on-surface-variant text-sm leading-relaxed">
              We celebrate bold artistic visions, prioritizing visual flair, unique storytelling, and uncompromising auteur voice.
            </p>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="glass-panel rounded-xl p-12 text-center max-w-4xl mx-auto border border-primary/20 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 to-transparent pointer-events-none"></div>
        <h2 className="font-headline-md text-headline-md text-on-surface mb-4">Ready to Create the Future?</h2>
        <p className="font-body-lg text-body-lg text-on-surface-variant max-w-2xl mx-auto mb-8">
          Join Arishu Creators Hub today. Showcase your profile as talent or fund the next masterpiece of independent cinema.
        </p>
        <div className="flex flex-wrap justify-center gap-4">
          <Link
            href="/talent"
            className="bg-primary text-on-primary hover:bg-primary-fixed active:scale-95 transition-all font-button-text text-button-text px-8 py-3 rounded shadow-lg shadow-primary/10"
          >
            Explore Talent
          </Link>
          <Link
            href="/login"
            className="border border-outline text-on-surface hover:border-primary hover:text-primary active:scale-95 transition-all font-button-text text-button-text px-8 py-3 rounded"
          >
            Join as Creator
          </Link>
        </div>
      </div>
    </div>
  );
}

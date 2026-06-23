import Link from "next/link";

export default function UserDashboardPage() {
  const activities = [
    {
      icon: "mail",
      text: (
        <>
          New message from <span className="text-secondary-container">Atlas Casting</span> regarding 'Project Neon'.
        </>
      ),
      time: "2 HOURS AGO",
    },
    {
      icon: "visibility",
      text: (
        <>
          Your Director's Reel was viewed by an anonymous{" "}
          <span className="text-primary font-semibold">Tier 1 Investor</span>.
        </>
      ),
      time: "5 HOURS AGO",
    },
    {
      icon: "check_circle",
      text: (
        <>
          Script draft for 'Midnight Sun' successfully archived to secure vault.
        </>
      ),
      time: "YESTERDAY",
    },
  ];

  return (
    <>
      {/* Page Header */}
      <header className="flex justify-between items-end pb-6 border-b border-white/5">
        <div>
          <p className="font-label-caps text-label-caps text-primary mb-2">AUTEUR OVERVIEW</p>
          <h2 className="font-headline-md text-headline-md text-on-surface tracking-tight">Welcome back, Director.</h2>
        </div>
        <div className="text-right">
          <p className="font-body-md text-body-md text-on-surface-variant">
            System Status: <span className="text-secondary-container font-semibold">Optimal</span>
          </p>
        </div>
      </header>

      {/* Bento Grid Layout */}
      <div className="grid grid-cols-12 gap-gutter">
        {/* Profile & Completion (Span 8) */}
        <section className="col-span-12 lg:col-span-8 bg-surface-container/80 backdrop-blur-xl border border-white/5 rounded-2xl p-8 relative overflow-hidden group">
          {/* Subtle gradient glow inside card */}
          <div className="absolute -right-20 -top-20 w-64 h-64 bg-primary/10 rounded-full blur-[80px] group-hover:bg-primary/20 transition-all duration-700"></div>
          <div className="flex flex-col md:flex-row gap-8 items-start relative z-10">
            {/* Avatar */}
            <div className="w-24 h-24 rounded-full border-2 border-surface-variant overflow-hidden shrink-0">
              <img
                className="w-full h-full object-cover"
                alt="Elias Vance headshot"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuAvKNlRkb1kuumtVWOQecKBletj4K2h5XCy5giEr6c5mwUbfpRc_LxYEUeYkHp647ELczJ_FIy-objnthfjev8D45ycIzl42CM75QSM63YX1HwmqDqv_DGehMDyl0tXcl2iktoP8jYXoOq6vHWaOyfLxX1Vm31TmT6qbP4WZg9VCiv90DlEgK-42lzzCbl90AbxVwYxWOYWmP3X8R23rPf9F4Wg3jjGzGscV97lnym7PpJu318aGLTtjZFgYGc8r_Qg_ba5a5BVyRmi"
              />
            </div>
            <div className="flex-grow w-full">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h3 className="font-headline-sm text-headline-sm text-on-surface">Elias Vance</h3>
                  <p className="font-body-md text-body-md text-on-surface-variant mt-1">Independent Filmmaker &amp; Writer</p>
                </div>
                <span className="bg-surface-variant/50 text-on-surface-variant font-label-caps text-label-caps px-3 py-1.5 rounded-full border border-white/10">
                  ID: CV-8842
                </span>
              </div>
              {/* Completion Bar */}
              <div className="mt-8">
                <div className="flex justify-between mb-2">
                  <span className="font-label-caps text-label-caps text-on-surface-variant">PORTFOLIO COMPLETION</span>
                  <span className="font-label-caps text-label-caps text-primary">0%</span>
                </div>
                <div className="h-1.5 w-full bg-surface-variant rounded-full overflow-hidden">
                  <div className="h-full bg-secondary-container w-[0%] rounded-full shadow-[0_0_10px_rgba(75,142,255,0.5)]"></div>
                </div>
                <p className="font-body-md text-body-md text-on-surface-variant text-sm mt-3">
                  Add a demo reel to reach 100% and unlock Investor Matching.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Membership Status (Span 4) */}
        <section className="col-span-12 lg:col-span-4 bg-surface-container/80 backdrop-blur-xl border border-primary/20 rounded-2xl p-8 relative flex flex-col justify-between overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-surface-container via-primary/50 to-surface-container"></div>
          <div>
            <div className="flex justify-between items-center mb-6">
              <span className="material-symbols-outlined text-primary text-3xl">workspace_premium</span>
              <span className="bg-primary/10 text-primary font-label-caps text-label-caps px-3 py-1 rounded border border-primary/20">
                PRO TIER
              </span>
            </div>
            <h3 className="font-headline-sm text-headline-sm text-on-surface mb-2">Auteur Professional</h3>
            <p className="font-body-md text-body-md text-on-surface-variant text-sm">
              Unlimited high-res portfolio uploads and priority placement in venture searches.
            </p>
          </div>
          <div className="mt-8 pt-6 border-t border-white/5">
            <p className="font-label-caps text-label-caps text-on-surface-variant mb-1">NEXT BILLING CYCLE</p>
            <p className="font-body-md text-body-md text-on-surface">November 15, 2026</p>
          </div>
        </section>

        {/* Quick Actions Grid (Span 8) */}
        <section className="col-span-12 lg:col-span-8 flex flex-col gap-4">
          <h3 className="font-label-caps text-label-caps text-on-surface-variant mb-2">QUICK ACTIONS</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Action 1 */}
            <Link
              href="/portfolio"
              className="group bg-surface-container-low border border-white/5 hover:border-primary/50 rounded-xl p-6 text-left transition-all duration-300 relative overflow-hidden flex flex-col h-full"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-primary/0 to-primary/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
              <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary mb-4 transition-colors">
                edit_document
              </span>
              <span className="font-button-text text-button-text text-on-surface block mb-1">Update Portfolio</span>
              <span className="font-body-md text-body-md text-sm text-on-surface-variant block mt-auto">
                Upload latest stills &amp; reels.
              </span>
            </Link>
            {/* Action 2 */}
            <Link
              href="/talentdiscovery"
              className="group bg-surface-container-low border border-white/5 hover:border-secondary-container/50 rounded-xl p-6 text-left transition-all duration-300 relative overflow-hidden flex flex-col h-full"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-secondary-container/0 to-secondary-container/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
              <span className="material-symbols-outlined text-on-surface-variant group-hover:text-secondary-container mb-4 transition-colors">
                group
              </span>
              <span className="font-button-text text-button-text text-on-surface block mb-1">Browse Talent</span>
              <span className="font-body-md text-body-md text-sm text-on-surface-variant block mt-auto">
                Find crew for your next project.
              </span>
            </Link>
            {/* Action 3 */}
            <Link
              href="/registration#register"
              className="group bg-surface-container-low border border-white/5 hover:border-primary/50 rounded-xl p-6 text-left transition-all duration-300 relative overflow-hidden flex flex-col h-full"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-primary/0 to-primary/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
              <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary mb-4 transition-colors">
                movie
              </span>
              <span className="font-button-text text-button-text text-on-surface block mb-1">Start Campaign</span>
              <span className="font-body-md text-body-md text-sm text-on-surface-variant block mt-auto">
                Draft a new venture proposal.
              </span>
            </Link>
          </div>
        </section>

        {/* Recent Activity Feed (Span 4) */}
        <section className="col-span-12 lg:col-span-4 bg-surface-container/80 backdrop-blur-xl border border-white/5 rounded-2xl p-6 flex flex-col">
          <div className="flex justify-between items-center mb-6 pb-4 border-b border-white/5">
            <h3 className="font-label-caps text-label-caps text-on-surface-variant">RECENT ACTIVITY</h3>
            <button className="text-primary hover:text-primary-container transition-colors">
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>
                more_horiz
              </span>
            </button>
          </div>
          <div className="flex flex-col gap-6 flex-1">
            {activities.map((act, index) => (
              <div key={index} className="flex gap-4 items-start group cursor-default">
                <div className="mt-1 w-8 h-8 rounded-full bg-surface-variant/50 flex items-center justify-center border border-white/5 group-hover:border-primary/30 transition-colors shrink-0">
                  <span className="material-symbols-outlined text-on-surface-variant text-sm group-hover:text-primary transition-colors">
                    {act.icon}
                  </span>
                </div>
                <div>
                  <p className="font-body-md text-body-md text-on-surface text-sm">{act.text}</p>
                  <p className="font-label-caps text-label-caps text-on-surface-variant text-[10px] mt-2">{act.time}</p>
                </div>
              </div>
            ))}
          </div>
          <button className="mt-6 w-full py-3 border border-outline-variant text-on-surface rounded-lg font-button-text text-button-text hover:bg-white/5 transition-colors">
            View All Activity
          </button>
        </section>
      </div>
    </>
  );
}

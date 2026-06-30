import Link from "next/link";

export default function PremiumMembershipPage() {
  const features = [
    "Verified Professional Status",
    "Unlimited High-Res Storage",
    "Priority Search Placement",
    "Priority Casting Placement",
    "Featured Profile Spotlight",
  ];

  return (
    <div className="flex-grow pt-12 pb-24 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full relative z-10">
      {/* Header Section */}
      <div className="text-center max-w-3xl mx-auto mb-10">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 mb-6 rounded-full border border-primary/20 bg-primary/5 text-primary font-label-caps text-xs tracking-widest uppercase">
          <span className="material-symbols-outlined text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }}>
            crown
          </span>
          Premium Membership
        </div>
        <h1 className="font-display-lg-mobile md:font-display-lg text-display-lg-mobile md:text-display-lg text-on-surface mb-6 font-bold">
          Elevate <span className="text-primary">Your Craft.</span>
        </h1>
        <p className="font-body-lg text-body-lg text-on-surface-variant/80 max-w-2xl mx-auto">
          Join an elite ecosystem designed for film professionals and visionary investors. Select the tier that matches your cinematic ambition.
        </p>
      </div>

      {/* Decorative Star Divider */}
      <div className="flex items-center justify-center gap-4 my-10 max-w-md mx-auto">
        <div className="h-[1px] bg-gradient-to-r from-transparent to-primary/40 flex-grow"></div>
        <span className="text-primary text-sm">✦</span>
        <div className="h-[1px] bg-gradient-to-l from-transparent to-primary/40 flex-grow"></div>
      </div>

      {/* Pricing Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto items-stretch">
        {/* Monthly Tier */}
        <div className="glass-panel rounded-2xl p-8 flex flex-col h-full border border-white/5 bg-surface-container/20 relative overflow-hidden group hover:border-primary/20 transition-all duration-300">
          <div className="mb-8">
            {/* Hexagon Star Badge */}
            <div className="relative w-12 h-12 flex items-center justify-center mb-6">
              <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full text-primary/40 group-hover:text-primary transition-colors duration-300" fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round">
                <path d="M 50,5 L 89,27.5 L 89,72.5 L 50,95 L 11,72.5 L 11,27.5 Z" />
              </svg>
              <span className="material-symbols-outlined text-primary text-xl relative z-10" style={{ fontVariationSettings: "'FILL' 1" }}>
                star
              </span>
            </div>

            <h3 className="font-headline-sm text-headline-sm text-on-surface mb-2 font-semibold">Premium Monthly</h3>
            <div className="flex items-baseline gap-1 mt-3">
              <span className="font-headline-md text-headline-md text-on-surface font-bold text-4xl">₹50</span>
              <span className="font-body-md text-body-md text-on-surface-variant/70">/month</span>
            </div>
            <p className="font-body-md text-body-md text-on-surface-variant/80 mt-4 min-h-[48px]">
              The complete suite for established professionals, billed monthly.
            </p>
          </div>

          <div className="h-[1px] bg-white/10 w-full my-6"></div>

          <ul className="space-y-4 mb-8 flex-grow">
            {features.map((feature, i) => (
              <li key={i} className="flex items-start gap-3">
                <div className="flex-shrink-0 w-5 h-5 rounded-full border border-primary/40 flex items-center justify-center bg-primary/5 text-primary mt-0.5">
                  <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span className="font-body-md text-body-md text-on-surface/90">{feature}</span>
              </li>
            ))}
          </ul>

          <Link
            href="/checkout?tier=premium_monthly"
            className="w-full py-3.5 px-6 rounded-lg border border-primary/40 text-primary font-button-text text-button-text font-semibold hover:bg-primary/10 hover:border-primary transition-all duration-300 flex items-center justify-center text-center shadow-sm"
          >
            Subscribe Monthly
          </Link>
        </div>

        {/* Yearly Tier (Featured) */}
        <div className="glass-panel rounded-2xl p-8 flex flex-col h-full border border-primary/50 relative overflow-hidden group shadow-[0_0_35px_rgba(242,202,80,0.18)] bg-surface-container/30">
          {/* Best Value Banner */}
          <div className="absolute top-0 right-0 bg-[#e9c349] text-black font-label-caps text-[10px] tracking-wider font-bold px-4 py-1.5 rounded-bl-xl uppercase shadow-md z-20">
            Best Value
          </div>

          <div className="mb-8 relative z-10">
            {/* Hexagon Crown Badge */}
            <div className="relative w-12 h-12 flex items-center justify-center mb-6">
              <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full text-primary" fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round">
                <path d="M 50,5 L 89,27.5 L 89,72.5 L 50,95 L 11,72.5 L 11,27.5 Z" />
              </svg>
              <svg viewBox="0 0 100 100" className="w-5 h-5 text-primary relative z-10" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 75 L80 75 M25 75 L75 75 L80 40 L60 52 L50 32 L40 52 L20 40 Z" />
              </svg>
            </div>

            <h3 className="font-headline-sm text-headline-sm text-primary mb-2 font-semibold">Premium Yearly</h3>
            <div className="flex items-baseline gap-1 mt-3">
              <span className="font-headline-md text-headline-md text-on-surface font-bold text-4xl">₹600</span>
              <span className="font-body-md text-body-md text-on-surface-variant/70">/year</span>
            </div>
            <p className="font-body-md text-body-md text-on-surface-variant/80 mt-4 min-h-[48px]">
              The complete suite for established professionals, billed annually.
            </p>
          </div>

          <div className="h-[1px] bg-white/10 w-full my-6"></div>

          <ul className="space-y-4 mb-8 flex-grow relative z-10">
            {features.map((feature, i) => (
              <li key={i} className="flex items-start gap-3">
                <div className="flex-shrink-0 w-5 h-5 rounded-full border border-primary/40 flex items-center justify-center bg-primary/5 text-primary mt-0.5">
                  <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span className="font-body-md text-body-md text-on-surface/90">{feature}</span>
              </li>
            ))}
          </ul>

          <Link
            href="/checkout?tier=premium_yearly"
            className="w-full py-3.5 px-6 rounded-lg bg-gradient-to-r from-[#e9c349] to-[#ffe088] text-[#0F1115] font-button-text text-button-text font-bold hover:brightness-110 hover:shadow-[0_0_20px_rgba(242,202,80,0.3)] transition-all duration-300 active:scale-98 flex items-center justify-center text-center relative z-10 shadow-lg"
          >
            Subscribe Yearly
          </Link>
        </div>
      </div>

      {/* Trust Badges Container */}
      <div className="border border-white/10 rounded-2xl bg-surface-container/10 p-6 md:p-8 grid grid-cols-1 md:grid-cols-4 gap-8 max-w-5xl mx-auto mt-20 relative z-10">
        {/* Badge 1 */}
        <div className="flex items-start gap-4 md:border-r md:border-white/10 md:pr-4 last:border-none">
          <span className="material-symbols-outlined text-primary text-[28px] flex-shrink-0">
            gpp_good
          </span>
          <div>
            <h4 className="font-semibold text-on-surface text-sm mb-1">Secure & Trusted</h4>
            <p className="text-xs text-on-surface-variant/80 leading-relaxed">
              Your data is 100% protected with bank-level security.
            </p>
          </div>
        </div>

        {/* Badge 2 */}
        <div className="flex items-start gap-4 md:border-r md:border-white/10 md:pr-4 last:border-none">
          <span className="material-symbols-outlined text-primary text-[28px] flex-shrink-0">
            headset_mic
          </span>
          <div>
            <h4 className="font-semibold text-on-surface text-sm mb-1">Priority Support</h4>
            <p className="text-xs text-on-surface-variant/80 leading-relaxed">
              Get dedicated support whenever you need it.
            </p>
          </div>
        </div>

        {/* Badge 3 */}
        <div className="flex items-start gap-4 md:border-r md:border-white/10 md:pr-4 last:border-none">
          <span className="material-symbols-outlined text-primary text-[28px] flex-shrink-0">
            rocket_launch
          </span>
          <div>
            <h4 className="font-semibold text-on-surface text-sm mb-1">More Visibility</h4>
            <p className="text-xs text-on-surface-variant/80 leading-relaxed">
              Get discovered by top filmmakers & investors.
            </p>
          </div>
        </div>

        {/* Badge 4 */}
        <div className="flex items-start gap-4">
          <span className="material-symbols-outlined text-primary text-[28px] flex-shrink-0">
            workspace_premium
          </span>
          <div>
            <h4 className="font-semibold text-on-surface text-sm mb-1">Grow Your Network</h4>
            <p className="text-xs text-on-surface-variant/80 leading-relaxed">
              Connect with industry leaders worldwide.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

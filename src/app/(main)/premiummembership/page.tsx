import Link from "next/link";

export default function PremiumMembershipPage() {
  return (
    <div className="flex-grow pt-12 pb-24 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full relative z-10">
      {/* Header Section */}
      <div className="text-center max-w-3xl mx-auto mb-20">
        <div className="inline-block px-3 py-1 mb-6 rounded-full border border-primary/20 bg-primary/5 text-primary font-label-caps text-label-caps tracking-widest uppercase">
          Premium Membership
        </div>
        <h1 className="font-display-lg-mobile md:font-display-lg text-display-lg-mobile md:text-display-lg text-on-surface mb-6">
          Elevate Your Craft.
        </h1>
        <p className="font-body-lg text-body-lg text-on-surface-variant">
          Join an elite ecosystem designed for film professionals and visionary investors. Select the tier that matches your cinematic ambition.
        </p>
      </div>

      {/* Pricing Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto items-center">
        {/* Monthly Tier */}
        <div className="glass-panel rounded-xl p-8 flex flex-col h-full opacity-90 hover:opacity-100 transition-opacity">
          <div className="mb-8">
            <h3 className="font-headline-sm text-headline-sm text-on-surface mb-2">Premium Monthly</h3>
            <div className="flex items-baseline gap-1">
              <span className="font-headline-md text-headline-md text-on-surface">₹50</span>
              <span className="font-body-md text-body-md text-on-surface-variant">/month</span>
            </div>
            <p className="font-body-md text-body-md text-on-surface-variant mt-4">
              The complete suite for established professionals, billed monthly.
            </p>
          </div>
          <ul className="space-y-4 mb-8 flex-grow">
            <li className="flex items-start gap-3">
              <span className="material-symbols-outlined text-primary text-[20px] mt-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>
                star
              </span>
              <span className="font-body-md text-body-md text-on-surface font-semibold">Verified Professional Badge</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="material-symbols-outlined text-primary text-[20px] mt-0.5">check</span>
              <span className="font-body-md text-body-md text-on-surface">Unlimited High-Res Storage</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="material-symbols-outlined text-primary text-[20px] mt-0.5">check</span>
              <span className="font-body-md text-body-md text-on-surface">Priority Search Placement</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="material-symbols-outlined text-primary text-[20px] mt-0.5">check</span>
              <span className="font-body-md text-body-md text-on-surface">0% Platform Fee on Ventures</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="material-symbols-outlined text-primary text-[20px] mt-0.5">check</span>
              <span className="font-body-md text-body-md text-on-surface">Direct Messaging Network Access</span>
            </li>
          </ul>
          <Link
            href="/paymentdonation"
            className="w-full py-3 px-6 rounded border border-white/20 text-on-surface font-button-text text-button-text hover:bg-white/10 transition-colors flex items-center justify-center"
          >
            Subscribe Monthly
          </Link>
        </div>

        {/* Yearly Tier (Featured) */}
        <div className="glass-panel rounded-xl p-10 flex flex-col h-full border border-primary/40 relative overflow-hidden group shadow-2xl shadow-black/50 scale-105">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent pointer-events-none"></div>
          <div className="absolute top-0 right-0 bg-primary text-on-primary font-label-caps text-label-caps px-4 py-1.5 rounded-bl-lg rounded-tr-xl">
            Best Value
          </div>
          <div className="mb-8 relative z-10">
            <h3 className="font-headline-sm text-headline-sm text-primary mb-2">Premium Yearly</h3>
            <div className="flex items-baseline gap-1">
              <span className="font-headline-md text-headline-md text-on-surface">₹600</span>
              <span className="font-body-md text-body-md text-on-surface-variant">/year</span>
            </div>
            <p className="font-body-md text-body-md text-on-surface-variant mt-4">
              The complete suite for established professionals, billed annually.
            </p>
          </div>
          <ul className="space-y-4 mb-8 flex-grow relative z-10">
            <li className="flex items-start gap-3">
              <span className="material-symbols-outlined text-primary text-[20px] mt-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>
                star
              </span>
              <span className="font-body-md text-body-md text-on-surface font-semibold">Verified Professional Badge</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="material-symbols-outlined text-primary text-[20px] mt-0.5">check</span>
              <span className="font-body-md text-body-md text-on-surface">Unlimited High-Res Storage</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="material-symbols-outlined text-primary text-[20px] mt-0.5">check</span>
              <span className="font-body-md text-body-md text-on-surface">Priority Search Placement</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="material-symbols-outlined text-primary text-[20px] mt-0.5">check</span>
              <span className="font-body-md text-body-md text-on-surface">0% Platform Fee on Ventures</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="material-symbols-outlined text-primary text-[20px] mt-0.5">check</span>
              <span className="font-body-md text-body-md text-on-surface">Direct Messaging Network Access</span>
            </li>
          </ul>
          <Link
            href="/paymentdonation"
            className="w-full py-4 px-6 rounded bg-primary text-on-primary font-button-text text-button-text hover:bg-primary/90 transition-colors active:scale-95 shadow-lg shadow-primary/20 flex items-center justify-center relative z-10"
          >
            Subscribe Yearly
          </Link>
        </div>
      </div>
    </div>
  );
}

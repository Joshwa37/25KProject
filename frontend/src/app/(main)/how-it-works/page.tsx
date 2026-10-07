import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: `How It Works — ${SITE.name}`,
  description: `How film fundraising works on ${SITE.shortName}: creating a campaign, review and approval, contributing, fees and payouts.`,
};

/**
 * Describes the real lifecycle the platform implements — draft, submitted,
 * review, approved, funding — rather than a marketing abstraction. If the
 * lifecycle changes, this page must change with it.
 */
const CREATOR_STEPS = [
  {
    n: "01",
    icon: "edit_document",
    title: "Build your project",
    body: "Add your film's title, story, genre, funding target and campaign duration, and upload a cover image. Save it as a draft and keep working until it is ready — nothing is public yet.",
  },
  {
    n: "02",
    icon: "account_balance",
    title: "Add payout details",
    body: "The first time you create a campaign we ask for the account that funds should settle to. These details stay private to your account and are never shown on your public profile.",
  },
  {
    n: "03",
    icon: "rate_review",
    title: "Submit for review",
    body: "Every campaign is checked before it can take money. This is what keeps the directory trustworthy for the people contributing — no campaign can publish or collect funds on its own say-so.",
  },
  {
    n: "04",
    icon: "rocket_launch",
    title: "Go live",
    body: "Once approved, your campaign appears in the public directory and can receive contributions. You can extend the deadline while it runs, or close it early.",
  },
  {
    n: "05",
    icon: "payments",
    title: "Get paid",
    body: "Confirmed contributions settle to your connected payout account through our payment provider. Timing depends on settlement and verification checks, so no fixed payout date is guaranteed.",
  },
];

const SUPPORTER_STEPS = [
  {
    n: "01",
    icon: "search",
    title: "Find a project",
    body: "Browse live campaigns and read the story, the funding target, how much has been raised and how long is left.",
  },
  {
    n: "02",
    icon: "volunteer_activism",
    title: "Choose your amount",
    body: "Enter what you would like to contribute. You can add a message of support, and contribute anonymously if you prefer.",
  },
  {
    n: "03",
    icon: "lock",
    title: "Pay securely",
    body: "You are taken to our payment provider's secure checkout. Your card details go directly to them and never touch our servers.",
  },
  {
    n: "04",
    icon: "verified",
    title: "It gets confirmed",
    body: "We credit the campaign only once the payment provider confirms the payment, not when your browser returns. That is why a total can take a moment to move — and why it is accurate when it does.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="flex-grow pt-8 sm:pt-10 md:pt-12 pb-16 sm:pb-20 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full relative z-10 text-left">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-14">
        <div className="inline-flex items-center gap-2 px-3 py-1 mb-4 rounded-md border border-white/10 bg-white/[0.04] text-primary font-mono text-[11px] tracking-[0.18em] uppercase font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-primary" />
          Platform Architecture
        </div>
        <h1 className="font-serif text-3xl sm:text-5xl text-on-surface mb-3 font-normal tracking-tight">
          From Script to Screen, <span className="italic text-primary">Funded in the Open</span>.
        </h1>
        <p className="font-sans text-xs sm:text-sm md:text-base text-text-secondary leading-relaxed">
          {SITE.shortName} connects filmmakers with the audiences who believe in independent storytelling.
          Here is exactly what happens at each step — for creators and for supporters.
        </p>
      </div>

      {/* Creator journey */}
      <section className="mb-12 sm:mb-16">
        <div className="mb-6 pb-3 border-b border-white/[0.08] flex items-center justify-between">
          <h2 className="font-serif text-xl sm:text-2xl text-on-surface font-normal flex items-center gap-2.5">
            <span className="material-symbols-outlined text-primary text-xl" aria-hidden="true">
              movie_filter
            </span>
            For Filmmakers &amp; Creators
          </h2>
          <span className="text-xs font-mono text-champagne/80 uppercase tracking-wider">5 Production Steps</span>
        </div>
        <ol className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
          {CREATOR_STEPS.map((step) => (
            <li
              key={step.n}
              className="bg-[#0E1014] rounded-xl p-5 border border-white/[0.08] hover:border-primary/40 transition-colors flex flex-col gap-2.5 relative"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-primary font-semibold">
                  {step.n}
                </span>
                <span
                  className="material-symbols-outlined text-primary text-lg"
                  aria-hidden="true"
                >
                  {step.icon}
                </span>
              </div>
              <h3 className="font-serif text-base text-on-surface font-normal">{step.title}</h3>
              <p className="font-sans text-xs text-text-secondary leading-relaxed">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
        <div className="mt-6">
          <Link
            href="/creator/campaigns"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-primary text-[#08090B] font-mono font-semibold text-xs uppercase tracking-wider rounded-md hover:bg-gold-hover transition-colors"
          >
            <span>Start a Campaign</span>
            <span className="material-symbols-outlined text-sm" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      </section>

      {/* Supporter journey */}
      <section className="mb-12 sm:mb-16">
        <div className="mb-6 pb-3 border-b border-white/[0.08] flex items-center justify-between">
          <h2 className="font-serif text-xl sm:text-2xl text-on-surface font-normal flex items-center gap-2.5">
            <span className="material-symbols-outlined text-primary text-xl" aria-hidden="true">
              volunteer_activism
            </span>
            For Community Supporters
          </h2>
          <span className="text-xs font-mono text-champagne/80 uppercase tracking-wider">4 Patron Steps</span>
        </div>
        <ol className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {SUPPORTER_STEPS.map((step) => (
            <li
              key={step.n}
              className="bg-[#0E1014] rounded-xl p-5 border border-white/[0.08] hover:border-primary/40 transition-colors flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-primary font-semibold">
                  {step.n}
                </span>
                <span
                  className="material-symbols-outlined text-primary text-lg"
                  aria-hidden="true"
                >
                  {step.icon}
                </span>
              </div>
              <h3 className="font-serif text-base text-on-surface font-normal">{step.title}</h3>
              <p className="font-sans text-xs text-text-secondary leading-relaxed">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
        <div className="mt-6">
          <Link
            href="/campaigns"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 border border-white/15 bg-white/[0.02] hover:bg-white/[0.06] text-on-surface font-mono font-semibold text-xs uppercase tracking-wider rounded-md transition-colors"
          >
            <span>Browse Live Campaigns</span>
            <span className="material-symbols-outlined text-sm" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      </section>

      {/* The honest bit */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#0E1014] rounded-xl p-6 sm:p-8 border border-white/[0.08] border-l-2 border-l-primary/80 flex flex-col gap-3">
          <h2 className="font-serif text-lg text-on-surface font-normal flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-lg" aria-hidden="true">
              percent
            </span>
            What it costs
          </h2>
          <p className="font-sans text-xs sm:text-sm text-text-secondary leading-relaxed">
            Our platform fee on fundraising transactions is currently{" "}
            <strong className="text-on-surface font-semibold">{SITE.platformFeePercent}%</strong>, unless stated
            otherwise.
          </p>
          <p className="font-sans text-xs sm:text-sm text-text-secondary leading-relaxed">
            Payment provider fees, currency conversion, international payment fees, payout fees and
            taxes may apply separately, so the amount a creator receives can be less than the total
            contributed.
          </p>
          <Link
            href="/terms#payment-and-platform-fees"
            className="font-mono text-xs text-primary hover:underline flex items-center gap-1 w-fit mt-2 font-medium"
          >
            <span>Read the fee terms</span>
            <span className="material-symbols-outlined text-sm" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>

        <div className="bg-[#0E1014] rounded-xl p-6 sm:p-8 border border-white/[0.08] border-l-2 border-l-primary/80 flex flex-col gap-3">
          <h2 className="font-serif text-lg text-on-surface font-normal flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-lg" aria-hidden="true">
              info
            </span>
            A contribution is not an investment
          </h2>
          <p className="font-sans text-xs sm:text-sm text-text-secondary leading-relaxed">
            Supporting a film on {SITE.shortName} is exactly that — support. It does not give you
            ownership, equity, shares, a share of profits, interest or any guaranteed return.
          </p>
          <p className="font-sans text-xs sm:text-sm text-text-secondary leading-relaxed">
            Films can be delayed, or never finished at all. Please read a campaign carefully and
            only contribute what you are comfortable contributing.
          </p>
          <Link
            href="/terms#no-investment-or-guaranteed-return"
            className="font-mono text-xs text-primary hover:underline flex items-center gap-1 w-fit mt-2 font-medium"
          >
            <span>Read the full position</span>
            <span className="material-symbols-outlined text-sm" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
}

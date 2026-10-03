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
    <div className="flex-grow pt-6 sm:pt-8 md:pt-10 pb-12 sm:pb-16 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full relative z-10">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-12">
        <div className="inline-block px-3 py-1 mb-6 rounded-full border border-primary/20 bg-primary/5 text-primary font-label-caps text-label-caps tracking-widest uppercase">
          How It Works
        </div>
        <h1 className="font-display-lg-mobile md:font-display-lg text-display-lg-mobile md:text-display-lg text-on-surface mb-6 text-balance">
          From script to screen, funded in the open.
        </h1>
        <p className="font-body-lg text-body-lg text-on-surface-variant">
          {SITE.shortName} connects filmmakers with the people who want to see their work made.
          Here is exactly what happens at each step — for creators and for supporters.
        </p>
      </div>

      {/* Creator journey */}
      <section className="mb-10 sm:mb-14">
        <h2 className="font-headline-md text-headline-md text-on-surface mb-6 flex items-center gap-3">
          <span className="material-symbols-outlined text-primary" aria-hidden="true">
            movie_filter
          </span>
          For filmmakers
        </h2>
        <ol className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
          {CREATOR_STEPS.map((step) => (
            <li
              key={step.n}
              className="glass-panel rounded-2xl p-6 border border-white/5 hover:border-primary/20 transition-all duration-300 flex flex-col gap-3 relative overflow-hidden"
            >
              <span className="font-label-caps text-label-caps text-primary/50 tabular-nums">
                {step.n}
              </span>
              <span
                className="material-symbols-outlined text-primary text-[26px]"
                aria-hidden="true"
              >
                {step.icon}
              </span>
              <h3 className="font-headline-sm text-base text-on-surface font-bold">{step.title}</h3>
              <p className="font-body-md text-sm text-on-surface-variant/80 leading-relaxed">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
        <div className="mt-6">
          <Link
            href="/creator/campaigns"
            className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-[#0F1115] font-button-text text-button-text font-bold rounded-lg hover:brightness-110 transition-all"
          >
            Start a campaign
            <span className="material-symbols-outlined text-sm" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      </section>

      {/* Supporter journey */}
      <section className="mb-10 sm:mb-14">
        <h2 className="font-headline-md text-headline-md text-on-surface mb-6 flex items-center gap-3">
          <span className="material-symbols-outlined text-primary" aria-hidden="true">
            favorite
          </span>
          For supporters
        </h2>
        <ol className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {SUPPORTER_STEPS.map((step) => (
            <li
              key={step.n}
              className="glass-panel rounded-2xl p-6 border border-white/5 hover:border-primary/20 transition-all duration-300 flex flex-col gap-3"
            >
              <span className="font-label-caps text-label-caps text-primary/50 tabular-nums">
                {step.n}
              </span>
              <span
                className="material-symbols-outlined text-primary text-[26px]"
                aria-hidden="true"
              >
                {step.icon}
              </span>
              <h3 className="font-headline-sm text-base text-on-surface font-bold">{step.title}</h3>
              <p className="font-body-md text-sm text-on-surface-variant/80 leading-relaxed">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
        <div className="mt-6">
          <Link
            href="/campaigns"
            className="inline-flex items-center gap-2 px-6 py-3 border border-white/10 text-on-surface hover:text-primary hover:border-primary/50 font-button-text text-button-text rounded-lg transition-all"
          >
            Browse live campaigns
            <span className="material-symbols-outlined text-sm" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      </section>

      {/* The honest bit */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass-panel rounded-xl p-8 border-l-4 border-l-primary flex flex-col gap-4">
          <h2 className="font-headline-sm text-headline-sm text-on-surface flex items-center gap-2">
            <span className="material-symbols-outlined text-primary" aria-hidden="true">
              percent
            </span>
            What it costs
          </h2>
          <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
            Our platform fee on fundraising transactions is currently{" "}
            <strong className="text-on-surface">{SITE.platformFeePercent}%</strong>, unless stated
            otherwise.
          </p>
          <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
            Payment provider fees, currency conversion, international payment fees, payout fees and
            taxes may apply separately, so the amount a creator receives can be less than the total
            contributed.
          </p>
          <Link
            href="/terms#payment-and-platform-fees"
            className="font-button-text text-button-text text-primary hover:underline flex items-center gap-1 w-fit mt-auto"
          >
            Read the fee terms
            <span className="material-symbols-outlined text-sm" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>

        <div className="glass-panel rounded-xl p-8 border-l-4 border-l-primary flex flex-col gap-4">
          <h2 className="font-headline-sm text-headline-sm text-on-surface flex items-center gap-2">
            <span className="material-symbols-outlined text-primary" aria-hidden="true">
              info
            </span>
            A contribution is not an investment
          </h2>
          <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
            Supporting a film on {SITE.shortName} is exactly that — support. It does not give you
            ownership, equity, shares, a share of profits, interest or any guaranteed return.
          </p>
          <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
            Films can be delayed, or never finished at all. Please read a campaign carefully and
            only contribute what you are comfortable contributing.
          </p>
          <Link
            href="/terms#no-investment-or-guaranteed-return"
            className="font-button-text text-button-text text-primary hover:underline flex items-center gap-1 w-fit mt-auto"
          >
            Read the full position
            <span className="material-symbols-outlined text-sm" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";
import ComposeEmailLink from "@/components/ComposeEmailLink";

export const metadata: Metadata = {
  title: `Help Centre — ${SITE.name}`,
  description: `Answers about accounts, talent profiles, campaigns, contributions, refunds and payouts on ${SITE.shortName}, and how to reach the team.`,
};

/**
 * Every answer here describes what the platform actually does, so support load
 * drops instead of every question turning into an email. Where behaviour is
 * governed by the Terms, the relevant section is linked rather than paraphrased.
 */
const FAQ_GROUPS: {
  title: string;
  icon: string;
  items: { q: string; a: string[]; link?: { label: string; href: string } }[];
}[] = [
  {
    title: "Accounts & signing in",
    icon: "person",
    items: [
      {
        q: "How do I sign in?",
        a: [
          "Sign-in is by WhatsApp verification. Enter the mobile number you registered with and we send a six-digit code to that number on WhatsApp. Enter the code and you are signed in — there is no password to remember.",
          "Codes expire after five minutes and can only be used once.",
        ],
      },
      {
        q: "My verification code never arrived.",
        a: [
          "Check that the number you entered includes the correct country code, and that WhatsApp is active on that number.",
          "You can request a new code after 60 seconds. For security we limit how many codes can be sent to one number in a short period, so if you have requested several in a row you may need to wait before trying again.",
        ],
      },
      {
        q: "It says too many incorrect attempts.",
        a: [
          "After five incorrect codes we retire that code so it cannot be guessed. Request a fresh code and enter the new one.",
        ],
      },
      {
        q: "Do I need to be 18?",
        a: [
          "Yes. You must be 18 or older to create an account, publish a profile, run a campaign or contribute to one.",
        ],
        link: { label: "Eligibility in the Terms", href: "/terms#eligibility" },
      },
      {
        q: "How do I change my registered phone number?",
        a: [
          "Navigate to your Account Settings (/settings) under the Security section and select Change Phone Number.",
          "For security, this requires a two-stage verification: we first send a verification code to your current registered number to verify your identity. Once confirmed, you enter your new number and verify it with a second code.",
        ],
      },
      {
        q: "How do I remove my public creator profile?",
        a: [
          "In Account Settings (/settings) under Public Creator Profile, select Remove Public Creator Profile.",
          "This removes your talent listing from public discovery and deletes your portfolio media, while keeping your account login, campaigns, and contributions fully active.",
        ],
      },
      {
        q: "How do I permanently delete my account?",
        a: [
          "In Account Settings (/settings) under Account Management, click Delete Account.",
          "You will review what will be deleted, type CONFIRM, and verify the action with a code sent to your registered phone.",
          "Note: Campaigns that have received contributions cannot currently be deleted through self-service account deletion because their payment, settlement and transaction history must remain available for financial processing and record keeping.",
        ],
        link: { label: "Data retention details", href: "/privacy#account-deletion,-profile-removal-&-campaign-retention" },
      },
    ],
  },
  {
    title: "Talent profiles",
    icon: "person_search",
    items: [
      {
        q: "Who can see my profile?",
        a: [
          "Talent profiles are public by design — that is how filmmakers and casting professionals find you. Anything you publish can be seen by anyone and may appear in search engines.",
          "Your account telephone number is never published. It is used only to send your verification codes.",
        ],
        link: { label: "What we publish", href: "/privacy#information-you-make-public" },
      },
      {
        q: "What should I not put on my profile?",
        a: [
          "Do not publish your home address, private telephone number, bank details, identity documents or anything else you would not want publicly visible.",
        ],
      },
      {
        q: "Why is my profile not in the Talent directory?",
        a: [
          "Directory listing is a membership feature. Once your membership is active you can upload your profile photo, title card and portfolio gallery, and your profile becomes discoverable.",
        ],
        link: { label: "See membership", href: "/membership" },
      },
      {
        q: "How do I delete my profile?",
        a: [
          "You can remove your creator profile in Account Settings (/settings) or on the portfolio page. That removes your portfolio media and talent directory listing but keeps your login account active.",
          "Campaigns you have created and associated financial records are retained as required for financial processing and record keeping.",
        ],
      },
    ],
  },
  {
    title: "Campaigns",
    icon: "campaign",
    items: [
      {
        q: "How do I start a campaign?",
        a: [
          "Open the Campaigns tab in your Creator Hub and create one. You will be asked for payout details the first time, so funds can be settled to you later.",
          "Save it as a draft while you work on it, then submit it for review when it is ready.",
        ],
      },
      {
        q: "Why is my campaign not accepting contributions yet?",
        a: [
          "Every campaign is reviewed before it can receive money. Until it is approved it stays out of the public directory and cannot take contributions.",
          "You will see the current state on your campaign card. If a campaign is rejected, the reason is shown to you so you can fix it and resubmit.",
        ],
      },
      {
        q: "What can campaign funds be used for?",
        a: [
          "Legitimate expenses connected with the film — development, pre-production, production, cast and crew, equipment, locations, post-production, festivals, distribution and marketing for that film.",
          "Campaigns must not be used for personal fundraising unrelated to the film, political activity, investment offerings, or the sale of shares or securities.",
        ],
        link: { label: "Prohibited fundraising", href: "/terms#prohibited-fundraising" },
      },
      {
        q: "Can I extend my deadline?",
        a: [
          "Yes. Use the extend option on your campaign card to add more days. You can also close a campaign early, which stops it accepting further contributions.",
        ],
      },
      {
        q: "Can I delete a campaign that has received contributions?",
        a: [
          "Campaigns that have received contributions cannot currently be deleted through self-service account deletion because their payment, settlement and transaction history must remain available for financial processing and record keeping.",
          "If you wish to stop receiving contributions, you can close the campaign instead. Campaigns with $0 raised and no contributions can be deleted permanently via phone verification.",
        ],
      },
    ],
  },
  {
    title: "Contributing",
    icon: "volunteer_activism",
    items: [
      {
        q: "Am I investing in the film?",
        a: [
          "No. A contribution supports the project — it is not an investment. It does not give you ownership, equity, shares, a share of profits, interest, or any guaranteed return.",
        ],
        link: { label: "No investment or guaranteed return", href: "/terms#no-investment-or-guaranteed-return" },
      },
      {
        q: "My payment went through but the campaign total has not moved.",
        a: [
          "Totals update when the payment is confirmed by our payment provider rather than when you are returned to the site, so there can be a short delay. Some payment methods settle asynchronously and take longer.",
          "If the total has not updated after a few hours, email us with the receipt reference from your confirmation and we will reconcile it.",
        ],
      },
      {
        q: "What currency are campaigns funded in?",
        a: [
          "All Arishu Films campaigns are denominated and accounted for in USD.",
        ],
      },
      {
        q: "Can I contribute from another country?",
        a: [
          "Yes, using a supported payment method. Your bank, card issuer, or payment provider may apply its own currency conversion when funding a USD transaction.",
        ],
      },
      {
        q: "Will exchange-rate changes change the campaign's raised amount?",
        a: [
          "No. Campaign accounting is maintained in USD. Once a contribution is recorded, later exchange-rate movements do not change that historical campaign amount.",
        ],
      },
      {
        q: "Can I contribute anonymously?",
        a: [
          "Yes. Tick the anonymous option and your name is not shown publicly alongside your contribution. Your email address and location are never shown publicly either way.",
        ],
      },
      {
        q: "Can I get a refund?",
        a: [
          "Contact us with your receipt reference and we will look into it. Refunds, disputes and chargebacks may also be assessed by the payment provider, which can investigate and decide how a disputed payment is handled.",
        ],
        link: { label: "Refunds, disputes and chargebacks", href: "/terms#refunds-disputes-and-chargebacks" },
      },
    ],
  },
  {
    title: "Fees & payouts",
    icon: "account_balance",
    items: [
      {
        q: "What fee does the platform take?",
        a: [
          `The platform fee on fundraising transactions is currently ${SITE.platformFeePercent}%, unless stated otherwise.`,
          "Payment provider fees, currency conversion, international payment fees, payout fees and taxes may apply separately, so the amount a creator receives can be lower than the total contributed.",
        ],
        link: { label: "Payment and platform fees", href: "/terms#payment-and-platform-fees" },
      },
      {
        q: "When do I get paid?",
        a: [
          "Payouts are processed through the payment provider. Timing depends on settlement, identity verification, provider requirements, refunds, chargebacks and fraud checks, so no specific payout date is guaranteed.",
          "Make sure your payout and bank details are accurate — incorrect details are the most common cause of delay.",
        ],
      },
      {
        q: "Is my card stored on this site?",
        a: [
          "No. Card details are entered directly into our payment provider's hosted checkout and never reach our servers. We store only the transaction record — amount, currency, status and the provider's reference.",
        ],
      },
    ],
  },
  {
    title: "Trust & safety",
    icon: "shield",
    items: [
      {
        q: "How do I report a campaign or a user?",
        a: [
          "Email us with a link to the campaign or profile and a short description of the problem. We investigate reports and can suspend or remove campaigns and accounts.",
        ],
      },
      {
        q: "Someone is using my work or my photographs.",
        a: [
          "Send us details of the content and the rights you hold. We may remove or restrict access to the content while we investigate, and repeated infringement can lead to account termination.",
        ],
        link: { label: "Copyright complaints", href: "/terms#copyright-complaints" },
      },
      {
        q: "I think my account has been accessed by someone else.",
        a: [
          "Contact us straight away. Sign-in requires a code sent to your WhatsApp number, so also make sure that number and the device it is on are secure.",
        ],
      },
    ],
  },
];

const CONTACT_ROUTES = [
  {
    icon: "help",
    title: "General help",
    body: "Questions about your account, a profile or a campaign.",
    subject: "Help request",
  },
  {
    icon: "payments",
    title: "Payments & refunds",
    body: "A contribution, receipt, refund or payout. Include your receipt reference.",
    subject: "Payment enquiry",
    prefill:
      "Receipt reference:\nCampaign:\nAmount:\n\nWhat happened:\n",
  },
  {
    icon: "flag",
    title: "Report a problem",
    body: "A campaign, profile or piece of content that breaks the rules.",
    subject: "Report a campaign or profile",
    prefill: "Link to the campaign or profile:\n\nWhat is wrong:\n",
  },
  {
    icon: "policy",
    title: "Privacy & data",
    body: "Access, correct or delete the personal information we hold about you.",
    subject: "Privacy request",
  },
];

export default function HelpCentrePage() {
  return (
    <div className="flex-grow pt-6 sm:pt-8 md:pt-10 pb-12 sm:pb-16 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full relative z-10">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-10">
        <div className="inline-block px-3 py-1 mb-6 rounded-full border border-primary/20 bg-primary/5 text-primary font-label-caps text-label-caps tracking-widest uppercase">
          Help Centre
        </div>
        <h1 className="font-display-lg-mobile md:font-display-lg text-display-lg-mobile md:text-display-lg text-on-surface mb-6 text-balance">
          How can we help?
        </h1>
        <p className="font-body-lg text-body-lg text-on-surface-variant">
          Answers to the questions we get most often. If yours is not here, email us at{" "}
          <ComposeEmailLink
            subject="Help request"
            className="text-primary hover:underline break-all"
          >
            {SITE.email}
          </ComposeEmailLink>{" "}
          and a person will reply.
        </p>
      </div>

      {/* Contact routes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8 sm:mb-10">
        {CONTACT_ROUTES.map((route) => (
          <ComposeEmailLink
            key={route.title}
            subject={route.subject}
            body={route.prefill}
            className="glass-panel rounded-xl p-6 border border-white/5 hover:border-primary/30 transition-all duration-300 flex flex-col gap-3 group w-full h-full text-left"
          >
            <span
              className="material-symbols-outlined text-primary text-[26px]"
              aria-hidden="true"
            >
              {route.icon}
            </span>
            <h2 className="font-headline-sm text-base text-on-surface font-bold group-hover:text-primary transition-colors">
              {route.title}
            </h2>
            <p className="font-body-md text-sm text-on-surface-variant/80 leading-relaxed flex-grow">
              {route.body}
            </p>
            <span className="font-button-text text-button-text text-primary flex items-center gap-1 mt-1">
              Email us
              <span className="material-symbols-outlined text-sm" aria-hidden="true">
                arrow_forward
              </span>
            </span>
          </ComposeEmailLink>
        ))}
      </div>

      {/* FAQ */}
      <div className="flex flex-col gap-8 sm:gap-10 max-w-4xl mx-auto">
        {FAQ_GROUPS.map((group) => (
          <section key={group.title} className="flex flex-col gap-5">
            <h2 className="font-headline-md text-headline-md text-on-surface flex items-center gap-3">
              <span className="material-symbols-outlined text-primary" aria-hidden="true">
                {group.icon}
              </span>
              {group.title}
            </h2>
            <div className="flex flex-col gap-3">
              {group.items.map((item) => (
                <details
                  key={item.q}
                  className="glass-panel rounded-xl border border-white/5 overflow-hidden group"
                >
                  <summary className="cursor-pointer list-none px-6 py-4 flex items-center justify-between gap-4 text-on-surface hover:text-primary transition-colors font-body-md">
                    <span className="font-medium">{item.q}</span>
                    <span
                      className="material-symbols-outlined text-on-surface-variant shrink-0 transition-transform duration-300 group-open:rotate-180"
                      aria-hidden="true"
                    >
                      expand_more
                    </span>
                  </summary>
                  <div className="px-6 pb-5 pt-0 flex flex-col gap-3 border-t border-white/5">
                    {item.a.map((para, i) => (
                      <p
                        key={i}
                        className="font-body-md text-body-md text-on-surface-variant leading-relaxed first:mt-4"
                      >
                        {para}
                      </p>
                    ))}
                    {item.link && (
                      <Link
                        href={item.link.href}
                        className="font-button-text text-button-text text-primary hover:underline flex items-center gap-1 w-fit"
                      >
                        {item.link.label}
                        <span className="material-symbols-outlined text-sm" aria-hidden="true">
                          arrow_forward
                        </span>
                      </Link>
                    )}
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Still stuck */}
      <div className="glass-panel rounded-xl p-8 border border-primary/20 mt-16 max-w-4xl mx-auto text-center flex flex-col items-center gap-4">
        <span className="material-symbols-outlined text-primary text-3xl" aria-hidden="true">
          mail
        </span>
        <h2 className="font-headline-sm text-headline-sm text-on-surface">Still stuck?</h2>
        <p className="font-body-md text-body-md text-on-surface-variant max-w-xl">
          Email us and include as much detail as you can — a link to the campaign or profile, and
          your receipt reference if it is about a payment. That lets us resolve it on the first
          reply.
        </p>
        <ComposeEmailLink
          subject="Help request"
          className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-[#0F1115] font-button-text text-button-text font-bold rounded-lg hover:brightness-110 transition-all"
        >
          {SITE.email}
        </ComposeEmailLink>
      </div>
    </div>
  );
}

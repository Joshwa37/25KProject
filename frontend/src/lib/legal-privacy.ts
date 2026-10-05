// Privacy Policy for Arishu Films Ltd.
//
// Unlike legal-terms.ts, this was NOT supplied by the company — it is drafted to
// match what this codebase actually does. Every claim below was checked against
// the implementation:
//
//   - tables in supabase_schema.sql and the migrations
//   - the third parties the backend really calls (Stripe, Twilio, Supabase)
//   - the actor-photos storage bucket
//   - Supabase Auth session storage in the browser
//
// It is written for UK GDPR because Arishu Films Ltd is registered in the United
// Kingdom, consistent with the Governing Law section of the Terms.
//
// IMPORTANT: this is an accurate engineering description of the data flows, not
// legal advice. It should be reviewed by a qualified adviser before launch, and
// it must be updated whenever the data the platform collects changes.

import type { LegalBlock, LegalSection } from "./legal-terms";

export const PRIVACY_INTRO: LegalBlock[] = [
  {
    type: "p",
    text: "This Privacy Policy explains how Arishu Films Ltd (\"Arishu Films\", \"we\", \"us\", or \"our\") collects, uses, stores and shares personal information when you use the Arishu Films website and services (the \"Platform\").",
  },
  {
    type: "p",
    text: "Arishu Films Ltd is a company registered in the United Kingdom and is the data controller for the personal information described in this policy.",
  },
  {
    type: "p",
    text: "This policy should be read together with our Terms & Conditions. Talent profiles on this Platform are designed to be publicly discoverable, so please read the section on public information carefully before publishing anything about yourself.",
  },
];

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    heading: "Information You Give Us",
    blocks: [
      { type: "p", text: "When you create an account we collect:" },
      {
        type: "list",
        items: [
          "Your name.",
          "Your email address.",
          "Your mobile telephone number, which is used to send your WhatsApp verification code.",
          "Your creative role or profession.",
        ],
      },
      { type: "p", text: "If you create a talent profile, we also collect the information you choose to publish, which may include:" },
      {
        type: "list",
        items: [
          "Your professional or stage name.",
          "A biography.",
          "Your date of birth.",
          "Your gender.",
          "Your location.",
          "A contact email address for professional enquiries.",
          "Years of experience and the type of work you do.",
          "Skills and languages.",
          "Availability status.",
          "Physical casting details such as height, weight and skin tone.",
          "Photographs, a title card and portfolio images.",
          "A showreel link and links to previous work.",
          "Social-media links and awards.",
        ],
      },
      { type: "p", text: "If you create a fundraising campaign, we collect the campaign information you provide, including the title, description, project type, genre, location, funding target, campaign duration and any images you upload." },
      { type: "p", text: "If you contribute to a campaign, we collect your name, email address and the country, state and city you enter, together with any supporter message you choose to leave." },
    ],
  },

  {
    heading: "Information We Create About You",
    blocks: [
      { type: "p", text: "As you use the Platform we generate some information ourselves:" },
      {
        type: "list",
        items: [
          "A record of each contribution attempt and whether it succeeded, failed, expired or was refunded.",
          "The amount contributed, the platform fee applied and the amount attributable to the creator.",
          "Verification codes sent to your telephone number, and the number of times an incorrect code was entered.",
          "Campaign review decisions, including who approved or rejected a campaign and any reason given.",
          "Server logs recording requests to our systems, used to operate and secure the service.",
        ],
      },
    ],
  },

  {
    heading: "Payment Information",
    blocks: [
      { type: "p", text: "We do not collect or store your card number, expiry date or security code. Card details are entered directly into Stripe's hosted checkout and are never sent to or held by Arishu Films." },
      { type: "p", text: "What we do store is a record of the transaction: the amount, the currency (USD), the status, and Stripe transaction IDs and processor metadata (such as Checkout Session IDs, PaymentIntent IDs, Charge IDs, balance transaction IDs, and processor settlement details). This transaction information is processed strictly for payment processing, platform security, accounting, reconciliation, refunds, dispute resolution, and regulatory compliance purposes." },
      { type: "p", text: "If you are a campaign creator, we collect payout details so that funds can be settled to you. These may include the account holder name, account number, sort code and bank name. Payout details are private to your account and are never displayed on your public profile." },
    ],
  },

  {
    heading: "Why We Use Your Information",
    blocks: [
      { type: "p", text: "We use personal information to:" },
      {
        type: "list",
        items: [
          "Create and administer your account.",
          "Verify your telephone number when you sign in.",
          "Publish the talent profile you have chosen to make public.",
          "Operate the talent directory and its search and filtering tools.",
          "Publish and administer fundraising campaigns.",
          "Review campaigns before they are able to receive contributions.",
          "Process contributions and settle funds to campaign creators.",
          "Provide receipts and contribution history.",
          "Detect, investigate and prevent fraud and abuse of the payment system.",
          "Respond to your enquiries and support requests.",
          "Meet our legal, accounting and regulatory obligations.",
        ],
      },
    ],
  },

  {
    heading: "Our Lawful Bases",
    blocks: [
      { type: "p", text: "Under UK data protection law we must have a lawful basis for using your personal information. We rely on:" },
      {
        type: "list",
        items: [
          "Performance of a contract, to provide the account, profile, campaign and payment features you ask us for.",
          "Legitimate interests, to keep the Platform secure, prevent fraud and abuse, and improve and administer the service.",
          "Legal obligation, to keep financial records and to respond to lawful requests.",
          "Consent, where you choose to publish optional profile information such as photographs, casting details or social-media links. You can withdraw that consent by editing or removing the information.",
        ],
      },
    ],
  },

  {
    heading: "Information You Make Public",
    blocks: [
      { type: "p", text: "Talent profiles are intended to be publicly discoverable. Anything you publish on your profile can be seen by other users and by members of the public, and may be indexed by search engines." },
      { type: "p", text: "Campaign pages are also public once approved, including the title, description, images, funding target, amount raised and number of supporters." },
      { type: "p", text: "We do not publish your account telephone number. It is used for sign-in verification only, and is not shown on your profile unless you deliberately publish it yourself as professional contact information." },
      { type: "p", text: "If you contribute to a campaign and choose to contribute anonymously, your name is not displayed publicly alongside that contribution. Your email address and location are never displayed publicly, whether or not you contribute anonymously." },
      { type: "p", text: "Please do not publish your home address, private telephone number, financial information, identity documents or bank details on your public profile." },
    ],
  },

  {
    heading: "Who We Share Information With",
    blocks: [
      { type: "p", text: "We do not sell your personal information. We share it only with the service providers needed to run the Platform:" },
      {
        type: "list",
        items: [
          "Stripe, which processes payments, handles card details, and carries out its own identity, fraud and risk checks.",
          "Supabase, which hosts our database, authentication and file storage.",
          "Twilio, which delivers your WhatsApp verification codes.",
          "Vercel, which hosts and serves the website and its backend.",
        ],
      },
      { type: "p", text: "These providers act on our instructions and are permitted to use your information only to provide their service to us, except where they act as controllers in their own right, as Stripe does for payment processing and regulatory compliance." },
      { type: "p", text: "We may also disclose information where we are legally required to do so, where necessary to investigate fraud or a breach of our Terms, or to establish or defend legal claims." },
    ],
  },

  {
    heading: "International Transfers",
    blocks: [
      { type: "p", text: "Some of our service providers process information outside the United Kingdom. Where personal information is transferred outside the UK, we rely on appropriate safeguards such as UK adequacy regulations or the International Data Transfer Agreement or Addendum, as applicable." },
    ],
  },

  {
    heading: "How Long We Keep Information",
    blocks: [
      { type: "p", text: "We keep personal information only for as long as we need it:" },
      {
        type: "list",
        items: [
          "Account and profile information is kept while your account is active.",
          "Phone verification codes (WhatsApp OTP) are short-lived (5-minute expiry) and are purged automatically within 24 hours.",
          "Certain transaction, payment, campaign, payout and accounting records may be retained after account deletion where necessary for accounting, tax, fraud prevention, dispute resolution, regulatory, legal, or other legitimate record-keeping requirements.",
          "Campaign records and review decisions are kept as a permanent record of what was published and approved on the Platform.",
          "Server security and audit logs are kept for a limited period for security, fraud investigation, and troubleshooting.",
        ],
      },
    ],
  },

  {
    heading: "Account Deletion, Profile Removal & Campaign Retention",
    blocks: [
      { type: "p", text: "We provide dedicated self-service controls in your Account Settings (/settings) allowing you to manage your profile visibility, phone verification, and account lifecycle:" },
      {
        type: "list",
        items: [
          "Removing Public Creator Profile: In Settings → Creator Profile, you may choose to remove your public talent profile. This removes your listing from the public Talent directory and deletes your portfolio showreels, headshots, and media. Your login account, credentials, campaigns, and contribution history remain fully active.",
          "Changing Your Phone Number: In Settings → Security, you can update your registered phone number through a secure two-stage verification process. An OTP is first sent to your current registered number to verify ownership, followed by a second verification code to your new number before any change is recorded.",
          "Deleting Your Account: In Settings → Account Management, you can request permanent account deletion. This process is protected by multiple confirmation layers: a summary of consequences, typing CONFIRM, and entering an OTP sent to your registered phone. Personal profile and portfolio information will be removed according to the account-deletion process, while records associated with financial transactions may need to be retained for applicable record-keeping requirements.",
          "Campaigns with Contributions: Campaigns that have received contributions cannot currently be deleted through self-service account deletion because their payment, settlement and transaction history must remain available for financial processing and record keeping. Creators may close active campaigns to conclude fundraising, while past contribution and settlement history remains on record.",
          "Account Deletion Financial Blockers: If you own campaigns that have received contributions, or if a Stripe payout transfer is in transit, self-service account deletion cannot proceed until the financial state is resolved. Certain transaction, payment, campaign, payout and accounting records may be retained after account deletion where necessary for accounting, tax, fraud prevention, dispute resolution, regulatory, legal, or other legitimate record-keeping requirements.",
          "Stripe Connect Disconnection: When an eligible creator account is deleted, the platform authorization link to Stripe Connect is revoked. Your independent Stripe account remains subject to Stripe's own terms and retention policies.",
        ],
      },
    ],
  },

  {
    heading: "Your Rights",
    blocks: [
      { type: "p", text: "Under UK data protection law you have the right to:" },
      {
        type: "list",
        items: [
          "Ask for a copy of the personal information we hold about you.",
          "Ask us to correct information that is inaccurate or incomplete.",
          "Ask us to delete your information, where we do not have an overriding reason to keep it.",
          "Ask us to restrict how we use your information.",
          "Object to processing that we carry out on the basis of legitimate interests.",
          "Ask us to transfer certain information to you or another provider in a portable format.",
          "Withdraw consent where we rely on it, without affecting anything done beforehand.",
        ],
      },
      { type: "p", text: "You can exercise your account management rights directly in your Account Settings (/settings). For specific data requests or questions, contact us using the details below. We will respond within one month." },
      { type: "p", text: "Please note that records associated with financial transactions, completed contributions, and settled campaigns may need to be retained for accounting, tax, dispute resolution, regulatory, legal, or other legitimate record-keeping requirements, and cannot be expunged upon request." },
    ],
  },

  {
    heading: "Cookies and Browser Storage",
    blocks: [
      { type: "p", text: "We use browser storage only where it is necessary to run the Platform. When you sign in, your session is stored in your browser so that you stay signed in as you move between pages. Clearing your browser storage will sign you out." },
      { type: "p", text: "We do not currently use advertising cookies, tracking cookies or third-party analytics profiling on the Platform. If that changes, we will update this policy and, where the law requires it, ask for your consent first." },
      { type: "p", text: "Our payment provider may set its own cookies during checkout in order to process the payment securely and to prevent fraud." },
    ],
  },

  {
    heading: "Security",
    blocks: [
      { type: "p", text: "We take reasonable technical and organisational measures to protect personal information. These include encrypted connections, access controls on our database, verification of payment notifications before any transaction is recorded, rate limiting on sign-in, and restricting access to payout details to the account that owns them." },
      { type: "p", text: "No online service can be guaranteed completely secure. Please keep access to your telephone number and email account secure, and tell us promptly if you believe your account has been accessed without your permission." },
    ],
  },

  {
    heading: "Children",
    blocks: [
      { type: "p", text: "The Platform is not intended for anyone under 18. You must be 18 or older to create an account, publish a profile, run a campaign or make a contribution. If we become aware that we hold personal information about a child, we will delete it." },
    ],
  },

  {
    heading: "Changes to This Policy",
    blocks: [
      { type: "p", text: "We may update this Privacy Policy from time to time. The current version is always published on the Platform with the date it was last updated. Where the law requires it, we will give you notice of material changes." },
    ],
  },

  {
    heading: "Contact and Complaints",
    blocks: [
      { type: "p", text: "For any question about this policy, or to exercise any of your rights, please contact:" },
      { type: "p", text: "Arishu Films Ltd" },
      { type: "p", text: "Email: info@arishufilms.com" },
      { type: "p", text: "Company Number : 16733473" },
      { type: "p", text: "If you are not satisfied with our response, you have the right to complain to the Information Commissioner's Office, the UK supervisory authority for data protection, at ico.org.uk." },
    ],
  },
];

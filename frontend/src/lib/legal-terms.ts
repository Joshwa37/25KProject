// Terms & Conditions content for Arishu Films Ltd.
//
// Generated verbatim from the Terms & Conditions document supplied by the
// company. Every paragraph and list item from the source is preserved, in order.
// This is legal copy — do not reword it. If the company issues a revised
// document, regenerate this file rather than hand-editing it, and update
// SITE.legalLastUpdated in lib/site.ts.

export type LegalBlock =
  | { type: "p"; text: string }
  | { type: "list"; items: string[] };

export interface LegalSection {
  heading: string;
  blocks: LegalBlock[];
}

export const TERMS_INTRO: LegalBlock[] = [
  { type: "p", text: "Welcome to Arishu Films. These Terms & Conditions (\"Terms\") govern your use of the Arishu Films website and services (\"Platform\")." },
  { type: "p", text: "The Platform is operated by Arishu Films Ltd, a company registered in the United Kingdom (\"Arishu Films\", \"we\", \"us\", or \"our\")." },
  { type: "p", text: "By creating an account, using the Platform, creating a profile, uploading content, creating a fundraising campaign, or contributing to a campaign, you agree to these Terms." },
  { type: "p", text: "If you do not agree with these Terms, please do not use the Platform." },
];

export const TERMS_SECTIONS: LegalSection[] = [
  {
    heading: "About Arishu Films",
    blocks: [
      { type: "p", text: "Arishu Films is an online platform designed to connect filmmakers and creative professionals." },
      { type: "p", text: "The Platform may allow users to:" },
      {
        type: "list",
        items: [
          "Create professional talent profiles.",
          "Showcase their skills, experience and previous work.",
          "Discover actors, directors, writers, producers, editors, cinematographers, technicians and other creative professionals.",
          "Search for talent using information provided by users.",
          "Showcase films and film projects.",
          "Create fundraising campaigns for eligible film projects.",
          "Support film projects financially through supported payment providers.",
          "Connect and communicate with other creative professionals.",
        ],
      },
      { type: "p", text: "Arishu Films provides the technology and platform for these services. Users are responsible for their own content, projects, relationships and activities." },
    ],
  },
  {
    heading: "Eligibility",
    blocks: [
      { type: "p", text: "You must be 18 years or older to create an account, publish a profile, create a fundraising campaign, receive campaign funds, or make financial contributions through the Platform." },
      { type: "p", text: "By using Arishu Films, you confirm that:" },
      {
        type: "list",
        items: [
          "You are at least 18 years old.",
          "The information you provide is accurate.",
          "You have the legal capacity to agree to these Terms.",
          "You will comply with applicable laws.",
        ],
      },
    ],
  },
  {
    heading: "User Accounts",
    blocks: [
      { type: "p", text: "You may need to create an account to access certain features." },
      { type: "p", text: "You agree to:" },
      {
        type: "list",
        items: [
          "Provide accurate and current information.",
          "Keep your account information updated.",
          "Keep your login credentials secure.",
          "Not share your password or authentication information.",
          "Notify us if you believe your account has been accessed without permission.",
          "You must not:",
          "Impersonate another person.",
          "Create an account using someone else's identity.",
          "Provide false information.",
          "Create accounts for fraudulent purposes.",
          "Attempt to access another user's account.",
        ],
      },
    ],
  },
  {
    heading: "Talent Profiles",
    blocks: [
      { type: "p", text: "Users may create public professional profiles to showcase their creative work and experience." },
      { type: "p", text: "Profiles may include:" },
      {
        type: "list",
        items: [
          "Name or professional/stage name.",
          "Profession or creative role.",
          "Biography.",
          "Location.",
          "Skills.",
          "Languages.",
          "Professional experience.",
          "Film credits.",
          "Casting information voluntarily provided by the user.",
          "Photographs.",
          "Videos and showreels.",
          "Social-media links.",
          "Professional contact information.",
        ],
      },
      { type: "p", text: "Users are responsible for ensuring that their profile information is accurate and does not unlawfully misrepresent themselves or another person." },
    ],
  },
  {
    heading: "Public Profiles",
    blocks: [
      { type: "p", text: "Talent profiles are intended to be publicly discoverable." },
      { type: "p", text: "Information that a user chooses to publish may be viewed by filmmakers, producers, casting professionals, production companies, agents, other creative professionals and members of the public." },
      { type: "p", text: "Public information may also be indexed by search engines or shared through links." },
      { type: "p", text: "Users should not publish sensitive personal information that they do not want publicly available." },
      { type: "p", text: "Arishu Films will not publicly display a user's private telephone number unless the user deliberately chooses to publish it." },
    ],
  },
  {
    heading: "Talent Search",
    blocks: [
      { type: "p", text: "Arishu Films may provide search and filtering tools to help users discover creative professionals." },
      { type: "p", text: "Search criteria may include:" },
      {
        type: "list",
        items: [
          "Profession.",
          "Location.",
          "Skills.",
          "Experience.",
          "Languages.",
          "Film credits.",
          "Casting information.",
          "Other information voluntarily provided by users.",
        ],
      },
      { type: "p", text: "Being listed on Arishu Films does not guarantee employment, casting, representation, contracts or other professional opportunities." },
    ],
  },
  {
    heading: "Films and Film Projects",
    blocks: [
      { type: "p", text: "Users may showcase completed films, upcoming films and film projects." },
      { type: "p", text: "Users are responsible for ensuring that information they publish about their films and projects is accurate." },
      { type: "p", text: "Arishu Films does not guarantee:" },
      {
        type: "list",
        items: [
          "That a film will be completed.",
          "That a film will be released.",
          "That a film will be commercially successful.",
          "That a project will receive funding.",
          "That information provided by a creator is complete or accurate.",
        ],
      },
    ],
  },
  {
    heading: "Film Fundraising Campaigns",
    blocks: [
      { type: "p", text: "Eligible users may create fundraising campaigns only for legitimate film or filmmaking projects." },
      { type: "p", text: "Campaign funds may be used for legitimate expenses directly connected with the film, including:" },
      {
        type: "list",
        items: [
          "Film development.",
          "Script development.",
          "Pre-production.",
          "Production.",
          "Cast and crew expenses.",
          "Equipment.",
          "Locations.",
          "Post-production.",
          "Editing.",
          "Visual effects.",
          "Sound and music.",
          "Film festival submissions.",
          "Distribution.",
          "Marketing directly connected with the film.",
          "Other legitimate filmmaking expenses.",
        ],
      },
      { type: "p", text: "The Campaign Creator must clearly explain the purpose of the Campaign and the intended use of the funds." },
    ],
  },
  {
    heading: "Prohibited Fundraising",
    blocks: [
      { type: "p", text: "Arishu Films fundraising campaigns must not be used for:" },
      {
        type: "list",
        items: [
          "Personal expenses unrelated to the film.",
          "General personal fundraising.",
          "Political activities.",
          "Illegal activities.",
          "Unrelated businesses.",
          "Fraudulent purposes.",
          "Money laundering.",
          "Investment opportunities.",
          "Sale of shares or securities.",
          "Loans or lending arrangements.",
          "Any purpose unrelated to the stated film project.",
          "Any activity prohibited by the applicable payment provider.",
        ],
      },
      { type: "p", text: "Arishu Films may suspend or remove a campaign that does not comply with these requirements." },
    ],
  },
  {
    heading: "Campaign Information",
    blocks: [
      { type: "p", text: "Campaign Creators must provide truthful, accurate and sufficiently clear information." },
      { type: "p", text: "Campaign information may include:" },
      {
        type: "list",
        items: [
          "Film title.",
          "Project description.",
          "Story or concept.",
          "Director.",
          "Producer.",
          "Cast and crew.",
          "Production team.",
          "Fundraising target.",
          "Intended use of funds.",
          "Campaign duration.",
          "Production timeline.",
          "Photographs.",
          "Posters.",
          "Videos.",
          "Project updates.",
          "Rewards, if offered.",
        ],
      },
      { type: "p", text: "Creators must not knowingly provide false, misleading or deceptive information." },
    ],
  },
  {
    heading: "Campaign Progress",
    blocks: [
      { type: "p", text: "Campaign pages may publicly display:" },
      {
        type: "list",
        items: [
          "Fundraising target.",
          "Amount raised.",
          "Percentage funded.",
          "Number of supporters.",
          "Campaign deadline.",
          "Project updates.",
        ],
      },
      { type: "p", text: "The amount displayed may change because of payment settlement, refunds, chargebacks, failed payments, disputes, currency conversion or other payment adjustments." },
      { type: "p", text: "Arishu Films does not guarantee that a campaign will reach its fundraising target." },
    ],
  },
  {
    heading: "Contributions",
    blocks: [
      { type: "p", text: "Supporters may contribute amounts permitted by the available payment methods and Campaign settings." },
      { type: "p", text: "Unless expressly stated otherwise, a contribution is a support contribution and not an investment." },
      { type: "p", text: "A Contributor does not receive ownership or financial interest in:" },
      {
        type: "list",
        items: [
          "The film.",
          "The Campaign Creator's company.",
          "Arishu Films.",
          "The film's intellectual property.",
          "Film profits.",
        ],
      },
      { type: "p", text: "Contributions do not create shares, securities, loans or investment rights." },
    ],
  },
  {
    heading: "No Investment or Guaranteed Return",
    blocks: [
      { type: "p", text: "The standard Arishu Films fundraising feature is intended for support of film projects and is not an investment service." },
      { type: "p", text: "Supporters should not expect:" },
      {
        type: "list",
        items: [
          "Profit.",
          "Interest.",
          "Shares.",
          "Equity.",
          "Ownership.",
          "A guaranteed financial return.",
        ],
      },
      { type: "p", text: "Arishu Films does not operate investment-based or loan-based crowdfunding through the standard film fundraising feature." },
    ],
  },
  {
    heading: "Payment Providers",
    blocks: [
      { type: "p", text: "Payments may be processed by third-party payment providers, including Stripe, or other providers supported by Arishu Films." },
      { type: "p", text: "Payment providers may independently:" },
      {
        type: "list",
        items: [
          "Process payments.",
          "Verify identity.",
          "Conduct KYC checks.",
          "Conduct fraud and risk checks.",
          "Review transactions.",
          "Hold or delay payments.",
          "Reject payments.",
          "Restrict accounts.",
          "Process refunds.",
          "Handle chargebacks.",
          "Process payouts.",
        ],
      },
      { type: "p", text: "Users may be required to accept the applicable payment provider's own terms and conditions." },
    ],
  },
  {
    heading: "Connected Payment Accounts",
    blocks: [
      { type: "p", text: "Creators receiving campaign funds may be required to connect a supported payment provider account." },
      { type: "p", text: "Creators may be redirected to the payment provider to:" },
      {
        type: "list",
        items: [
          "Create an account.",
          "Connect an existing account.",
          "Complete identity verification.",
          "Complete KYC requirements.",
          "Provide bank information.",
          "Accept the payment provider's terms.",
          "Authorise the connection to Arishu Films.",
        ],
      },
      { type: "p", text: "The payment provider determines whether a creator is eligible to receive payments or payouts." },
      { type: "p", text: "Arishu Films does not guarantee approval of any creator's payment account." },
    ],
  },
  {
    heading: "Campaign Currency and Payment Processing",
    blocks: [
      { type: "p", text: "All fundraising campaigns on Arishu Films are denominated in United States Dollars (USD)." },
      { type: "p", text: "Contributions are created, processed, and confirmed by the platform in USD." },
      { type: "p", text: "All campaign accounting, including targets, raised totals, platform fees, balances, and creator payouts, is maintained strictly in USD." },
      { type: "p", text: "Historical campaign accounting is immutable. Once a USD contribution is confirmed and recorded, historical campaign values are not revalued due to later exchange-rate movements." },
      { type: "p", text: "A user's bank, card issuer, or payment provider may independently perform currency conversion when funding a USD transaction using a payment method denominated in another currency." },
      { type: "p", text: "Any such currency conversion is conducted entirely by the supporter's financial institution or payment provider and is outside the platform's campaign accounting." },
      { type: "p", text: "Third-party payment provider and processing fees are accounted for separately from Arishu Films' platform commission." },
      { type: "p", text: "Refunds reverse the recorded USD contribution value in accordance with the platform's refund policy." },
      { type: "p", text: "Contributions are not investments, shares, loans, or securities, and supporters receive no equity, ownership interest, profit share, or guaranteed financial return, consistent with these Terms." },
    ],
  },
  {
    heading: "Payment and Platform Fees",
    blocks: [
      { type: "p", text: "Supporter contributions accumulate as the gross campaign fund total without deduction of platform commission on individual micro-transactions." },
      { type: "p", text: "Arishu Films charges a 1% platform commission on the total accumulated gross campaign funds at the time of creator payout or withdrawal eligibility." },
      { type: "p", text: "Third-party payment processing fees (including credit/debit card processing, regional transaction fees, currency conversion fees, and international transaction charges assessed by payment providers such as Stripe) are separate from Arishu Films' platform commission." },
      { type: "p", text: "Applicable payment processing fees and the 1% platform commission are accounted for upon settlement and creator payout calculation." },
      { type: "p", text: "The Creator Gross Payable calculated at payout reflects the gross campaign funds raised minus the 1% Arishu Films platform commission, subject to any chargebacks, disputes, or approved refunds. Third-party payment gateway processing fees are accounted for on a separate informational ledger unless an explicit fee-bearer policy is agreed." },
    ],
  },
  {
    heading: "Campaign Funds and Payouts",
    blocks: [
      { type: "p", text: "Campaign funds are securely held within the Arishu Films payment processing merchant account during the campaign active lifecycle. Funds are not held in legal escrow, nor do contributions constitute investment securities or debt obligations." },
      { type: "p", text: "Upon successful campaign completion and administrative verification, creator payouts are disbursed to the creator's verified bank account." },
      { type: "p", text: "Payout timing and approval may depend on:" },
      {
        type: "list",
        items: [
          "Payment settlement by payment providers.",
          "Creator identity verification and KYC compliance.",
          "Accuracy of creator bank account and payout details.",
          "Fulfilment of campaign milestones and conditions.",
          "Resolution of any pending refunds, disputes, or chargebacks.",
          "Fraud prevention, security checks, and anti-money-laundering compliance.",
          "Legal and regulatory requirements.",
          "Arishu Films does not guarantee an immediate or specific payout date.",
        ],
      },
      { type: "p", text: "Creators are responsible for ensuring that their registered bank and payout information are accurate and up to date." },
    ],
  },
  {
    heading: "Refunds, Disputes and Chargebacks",
    blocks: [
      { type: "p", text: "Payments may be subject to refunds, disputes or chargebacks." },
      { type: "p", text: "The applicable payment provider may investigate and determine how a payment dispute is handled." },
      { type: "p", text: "Arishu Films may cooperate with payment providers and relevant authorities when investigating fraudulent or unauthorised transactions." },
      { type: "p", text: "Creators may be responsible for obligations resulting from refunds, disputes or chargebacks relating to their campaigns, subject to applicable payment-provider rules and applicable law." },
    ],
  },
  {
    heading: "Creator Responsibilities",
    blocks: [
      { type: "p", text: "Campaign Creators are responsible for:" },
      {
        type: "list",
        items: [
          "Their Campaign.",
          "Their project information.",
          "Their use of Campaign funds.",
          "Their communications with supporters.",
          "Any rewards they promise.",
          "Their tax obligations.",
          "Their legal obligations.",
          "Obtaining required film permissions.",
          "Copyright and licensing.",
          "Agreements with cast and crew.",
          "Compliance with applicable laws.",
        ],
      },
    ],
  },
  {
    heading: "Supporter Responsibilities",
    blocks: [
      { type: "p", text: "Supporters should carefully review Campaign information before contributing." },
      { type: "p", text: "Supporters understand that:" },
      {
        type: "list",
        items: [
          "A film may not be completed.",
          "A campaign may not reach its target.",
          "A project may be delayed.",
          "A film may never be released.",
          "A promised reward may be delayed or unavailable.",
          "A contribution does not create ownership or investment rights.",
        ],
      },
    ],
  },
  {
    heading: "Project Updates",
    blocks: [
      { type: "p", text: "Campaign Creators may provide updates about their projects." },
      { type: "p", text: "Creators should make reasonable efforts to keep supporters informed about significant developments affecting their Campaign or film project." },
      { type: "p", text: "Arishu Films does not guarantee the accuracy or completeness of Campaign updates." },
    ],
  },
  {
    heading: "Copyright and Intellectual Property",
    blocks: [
      { type: "p", text: "Users retain ownership of intellectual property that they own and upload to Arishu Films." },
      { type: "p", text: "This may include:" },
      {
        type: "list",
        items: [
          "Films.",
          "Film footage.",
          "Posters.",
          "Photographs.",
          "Scripts.",
          "Artwork.",
          "Music.",
          "Logos.",
          "Graphics.",
          "Showreels.",
          "Written materials.",
        ],
      },
      { type: "p", text: "By uploading Content, you grant Arishu Films a non-exclusive, worldwide, royalty-free licence to host, store, reproduce, display and distribute that Content as reasonably necessary to operate, provide and promote the Platform." },
      { type: "p", text: "This licence does not transfer ownership of your Content to Arishu Films." },
    ],
  },
  {
    heading: "Rights and Permissions",
    blocks: [
      { type: "p", text: "Before uploading Content, you must have the necessary rights, licences, permissions or consents." },
      { type: "p", text: "You must not upload Content that unlawfully:" },
      {
        type: "list",
        items: [
          "Infringes copyright.",
          "Infringes trademarks.",
          "Violates privacy rights.",
          "Violates image or publicity rights.",
          "Uses another person's work without permission.",
          "Contains unlawful material.",
        ],
      },
    ],
  },
  {
    heading: "Copyright Complaints",
    blocks: [
      { type: "p", text: "If you believe Content on Arishu Films infringes your copyright or other legal rights, you may contact us with details of the alleged infringement." },
      { type: "p", text: "We may review the complaint and may remove or restrict access to the Content while the matter is investigated." },
      { type: "p", text: "Repeated or serious infringement may result in account suspension or termination." },
    ],
  },
  {
    heading: "User-Generated Content",
    blocks: [
      { type: "p", text: "Arishu Films does not automatically verify every piece of user-generated Content." },
      { type: "p", text: "Information provided by users may be:" },
      {
        type: "list",
        items: [
          "Incomplete.",
          "Inaccurate.",
          "Outdated.",
          "Misleading.",
          "Unverified.",
        ],
      },
      { type: "p", text: "Users should independently verify information before entering into professional, financial or contractual relationships." },
    ],
  },
  {
    heading: "Verification",
    blocks: [
      { type: "p", text: "Arishu Films may introduce verification procedures for talent profiles, campaign creators or film projects." },
      { type: "p", text: "A verification status does not guarantee or endorse:" },
      {
        type: "list",
        items: [
          "The creator.",
          "The project.",
          "The quality of the film.",
          "The financial position of the creator.",
          "The likelihood of project completion.",
        ],
      },
    ],
  },
  {
    heading: "User Communication",
    blocks: [
      { type: "p", text: "Arishu Films may allow users to communicate through email, social-media links, messaging features or other communication tools." },
      { type: "p", text: "Users are responsible for their own communications and interactions." },
      { type: "p", text: "Arishu Films is not responsible for agreements or disputes between users unless required by applicable law." },
    ],
  },
  {
    heading: "Professional Opportunities",
    blocks: [
      { type: "p", text: "Arishu Films is a networking and discovery platform." },
      { type: "p", text: "Creating a profile does not guarantee:" },
      {
        type: "list",
        items: [
          "Employment.",
          "Casting.",
          "Representation.",
          "Film roles.",
          "Production work.",
          "Contracts.",
          "Funding.",
          "Professional opportunities.",
        ],
      },
      { type: "p", text: "Arishu Films is not a talent agency or employment agency unless expressly agreed otherwise." },
    ],
  },
  {
    heading: "Prohibited Activities",
    blocks: [
      { type: "p", text: "You must not use Arishu Films to:" },
      {
        type: "list",
        items: [
          "Commit fraud.",
          "Conduct scams.",
          "Launder money.",
          "Impersonate another person.",
          "Create fraudulent campaigns.",
          "Mislead supporters.",
          "Infringe intellectual property rights.",
          "Harass or threaten others.",
          "Promote illegal activities.",
          "Upload malicious software.",
          "Attempt unauthorised access.",
          "Manipulate campaign totals.",
          "Manipulate reviews or ratings.",
          "Circumvent payment-provider requirements.",
          "Abuse payment systems.",
          "Collect funds for undisclosed purposes.",
          "Use another person's personal information without appropriate permission.",
          "Engage in activities prohibited by applicable law.",
        ],
      },
    ],
  },
  {
    heading: "Account Suspension",
    blocks: [
      { type: "p", text: "Arishu Films may suspend, restrict or terminate an account where we reasonably believe:" },
      {
        type: "list",
        items: [
          "These Terms have been breached.",
          "Information is false or misleading.",
          "A campaign may be fraudulent.",
          "Content infringes another person's rights.",
          "The account creates a security risk.",
          "The user has engaged in unlawful activity.",
          "A payment provider requires action.",
          "We are legally required to act.",
        ],
      },
      { type: "p", text: "Where appropriate, we will provide information about the reason for action." },
    ],
  },
  {
    heading: "Campaign Removal",
    blocks: [
      { type: "p", text: "We may suspend or remove a Campaign where we reasonably believe:" },
      {
        type: "list",
        items: [
          "It violates these Terms.",
          "It contains misleading information.",
          "It may be fraudulent.",
          "It is being used for an unauthorised purpose.",
          "It violates payment-provider requirements.",
          "It creates legal, regulatory or safety concerns.",
        ],
      },
    ],
  },
  {
    heading: "Reporting",
    blocks: [
      { type: "p", text: "Users may report:" },
      {
        type: "list",
        items: [
          "Fraudulent campaigns.",
          "Suspicious accounts.",
          "Copyright violations.",
          "Inappropriate content.",
          "Harassment.",
          "Impersonation.",
          "Other violations of these Terms.",
        ],
      },
      { type: "p", text: "We may investigate reports and take appropriate action." },
    ],
  },
  {
    heading: "Privacy",
    blocks: [
      { type: "p", text: "Your use of Arishu Films is also governed by our Privacy Policy." },
      { type: "p", text: "Our Privacy Policy explains how we collect, use, store and share personal information." },
      { type: "p", text: "Public profile information that you choose to publish may be visible to other users and members of the public." },
    ],
  },
  {
    heading: "Public Personal Information",
    blocks: [
      { type: "p", text: "Because Talent Profiles are designed to be discoverable, users should carefully consider what information they publish." },
      { type: "p", text: "Users should not publish:" },
      {
        type: "list",
        items: [
          "Home addresses.",
          "Private telephone numbers.",
          "Financial information.",
          "Passwords.",
          "Identity documents.",
          "Bank details.",
          "Other sensitive information.",
        ],
      },
      { type: "p", text: "Payment and banking information should be provided directly to the applicable payment provider where required and should not be published publicly." },
    ],
  },
  {
    heading: "Third-Party Services",
    blocks: [
      { type: "p", text: "Arishu Films may use third-party services including:" },
      {
        type: "list",
        items: [
          "Stripe.",
          "Email providers.",
          "SMS verification providers.",
          "Hosting providers.",
          "Analytics services.",
          "Security services.",
        ],
      },
      { type: "p", text: "Your use of those services may be subject to their own terms and privacy policies." },
    ],
  },
  {
    heading: "External Links",
    blocks: [
      { type: "p", text: "Profiles and Campaigns may contain links to external websites or social-media accounts." },
      { type: "p", text: "Arishu Films does not control external websites and is not responsible for their content, security, availability or privacy practices." },
    ],
  },
  {
    heading: "Platform Availability",
    blocks: [
      { type: "p", text: "We aim to keep Arishu Films available and reliable." },
      { type: "p", text: "However, we do not guarantee uninterrupted or error-free access." },
      { type: "p", text: "The Platform may occasionally be unavailable because of:" },
      {
        type: "list",
        items: [
          "Maintenance.",
          "Updates.",
          "Security issues.",
          "Technical problems.",
          "Hosting problems.",
          "Third-party service failures.",
          "Circumstances outside our reasonable control.",
        ],
      },
    ],
  },
  {
    heading: "Changes to the Platform",
    blocks: [
      { type: "p", text: "We may introduce, modify or remove Platform features." },
      { type: "p", text: "This may include changes to:" },
      {
        type: "list",
        items: [
          "Talent profiles.",
          "Search functionality.",
          "Film listings.",
          "Fundraising functionality.",
          "Payment providers.",
          "Verification systems.",
          "Communication features.",
        ],
      },
      { type: "p", text: "Where applicable law requires notice or consent for a material change, we will follow those requirements." },
    ],
  },
  {
    heading: "Changes to These Terms",
    blocks: [
      { type: "p", text: "We may update these Terms from time to time." },
      { type: "p", text: "The latest version will be published on the Platform with the updated date." },
      { type: "p", text: "Where required by law, we will provide appropriate notice of material changes." },
    ],
  },
  {
    heading: "Taxes",
    blocks: [
      { type: "p", text: "Campaign Creators are responsible for understanding and complying with their own tax obligations arising from funds received through the Platform." },
      { type: "p", text: "Arishu Films does not provide tax, accounting, financial or legal advice." },
    ],
  },
  {
    heading: "No Financial or Investment Advice",
    blocks: [
      { type: "p", text: "Nothing on Arishu Films constitutes financial, investment, tax or legal advice." },
      { type: "p", text: "Campaign information is provided by Campaign Creators." },
      { type: "p", text: "Supporters should obtain independent professional advice where appropriate." },
    ],
  },
  {
    heading: "No Guarantee of Campaign Success",
    blocks: [
      { type: "p", text: "Arishu Films does not guarantee that:" },
      {
        type: "list",
        items: [
          "A Campaign will reach its target.",
          "A Campaign will receive contributions.",
          "A film will be completed.",
          "A film will be released.",
          "A project will make money.",
          "A project will meet its timeline.",
          "A Creator will obtain professional opportunities.",
          "A Contributor will receive any promised reward.",
        ],
      },
    ],
  },
  {
    heading: "Limitation of Liability",
    blocks: [
      { type: "p", text: "Nothing in these Terms excludes or limits liability that cannot legally be excluded or limited." },
      { type: "p", text: "Subject to applicable law, Arishu Films is not responsible for losses arising solely from:" },
      {
        type: "list",
        items: [
          "User-generated Content.",
          "Actions of other users.",
          "Failure of a film project.",
          "Failure of a Campaign to reach its target.",
          "Creator decisions regarding Campaign funds.",
          "Third-party payment providers.",
          "External websites.",
          "Third-party services.",
          "Temporary Platform interruptions.",
        ],
      },
    ],
  },
  {
    heading: "Consumer Rights",
    blocks: [
      { type: "p", text: "Nothing in these Terms affects rights that you have under applicable consumer protection law." },
      { type: "p", text: "Where you are a consumer, mandatory consumer rights continue to apply." },
    ],
  },
  {
    heading: "Indemnity",
    blocks: [
      { type: "p", text: "To the extent permitted by law, you agree to be responsible for reasonable losses, claims and costs arising from your:" },
      {
        type: "list",
        items: [
          "Breach of these Terms.",
          "Unlawful use of the Platform.",
          "Infringement of another person's rights.",
          "Fraudulent activity.",
          "Unauthorised use of Content.",
        ],
      },
      { type: "p", text: "This does not require you to compensate Arishu Films for losses caused by Arishu Films' own unlawful conduct or matters that cannot legally be transferred to you." },
    ],
  },
  {
    heading: "Relationship Between Users",
    blocks: [
      { type: "p", text: "Arishu Films provides a platform for users to discover and communicate with one another." },
      { type: "p", text: "Arishu Films is not automatically a party to agreements between:" },
      {
        type: "list",
        items: [
          "Filmmakers and actors.",
          "Producers and crew.",
          "Creators and supporters.",
          "Production companies and talent.",
        ],
      },
      { type: "p", text: "Users are responsible for their own agreements and relationships." },
    ],
  },
  {
    heading: "No Employment or Agency Relationship",
    blocks: [
      { type: "p", text: "Using Arishu Films does not create an employment, partnership, agency, joint venture or representation relationship between Arishu Films and any user." },
    ],
  },
  {
    heading: "Account Closure",
    blocks: [
      { type: "p", text: "You may stop using Arishu Films at any time." },
      { type: "p", text: "You may request deletion of your account in accordance with our Privacy Policy." },
      { type: "p", text: "Certain information may need to be retained where required by law, payment providers, financial records, fraud prevention, dispute resolution or legitimate business purposes." },
    ],
  },
  {
    heading: "Security",
    blocks: [
      { type: "p", text: "We take reasonable measures to protect the Platform." },
      { type: "p", text: "However, no online service can be guaranteed to be completely secure." },
      { type: "p", text: "Users are responsible for protecting their passwords and authentication information and should report suspected unauthorised access." },
    ],
  },
  {
    heading: "Force Majeure",
    blocks: [
      { type: "p", text: "Arishu Films will not be responsible for delays or failures caused by circumstances beyond our reasonable control, including natural disasters, war, government action, major infrastructure failures, internet outages, third-party service failures or other circumstances beyond our reasonable control." },
      { type: "p", text: "This does not affect rights or obligations that cannot legally be excluded." },
    ],
  },
  {
    heading: "Severability",
    blocks: [
      { type: "p", text: "If any provision of these Terms is found to be unlawful, invalid or unenforceable, that provision will be modified or removed only to the extent necessary." },
      { type: "p", text: "The remaining provisions will continue to apply." },
    ],
  },
  {
    heading: "No Waiver",
    blocks: [
      { type: "p", text: "If we do not immediately enforce a provision of these Terms, this does not mean that we waive our right to enforce it later." },
    ],
  },
  {
    heading: "Entire Agreement",
    blocks: [
      { type: "p", text: "These Terms, together with our Privacy Policy and any additional terms specifically applicable to particular Platform services, form the agreement between you and Arishu Films regarding your use of the Platform." },
    ],
  },
  {
    heading: "Governing Law",
    blocks: [
      { type: "p", text: "These Terms are governed by the laws of England and Wales, subject to any mandatory rights that apply to you under the law of your country of residence." },
      { type: "p", text: "Where legally permitted, disputes relating to these Terms will be subject to the courts of England and Wales." },
    ],
  },
  {
    heading: "Contact",
    blocks: [
      { type: "p", text: "For questions, complaints or concerns regarding these Terms, please contact:" },
      { type: "p", text: "Arishu Films Ltd" },
      { type: "p", text: "Email: info@arishufilms.com" },
      { type: "p", text: "Company Number : 16733473" },
    ],
  },
];

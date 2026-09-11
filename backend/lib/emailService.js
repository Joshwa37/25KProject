const nodemailer = require("nodemailer");

// The authoritative Arishu Films official administrative contact email
const OFFICIAL_ADMIN_EMAIL = process.env.ADMIN_CONTACT_EMAIL || "info@arishufilms.com";

// Additional administrative emails configured for alert notifications
const CONFIGURED_ADMIN_EMAILS = (process.env.ADMIN_EMAILS || "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

// Combined recipient list ensuring info@arishufilms.com is always included
const ALL_ADMIN_RECIPIENTS = Array.from(
  new Set([OFFICIAL_ADMIN_EMAIL.toLowerCase(), ...CONFIGURED_ADMIN_EMAILS])
);

/**
 * Builds or retrieves the configured nodemailer transporter.
 */
function createEmailTransporter() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (host && user && pass) {
    return nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }

  // Fallback: Safe logger transport for environments without live SMTP credentials
  return {
    sendMail: async (mailOptions) => {
      console.log("──────────────────────────────────────────────────────────────────");
      console.log("📧 [EMAIL NOTIFICATION DISPATCHED]");
      console.log(`To: ${mailOptions.to}`);
      console.log(`From: ${mailOptions.from}`);
      console.log(`Subject: ${mailOptions.subject}`);
      console.log("──────────────────────────────────────────────────────────────────");
      console.log(mailOptions.text || mailOptions.html);
      console.log("──────────────────────────────────────────────────────────────────");
      return { messageId: "simulated-" + Date.now(), accepted: [mailOptions.to] };
    },
  };
}

const transporter = createEmailTransporter();

/**
 * Sends an authoritative campaign-ended notification email to platform administrators.
 * @param {Object} params
 * @param {Object} params.campaign - Campaign record
 * @param {Object} params.creator - Creator profile (name, email)
 * @param {number} params.gross - Gross raised USD
 * @param {number} params.commission - 1% Arishu fee USD
 * @param {number} params.creatorPayable - Net payable USD
 * @param {boolean} params.hasBankDetails - Whether creator has bank payout details
 * @param {string} params.payoutStatus - Current payout status description
 * @returns {Promise<Object>}
 */
async function sendCampaignEndedNotification({
  campaign,
  creator,
  gross,
  commission,
  creatorPayable,
  hasBankDetails,
  payoutStatus,
}) {
  const formatUSD = (val) =>
    "$" +
    (Number(val) || 0).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) +
    " USD";

  const recipients = ALL_ADMIN_RECIPIENTS.join(", ");
  const subject = "Campaign Funding Period Ended — Payout Review Required";

  const campaignTitle = campaign.title || "Untitled Campaign";
  const campaignId = campaign.id;
  const creatorName = creator?.full_name || "Creator";
  const creatorEmail = creator?.email || "—";
  const goalAmount = formatUSD(campaign.goal_amount);
  const grossRaised = formatUSD(gross);
  const platformFee = formatUSD(commission);
  const payableAmount = formatUSD(creatorPayable);
  const endedAt = new Date(campaign.deadline || Date.now()).toUTCString();
  const bankStatus = hasBankDetails
    ? "Verified payout bank coordinates on file"
    : "Pending creator bank payout coordinates setup";

  const adminBaseUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.ALLOWED_ORIGINS?.split(",")[0] ||
    "https://25-k-project.vercel.app";
  const adminReviewUrl = `${adminBaseUrl}/admin`;

  const plainText = `
Campaign Funding Period Ended — Payout Review Required

A campaign funding deadline has elapsed. Please review campaign performance and process the creator payout request according to platform policy.

CAMPAIGN DETAILS:
- Campaign Name: ${campaignTitle}
- Campaign ID: ${campaignId}
- Campaign Goal: ${goalAmount}
- Gross Accumulated Contributions: ${grossRaised}
- Arishu Films Platform Fee (1%): -${platformFee}
- Creator Gross Payable: ${payableAmount}
- Funding Period Concluded: ${endedAt}

CREATOR INFORMATION:
- Name: ${creatorName}
- Email: ${creatorEmail}
- Bank Payout Setup: ${bankStatus}
- Payout Status: ${payoutStatus || "Pending Creator Payout Request / Admin Audit"}

REQUIRED ACTION:
Funding period has ended. Please review and process the creator payout via the Admin Dashboard:
${adminReviewUrl}

NOTE:
Campaign completion does not automatically transfer funds. Payouts must be reviewed, approved, and disbursed manually by platform administration.
`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0c0e12; color: #e2e8f0; margin: 0; padding: 24px; }
    .container { max-width: 600px; margin: 0 auto; background: #14171f; border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; overflow: hidden; }
    .header { background: #11141d; padding: 24px; border-bottom: 2px solid #F2CA50; }
    .header h1 { margin: 0; color: #ffffff; font-size: 20px; font-weight: 700; }
    .header p { margin: 4px 0 0 0; color: #94a3b8; font-size: 12px; }
    .content { padding: 24px; }
    .notice-box { background: rgba(242, 202, 80, 0.1); border: 1px solid rgba(242, 202, 80, 0.3); border-radius: 8px; padding: 14px; margin-bottom: 20px; }
    .notice-box p { margin: 0; color: #F2CA50; font-size: 13px; font-weight: 600; line-height: 1.4; }
    .section-title { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #F2CA50; margin: 18px 0 8px 0; }
    .grid-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
    .grid-table td { padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.05); font-size: 13px; }
    .grid-table td.label { color: #94a3b8; width: 45%; }
    .grid-table td.val { color: #ffffff; font-weight: 600; text-align: right; }
    .payable-row td { background: rgba(242, 202, 80, 0.08); padding: 12px 8px; font-size: 14px; }
    .payable-row td.val { color: #F2CA50; font-size: 16px; }
    .button { display: inline-block; background: #F2CA50; color: #0c0e12; font-weight: 700; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-size: 13px; margin: 16px 0; }
    .footer { padding: 16px 24px; background: #0c0e12; border-top: 1px solid rgba(255,255,255,0.05); font-size: 11px; color: #64748b; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Arishu Films • Campaign Concluded</h1>
      <p>Official Administrator Settlement Notification</p>
    </div>
    <div class="content">
      <div class="notice-box">
        <p>Funding period has ended. Please review and process the creator payout.</p>
      </div>

      <div class="section-title">Financial Settlement Summary</div>
      <table class="grid-table">
        <tr><td class="label">Campaign Title</td><td class="val">${campaignTitle}</td></tr>
        <tr><td class="label">Campaign ID</td><td class="val" style="font-family: monospace; font-size: 11px;">${campaignId}</td></tr>
        <tr><td class="label">Campaign Target Goal</td><td class="val">${goalAmount}</td></tr>
        <tr><td class="label">Gross Accumulated Contributions</td><td class="val">${grossRaised}</td></tr>
        <tr><td class="label">Arishu Platform Fee (1%)</td><td class="val" style="color: #ef4444;">− ${platformFee}</td></tr>
        <tr class="payable-row"><td class="label" style="color: #ffffff; font-weight: 700;">Creator Gross Payable</td><td class="val">${payableAmount}</td></tr>
      </table>

      <div class="section-title">Creator & Disbursement Details</div>
      <table class="grid-table">
        <tr><td class="label">Creator Full Name</td><td class="val">${creatorName}</td></tr>
        <tr><td class="label">Creator Email</td><td class="val">${creatorEmail}</td></tr>
        <tr><td class="label">Bank Setup Status</td><td class="val">${bankStatus}</td></tr>
        <tr><td class="label">Current Payout State</td><td class="val">${payoutStatus}</td></tr>
        <tr><td class="label">Funding Period Concluded</td><td class="val">${endedAt}</td></tr>
      </table>

      <div style="text-align: center; margin-top: 24px;">
        <a href="${adminReviewUrl}" class="button">Open Admin Payout Review Portal →</a>
      </div>
    </div>
    <div class="footer">
      <p>This automated notification is issued to authorized administrators of Arishu Films Ltd (${OFFICIAL_ADMIN_EMAIL}). All campaign calculations are denominated in USD. Campaign ending does not trigger automatic bank disbursements.</p>
    </div>
  </div>
</body>
</html>
`;

  return transporter.sendMail({
    from: `"Arishu Creators Hub" <${OFFICIAL_ADMIN_EMAIL}>`,
    to: recipients,
    subject,
    text: plainText,
    html,
  });
}

module.exports = {
  OFFICIAL_ADMIN_EMAIL,
  ALL_ADMIN_RECIPIENTS,
  sendCampaignEndedNotification,
};

const nodemailer = require("nodemailer");
const { LEGAL_CONFIG } = require("./legalConfig");

/**
 * Returns the deduplicated list of administrative recipients.
 * Combines the authoritative official contact email with configured ADMIN_EMAILS,
 * ensuring no recipient receives duplicate emails.
 *
 * @returns {string[]} Deduplicated array of lowercase email addresses
 */
function getDeduplicatedAdminRecipients() {
  const official = (process.env.ADMIN_CONTACT_EMAIL || LEGAL_CONFIG.officialEmail).trim().toLowerCase();
  const configured = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter((e) => Boolean(e) && e.includes("@"));

  return Array.from(new Set([official, ...configured]));
}

/**
 * Resolves the production admin portal URL from the active environment
 * without hardcoding static deployment hosts.
 *
 * Checks in order:
 * 1. APP_BASE_URL
 * 2. NEXT_PUBLIC_APP_URL
 * 3. ALLOWED_ORIGINS (first secure origin)
 * 4. LEGAL_CONFIG.officialWebsite
 *
 * @returns {string} Fully qualified URL to the admin portal
 */
function getAdminPortalUrl() {
  const rawBase =
    process.env.APP_BASE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.ALLOWED_ORIGINS
      ? process.env.ALLOWED_ORIGINS.split(",")
          .map((s) => s.trim())
          .find((o) => o.startsWith("https://") || o.startsWith("http://"))
      : null) ||
    LEGAL_CONFIG.officialWebsite;

  return `${rawBase.replace(/\/+$/, "")}/admin`;
}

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

  // Safe simulated logger transport for environments without live SMTP credentials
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
      return { messageId: "msg-" + Date.now(), accepted: Array.isArray(mailOptions.to) ? mailOptions.to : [mailOptions.to] };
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
 * @returns {Promise<Object>} Object containing messageId and accepted recipients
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

  const recipients = getDeduplicatedAdminRecipients();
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

  const adminReviewUrl = getAdminPortalUrl();

  const plainText = `
Campaign Funding Period Ended — Payout Review Required

A campaign funding deadline has elapsed. Please review campaign performance and process the creator payout request according to platform policy.

CAMPAIGN DETAILS:
- Campaign Name: ${campaignTitle}
- Campaign ID: ${campaignId}
- Campaign Goal: ${goalAmount}
- Gross Accumulated Contributions: ${grossRaised}
- ${LEGAL_CONFIG.shortName} Platform Fee (${LEGAL_CONFIG.platformFeePercent}%): -${platformFee}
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
    .grid-table td.val-payable { color: #F2CA50; font-weight: 700; font-size: 15px; text-align: right; }
    .btn-container { text-align: center; margin: 24px 0 12px 0; }
    .btn { display: inline-block; background: #F2CA50; color: #11141d; font-weight: 700; font-size: 14px; text-decoration: none; padding: 12px 28px; border-radius: 8px; }
    .footer { background: #0c0e12; padding: 16px 24px; border-top: 1px solid rgba(255,255,255,0.05); font-size: 11px; color: #64748b; text-align: center; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>${LEGAL_CONFIG.legalName.toUpperCase()}</h1>
      <p>${LEGAL_CONFIG.name} • Automated Settlement Monitoring Notification</p>
    </div>
    <div class="content">
      <div class="notice-box">
        <p>⚠️ Funding period has ended. Please review and process the creator payout.</p>
      </div>

      <div class="section-title">Financial Settlement Summary</div>
      <table class="grid-table">
        <tr><td class="label">Campaign Title</td><td class="val">${campaignTitle}</td></tr>
        <tr><td class="label">Campaign Goal</td><td class="val">${goalAmount}</td></tr>
        <tr><td class="label">Gross USD Raised</td><td class="val">${grossRaised}</td></tr>
        <tr><td class="label">Arishu Platform Fee (1%)</td><td class="val" style="color:#ef4444;">-${platformFee}</td></tr>
        <tr><td class="label">Creator Gross Payable</td><td class="val-payable">${payableAmount}</td></tr>
        <tr><td class="label">Deadline Concluded</td><td class="val">${endedAt}</td></tr>
      </table>

      <div class="section-title">Creator & Bank Details</div>
      <table class="grid-table">
        <tr><td class="label">Creator Name</td><td class="val">${creatorName}</td></tr>
        <tr><td class="label">Creator Email</td><td class="val">${creatorEmail}</td></tr>
        <tr><td class="label">Bank Coordinates</td><td class="val">${bankStatus}</td></tr>
        <tr><td class="label">Payout Status</td><td class="val">${payoutStatus || "Pending Review"}</td></tr>
      </table>

      <div class="btn-container">
        <a href="${adminReviewUrl}" class="btn">Open Admin Dashboard & Review Payout</a>
      </div>

      <p style="font-size:11px; color:#64748b; margin-top:20px; line-height:1.5;">
        <strong>Policy Notice:</strong> Reaching the campaign funding deadline transitions the campaign to Closed and alerts administration. Funds are <em>not</em> automatically transferred. All disbursements are verified and executed manually by platform administrators.
      </p>
    </div>
    <div class="footer">
      ${LEGAL_CONFIG.legalName} • Registered in ${LEGAL_CONFIG.jurisdiction} (Company No. ${LEGAL_CONFIG.companyNumber})<br>
      Automated System Message • Do not reply directly to this notification.
    </div>
  </div>
</body>
</html>
`;

  const mailOptions = {
    from: `"${LEGAL_CONFIG.name}" <${LEGAL_CONFIG.officialEmail}>`,
    to: recipients,
    subject: `[${LEGAL_CONFIG.shortName}] ${subject} — "${campaignTitle}"`,
    text: plainText,
    html: html,
  };

  const info = await transporter.sendMail(mailOptions);
  return info;
}

module.exports = {
  sendCampaignEndedNotification,
  getDeduplicatedAdminRecipients,
  getAdminPortalUrl,
  createEmailTransporter,
  OFFICIAL_ADMIN_EMAIL: LEGAL_CONFIG.officialEmail,
};

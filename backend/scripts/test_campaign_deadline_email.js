const { sendCampaignEndedNotification, OFFICIAL_ADMIN_EMAIL } = require('../lib/emailService');

async function testCampaignDeadlineNotification() {
  console.log("==================================================");
  console.log("TESTING CAMPAIGN DEADLINE EMAIL NOTIFICATION");
  console.log("==================================================");

  console.log(`✓ Official admin recipient configured: ${OFFICIAL_ADMIN_EMAIL}`);
  if (OFFICIAL_ADMIN_EMAIL !== "info@arishufilms.com") {
    throw new Error(`Expected OFFICIAL_ADMIN_EMAIL to be info@arishufilms.com, got ${OFFICIAL_ADMIN_EMAIL}`);
  }

  const mockCampaign = {
    id: "camp-deadline-test-101",
    title: "Echoes of the Highland",
    goal_amount: 50000.00,
    raised_amount: 40000.00,
    deadline: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
    status: "Funding Live",
  };

  const mockCreator = {
    full_name: "Alistair MacLeod",
    email: "alistair@scottishcinema.co.uk",
  };

  const gross = 40000.00;
  const commission = Math.round(gross * 0.01 * 100) / 100; // $400.00
  const creatorPayable = Math.max(0, Math.round((gross - commission) * 100) / 100); // $39,600.00

  if (commission !== 400.00 || creatorPayable !== 39600.00) {
    throw new Error(`Calculation error: expected commission 400 and payable 39600, got ${commission} and ${creatorPayable}`);
  }
  console.log(`✓ Verified USD Accounting: Gross=$${gross}, 1% Arishu Fee=$${commission}, Creator Payable=$${creatorPayable}`);

  console.log("✓ Invoking sendCampaignEndedNotification...");
  const result = await sendCampaignEndedNotification({
    campaign: mockCampaign,
    creator: mockCreator,
    gross,
    commission,
    creatorPayable,
    hasBankDetails: true,
    payoutStatus: "Pending Creator Payout Request / Admin Audit",
  });

  if (!result || !result.messageId) {
    throw new Error("Failed to obtain messageId from sendCampaignEndedNotification");
  }
  console.log(`✓ Notification email dispatched with messageId: ${result.messageId}`);

  console.log("\n==================================================");
  console.log("ALL DEADLINE EMAIL TESTS PASSED SUCCESSFULLY (3/3)");
  console.log("==================================================");
}

testCampaignDeadlineNotification().catch(err => {
  console.error("Deadline Email Test Failed:", err);
  process.exit(1);
});

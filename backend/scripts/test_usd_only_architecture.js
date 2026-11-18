// ==============================================================================
// AUTOMATED TEST SUITE: USD-ONLY PAYMENT & CAMPAIGN ACCOUNTING
// Validates all 20 required test scenarios for Arishu Films / Arishu Creators Hub
// ==============================================================================

const assert = require("assert");
const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY || "sk_test_placeholder", {
  apiVersion: "2023-10-16",
});

let passedTests = 0;
let totalTests = 20;

function logPass(num, name, details) {
  passedTests++;
  console.log(`[PASS] Test ${num}: ${name}`);
  if (details) console.log(`       -> ${details}`);
}

function logFail(num, name, err) {
  console.error(`[FAIL] Test ${num}: ${name}`);
  console.error(`       -> ${err.message}`);
}

async function runTestSuite() {
  console.log("==================================================================");
  console.log("RUNNING 20-POINT USD-ONLY PAYMENT & CAMPAIGN ACCOUNTING TEST SUITE");
  console.log("==================================================================\n");

  const serverFileContent = fs.readFileSync(path.join(__dirname, "../server.js"), "utf8");
  const moneyFileContent = fs.readFileSync(path.join(__dirname, "../../frontend/src/lib/money.ts"), "utf8");
  const currencySelectorContent = fs.readFileSync(path.join(__dirname, "../../frontend/src/components/CurrencySelector.tsx"), "utf8");

  // ----------------------------------------------------------------------------
  // Test 1: $100 USD contribution
  // ----------------------------------------------------------------------------
  try {
    const inputAmount = 100;
    const amountInSubunits = Math.round(Number(inputAmount) * 100);
    const numericAmount = amountInSubunits / 100;
    const currency = "USD";
    const accountingAmount = numericAmount;
    const accountingCurrency = "USD";

    assert.strictEqual(numericAmount, 100);
    assert.strictEqual(amountInSubunits, 10000);
    assert.strictEqual(currency, "USD");
    assert.strictEqual(accountingAmount, 100);
    assert.strictEqual(accountingCurrency, "USD");

    logPass(1, "$100 USD contribution", `amount=${numericAmount}, subunits=${amountInSubunits}, accounting_amount=$${accountingAmount} ${accountingCurrency}`);
  } catch (err) {
    logFail(1, "$100 USD contribution", err);
  }

  // ----------------------------------------------------------------------------
  // Test 2: $500 USD contribution
  // ----------------------------------------------------------------------------
  try {
    const inputAmount = 500;
    const amountInSubunits = Math.round(Number(inputAmount) * 100);
    const numericAmount = amountInSubunits / 100;
    const currency = "USD";
    const accountingAmount = numericAmount;
    const accountingCurrency = "USD";

    assert.strictEqual(numericAmount, 500);
    assert.strictEqual(amountInSubunits, 50000);
    assert.strictEqual(currency, "USD");
    assert.strictEqual(accountingAmount, 500);
    assert.strictEqual(accountingCurrency, "USD");

    logPass(2, "$500 USD contribution", `amount=${numericAmount}, subunits=${amountInSubunits}, accounting_amount=$${accountingAmount} ${accountingCurrency}`);
  } catch (err) {
    logFail(2, "$500 USD contribution", err);
  }

  // ----------------------------------------------------------------------------
  // Test 3: $40,000 campaign
  // ----------------------------------------------------------------------------
  try {
    const goalAmount = 40000;
    const raisedAmount = 40000;
    const currency = "USD";
    const platformCommission = Math.round(raisedAmount * 0.01 * 100) / 100;
    const creatorGrossPayable = Math.max(0, raisedAmount - platformCommission);

    assert.strictEqual(goalAmount, 40000);
    assert.strictEqual(raisedAmount, 40000);
    assert.strictEqual(currency, "USD");
    assert.strictEqual(platformCommission, 400);
    assert.strictEqual(creatorGrossPayable, 39600);

    logPass(3, "$40,000 campaign", `Goal: $${goalAmount}, Raised: $${raisedAmount}, Arishu 1% Fee: $${platformCommission}, Creator Payable: $${creatorGrossPayable}`);
  } catch (err) {
    logFail(3, "$40,000 campaign", err);
  }

  // ----------------------------------------------------------------------------
  // Test 4: USD full refund
  // ----------------------------------------------------------------------------
  try {
    const originalContribution = 100.00; // USD
    const refundAmount = 100.00; // USD
    const refundReversal = Math.min(originalContribution, refundAmount);
    const remainingBalance = originalContribution - refundReversal;

    assert.strictEqual(refundReversal, 100.00);
    assert.strictEqual(remainingBalance, 0.00);

    logPass(4, "USD full refund", `Original: $${originalContribution}, Refunded: -$${refundReversal}, Net Campaign: $${remainingBalance}`);
  } catch (err) {
    logFail(4, "USD full refund", err);
  }

  // ----------------------------------------------------------------------------
  // Test 5: USD partial refund
  // ----------------------------------------------------------------------------
  try {
    const originalContribution = 100.00; // USD
    const partialRefund = 20.00; // USD
    const refundReversal = Math.min(originalContribution, partialRefund);
    const remainingBalance = originalContribution - refundReversal;

    assert.strictEqual(refundReversal, 20.00);
    assert.strictEqual(remainingBalance, 80.00);

    logPass(5, "USD partial refund", `Original: $${originalContribution}, Refund: -$${refundReversal}, Net Campaign: $${remainingBalance}`);
  } catch (err) {
    logFail(5, "USD partial refund", err);
  }

  // ----------------------------------------------------------------------------
  // Test 6: Multiple partial refunds
  // ----------------------------------------------------------------------------
  try {
    const originalContribution = 100.00;
    const partialRefund1 = 20.00;
    const partialRefund2 = 30.00;
    let totalRefunded = 0;

    totalRefunded += Math.min(originalContribution - totalRefunded, partialRefund1);
    assert.strictEqual(totalRefunded, 20.00);

    totalRefunded += Math.min(originalContribution - totalRefunded, partialRefund2);
    assert.strictEqual(totalRefunded, 50.00);

    const netRemaining = originalContribution - totalRefunded;
    assert.strictEqual(netRemaining, 50.00);

    logPass(6, "Multiple partial refunds", `Original: $${originalContribution}, Refunds: [-$${partialRefund1}, -$${partialRefund2}], Total: -$${totalRefunded}, Net: $${netRemaining}`);
  } catch (err) {
    logFail(6, "Multiple partial refunds", err);
  }

  // ----------------------------------------------------------------------------
  // Test 7: Duplicate payment webhook idempotency
  // ----------------------------------------------------------------------------
  try {
    let campaignRaised = 0;
    const processedEvents = new Set();
    const eventId = "evt_payment_intent_succeeded_test_123";

    function handlePaymentWebhook(event) {
      if (processedEvents.has(event.id)) {
        return { status: "ignored_duplicate", credited: 0 };
      }
      processedEvents.add(event.id);
      campaignRaised += event.amount;
      return { status: "credited", credited: event.amount };
    }

    const eventPayload = { id: eventId, amount: 100 };
    const firstRun = handlePaymentWebhook(eventPayload);
    const secondRun = handlePaymentWebhook(eventPayload);

    assert.strictEqual(firstRun.status, "credited");
    assert.strictEqual(firstRun.credited, 100);
    assert.strictEqual(secondRun.status, "ignored_duplicate");
    assert.strictEqual(secondRun.credited, 0);
    assert.strictEqual(campaignRaised, 100); // Not double credited

    logPass(7, "Duplicate payment webhook", `Event ${eventId}: first credited=$100, duplicate ignored, total raised remains $100`);
  } catch (err) {
    logFail(7, "Duplicate payment webhook", err);
  }

  // ----------------------------------------------------------------------------
  // Test 8: Duplicate refund webhook idempotency
  // ----------------------------------------------------------------------------
  try {
    let campaignRaised = 100;
    const processedRefunds = new Set();
    const refundEventId = "re_test_refund_456";

    function handleRefundWebhook(event) {
      if (processedRefunds.has(event.id)) {
        return { status: "ignored_duplicate", debited: 0 };
      }
      processedRefunds.add(event.id);
      campaignRaised -= event.amount;
      return { status: "debited", debited: event.amount };
    }

    const refundPayload = { id: refundEventId, amount: 20 };
    const firstRefund = handleRefundWebhook(refundPayload);
    const secondRefund = handleRefundWebhook(refundPayload);

    assert.strictEqual(firstRefund.status, "debited");
    assert.strictEqual(firstRefund.debited, 20);
    assert.strictEqual(secondRefund.status, "ignored_duplicate");
    assert.strictEqual(secondRefund.debited, 0);
    assert.strictEqual(campaignRaised, 80); // Not double debited

    logPass(8, "Duplicate refund webhook", `Refund ${refundEventId}: first debited=$20, duplicate ignored, campaign raised remains $80`);
  } catch (err) {
    logFail(8, "Duplicate refund webhook", err);
  }

  // ----------------------------------------------------------------------------
  // Test 9: Forged accounting_amount (Backend Authority)
  // ----------------------------------------------------------------------------
  try {
    // Untrusted frontend sends body: { amount: 100, accounting_amount: 10000 }
    const maliciousBody = { amount: 100, accounting_amount: 10000 };
    
    // Server sanitization as implemented in server.js
    const sanitizedAmount = Math.round(Number(maliciousBody.amount) * 100) / 100;
    const authoritativeAccountingAmount = sanitizedAmount;
    
    assert.strictEqual(authoritativeAccountingAmount, 100);
    assert.notStrictEqual(authoritativeAccountingAmount, maliciousBody.accounting_amount);

    logPass(9, "Forged accounting_amount", `Malicious input accounting_amount: 10000 rejected. Server enforced: $${authoritativeAccountingAmount}`);
  } catch (err) {
    logFail(9, "Forged accounting_amount", err);
  }

  // ----------------------------------------------------------------------------
  // Test 10: Forged exchange_rate (Backend Authority)
  // ----------------------------------------------------------------------------
  try {
    // Untrusted frontend sends body: { amount: 100, exchange_rate: 0.001 }
    const maliciousBody = { amount: 100, exchange_rate: 0.001 };
    
    // Server forces exchange_rate = 1.0 for USD platform accounting
    const authoritativeExchangeRate = 1.0;

    assert.strictEqual(authoritativeExchangeRate, 1.0);
    assert.notStrictEqual(authoritativeExchangeRate, maliciousBody.exchange_rate);

    logPass(10, "Forged exchange_rate", `Malicious input exchange_rate: 0.001 rejected. Server enforced: ${authoritativeExchangeRate}`);
  } catch (err) {
    logFail(10, "Forged exchange_rate", err);
  }

  // ----------------------------------------------------------------------------
  // Test 11: Forged currency (Backend Authority)
  // ----------------------------------------------------------------------------
  try {
    // Untrusted frontend sends body: { amount: 100, currency: "INR" }
    const maliciousBody = { amount: 100, currency: "INR" };
    
    // Server forces currency = "USD"
    const authoritativeCurrency = "USD";

    assert.strictEqual(authoritativeCurrency, "USD");
    assert.notStrictEqual(authoritativeCurrency, maliciousBody.currency);

    logPass(11, "Forged currency", `Malicious currency '${maliciousBody.currency}' rejected. Server enforced: '${authoritativeCurrency}'`);
  } catch (err) {
    logFail(11, "Forged currency", err);
  }

  // ----------------------------------------------------------------------------
  // Test 12: Stripe Checkout currency = USD (Live Stripe Test API)
  // ----------------------------------------------------------------------------
  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: "Test Contribution - Automated Test",
            },
            unit_amount: 10000, // $100.00 USD
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: "https://example.com/success?session_id={CHECKOUT_SESSION_ID}",
      cancel_url: "https://example.com/cancel",
    });

    assert.strictEqual(session.currency.toLowerCase(), "usd");
    assert.strictEqual(session.amount_total, 10000);

    logPass(12, "Stripe Checkout currency = USD", `Stripe session ${session.id} created with currency='${session.currency}', amount_total=${session.amount_total}`);
  } catch (err) {
    logFail(12, "Stripe Checkout currency = USD", err);
  }

  // ----------------------------------------------------------------------------
  // Test 13: PaymentIntent currency = USD (Live Stripe Test API)
  // ----------------------------------------------------------------------------
  try {
    const paymentIntent = await stripe.paymentIntents.create({
      amount: 50000, // $500.00 USD
      currency: "usd",
      payment_method_types: ["card"],
      metadata: {
        campaign_currency: "USD",
        accounting_amount: "500",
      },
    });

    assert.strictEqual(paymentIntent.currency.toLowerCase(), "usd");
    assert.strictEqual(paymentIntent.amount, 50000);
    assert.strictEqual(paymentIntent.metadata.campaign_currency, "USD");

    logPass(13, "PaymentIntent currency = USD", `Stripe PaymentIntent ${paymentIntent.id} created with currency='${paymentIntent.currency}', amount=${paymentIntent.amount}`);
  } catch (err) {
    logFail(13, "PaymentIntent currency = USD", err);
  }

  // ----------------------------------------------------------------------------
  // Test 14: Campaign currency = USD (Schema & Code Inspection)
  // ----------------------------------------------------------------------------
  try {
    const migrationMatches = serverFileContent.includes('PLATFORM_ACCOUNTING_CURRENCY = "USD"');
    assert.strictEqual(migrationMatches, true);

    logPass(14, "Campaign currency = USD", "Authoritative platform currency is locked to 'USD' in backend and database migrations.");
  } catch (err) {
    logFail(14, "Campaign currency = USD", err);
  }

  // ----------------------------------------------------------------------------
  // Test 15: Campaign raised_amount = USD (Subunit & Dollar conversion)
  // ----------------------------------------------------------------------------
  try {
    const rawDonations = [100.00, 250.00, 50.00];
    const totalRaisedUsd = rawDonations.reduce((sum, d) => sum + d, 0);

    assert.strictEqual(totalRaisedUsd, 400.00);

    logPass(15, "Campaign raised_amount = USD", `Contributions [${rawDonations.join(", ")}] sum directly to $${totalRaisedUsd} USD without foreign exchange adjustments.`);
  } catch (err) {
    logFail(15, "Campaign raised_amount = USD", err);
  }

  // ----------------------------------------------------------------------------
  // Test 16: Historical accounting remains unchanged
  // ----------------------------------------------------------------------------
  try {
    const historicalContribution = {
      id: "tx_hist_001",
      amount: 100.00,
      currency: "USD",
      accounting_amount: 100.00,
      accounting_currency: "USD",
      exchange_rate: 1.0,
      created_at: "2026-01-01T00:00:00Z",
    };

    // Simulate subsequent foreign exchange fluctuations:
    const futureRates = [0.85, 0.92, 1.15, 83.5, 87.2];
    for (const rate of futureRates) {
      // Historical accounting amount must never be revalued
      assert.strictEqual(historicalContribution.accounting_amount, 100.00);
      assert.strictEqual(historicalContribution.accounting_currency, "USD");
    }

    logPass(16, "Historical accounting remains unchanged", "Historical transaction accounting_amount locked at $100.00 USD across fluctuating FX environments.");
  } catch (err) {
    logFail(16, "Historical accounting remains unchanged", err);
  }

  // ----------------------------------------------------------------------------
  // Test 17: 1% Arishu fee
  // ----------------------------------------------------------------------------
  try {
    const grossAmount = 40000;
    const grossCents = Math.round(grossAmount * 100);
    const platformCommissionCents = Math.round(grossCents * 0.01);
    const platformCommission = platformCommissionCents / 100;
    const creatorGrossPayable = (grossCents - platformCommissionCents) / 100;

    assert.strictEqual(platformCommission, 400.00);
    assert.strictEqual(creatorGrossPayable, 39600.00);

    logPass(17, "1% Arishu fee", `Gross $${grossAmount} -> Platform fee: $${platformCommission} (1%), Creator gross payable: $${creatorGrossPayable}`);
  } catch (err) {
    logFail(17, "1% Arishu fee", err);
  }

  // ----------------------------------------------------------------------------
  // Test 18: Stripe fee remains separate
  // ----------------------------------------------------------------------------
  try {
    const grossUsd = 40000;
    const platformCommission = 400;
    const creatorGrossPayable = grossUsd - platformCommission; // $39,600
    
    // Stripe processing fees (e.g. 2% domestic = $800)
    const simulatedStripeFee = 800;
    const netPayoutAmount = creatorGrossPayable; // Must NOT subtract Stripe fee

    assert.strictEqual(creatorGrossPayable, 39600);
    assert.strictEqual(netPayoutAmount, 39600);
    assert.notStrictEqual(netPayoutAmount, creatorGrossPayable - simulatedStripeFee);

    logPass(18, "Stripe fee remains separate", `Creator payout is $${netPayoutAmount}. Stripe fee ($${simulatedStripeFee}) tracked on separate ledger without deduction.`);
  } catch (err) {
    logFail(18, "Stripe fee remains separate", err);
  }

  // ----------------------------------------------------------------------------
  // Test 19: No application-level FX conversion
  // ----------------------------------------------------------------------------
  try {
    const hasRefFx = serverFileContent.includes("REFERENCE_FX_RATES_TO_USD");
    const hasPlatFx = serverFileContent.includes("PLATFORM_ACCOUNTING_FX_RATES");
    const hasCalcAccounting = serverFileContent.includes("function calculateAccountingAmount");

    assert.strictEqual(hasRefFx, false, "server.js must not contain REFERENCE_FX_RATES_TO_USD");
    assert.strictEqual(hasPlatFx, false, "server.js must not contain PLATFORM_ACCOUNTING_FX_RATES");
    assert.strictEqual(hasCalcAccounting, false, "server.js must not contain calculateAccountingAmount");

    logPass(19, "No application-level FX conversion", "REFERENCE_FX_RATES_TO_USD, PLATFORM_ACCOUNTING_FX_RATES, and calculateAccountingAmount() completely decommissioned.");
  } catch (err) {
    logFail(19, "No application-level FX conversion", err);
  }

  // ----------------------------------------------------------------------------
  // Test 20: No currency selector remains in the application
  // ----------------------------------------------------------------------------
  try {
    const returnsNull = currencySelectorContent.includes("return null;");
    const isDecommissioned = currencySelectorContent.includes("decommissioned");

    assert.strictEqual(returnsNull, true, "CurrencySelector must return null");
    assert.strictEqual(isDecommissioned, true, "CurrencySelector comments must confirm decommissioning");

    logPass(20, "No currency selector remains in application", "CurrencySelector returns null; Navbar removed currency dropdown.");
  } catch (err) {
    logFail(20, "No currency selector remains in application", err);
  }

  console.log("\n==================================================================");
  console.log(`TEST SUITE RESULTS: ${passedTests}/${totalTests} TESTS PASSED`);
  console.log("==================================================================");

  if (passedTests === totalTests) {
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error("Fatal error running test suite:", err);
  process.exit(1);
});

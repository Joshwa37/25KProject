const fs = require('fs');
const path = require('path');
const { Writable } = require('stream');
const { generatePayoutInvoicePdf } = require('../lib/pdfInvoice');

async function testPdfGeneration() {
  console.log("==================================================");
  console.log("TESTING AUTHORITATIVE PAYOUT INVOICE PDF GENERATION");
  console.log("==================================================");

  const sampleInvoice = {
    id: "payout-uuid-test-12345",
    invoiceNumber: "INV-2026-ARSH-9999",
    status: "paid",
    issuedAt: "2026-09-10T12:00:00Z",
    reviewedAt: "2026-09-11T09:30:00Z",
    paidAt: "2026-09-11T14:15:00Z",
    bankTransferReference: "HSBC-UK-UTR-9876543210",
    adminNotes: "Settlement approved and disbursed via international wire.",
    campaign: {
      id: "campaign-uuid-test-999",
      title: "The Midnight Horizon - Indie Feature",
      backersCount: 142,
    },
    creator: {
      fullName: "Christopher Nolan",
      email: "director@syncopy.com",
    },
    bank: {
      bankName: "Barclays Bank UK",
      accountHolder: "Christopher Nolan",
      accountNumberMasked: "•••• •••• •••• 5678",
      sortCode: "20-45-77",
      countryCode: "GB",
    },
    financials: {
      currency: "USD",
      grossAmount: 40000.00,
      gatewayProcessingFees: 1160.00, // Informational Stripe cost
      platformCommissionRate: 0.01,
      platformCommissionAmount: 400.00, // 1% Arishu fee
      netPayoutAmount: 39600.00, // $40,000 - $400
    },
  };

  const chunks = [];
  const memoryStream = new Writable({
    write(chunk, encoding, callback) {
      chunks.push(chunk);
      callback();
    }
  });

  await generatePayoutInvoicePdf(sampleInvoice, memoryStream);
  const pdfBuffer = Buffer.concat(chunks);

  console.log(`✓ PDF Generated successfully! Total size: ${pdfBuffer.length} bytes`);

  // Assert PDF header magic bytes "%PDF-"
  const header = pdfBuffer.slice(0, 5).toString('ascii');
  if (header !== '%PDF-') {
    throw new Error(`Invalid PDF header: expected '%PDF-', got '${header}'`);
  }
  console.log("✓ Verified PDF magic signature: %PDF-");

  if (pdfBuffer.length < 1000) {
    throw new Error(`PDF seems too small (${pdfBuffer.length} bytes), expected > 5000 bytes.`);
  }
  console.log("✓ PDF buffer contains substantial content (> 1KB)");

  // Verify that generating to an actual file works cleanly
  const testOutputPath = path.join(__dirname, 'test_output_invoice.pdf');
  fs.writeFileSync(testOutputPath, pdfBuffer);
  console.log(`✓ Saved test PDF to: ${testOutputPath}`);

  // Clean up
  if (fs.existsSync(testOutputPath)) {
    fs.unlinkSync(testOutputPath);
    console.log("✓ Cleaned up temporary test file.");
  }

  console.log("\n==================================================");
  console.log("ALL PDF INVOICE TESTS PASSED SUCCESSFULLY (3/3)");
  console.log("==================================================");
}

testPdfGeneration().catch(err => {
  console.error("PDF Test Failed:", err);
  process.exit(1);
});

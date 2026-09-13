const PDFDocument = require('pdfkit');
// Statically require standard fonts so Vercel @vercel/nft traces and bundles them into the Lambda artifact
try {
  require('pdfkit/standard-fonts/Helvetica');
  require('pdfkit/standard-fonts/HelveticaBold');
  require('pdfkit/standard-fonts/Courier');
  require('pdfkit/standard-fonts/TimesRoman');
} catch (fontTraceErr) {
  // Graceful fallback if bundled differently
}
const { LEGAL_CONFIG } = require('./legalConfig');

/**
 * Generates an authoritative PDF settlement invoice Buffer for a campaign payout.
 * Highly optimized for serverless environments (AWS Lambda / Vercel) to prevent stream deadlocks.
 * @param {Object} invoice - Authoritative payout invoice data
 * @returns {Promise<Buffer>}
 */
function generatePayoutInvoiceBuffer(invoice) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 40,
        info: {
          Title: `${LEGAL_CONFIG.shortName} Payout Invoice - ` + (invoice.invoiceNumber || invoice.id),
          Author: LEGAL_CONFIG.legalName,
          Subject: 'Creator Payout & Campaign Financial Settlement Invoice',
          Keywords: 'payout, invoice, arishu films, settlement, creator',
        }
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // --- Color Palette ---
      const primaryColor = '#F2CA50'; // Arishu gold
      const textDark = '#1A1D24';
      const textMuted = '#5A6270';
      const lineBorder = '#D0D5DD';
      const successColor = '#0F766E';
      const warningColor = '#B45309';

      const formatUSD = (val) => {
        return '$' + (Number(val) || 0).toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }) + ' USD';
      };

      const formatDate = (isoStr) => {
        if (!isoStr) return '—';
        try {
          const d = new Date(isoStr);
          return d.toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }) + ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
        } catch {
          return String(isoStr);
        }
      };

      // ─── Header Section ──────────────────────────────────────────
      doc.rect(40, 40, 515, 65).fill('#11141D');

      doc.fillColor('#FFFFFF')
         .fontSize(18)
         .font('Helvetica-Bold')
         .text(LEGAL_CONFIG.legalName.toUpperCase(), 55, 52);

      doc.fillColor('#94A3B8')
         .fontSize(8.5)
         .font('Helvetica')
         .text(`${LEGAL_CONFIG.name} • Official Financial Settlement Invoice`, 55, 74)
         .text(`UK Company No: ${LEGAL_CONFIG.companyNumber} • ${LEGAL_CONFIG.jurisdiction} • ${LEGAL_CONFIG.officialEmail} • ${LEGAL_CONFIG.officialWebsite}`, 55, 86);

      // Gold Accent Strip
      doc.rect(40, 105, 515, 3).fill(primaryColor);

      // ─── Invoice Meta & Status Bar ─────────────────────────────────
      let y = 120;
      doc.fillColor(textDark)
         .fontSize(14)
         .font('Helvetica-Bold')
         .text('CREATOR PAYOUT SETTLEMENT INVOICE', 40, y);

      y += 20;

      // Status pill
      const rawStatus = (invoice.status || 'pending').toLowerCase().replace(/_/g, ' ');
      let statusDisplay = 'PENDING DISBURSEMENT';
      let statusColor = warningColor;
      let statusBg = '#FEF3C7';

      if (rawStatus === 'paid') {
        statusDisplay = 'PAID';
        statusColor = successColor;
        statusBg = '#CCFBF1';
      } else if (rawStatus === 'approved') {
        statusDisplay = 'APPROVED';
        statusColor = '#1D4ED8';
        statusBg = '#DBEAFE';
      } else {
        statusDisplay = 'PENDING DISBURSEMENT';
        statusColor = warningColor;
        statusBg = '#FEF3C7';
      }

      doc.rect(40, y, 515, 34).fill(statusBg);
      doc.rect(40, y, 515, 34).stroke(lineBorder);

      doc.fillColor(textMuted).fontSize(8).font('Helvetica-Bold').text('INVOICE NUMBER', 50, y + 6);
      doc.fillColor(textDark).fontSize(9.5).font('Helvetica-Bold').text(invoice.invoiceNumber || 'INV-SETTLEMENT', 50, y + 17);

      doc.fillColor(textMuted).fontSize(8).font('Helvetica-Bold').text('SETTLEMENT DATE', 185, y + 6);
      doc.fillColor(textDark).fontSize(9).font('Helvetica').text(formatDate(invoice.issuedAt), 185, y + 18);

      doc.fillColor(textMuted).fontSize(8).font('Helvetica-Bold').text('STATUS', 330, y + 6);
      doc.fillColor(statusColor).fontSize(8.5).font('Helvetica-Bold').text(statusDisplay, 330, y + 18);

      doc.fillColor(textMuted).fontSize(8).font('Helvetica-Bold').text('BANK REFERENCE / UTR', 440, y + 6);
      doc.fillColor(textDark).fontSize(8.5).font('Helvetica').text(invoice.bankTransferReference || 'Pending disbursement', 440, y + 18, { width: 110, ellipsis: true });

      // ─── Payee & Campaign 2-Column Grid ──────────────────────────
      y += 48;
      const colWidth = 250;
      const leftColX = 40;
      const rightColX = 305;

      // Left: Creator / Payee Details
      doc.rect(leftColX, y, colWidth, 110).fill('#F8FAFC');
      doc.rect(leftColX, y, colWidth, 110).stroke(lineBorder);

      doc.fillColor(textDark).fontSize(10).font('Helvetica-Bold').text('PAYEE / CREATOR DETAILS', leftColX + 12, y + 10);

      doc.fillColor(textMuted).fontSize(8).font('Helvetica')
         .text('Full Name:', leftColX + 12, y + 28)
         .text('Email Address:', leftColX + 12, y + 42)
         .text('Disbursement Bank:', leftColX + 12, y + 56)
         .text('Account Number:', leftColX + 12, y + 70)
         .text('Sort / IFSC Code:', leftColX + 12, y + 84)
         .text('Country:', leftColX + 12, y + 98);

      const creator = invoice.creator || {};
      const bank = invoice.bank || {};

      doc.fillColor(textDark).fontSize(8.5).font('Helvetica-Bold')
         .text(creator.fullName || 'Creator', leftColX + 95, y + 28, { width: 145, ellipsis: true })
         .font('Helvetica')
         .text(creator.email || '—', leftColX + 95, y + 42, { width: 145, ellipsis: true })
         .text(bank.bankName || '—', leftColX + 95, y + 56, { width: 145, ellipsis: true })
         .text(bank.accountNumberMasked || '••••', leftColX + 95, y + 70)
         .text(bank.sortCode || bank.ifscCode || '—', leftColX + 95, y + 84)
         .text(bank.countryCode || 'USD Global', leftColX + 95, y + 98);

      // Right: Campaign Details
      doc.rect(rightColX, y, colWidth, 110).fill('#F8FAFC');
      doc.rect(rightColX, y, colWidth, 110).stroke(lineBorder);

      doc.fillColor(textDark).fontSize(10).font('Helvetica-Bold').text('CAMPAIGN INFORMATION', rightColX + 12, y + 10);

      const campaign = invoice.campaign || {};

      doc.fillColor(textMuted).fontSize(8).font('Helvetica')
         .text('Campaign Title:', rightColX + 12, y + 28)
         .text('Campaign ID:', rightColX + 12, y + 52)
         .text('Accounting Currency:', rightColX + 12, y + 68)
         .text('Disbursement Method:', rightColX + 12, y + 84)
         .text('Settlement Date:', rightColX + 12, y + 98);

      doc.fillColor(textDark).fontSize(8.5).font('Helvetica-Bold')
         .text(campaign.title || 'Campaign', rightColX + 95, y + 28, { width: 145, height: 22, ellipsis: true })
         .font('Helvetica')
         .text((campaign.id || '').slice(0, 18) + '...', rightColX + 95, y + 52)
         .text('USD ($) — Platform Standard', rightColX + 95, y + 68)
         .text('Corporate Bank Wire / Remittance', rightColX + 95, y + 84)
         .text(formatDate(invoice.paidAt || invoice.reviewedAt || invoice.issuedAt), rightColX + 95, y + 98);

      // ─── Financial Breakdown Table ─────────────────────────────────
      y += 125;
      doc.fillColor(textDark).fontSize(11).font('Helvetica-Bold').text('AUTHORITATIVE FINANCIAL SETTLEMENT LEDGER', 40, y);

      y += 16;
      // Table Header
      doc.rect(40, y, 515, 24).fill('#1E293B');
      doc.fillColor('#FFFFFF').fontSize(8.5).font('Helvetica-Bold')
         .text('DESCRIPTION / ACCOUNTING LINE ITEM', 50, y + 7)
         .text('LEDGER BASIS', 310, y + 7)
         .text('AMOUNT (USD)', 445, y + 7, { width: 100, align: 'right' });

      y += 24;
      const fin = invoice.financials || {};
      const gross = fin.grossAmount || 0;
      const commission = fin.platformCommissionAmount || 0;
      const gatewayFees = fin.gatewayProcessingFees || 0;
      const net = fin.netPayoutAmount || Math.max(0, gross - commission);

      const rows = [
        {
          label: 'Gross Accumulated Campaign Contributions',
          sub: 'Total supporter payments confirmed and credited to campaign',
          type: 'Authoritative USD Campaign Ledger',
          amount: formatUSD(gross),
          color: textDark,
        },
        {
          label: 'Arishu Films Platform Fee (1.00%)',
          sub: 'Standard platform fee on gross accumulated funding',
          type: 'Platform Commission (1%)',
          amount: '− ' + formatUSD(commission),
          color: '#DC2626',
        },
        {
          label: 'Payment Gateway Processing Costs (Stripe)',
          sub: 'Third-party processor costs recorded on separate ledger; not deducted from creator payable',
          type: 'Informational Ledger Only',
          amount: formatUSD(gatewayFees),
          color: textMuted,
        },
      ];

      rows.forEach((r, idx) => {
        const rowHeight = 36;
        const bg = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
        doc.rect(40, y, 515, rowHeight).fill(bg);
        doc.rect(40, y, 515, rowHeight).stroke(lineBorder);

        doc.fillColor(textDark).fontSize(9).font('Helvetica-Bold').text(r.label, 50, y + 6);
        doc.fillColor(textMuted).fontSize(7.5).font('Helvetica').text(r.sub, 50, y + 20, { width: 250, ellipsis: true });

        doc.fillColor(textMuted).fontSize(8).font('Helvetica').text(r.type, 310, y + 12);
        doc.fillColor(r.color).fontSize(9).font('Helvetica-Bold').text(r.amount, 445, y + 12, { width: 100, align: 'right' });

        y += rowHeight;
      });

      // Total Net Payable Row
      const totalRowHeight = 38;
      doc.rect(40, y, 515, totalRowHeight).fill('#FEF9C3');
      doc.rect(40, y, 515, totalRowHeight).stroke(primaryColor);

      doc.fillColor(textDark).fontSize(10.5).font('Helvetica-Bold').text('TOTAL NET PAYABLE TO CREATOR', 50, y + 8);
      doc.fillColor(textMuted).fontSize(7.5).font('Helvetica').text('Disbursed via corporate wire upon admin verification', 50, y + 22);

      doc.fillColor(textDark).fontSize(9).font('Helvetica-Bold').text('Gross USD − 1% Arishu Fee', 310, y + 14);
      doc.fillColor('#0F172A').fontSize(13).font('Helvetica-Bold').text(formatUSD(net), 430, y + 12, { width: 115, align: 'right' });

      y += totalRowHeight + 16;

      // ─── Audit & Policy Notice Box ───────────────────────────────
      doc.rect(40, y, 515, 50).fill('#F1F5F9');
      doc.rect(40, y, 515, 50).stroke(lineBorder);

      doc.fillColor(textDark).fontSize(8).font('Helvetica-Bold')
         .text('SETTLEMENT AUDIT & DISBURSEMENT POLICY NOTICE', 50, y + 8);

      doc.fillColor(textMuted).fontSize(7.5).font('Helvetica')
         .text('• The platform authoritative accounting currency is United States Dollars (USD). All ledger amounts are final and fixed.', 50, y + 20)
         .text('• Arishu Films applies an approved 1% platform fee. Third-party processor fees are informational and are not deducted from creator payout funds.', 50, y + 30)
         .text('• Creator disbursements are manually verified and transferred via authorized banking channels. Tracking UTR is recorded above upon settlement.', 50, y + 40);

      // ─── Footer ──────────────────────────────────────────────────
      const footerY = 770;
      doc.moveTo(40, footerY).lineTo(555, footerY).stroke(lineBorder);

      doc.fillColor(textMuted).fontSize(7.5).font('Helvetica')
         .text(`${LEGAL_CONFIG.legalName} • Registered in ${LEGAL_CONFIG.jurisdiction} (Company No. ${LEGAL_CONFIG.companyNumber}) • Official Settlement Invoice Document`, 40, footerY + 8, { align: 'center', width: 515 })
         .text('Generated: ' + new Date().toISOString() + ' • Authoritative Database Reference: ' + (invoice.id || invoice.invoiceNumber), 40, footerY + 18, { align: 'center', width: 515 });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Universal helper that writes the PDF buffer to a response or writable stream,
 * or resolves with the complete Buffer.
 * @param {Object} invoice
 * @param {stream.Writable|express.Response} [outStream]
 * @returns {Promise<Buffer>}
 */
async function generatePayoutInvoicePdf(invoice, outStream) {
  const buffer = await generatePayoutInvoiceBuffer(invoice);
  if (outStream) {
    if (typeof outStream.status === 'function' && typeof outStream.send === 'function') {
      return outStream.status(200).send(buffer);
    }
    if (typeof outStream.write === 'function') {
      outStream.write(buffer);
      if (typeof outStream.end === 'function') {
        outStream.end();
      }
    }
  }
  return buffer;
}

module.exports = {
  generatePayoutInvoicePdf,
  generatePayoutInvoiceBuffer,
};

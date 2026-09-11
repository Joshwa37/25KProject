"use client";

import React, { useRef } from "react";

export interface InvoiceData {
  id: string;
  invoiceNumber: string;
  status: "pending" | "approved" | "in_transit" | "paid" | "rejected";
  issuedAt: string;
  reviewedAt?: string | null;
  paidAt?: string | null;
  bankTransferReference?: string | null;
  adminNotes?: string | null;
  campaign: {
    id: string;
    title: string;
    backersCount?: number;
  };
  creator: {
    fullName: string;
    email: string;
  };
  bank: {
    bankName: string;
    accountHolder: string;
    accountNumberMasked: string;
    ifscCode?: string | null;
    sortCode?: string | null;
    countryCode?: string;
  };
  financials: {
    currency: string;
    grossAmount: number;
    gatewayProcessingFees: number;
    platformCommissionRate: number;
    platformCommissionAmount: number;
    netPayoutAmount: number;
    feeBreakdown?: {
      model?: string;
      rates?: Record<string, string>;
      itemized?: Array<{
        type: string;
        rate: string;
        gross: number;
        fee: number;
      }>;
      total_gateway_fees?: number;
      platform_commission_amount?: number;
      gross_amount?: number;
      net_payout_amount?: number;
    } | null;
  };
}

interface PayoutInvoiceModalProps {
  invoice: InvoiceData | null;
  isOpen: boolean;
  onClose: () => void;
}

export default function PayoutInvoiceModal({
  invoice,
  isOpen,
  onClose,
}: PayoutInvoiceModalProps) {
  const printRef = useRef<HTMLDivElement>(null);

  if (!isOpen || !invoice) return null;

  const {
    invoiceNumber,
    status,
    issuedAt,
    paidAt,
    bankTransferReference,
    campaign,
    creator,
    bank,
    financials,
  } = invoice;

  const handlePrint = () => {
    window.print();
  };

  const formatCurrency = (val: number) => {
    const curr = (financials.currency || "USD").toUpperCase();
    const locale = curr === "INR" ? "en-IN" : curr === "GBP" ? "en-GB" : curr === "EUR" ? "de-DE" : "en-US";
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: curr,
      maximumFractionDigits: 2,
    }).format(val);
  };

  const formatDate = (isoStr?: string | null) => {
    if (!isoStr) return "—";
    try {
      return new Date(isoStr).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return isoStr;
    }
  };

  const getStatusBadge = (st: string) => {
    switch (st) {
      case "paid":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            SETTLED & PAID
          </span>
        );
      case "approved":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-500/10 text-blue-400 border border-blue-500/30">
            <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse"></span>
            APPROVED / IN DISBURSEMENT
          </span>
        );
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-500/10 text-red-400 border border-red-500/30">
            REJECTED
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30">
            PENDING ADMIN AUDIT
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-[#0F1117] border border-white/10 rounded-2xl shadow-2xl overflow-hidden my-8 animate-fade-in text-white print:m-0 print:border-none print:shadow-none print:bg-white print:text-black">
        {/* Top Control Bar (Hidden when printing) */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#161922] print:hidden">
          <div className="flex items-center gap-2 text-sm text-on-surface-variant">
            <span className="material-symbols-outlined text-primary text-[18px]">receipt_long</span>
            <span className="font-semibold text-white">Settlement Statement & Tax Invoice</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors"
            >
              <span className="material-symbols-outlined text-sm">print</span>
              Print / Save PDF
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/5 transition-colors"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
          </div>
        </div>

        {/* Printable Invoice Container */}
        <div ref={printRef} className="p-8 print:p-0 space-y-6">
          {/* Header Banner */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-white/10 print:border-gray-300">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xl font-black tracking-wider uppercase text-primary print:text-black">
                  ARISHU FILMS
                </span>
                <span className="text-[10px] uppercase font-bold tracking-widest px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 print:border-black print:text-black">
                  Creators Hub
                </span>
              </div>
              <p className="text-xs text-white/50 print:text-gray-600">
                Independent Film Funding & Production Platform
              </p>
              <p className="text-xs text-white/50 print:text-gray-600">
                Email: support@arishufilms.com • Web: arishufilms.com
              </p>
            </div>

            <div className="text-left sm:text-right space-y-1">
              <div className="text-xs uppercase font-mono tracking-widest text-white/40 print:text-gray-500">
                SETTLEMENT INVOICE
              </div>
              <div className="text-base font-mono font-bold text-white print:text-black">
                {invoiceNumber}
              </div>
              <div className="pt-1">{getStatusBadge(status)}</div>
            </div>
          </div>

          {/* Dates and Meta */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-white/[0.02] border border-white/5 print:border-gray-200 print:bg-gray-50 text-xs">
            <div>
              <span className="text-white/40 print:text-gray-500 block uppercase font-mono text-[10px]">
                Request Date
              </span>
              <span className="font-medium text-white print:text-black">{formatDate(issuedAt)}</span>
            </div>
            <div>
              <span className="text-white/40 print:text-gray-500 block uppercase font-mono text-[10px]">
                Settlement Date
              </span>
              <span className="font-medium text-white print:text-black">
                {status === "paid" ? formatDate(paidAt) : "Pending Disbursement"}
              </span>
            </div>
            <div>
              <span className="text-white/40 print:text-gray-500 block uppercase font-mono text-[10px]">
                Disbursement Method
              </span>
              <span className="font-medium text-white print:text-black">Direct Bank Transfer</span>
            </div>
            <div>
              <span className="text-white/40 print:text-gray-500 block uppercase font-mono text-[10px]">
                Bank UTR / Ref
              </span>
              <span className="font-mono font-bold text-primary print:text-black truncate block">
                {bankTransferReference || "—"}
              </span>
            </div>
          </div>

          {/* Parties: Payee and Campaign Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
            <div className="space-y-1.5 p-4 rounded-xl bg-white/[0.02] border border-white/5 print:border-gray-200">
              <h4 className="font-mono uppercase text-[10px] tracking-wider text-white/40 print:text-gray-500">
                Payee / Campaign Creator
              </h4>
              <p className="text-sm font-bold text-white print:text-black">{creator.fullName}</p>
              <p className="text-white/60 print:text-gray-600">{creator.email}</p>
              <div className="pt-2 border-t border-white/5 print:border-gray-200 mt-2">
                <span className="text-white/40 print:text-gray-500 block text-[10px]">CAMPAIGN:</span>
                <span className="font-medium text-white print:text-black line-clamp-1">
                  {campaign.title}
                </span>
                <span className="text-[10px] font-mono text-white/40 print:text-gray-500">
                  ID: {campaign.id}
                </span>
              </div>
            </div>

            <div className="space-y-1.5 p-4 rounded-xl bg-white/[0.02] border border-white/5 print:border-gray-200">
              <h4 className="font-mono uppercase text-[10px] tracking-wider text-white/40 print:text-gray-500">
                Bank Payout Coordinates (Snapshot)
              </h4>
              <p className="text-sm font-bold text-white print:text-black">{bank.accountHolder}</p>
              <p className="text-white/70 print:text-gray-600">
                Bank: <strong className="text-white print:text-black">{bank.bankName}</strong>
              </p>
              <p className="text-white/70 print:text-gray-600 font-mono">
                A/C: <span className="text-white print:text-black">{bank.accountNumberMasked}</span>
              </p>
              {bank.ifscCode && (
                <p className="text-white/70 print:text-gray-600 font-mono">
                  IFSC: <span className="text-white print:text-black">{bank.ifscCode}</span>
                </p>
              )}
              {bank.sortCode && (
                <p className="text-white/70 print:text-gray-600 font-mono">
                  Sort Code: <span className="text-white print:text-black">{bank.sortCode}</span>
                </p>
              )}
            </div>
          </div>

          {/* Itemized Accounting Ledger Table */}
          <div>
            <h4 className="font-mono uppercase text-[11px] tracking-wider text-white/60 print:text-gray-700 mb-2">
              Financial Settlement Breakdown (Option B Model)
            </h4>
            <div className="rounded-xl border border-white/10 print:border-gray-300 overflow-hidden text-xs">
              <table className="w-full text-left">
                <thead className="bg-white/5 print:bg-gray-100 text-white/60 print:text-gray-700 font-mono text-[10px] uppercase">
                  <tr>
                    <th className="py-2.5 px-4">Description</th>
                    <th className="py-2.5 px-4 text-center">Rate / Basis</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 print:divide-gray-200">
                  {/* Gross Accumulated Contributions */}
                  <tr>
                    <td className="py-3 px-4">
                      <strong className="text-white print:text-black block text-sm">
                        Gross Accumulated Campaign Contributions
                      </strong>
                      <span className="text-white/40 print:text-gray-500 text-[11px]">
                        100% of backer donations collected via Stripe Checkout
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center text-white/60 print:text-gray-600 font-mono">
                      Gross Raised
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-white print:text-black text-sm">
                      {formatCurrency(financials.grossAmount)}
                    </td>
                  </tr>

                  {/* Itemized Stripe Payment Processing Fees */}
                  {financials.feeBreakdown?.itemized && financials.feeBreakdown.itemized.length > 0 ? (
                    financials.feeBreakdown.itemized.map((item, idx) => (
                      <tr key={idx} className="bg-white/[0.01]">
                        <td className="py-2 px-4 pl-8">
                          <span className="text-white/80 print:text-gray-700 flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-white/30"></span>
                            Stripe Fee: {item.type}
                          </span>
                          <span className="text-[10px] text-white/40 print:text-gray-500 pl-3">
                            Volume: {formatCurrency(item.gross)}
                          </span>
                        </td>
                        <td className="py-2 px-4 text-center text-white/60 print:text-gray-600 font-mono">
                          {item.rate}
                        </td>
                        <td className="py-2 px-4 text-right font-mono text-error/90 print:text-red-600">
                          − {formatCurrency(item.fee)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr className="bg-white/[0.01]">
                      <td className="py-2 px-4 pl-8">
                        <span className="text-white/80 print:text-gray-700">
                          Stripe Payment Processing Costs (India domestic / intl card fees)
                        </span>
                      </td>
                      <td className="py-2 px-4 text-center text-white/60 print:text-gray-600 font-mono">
                        ~2.0% – 3.0%
                      </td>
                      <td className="py-2 px-4 text-right font-mono text-error/90 print:text-red-600">
                        − {formatCurrency(financials.gatewayProcessingFees)}
                      </td>
                    </tr>
                  )}

                  {/* Arishu Films 1% Commission */}
                  <tr>
                    <td className="py-3 px-4">
                      <strong className="text-white print:text-black block">
                        Arishu Films Platform Commission
                      </strong>
                      <span className="text-white/40 print:text-gray-500 text-[11px]">
                        Calculated at withdrawal time on accumulated campaign gross funds
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center text-white/60 print:text-gray-600 font-mono">
                      {financials.platformCommissionRate.toFixed(2)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-error/90 print:text-red-600">
                      − {formatCurrency(financials.platformCommissionAmount)}
                    </td>
                  </tr>

                  {/* Net Payout Total */}
                  <tr className="bg-primary/10 print:bg-gray-100 border-t-2 border-primary/30 print:border-black font-bold">
                    <td className="py-3.5 px-4 text-sm text-primary print:text-black">
                      TOTAL NET PAYABLE TO CREATOR
                    </td>
                    <td className="py-3.5 px-4 text-center text-primary print:text-black font-mono text-xs">
                      Bank Settlement
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-lg text-primary print:text-black">
                      {formatCurrency(financials.netPayoutAmount)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Stripe Rate Card Reference Box */}
          <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 text-[11px] text-white/50 print:text-gray-500 space-y-1 print:border-gray-200">
            <span className="font-mono uppercase text-[10px] font-bold text-white/70 print:text-gray-700 block">
              Stripe Standard Processing Fee Reference
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 font-mono text-[10px]">
              <div>Indian-issued card: <strong className="text-white/80 print:text-gray-700">2.0%</strong></div>
              <div>International card: <strong className="text-white/80 print:text-gray-700">3.0%</strong></div>
              <div>Currency conversion: <strong className="text-white/80 print:text-gray-700">+2.0%</strong></div>
              <div>International Amex: <strong className="text-white/80 print:text-gray-700">3.5%</strong></div>
              <div>USD/Foreign presentment: <strong className="text-white/80 print:text-gray-700">4.3%</strong></div>
              <div>Dispute / Chargeback: <strong className="text-white/80 print:text-gray-700">₹1,000</strong></div>
            </div>
          </div>

          {/* Footer Note */}
          <div className="pt-4 border-t border-white/10 print:border-gray-300 text-center text-[10px] text-white/40 print:text-gray-500">
            This document serves as an official settlement advice and tax invoice generated by Arishu Films. Funds are transferred via electronic bank transfer (NEFT/RTGS/IMPS/BACS) directly to the verified account coordinates shown above.
          </div>
        </div>
      </div>
    </div>
  );
}

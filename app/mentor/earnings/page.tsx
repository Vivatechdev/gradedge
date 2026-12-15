"use client";

import React, { useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  CreditCard,
  Download,
  CheckCircle2,
  Clock,
  TrendingUp,
  FileSpreadsheet,
  ArrowUpRight,
  ShieldCheck,
  Building,
} from "lucide-react";

interface PayoutTransaction {
  id: string;
  date: string;
  candidateName: string;
  milestoneTitle: string;
  amount: number;
  currency: string;
  status: "cleared" | "processing" | "escrow";
  referenceId: string;
}

const CURRENCY_RATES: Record<string, { symbol: string; rate: number; name: string }> = {
  GBP: { symbol: "£", rate: 1.0, name: "British Pound" },
  USD: { symbol: "$", rate: 1.28, name: "US Dollar" },
  EUR: { symbol: "€", rate: 1.17, name: "Euro" },
  NGN: { symbol: "₦", rate: 2050, name: "Nigerian Naira" },
  KES: { symbol: "KSh ", rate: 168, name: "Kenyan Shilling" },
  ZAR: { symbol: "R ", rate: 23.4, name: "South African Rand" },
};

const TRANSACTIONS: PayoutTransaction[] = [];

export default function MentorEarningsPage() {
  const { showToast } = useToast();
  const [selectedCurrency, setSelectedCurrency] = useState("GBP");

  const totalClearedGbp = TRANSACTIONS.filter((t) => t.status === "cleared").reduce(
    (sum, t) => sum + t.amount,
    0
  );
  const totalProcessingGbp = TRANSACTIONS.filter((t) => t.status === "processing").reduce(
    (sum, t) => sum + t.amount,
    0
  );

  const convertAmount = (gbpAmount: number) => {
    const cfg = CURRENCY_RATES[selectedCurrency] || CURRENCY_RATES.GBP;
    const converted = Math.round(gbpAmount * cfg.rate);
    return `${cfg.symbol}${converted.toLocaleString()}`;
  };

  const handleExportCSV = () => {
    showToast(`Faculty Honorarium Statement (${selectedCurrency}) downloaded.`, "success");
  };

  return (
    <DashboardShell
      role="mentor"
      title="Honorarium and Payouts"
      user={{
        id: "mentor-101",
        name: "Dr. Eleanor Vance",
        email: "e.vance@gradedge.org",
        institution: "Senior Faculty Mentor",
      }}
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="border-b border-tone-rule pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-medium text-tone-heading">
              Faculty Honorarium and Payouts Ledger
            </h2>
            <p className="text-xs text-tone-muted mt-1">
              Transparent, milestone-based compensation for doctoral mentoring, manuscript redlining, and oral defense coaching.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-white border border-tone-rule rounded-[2px] p-0.5 text-xs">
              {Object.keys(CURRENCY_RATES).map((curr) => (
                <button
                  key={curr}
                  type="button"
                  onClick={() => {
                    setSelectedCurrency(curr);
                    showToast(`Disbursement ledger converted to ${CURRENCY_RATES[curr].name} (${curr})`, "info");
                  }}
                  className={`px-2 py-1 rounded-[2px] font-medium transition-colors ${
                    selectedCurrency === curr
                      ? "bg-navy-deep text-white font-semibold"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  {curr}
                </button>
              ))}
            </div>
            <Button variant="outline" size="sm" onClick={handleExportCSV}>
              <Download className="w-3.5 h-3.5 mr-1.5" />
              Statement (.CSV)
            </Button>
          </div>
        </div>

        {/* Financial Metrics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="bg-white border-tone-rule">
            <CardHeader className="pb-1">
              <span className="type-micro uppercase text-tone-muted tracking-wider">
                Total Earned This Quarter (Q4)
              </span>
              <div className="flex items-center justify-between pt-1">
                <span className="font-serif text-3xl font-bold text-tone-heading">
                  {convertAmount(totalClearedGbp + totalProcessingGbp)}
                </span>
                <TrendingUp className="w-5 h-5 text-gold" />
              </div>
            </CardHeader>
            <CardContent>
              <span className="text-[11px] text-stone-500 font-sans">
                Across 5 completed doctoral milestones ({selectedCurrency})
              </span>
            </CardContent>
          </Card>

          <Card className="bg-white border-tone-rule">
            <CardHeader className="pb-1">
              <span className="type-micro uppercase text-tone-muted tracking-wider">
                Cleared and Disbursed
              </span>
              <div className="flex items-center justify-between pt-1">
                <span className="font-serif text-3xl font-bold text-emerald-700">
                  {convertAmount(totalClearedGbp)}
                </span>
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              </div>
            </CardHeader>
            <CardContent>
              <span className="text-[11px] text-stone-500 font-sans">
                Transferred via Wise Direct Debit
              </span>
            </CardContent>
          </Card>

          <Card className="bg-white border-tone-rule">
            <CardHeader className="pb-1">
              <span className="type-micro uppercase text-tone-muted tracking-wider">
                Pending Clearing Cycle
              </span>
              <div className="flex items-center justify-between pt-1">
                <span className="font-serif text-3xl font-bold text-amber-700">
                  {convertAmount(totalProcessingGbp)}
                </span>
                <Clock className="w-5 h-5 text-amber-600" />
              </div>
            </CardHeader>
            <CardContent>
              <span className="text-[11px] text-stone-500 font-sans">
                Scheduled payout: Friday, Nov 27, 2026
              </span>
            </CardContent>
          </Card>
        </div>

        {/* Transactions Table */}
        <Card className="bg-white border-tone-rule">
          <CardHeader className="border-b border-tone-rule pb-4 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="font-serif text-lg text-tone-heading">
                Honorarium Disbursements Ledger
              </CardTitle>
              <p className="text-xs text-stone-500 font-sans">
                Milestones are disbursed upon candidate sign-off or within 7 days of verified completion.
              </p>
            </div>
            <div className="flex items-center gap-1 text-xs">
              <span className="text-stone-400">Ledger Currency:</span>
              <span className="font-semibold text-navy">{selectedCurrency} ({CURRENCY_RATES[selectedCurrency].symbol})</span>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            <div className="md:hidden divide-y divide-tone-rule">
              {TRANSACTIONS.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-stone-500">
                  No honorarium disbursements yet.
                </div>
              ) : (
                TRANSACTIONS.map((tx) => (
                  <div key={tx.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-medium text-xs text-stone-800">{tx.date}</div>
                        <div className="text-[10px] text-stone-400">{tx.referenceId}</div>
                      </div>
                      {tx.status === "cleared" ? (
                        <Badge variant="outline" className="text-[10px] text-emerald-700 border-emerald-300 bg-emerald-50">
                          Cleared
                        </Badge>
                      ) : (
                        <Badge variant="gold" className="text-[10px]">
                          Clearing
                        </Badge>
                      )}
                    </div>
                    <div className="font-medium text-xs text-navy">{tx.candidateName}</div>
                    <div className="text-xs text-stone-700">{tx.milestoneTitle}</div>
                    <div className="text-right font-serif font-bold text-sm text-stone-900 pt-1 border-t border-tone-rule/60">
                      {convertAmount(tx.amount)}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs font-sans text-left">
              <thead className="bg-paper border-b border-tone-rule text-stone-500 uppercase tracking-wide text-[10px]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Date and Ref</th>
                  <th className="py-3 px-4 font-semibold">Doctoral Candidate</th>
                  <th className="py-3 px-4 font-semibold">Milestone / Scope</th>
                  <th className="py-3 px-4 font-semibold text-right">Amount ({selectedCurrency})</th>
                  <th className="py-3 px-4 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-tone-rule">
                {TRANSACTIONS.map((tx) => (
                  <tr key={tx.id} className="hover:bg-paper/50 transition-colors">
                    <td className="py-3 px-4 font-medium text-stone-800">
                      <div>{tx.date}</div>
                      <span className="text-[10px] text-stone-400">{tx.referenceId}</span>
                    </td>
                    <td className="py-3 px-4 font-medium text-navy">
                      {tx.candidateName}
                    </td>
                    <td className="py-3 px-4 text-stone-700 max-w-sm">
                      {tx.milestoneTitle}
                    </td>
                    <td className="py-3 px-4 text-right font-serif font-bold text-stone-900">
                      {convertAmount(tx.amount)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {tx.status === "cleared" ? (
                        <Badge variant="outline" className="text-[10px] text-emerald-700 border-emerald-300 bg-emerald-50">
                          Cleared
                        </Badge>
                      ) : (
                        <Badge variant="gold" className="text-[10px]">
                          Clearing
                        </Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </CardContent>
        </Card>

        {/* Bank and Tax Profile */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="bg-paper border-tone-rule">
            <CardContent className="p-4 space-y-2 text-xs font-sans">
              <span className="font-serif font-semibold text-tone-heading block">
                Disbursement Account Details
              </span>
              <p className="text-stone-600">
                Primary Account: <strong className="text-stone-800">Barclays UK Current Account (ending in 8912)</strong>
              </p>
              <p className="text-stone-500 text-[11px]">
                IBAN: GB82 BARC 2000 0089 1234 56 &bull; Automatic payouts scheduled weekly on Friday mornings.
              </p>
            </CardContent>
          </Card>

          <Card className="bg-paper border-tone-rule">
            <CardContent className="p-4 space-y-2 text-xs font-sans">
              <span className="font-serif font-semibold text-tone-heading block">
                Tax and Compliance Withholding
              </span>
              <p className="text-stone-600">
                Classification: <strong className="text-stone-800">Independent Academic Consultant (HMRC Self-Employed)</strong>
              </p>
              <p className="text-stone-500 text-[11px]">
                Annual P60 / Statement of Honorarium issued automatically in April.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}


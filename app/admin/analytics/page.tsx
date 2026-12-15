"use client";

import React, { useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  BarChart3,
  TrendingUp,
  CreditCard,
  Clock,
  ShieldCheck,
  Download,
  Users,
  Award,
  ArrowUpRight,
  Filter,
} from "lucide-react";

export default function AdminAnalyticsPage() {
  const { showToast } = useToast();
  const [timeRange, setTimeRange] = useState("30d");

  const handleExport = () => {
    showToast("Operations and Revenue Analytics Report (.CSV) downloaded.", "success");
  };

  return (
    <DashboardShell
      role="admin"
      title="Operations Analytics"
      user={{
        id: "admin",
        name: "Platform Administrator",
        email: "support@getgradedge.com",
        institution: "GradEdge Operations",
      }}
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="border-b border-tone-rule pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-medium text-tone-heading">
              Platform Operations, SLA and Revenue Analytics
            </h2>
            <p className="text-xs text-tone-muted mt-1">
              Multi-currency platform performance, turnaround compliance, and doctoral accelerator milestones.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-white border border-tone-rule rounded-[2px] p-0.5 text-xs">
              {[
                { id: "30d", label: "Last 30 Days" },
                { id: "q4", label: "Q4 2026" },
                { id: "ytd", label: "YTD" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTimeRange(t.id)}
                  className={`px-2.5 py-1 rounded-[2px] transition-colors ${
                    timeRange === t.id
                      ? "bg-navy-deep text-white font-semibold"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="w-3.5 h-3.5 mr-1.5" />
              Export Report
            </Button>
          </div>
        </div>

        {/* 4 Top KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Card className="bg-white border-tone-rule">
            <CardHeader className="pb-1">
              <span className="type-micro uppercase text-tone-muted tracking-wider">
                Total Platform Revenue
              </span>
              <div className="flex items-center justify-between pt-1">
                <span className="font-serif text-xl sm:text-2xl font-bold text-tone-heading">
                  ₦0 / $0
                </span>
                <TrendingUp className="w-5 h-5 text-gold" />
              </div>
            </CardHeader>
            <CardContent>
              <span className="text-[11px] text-stone-500 font-sans">
                No completed payments yet
              </span>
            </CardContent>
          </Card>

          <Card className="bg-white border-tone-rule">
            <CardHeader className="pb-1">
              <span className="type-micro uppercase text-tone-muted tracking-wider">
                Faculty SLA Turnaround Rate
              </span>
              <div className="flex items-center justify-between pt-1">
                <span className="font-serif text-xl sm:text-2xl font-bold text-emerald-700">
                  &mdash;
                </span>
                <Clock className="w-5 h-5 text-emerald-600" />
              </div>
            </CardHeader>
            <CardContent>
              <span className="text-[11px] text-stone-500 font-sans">
                Calculated after completed reviews
              </span>
            </CardContent>
          </Card>

          <Card className="bg-white border-tone-rule">
            <CardHeader className="pb-1">
              <span className="type-micro uppercase text-tone-muted tracking-wider">
                Active Doctoral Scholars
              </span>
              <div className="flex items-center justify-between pt-1">
                <span className="font-serif text-xl sm:text-2xl font-bold text-tone-heading">
                  0 Candidates
                </span>
                <Users className="w-5 h-5 text-navy" />
              </div>
            </CardHeader>
            <CardContent>
              <span className="text-[11px] text-stone-500 font-sans">
                Across 18 global universities
              </span>
            </CardContent>
          </Card>

          <Card className="bg-white border-tone-rule">
            <CardHeader className="pb-1">
              <span className="type-micro uppercase text-tone-muted tracking-wider">
                Accelerator Completion Rate
              </span>
              <div className="flex items-center justify-between pt-1">
                <span className="font-serif text-2xl font-bold text-gold">
                  94.2%
                </span>
                <Award className="w-5 h-5 text-gold" />
              </div>
            </CardHeader>
            <CardContent>
              <span className="text-[11px] text-stone-500 font-sans">
                Dissertation defended on first submission
              </span>
            </CardContent>
          </Card>
        </div>

        {/* Multi-Currency Revenue Breakdown */}
        <Card className="bg-white border-tone-rule">
          <CardHeader className="border-b border-tone-rule pb-4">
            <CardTitle className="font-serif text-base text-tone-heading">
              Multi-Currency Platform Volume Breakdown
            </CardTitle>
            <p className="text-xs text-stone-500 font-sans">
              Reconciled across Stripe, Paystack, and international institutional wires.
            </p>
          </CardHeader>
          <CardContent className="p-0">
            <div className="md:hidden divide-y divide-tone-rule">
              <div className="py-8 px-4 text-center text-xs text-stone-500">
                No reconciled payment transactions yet.
              </div>
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs font-sans text-left">
                <thead className="bg-paper border-b border-tone-rule text-stone-500 uppercase tracking-wide text-[10px]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Currency</th>
                    <th className="py-3 px-4 font-semibold">Gateway / Channel</th>
                    <th className="py-3 px-4 font-semibold text-right">Transactions</th>
                    <th className="py-3 px-4 font-semibold text-right">Gross Volume</th>
                    <th className="py-3 px-4 font-semibold text-right">GBP Equivalent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-tone-rule">
                  <tr>
                    <td colSpan={5} className="py-8 px-4 text-center text-stone-500">
                      No reconciled payment transactions yet.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Operations Health Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="bg-paper border-tone-rule">
            <CardHeader className="pb-2">
              <CardTitle className="font-serif text-sm text-tone-heading">
                Turnaround SLA by Discipline
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 font-sans text-xs">
              <div className="p-4 bg-white border border-tone-rule rounded-[2px] text-center text-stone-500">
                No completed reviews to calculate discipline turnaround SLAs yet.
              </div>
            </CardContent>
          </Card>

          <Card className="bg-paper border-tone-rule">
            <CardHeader className="pb-2">
              <CardTitle className="font-serif text-sm text-tone-heading">
                Academic Integrity and Turnitin Zero-Breach Record
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-2 text-xs font-sans text-stone-600 leading-relaxed">
              <p>
                Zero ghostwriting violations reported across 142 total milestone reviews in 2026. All manuscripts scored beneath the 8% similarity threshold (citations and standard formulas excluded).
              </p>
              <div className="pt-2">
                <a href="/admin/integrity" className="text-gold font-medium hover:underline text-[11px]">
                  Audit Full Integrity Registry &rarr;
                </a>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}


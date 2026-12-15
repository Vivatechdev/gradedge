"use client";

import React, { useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, ShieldCheck } from "lucide-react";

interface BriefItem {
  id: string;
  candidateName: string;
  projectTitle: string;
  institution: string;
  level: string;
  assignedMentor: string;
  status: "in_scoping" | "active" | "completed";
  receivedDate: string;
}

interface MentorPoolItem {
  name: string;
  specialty: string;
  activeMentees: number;
  capacity: number;
  status: string;
}

export default function AdminDashboardPage() {
  const [filterStatus, setFilterStatus] = useState<"all" | "in_scoping" | "active">("all");
  const [loading, setLoading] = useState(true);
  const [adminUser, setAdminUser] = useState({
    name: "Platform Administrator",
    email: "support@getgradedge.com",
  });
  const [metrics, setMetrics] = useState({
    pendingScoping: 0,
    totalStudents: 0,
    phdStudents: 0,
    mastersStudents: 0,
    activeBookings: 0,
    mentorsCount: 0,
  });
  const [briefs, setBriefs] = useState<BriefItem[]>([]);
  const [mentorPool, setMentorPool] = useState<MentorPoolItem[]>([]);

  useEffect(() => {
    fetch("/api/admin/overview")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        if (data.adminUser) setAdminUser(data.adminUser);
        if (data.metrics) setMetrics(data.metrics);
        if (Array.isArray(data.briefs)) setBriefs(data.briefs);
        if (Array.isArray(data.mentorPool)) setMentorPool(data.mentorPool);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const filteredBriefs =
    filterStatus === "all" ? briefs : briefs.filter((b) => b.status === filterStatus);

  return (
    <DashboardShell
      role="admin"
      title="Platform Operations"
      user={{
        name: adminUser.name,
        email: adminUser.email,
        institution: "Academic Administration",
      }}
    >
      <div className="space-y-6 sm:space-y-8 ui-interface max-w-6xl">
        {/* ── 1. TOP OPERATIONS BANNER ──────────────────────────────────────── */}
        <div className="border-b border-tone-rule pb-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="type-micro text-gold">Academic Operations Hub</span>
              <span className="text-tone-rule">&bull;</span>
              <span className="text-xs text-tone-muted font-mono">
                {loading ? "Syncing..." : "Live Database"}
              </span>
            </div>
            <h2 className="text-xl sm:text-3xl font-serif text-tone-heading font-medium">
              Academic Support Triage and Quality Assurance
            </h2>
            <p className="text-xs sm:text-sm text-tone-muted mt-1 max-w-xl leading-relaxed">
              Review incoming researcher project briefs, allocate faculty mentors, and oversee platform operations.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto shrink-0">
            <Button href="/admin/students" variant="secondary" size="sm" className="w-full sm:w-auto">
              Researchers ({metrics.totalStudents})
            </Button>
            <Button href="/admin/team" variant="accent" size="sm" className="w-full sm:w-auto">
              Admin Team
            </Button>
          </div>
        </div>

        {/* ── 2. OPERATIONAL COUNTERS ───────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Card background="white" className="border-tone-rule shadow-xs">
            <CardHeader className="p-3.5 sm:p-5 pb-1.5 sm:pb-2">
              <span className="text-[10px] font-mono font-medium uppercase tracking-wider text-tone-muted">
                Pending Scoping
              </span>
              <CardTitle className="text-xl sm:text-2xl font-serif text-navy">
                {loading ? "–" : `${metrics.pendingScoping} Briefs`}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3.5 sm:p-5 pt-0">
              <p className="text-[11px] text-tone-muted">Awaiting mentor assignment</p>
            </CardContent>
          </Card>

          <Card background="white" className="border-tone-rule shadow-xs">
            <CardHeader className="p-3.5 sm:p-5 pb-1.5 sm:pb-2">
              <span className="text-[10px] font-mono font-medium uppercase tracking-wider text-tone-muted">
                Registered Scholars
              </span>
              <CardTitle className="text-xl sm:text-2xl font-serif text-tone-heading">
                {loading ? "–" : `${metrics.totalStudents} Scholars`}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3.5 sm:p-5 pt-0">
              <span className="text-[10px] text-tone-muted block">
                {metrics.phdStudents} PhD / {metrics.mastersStudents} Masters
              </span>
            </CardContent>
          </Card>

          <Card background="white" className="border-tone-rule shadow-xs">
            <CardHeader className="p-3.5 sm:p-5 pb-1.5 sm:pb-2">
              <span className="text-[10px] font-mono font-medium uppercase tracking-wider text-tone-muted">
                Confirmed Bookings
              </span>
              <CardTitle className="text-xl sm:text-2xl font-serif text-navy">
                {loading ? "–" : metrics.activeBookings}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3.5 sm:p-5 pt-0">
              <p className="text-[11px] text-tone-muted">Scheduled consultations</p>
            </CardContent>
          </Card>

          <Card background="white" className="border-tone-rule shadow-xs">
            <CardHeader className="p-3.5 sm:p-5 pb-1.5 sm:pb-2">
              <span className="text-[10px] font-mono font-medium uppercase tracking-wider text-tone-muted">
                Academic Integrity
              </span>
              <CardTitle className="text-lg sm:text-xl font-serif text-success flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-success shrink-0" />
                <span>Active</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3.5 sm:p-5 pt-0">
              <p className="text-[11px] text-tone-muted">Zero-ghostwriting policy enforced</p>
            </CardContent>
          </Card>
        </div>

        {/* ── 3. LIVE RESEARCHER BRIEFS TRIAGE QUEUE ────────────────────────── */}
        <div className="border border-tone-rule bg-white rounded-[2px] overflow-hidden shadow-xs">
          <div className="p-4 sm:p-5 border-b border-tone-rule bg-cream flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div className="space-y-0.5">
              <h3 className="font-serif text-base sm:text-lg text-tone-heading font-medium">
                Live Researcher Support Briefs
              </h3>
              <p className="text-xs text-tone-muted">
                Incoming candidate requests awaiting triage, scoping validation, and faculty allocation.
              </p>
            </div>

            {/* Filter Toggle */}
            <div className="flex flex-wrap items-center gap-1 bg-white border border-tone-rule p-1 rounded-[2px] text-xs w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setFilterStatus("all")}
                className={`flex-1 sm:flex-initial px-2.5 py-1.5 rounded-[1px] font-medium transition-colors cursor-pointer ${
                  filterStatus === "all" ? "bg-navy text-white" : "text-tone-muted hover:text-tone-heading"
                }`}
              >
                All ({briefs.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterStatus("in_scoping")}
                className={`flex-1 sm:flex-initial px-2.5 py-1.5 rounded-[1px] font-medium transition-colors cursor-pointer ${
                  filterStatus === "in_scoping" ? "bg-navy text-white" : "text-tone-muted hover:text-tone-heading"
                }`}
              >
                Scoping ({briefs.filter((b) => b.status === "in_scoping").length})
              </button>
              <button
                type="button"
                onClick={() => setFilterStatus("active")}
                className={`flex-1 sm:flex-initial px-2.5 py-1.5 rounded-[1px] font-medium transition-colors cursor-pointer ${
                  filterStatus === "active" ? "bg-navy text-white" : "text-tone-muted hover:text-tone-heading"
                }`}
              >
                Active ({briefs.filter((b) => b.status === "active").length})
              </button>
            </div>
          </div>

          <div className="divide-y divide-tone-rule text-xs">
            {loading ? (
              <div className="p-8 text-center text-tone-muted">Loading live briefs...</div>
            ) : filteredBriefs.length === 0 ? (
              <div className="p-8 text-center text-tone-muted">
                No researcher briefs yet. New submissions will appear here automatically.
              </div>
            ) : (
              filteredBriefs.map((b) => (
                <div
                  key={b.id}
                  className="p-4 sm:p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-3 hover:bg-paper/50 transition-colors"
                >
                  <div className="space-y-1.5 max-w-2xl min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-tone-heading text-sm">
                        {b.candidateName}
                      </span>
                      <span className="text-tone-rule">&bull;</span>
                      <span className="text-tone-muted">{b.institution}</span>
                      <span className="text-tone-rule">&bull;</span>
                      <span className="font-mono text-[11px] text-gold capitalize">{b.level}</span>
                    </div>

                    <p className="font-serif text-sm text-tone-heading leading-normal">
                      {b.projectTitle}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-tone-muted">
                      <span>
                        Mentor: <strong className="text-navy">{b.assignedMentor}</strong>
                      </span>
                      <span className="text-tone-rule">&bull;</span>
                      <span>Received: {b.receivedDate}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-tone-rule">
                    {b.status === "in_scoping" ? (
                      <Badge variant="navy">In Scoping</Badge>
                    ) : b.status === "completed" ? (
                      <Badge variant="outline">Completed</Badge>
                    ) : (
                      <Badge variant="success">Active Mentoring</Badge>
                    )}

                    <Button variant="secondary" size="sm" href={`/admin/projects/${b.id}`}>
                      Manage Brief
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* ── 4. MENTOR FACULTY POOL STATUS ─────────────────────────────────── */}
        <div className="border border-tone-rule bg-white rounded-[2px] overflow-hidden shadow-xs">
          <div className="p-4 sm:p-5 border-b border-tone-rule bg-cream flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-base sm:text-lg text-tone-heading font-medium">
                Faculty Mentor Capacity and Workload
              </h3>
              <p className="text-xs text-tone-muted mt-0.5">
                Live faculty mentor roster from Supabase.
              </p>
            </div>
            <Badge variant="outline" className="self-start sm:self-auto">
              {mentorPool.length} Mentors
            </Badge>
          </div>

          {mentorPool.length === 0 ? (
            <div className="p-8 text-center text-xs text-tone-muted">
              No faculty mentors registered yet.
            </div>
          ) : (
            <>
              {/* Mobile Mentor Cards */}
              <div className="md:hidden divide-y divide-tone-rule">
                {mentorPool.map((m, i) => (
                  <div key={i} className="p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-serif font-medium text-tone-heading text-sm">
                        {m.name}
                      </span>
                      {m.status === "Available" ? (
                        <span className="text-success font-medium inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Available</span>
                        </span>
                      ) : (
                        <span className="text-tone-muted font-medium">{m.status}</span>
                      )}
                    </div>
                    <p className="text-tone-muted">{m.specialty}</p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="font-mono text-[11px] text-tone-heading">
                        {m.activeMentees}/{m.capacity} scholars
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-paper border-b border-tone-rule text-tone-muted uppercase tracking-wider text-[10px]">
                      <th className="p-4 font-mono font-medium">Mentor</th>
                      <th className="p-4 font-mono font-medium">Specialty Field</th>
                      <th className="p-4 font-mono font-medium">Active Load</th>
                      <th className="p-4 font-mono font-medium">Capacity</th>
                      <th className="p-4 font-mono font-medium text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-tone-rule">
                    {mentorPool.map((m, i) => (
                      <tr key={i} className="hover:bg-paper/40 transition-colors">
                        <td className="p-4 font-serif font-medium text-tone-heading text-sm">
                          {m.name}
                        </td>
                        <td className="p-4 text-tone-body">{m.specialty}</td>
                        <td className="p-4 text-tone-heading font-mono">
                          {m.activeMentees} scholars
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <div className="w-20 bg-cream h-1.5 rounded-full overflow-hidden border border-tone-rule/60">
                              <div
                                className={`h-full rounded-full ${
                                  m.activeMentees >= m.capacity ? "bg-gold" : "bg-navy"
                                }`}
                                style={{ width: `${(m.activeMentees / m.capacity) * 100}%` }}
                              />
                            </div>
                            <span className="font-mono text-[11px] text-tone-muted">
                              {m.activeMentees}/{m.capacity}
                            </span>
                          </div>
                        </td>
                        <td className="p-4 text-right">
                          {m.status === "Available" ? (
                            <span className="text-success font-medium inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Available</span>
                            </span>
                          ) : (
                            <span className="text-tone-muted font-medium inline-flex items-center gap-1">
                              <span>{m.status}</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}

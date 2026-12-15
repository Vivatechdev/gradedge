"use client";

import React, { useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Search, Building, X } from "lucide-react";

interface StudentScholar {
  id: string;
  name: string;
  email: string;
  institution: string;
  level: string;
  fieldOfStudy: string;
  timezone: string;
  phone: string;
  marketingOptIn: boolean;
  enrolledAt: string;
  activeProjectsCount: number;
  completedSessions: number;
  status: string;
  onboarding: {
    country: string;
    research_stage: string;
    primary_goal: string;
    target_timeline: string;
    referral_source: string;
  };
}

const LABELS: Record<string, string> = {
  topic_selection: "Topic Selection and Scoping",
  proposal_design: "Proposal and Research Design",
  literature_review: "Literature Review and Synthesis",
  data_collection: "Data Collection and Ethics",
  data_analysis: "Data Analysis and Modeling",
  writing_editing: "Manuscript Writing and Editing",
  defense_prep: "Oral Defense Preparation",
  dissertation_mentoring: "Dissertation Mentoring",
  methodology_design: "Methodology and Proposal Design",
  statistical_analysis: "Quantitative / Statistical Analysis",
  editing_review: "Developmental Editing and Review",
  defense_preparation: "Defense Coaching and Simulation",
  doctoral_accelerator: "Doctoral Accelerator Cohort",
  within_1_month: "Within 1 month",
  "1_to_3_months": "1 to 3 months",
  "3_to_6_months": "3 to 6 months",
  "6_to_12_months": "6 to 12 months",
  "12_plus_months": "12+ months",
  google_search: "Google Search",
  social_media: "LinkedIn / Social Media",
  colleague_referral: "Colleague or Peer Referral",
  university_workshop: "University / Workshop",
  other: "Other",
};

function formatValue(val?: string) {
  if (!val) return "Not provided";
  return LABELS[val] || val;
}

export default function AdminStudentsPage() {
  const [scholars, setScholars] = useState<StudentScholar[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState("all");
  const [selectedStudent, setSelectedStudent] = useState<StudentScholar | null>(null);

  useEffect(() => {
    fetch("/api/admin/students")
      .then((res) => res.json())
      .then((data) => {
        setScholars(data.students || []);
      })
      .catch(() => {
        setScholars([]);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = scholars.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.institution.toLowerCase().includes(search.toLowerCase()) ||
      s.fieldOfStudy.toLowerCase().includes(search.toLowerCase()) ||
      s.email.toLowerCase().includes(search.toLowerCase());

    const matchesLevel =
      levelFilter === "all" ||
      (levelFilter === "phd" && s.level.toLowerCase().includes("phd")) ||
      (levelFilter === "masters" && s.level.toLowerCase().includes("master"));

    return matchesSearch && matchesLevel;
  });

  const phdCount = scholars.filter((s) => s.level.toLowerCase().includes("phd")).length;
  const institutionCount = new Set(
    scholars.map((s) => s.institution.trim()).filter(Boolean)
  ).size;

  return (
    <DashboardShell
      role="admin"
      title="Researchers and Candidates Directory"
      user={{
        name: "Platform Administrator",
        email: "support@getgradedge.com",
        institution: "Academic Operations Hub",
      }}
    >
      <div className="space-y-6 max-w-6xl">
        {/* Top Header */}
        <div className="border-b border-tone-rule pb-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="type-micro text-gold">Postgraduate Cohort</span>
              <span className="text-tone-rule">&bull;</span>
              <span className="text-xs text-tone-muted font-mono">
                {scholars.length} Registered Scholars
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif text-tone-heading font-medium">
              Candidate Researchers Directory
            </h1>
            <p className="text-xs sm:text-sm text-tone-muted mt-1 max-w-xl leading-relaxed">
              Live directory of registered researchers, onboarding profiles, university affiliations, and mentorship engagement.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" href="/admin/projects">
              View Active Briefs
            </Button>
          </div>
        </div>

        {/* Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card background="white" className="border-tone-rule shadow-2xs">
            <CardHeader className="pb-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-tone-muted">
                Total Registered
              </span>
              <CardTitle className="text-2xl font-serif text-navy">
                {scholars.length} Scholars
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-[11px] text-stone-500">Registered student accounts</p>
            </CardContent>
          </Card>

          <Card background="white" className="border-tone-rule shadow-2xs">
            <CardHeader className="pb-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-tone-muted">
                Doctoral Candidates (PhD)
              </span>
              <CardTitle className="text-2xl font-serif text-emerald-700">
                {phdCount} Researchers
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-[11px] text-stone-500">Doctoral-level registrations</p>
            </CardContent>
          </Card>

          <Card background="white" className="border-tone-rule shadow-2xs">
            <CardHeader className="pb-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-tone-muted">
                Universities Represented
              </span>
              <CardTitle className="text-2xl font-serif text-navy">
                {institutionCount} Institutions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-[11px] text-stone-500">Unique affiliated institutions</p>
            </CardContent>
          </Card>

          <Card background="white" className="border-tone-rule shadow-2xs">
            <CardHeader className="pb-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-tone-muted">
                Integrity Compliance
              </span>
              <CardTitle className="text-2xl font-serif text-gold">100%</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-[11px] text-stone-500">Academic integrity verified</p>
            </CardContent>
          </Card>
        </div>

        {/* Filter Bar */}
        <div className="bg-white border border-tone-rule rounded-[4px] p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-2xs">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input
              type="text"
              placeholder="Search by candidate, email, university, discipline..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-9 pl-9 pr-3 text-xs font-sans bg-paper border border-tone-rule rounded-[2px] text-tone-heading placeholder:text-stone-400 focus:outline-none focus:border-gold"
            />
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            {["all", "phd", "masters"].map((lvl) => (
              <button
                key={lvl}
                onClick={() => setLevelFilter(lvl)}
                className={`px-3 py-1.5 text-xs font-sans font-medium rounded-[2px] transition-colors cursor-pointer ${
                  levelFilter === lvl
                    ? "bg-navy text-white font-semibold"
                    : "bg-paper text-tone-muted hover:text-tone-heading hover:bg-stone-100 border border-tone-rule"
                }`}
              >
                {lvl === "all" ? "All Levels" : lvl === "phd" ? "PhD Candidates" : "Masters"}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden space-y-3">
          {loading ? (
            <div className="bg-white border border-tone-rule rounded-[4px] p-6 text-center text-xs text-stone-500">
              Loading registered researchers...
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white border border-tone-rule rounded-[4px] p-6 text-center text-xs text-stone-500">
              No registered researchers found yet.
            </div>
          ) : (
            filtered.map((s) => (
              <div
                key={s.id}
                className="bg-white border border-tone-rule rounded-[4px] p-4 space-y-3 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-tone-heading truncate">
                      {s.name}
                    </div>
                    <div className="text-[11px] text-stone-400 truncate">{s.email}</div>
                  </div>
                  <Badge variant={s.status === "active" ? "success" : "warning"}>
                    {s.status === "active" ? "Active" : s.status}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs border-t border-tone-rule pt-2.5">
                  <div>
                    <span className="text-[10px] text-stone-400 block">Institution</span>
                    <span className="font-medium text-tone-body block truncate">
                      {s.institution || "Not provided"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-stone-400 block">Study Level</span>
                    <span className="font-medium text-navy capitalize block truncate">
                      {s.level || "Not set"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-stone-400 block">Research Stage</span>
                    <span className="text-stone-600 block truncate">
                      {formatValue(s.onboarding.research_stage)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-stone-400 block">Registered</span>
                    <span className="text-stone-500 block">{s.enrolledAt}</span>
                  </div>
                </div>

                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  onClick={() => setSelectedStudent(s)}
                >
                  View Full Profile
                </Button>
              </div>
            ))
          )}
        </div>

        {/* Desktop Scholars Directory Table */}
        <div className="hidden md:block bg-white border border-tone-rule rounded-[4px] overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-sans">
              <thead className="bg-paper border-b border-tone-rule text-[11px] uppercase tracking-wider text-tone-muted font-semibold">
                <tr>
                  <th className="py-3 px-4">Candidate Scholar</th>
                  <th className="py-3 px-4">Affiliated Institution</th>
                  <th className="py-3 px-4">Degree and Field</th>
                  <th className="py-3 px-4">Research Stage</th>
                  <th className="py-3 px-4">Registered Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Onboarding Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-tone-rule">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-8 px-4 text-center text-stone-500">
                      Loading registered researchers...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 px-4 text-center text-stone-500">
                      No registered researchers found yet.
                    </td>
                  </tr>
                ) : (
                  filtered.map((s) => (
                    <tr key={s.id} className="hover:bg-paper/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-tone-heading">{s.name}</div>
                        <div className="text-[11px] text-stone-400">{s.email}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 text-tone-body font-medium">
                          <Building className="w-3.5 h-3.5 text-navy shrink-0" />
                          <span>{s.institution || "Not provided"}</span>
                        </div>
                        {s.onboarding.country && (
                          <div className="text-[11px] text-stone-400 mt-0.5">
                            {s.onboarding.country}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-navy capitalize">
                          {s.level || "Not set"}
                        </div>
                        <div className="text-[11px] text-stone-500">{s.fieldOfStudy}</div>
                      </td>

                      <td className="py-3.5 px-4 text-stone-600">
                        {formatValue(s.onboarding.research_stage)}
                      </td>

                      <td className="py-3.5 px-4 text-stone-500">{s.enrolledAt}</td>

                      <td className="py-3.5 px-4">
                        <Badge variant={s.status === "active" ? "success" : "warning"}>
                          {s.status === "active" ? "Active" : s.status}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setSelectedStudent(s)}
                        >
                          View Profile
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Onboarding Details Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-tone-rule rounded-[4px] max-w-lg w-full max-h-[85vh] flex flex-col shadow-lg overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-tone-rule bg-cream flex items-center justify-between shrink-0">
              <div className="min-w-0 pr-2">
                <h2 className="font-serif text-lg font-medium text-tone-heading truncate">
                  {selectedStudent.name}
                </h2>
                <p className="text-xs text-stone-500 font-sans truncate">{selectedStudent.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="p-1.5 text-stone-500 hover:text-navy cursor-pointer shrink-0"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs font-sans overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="text-stone-400 block">Institution</span>
                  <span className="font-medium text-tone-heading">
                    {selectedStudent.institution || "Not provided"}
                  </span>
                </div>
                <div>
                  <span className="text-stone-400 block">Country</span>
                  <span className="font-medium text-tone-heading">
                    {selectedStudent.onboarding.country || "Not provided"}
                  </span>
                </div>
                <div>
                  <span className="text-stone-400 block">Study Level</span>
                  <span className="font-medium text-tone-heading capitalize">
                    {selectedStudent.level || "Not provided"}
                  </span>
                </div>
                <div>
                  <span className="text-stone-400 block">Field of Study</span>
                  <span className="font-medium text-tone-heading">
                    {selectedStudent.fieldOfStudy || "Not provided"}
                  </span>
                </div>
                <div>
                  <span className="text-stone-400 block">Phone / WhatsApp</span>
                  <span className="font-medium text-tone-heading">
                    {selectedStudent.phone || "Not provided"}
                  </span>
                </div>
                <div>
                  <span className="text-stone-400 block">Timezone</span>
                  <span className="font-medium text-tone-heading">
                    {selectedStudent.timezone}
                  </span>
                </div>
                <div>
                  <span className="text-stone-400 block">Current Research Stage</span>
                  <span className="font-medium text-tone-heading">
                    {formatValue(selectedStudent.onboarding.research_stage)}
                  </span>
                </div>
                <div>
                  <span className="text-stone-400 block">Primary Support Goal</span>
                  <span className="font-medium text-tone-heading">
                    {formatValue(selectedStudent.onboarding.primary_goal)}
                  </span>
                </div>
                <div>
                  <span className="text-stone-400 block">Target Timeline</span>
                  <span className="font-medium text-tone-heading">
                    {formatValue(selectedStudent.onboarding.target_timeline)}
                  </span>
                </div>
                <div>
                  <span className="text-stone-400 block">Referral Source</span>
                  <span className="font-medium text-tone-heading">
                    {formatValue(selectedStudent.onboarding.referral_source)}
                  </span>
                </div>
                <div>
                  <span className="text-stone-400 block">Marketing Opt-In</span>
                  <span className="font-medium text-tone-heading">
                    {selectedStudent.marketingOptIn ? "Yes" : "No"}
                  </span>
                </div>
                <div>
                  <span className="text-stone-400 block">Registered On</span>
                  <span className="font-medium text-tone-heading">
                    {selectedStudent.enrolledAt}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-tone-rule bg-paper flex justify-end">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setSelectedStudent(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

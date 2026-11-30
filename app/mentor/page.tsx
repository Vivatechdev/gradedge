"use client";

import React from "react";
import Link from "next/link";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  Calendar,
  Clock,
  FileText,
  ExternalLink,
  CheckCircle2,
  Video,
  ArrowRight,
  Shield,
  GraduationCap,
} from "lucide-react";

interface MenteeBrief {
  id: string;
  candidateName: string;
  projectTitle: string;
  institution: string;
  level: string;
  status: "active" | "in_review" | "scheduled";
  dueDate: string;
  currentMilestone: string;
}

const MENTEES: MenteeBrief[] = [];

export default function MentorPortalPage() {
  return (
    <DashboardShell
      role="mentor"
      title="Faculty Overview"
      user={{
        id: "mentor",
        name: "Faculty Mentor",
        email: "support@getgradedge.com",
        institution: "Senior Faculty Mentor",
      }}
    >
      <div className="space-y-8">
        {/* Banner Greeting */}
        <div className="border-b border-tone-rule pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="type-micro uppercase tracking-wider text-gold font-semibold">
              Senior Academic Advisory
            </span>
            <h1 className="font-serif text-2xl sm:text-3xl text-tone-heading font-medium mt-1">
              Welcome back, Faculty Mentor
            </h1>
            <p className="text-sm font-sans text-tone-body mt-1">
              Senior Academic Advisory &bull; {MENTEES.length} active candidates assigned.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="secondary" href="/mentor/reviews" size="sm">
              Review Queue (0) &rarr;
            </Button>
            <Button variant="accent" href="/mentor/schedule" size="sm">
              Office Hours
            </Button>
          </div>
        </div>

        {/* Quick Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="bg-white border-tone-rule">
            <CardHeader className="pb-2">
              <span className="type-micro text-tone-muted uppercase">Active Doctoral Scholars</span>
              <div className="flex items-center justify-between pt-1">
                <span className="font-serif text-2xl font-bold text-tone-heading">{MENTEES.length}</span>
                <Users className="w-5 h-5 text-gold" />
              </div>
            </CardHeader>
            <CardContent>
              <span className="text-[11px] text-stone-500 font-sans">Full dissertation advisory</span>
            </CardContent>
          </Card>

          <Card className="bg-white border-tone-rule">
            <CardHeader className="pb-2">
              <span className="type-micro text-tone-muted uppercase">Drafts Awaiting Review</span>
              <div className="flex items-center justify-between pt-1">
                <span className="font-serif text-2xl font-bold text-tone-heading">0</span>
                <FileText className="w-5 h-5 text-navy" />
              </div>
            </CardHeader>
            <CardContent>
              <span className="text-[11px] text-stone-500 font-sans">No pending drafts</span>
            </CardContent>
          </Card>

          <Card className="bg-white border-tone-rule">
            <CardHeader className="pb-2">
              <span className="type-micro text-tone-muted uppercase">Upcoming Consultations</span>
              <div className="flex items-center justify-between pt-1">
                <span className="font-serif text-2xl font-bold text-tone-heading">0</span>
                <Calendar className="w-5 h-5 text-gold" />
              </div>
            </CardHeader>
            <CardContent>
              <span className="text-[11px] text-stone-500 font-sans">No upcoming sessions scheduled</span>
            </CardContent>
          </Card>

          <Card className="bg-white border-tone-rule">
            <CardHeader className="pb-2">
              <span className="type-micro text-tone-muted uppercase">Turnaround Performance</span>
              <div className="flex items-center justify-between pt-1">
                <span className="font-serif text-2xl font-bold text-tone-heading">&mdash;</span>
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              </div>
            </CardHeader>
            <CardContent>
              <span className="text-[11px] text-stone-500 font-sans">Calculated after completed reviews</span>
            </CardContent>
          </Card>
        </div>

        {/* Two-Column Section: Assigned Candidates and Scheduled Sessions */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Candidates List (2 Cols) */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-medium text-tone-heading">
                Assigned Candidate Briefs
              </h2>
              <span className="text-xs text-tone-muted">Ordered by priority</span>
            </div>

            <div className="space-y-3">
              {MENTEES.map((mentee) => (
                <div
                  key={mentee.id}
                  className="bg-white border border-tone-rule rounded-[4px] p-5 space-y-3 hover:border-gold/60 transition-colors shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-sans font-semibold text-sm text-tone-heading">
                          {mentee.candidateName}
                        </span>
                        <span className="text-xs text-stone-400">&bull;</span>
                        <span className="text-xs text-tone-muted font-sans">{mentee.institution}</span>
                      </div>
                      <h3 className="font-serif text-base text-navy font-medium mt-1">
                        {mentee.projectTitle}
                      </h3>
                    </div>
                    <Badge
                      variant={
                        mentee.status === "in_review"
                          ? "warning"
                          : mentee.status === "active"
                          ? "gold"
                          : "default"
                      }
                    >
                      {mentee.status === "in_review"
                        ? "Review in progress"
                        : mentee.status === "active"
                        ? "Active writing"
                        : "Session booked"}
                    </Badge>
                  </div>

                  <div className="pt-2 border-t border-tone-rule flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-sans text-tone-muted">
                    <div className="flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-gold" />
                      <span>{mentee.currentMilestone}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-stone-500">Target: {mentee.dueDate}</span>
                      <button
                        type="button"
                        onClick={() => alert(`Opening workspace draft for ${mentee.candidateName}`)}
                        className="text-navy hover:text-gold font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        Review Draft &rarr;
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Scheduled Sessions (1 Col) */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-medium text-tone-heading">
                Upcoming Sessions
              </h2>
              <span className="text-xs text-tone-muted">Google Meet</span>
            </div>

            <div className="bg-white border border-tone-rule rounded-[4px] p-5 space-y-4 shadow-2xs">
              <div className="p-4 bg-paper rounded-[2px] border border-tone-rule text-center">
                <p className="text-xs text-stone-500 font-sans">
                  No upcoming consultations scheduled yet.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}

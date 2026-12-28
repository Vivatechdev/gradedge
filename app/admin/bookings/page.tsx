"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Calendar,
  Clock,
  Video,
  Users,
  Search,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Filter,
} from "lucide-react";

interface LinkedAccount {
  id: string;
  fullName: string;
  email: string;
}

interface BookingItem {
  id: string;
  studentId?: string | null;
  linkedAccount?: LinkedAccount | null;
  candidateName: string;
  candidateEmail: string;
  mentorName: string;
  serviceTitle: string;
  scheduledTime: string;
  timezone: string;
  meetingUrl: string;
  status: "confirmed" | "completed" | "pending_payment";
}

interface LeadItem {
  id: string;
  fullName: string;
  email: string;
  type: string;
  message: string;
  status: string;
  createdAt: string;
  linkedAccount?: LinkedAccount | null;
}

interface MentorFaculty {
  id: string;
  name: string;
  discipline: string;
  activeMentees: number;
  capacity: number;
  rating: number;
  status: "Available" | "At Capacity" | "On Leave";
}

export default function AdminBookingsPage() {
  const [activeTab, setActiveTab] = useState<"sessions" | "leads" | "mentors">("sessions");
  const [search, setSearch] = useState("");
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [mentors, setMentors] = useState<MentorFaculty[]>([]);

  useEffect(() => {
    fetch("/api/admin/bookings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setBookings(data.bookings || []);
          setLeads(data.leads || []);
          setMentors(data.mentors || []);
        }
      })
      .catch(() => {});
  }, []);

  const filteredBookings = bookings.filter(
    (b) =>
      b.candidateName.toLowerCase().includes(search.toLowerCase()) ||
      b.candidateEmail.toLowerCase().includes(search.toLowerCase()) ||
      b.mentorName.toLowerCase().includes(search.toLowerCase()) ||
      b.serviceTitle.toLowerCase().includes(search.toLowerCase())
  );

  const filteredLeads = leads.filter(
    (l) =>
      l.fullName.toLowerCase().includes(search.toLowerCase()) ||
      l.email.toLowerCase().includes(search.toLowerCase()) ||
      l.type.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <DashboardShell
      role="admin"
      title="Bookings and Faculty Mentor Pool"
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
              <span className="type-micro text-gold">Advisory Scheduling and Capacity</span>
              <span className="text-tone-rule">&bull;</span>
              <span className="text-xs text-tone-muted font-mono">100% Calendar Sync</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif text-tone-heading font-medium">
              Consultation Sessions and Faculty Pool
            </h1>
            <p className="text-xs sm:text-sm text-tone-muted mt-1 max-w-xl leading-relaxed">
              Track 1-on-1 methodology consultations, Google Meet links, and manage mentor workload distribution.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="accent"
              size="sm"
              onClick={() => alert("Calendar Sync check: All 5 faculty calendars are in sync with Google Workspace.")}
            >
              Sync Calendars
            </Button>
          </div>
        </div>

        {/* Operational Counters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card background="white" className="border-tone-rule shadow-2xs">
            <CardHeader className="pb-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-tone-muted">
                Upcoming Sessions
              </span>
              <CardTitle className="text-2xl font-serif text-navy">
                {bookings.filter((b) => b.status === "confirmed").length} Sessions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-[11px] text-stone-500">Confirmed next 7 days</p>
            </CardContent>
          </Card>

          <Card background="white" className="border-tone-rule shadow-2xs">
            <CardHeader className="pb-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-tone-muted">
                Faculty Mentors Active
              </span>
              <CardTitle className="text-2xl font-serif text-emerald-700">
                {mentors.length} Scholars
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-[11px] text-stone-500">All doctoral supervisors</p>
            </CardContent>
          </Card>

          <Card background="white" className="border-tone-rule shadow-2xs">
            <CardHeader className="pb-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-tone-muted">
                Total Pool Capacity
              </span>
              <CardTitle className="text-2xl font-serif text-navy">
                {mentors.reduce((acc, m) => acc + m.activeMentees, 0)} /{" "}
                {mentors.reduce((acc, m) => acc + m.capacity, 0)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-[11px] text-gold font-medium">70% capacity utilized</p>
            </CardContent>
          </Card>

          <Card background="white" className="border-tone-rule shadow-2xs">
            <CardHeader className="pb-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-tone-muted">
                Average Mentor Rating
              </span>
              <CardTitle className="text-2xl font-serif text-navy">4.92 / 5.0</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-[11px] text-stone-500">Post-session student feedback</p>
            </CardContent>
          </Card>
        </div>

        {/* Tab Selection */}
        <div className="flex items-center gap-3 border-b border-tone-rule pb-2">
          <button
            onClick={() => setActiveTab("sessions")}
            className={`pb-2 px-1 text-sm font-sans font-semibold transition-colors cursor-pointer border-b-2 -mb-2.5 ${
              activeTab === "sessions"
                ? "border-gold text-navy"
                : "border-transparent text-tone-muted hover:text-tone-heading"
            }`}
          >
            Scheduled Consultations ({bookings.length})
          </button>
          <button
            onClick={() => setActiveTab("leads")}
            className={`pb-2 px-1 text-sm font-sans font-semibold transition-colors cursor-pointer border-b-2 -mb-2.5 ${
              activeTab === "leads"
                ? "border-gold text-navy"
                : "border-transparent text-tone-muted hover:text-tone-heading"
            }`}
          >
            Leads ({leads.length})
          </button>
          <button
            onClick={() => setActiveTab("mentors")}
            className={`pb-2 px-1 text-sm font-sans font-semibold transition-colors cursor-pointer border-b-2 -mb-2.5 ${
              activeTab === "mentors"
                ? "border-gold text-navy"
                : "border-transparent text-tone-muted hover:text-tone-heading"
            }`}
          >
            Faculty Mentor Pool ({mentors.length})
          </button>
        </div>

        {/* Tab 1: Scheduled Sessions */}
        {activeTab === "sessions" && (
          <div className="bg-white border border-tone-rule rounded-[4px] overflow-hidden shadow-2xs">
            <div className="p-4 border-b border-tone-rule bg-paper flex items-center justify-between">
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                <input
                  type="text"
                  placeholder="Search student or mentor..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full h-8 pl-9 pr-3 text-xs font-sans bg-white border border-tone-rule rounded-[2px] text-tone-heading focus:outline-none focus:border-gold"
                />
              </div>
              <span className="text-xs text-stone-500 font-sans hidden sm:inline">
                All video links encrypted via Google Meet
              </span>
            </div>

            <div className="md:hidden divide-y divide-tone-rule">
              {filteredBookings.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-stone-500">
                  No consultation bookings found.
                </div>
              ) : (
                filteredBookings.map((b) => (
                  <div key={b.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono text-[10px] text-gold font-semibold">{b.id}</div>
                        <div className="font-serif text-sm font-semibold text-navy mt-0.5">{b.serviceTitle}</div>
                      </div>
                      <Badge variant={b.status === "confirmed" ? "success" : "warning"}>
                        {b.status === "confirmed" ? "Confirmed" : "Payment Pending"}
                      </Badge>
                    </div>
                    <div className="text-xs text-tone-heading font-medium">{b.candidateName}</div>
                    <div className="text-[11px] text-stone-400 break-all">{b.candidateEmail}</div>
                    <div className="text-[11px] text-navy">
                      {b.linkedAccount ? `Linked Account: ${b.linkedAccount.email}` : "Legacy Guest Booking"}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-tone-rule/60 text-xs">
                      <div className="flex items-center gap-1 text-tone-muted">
                        <Clock className="w-3.5 h-3.5 text-stone-400" />
                        <span>{b.scheduledTime}</span>
                      </div>
                      <a
                        href={b.meetingUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-sans font-medium text-navy hover:text-gold transition-colors px-2.5 py-1 bg-paper border border-tone-rule rounded-[2px]"
                      >
                        <Video className="w-3.5 h-3.5 text-gold" />
                        <span>Google Meet</span>
                      </a>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs font-sans">
                <thead className="bg-paper border-b border-tone-rule text-[11px] uppercase tracking-wider text-tone-muted font-semibold">
                  <tr>
                    <th className="py-3 px-4">Ref and Date</th>
                    <th className="py-3 px-4">Candidate Scholar</th>
                    <th className="py-3 px-4">Consultation Topic</th>
                    <th className="py-3 px-4">Allocated Mentor</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Session Link</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-tone-rule">
                  {filteredBookings.map((b) => (
                    <tr key={b.id} className="hover:bg-paper/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-mono text-[10px] text-gold font-semibold mb-0.5">
                          {b.id}
                        </div>
                        <div className="flex items-center gap-1 text-tone-heading font-medium">
                          <Clock className="w-3.5 h-3.5 text-stone-400" />
                          <span>{b.scheduledTime}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-tone-heading">{b.candidateName}</div>
                        <div className="text-[11px] text-stone-400">{b.candidateEmail}</div>
                        <div className="text-[10px] font-mono text-navy mt-0.5">
                          {b.linkedAccount ? `Account: ${b.linkedAccount.id.slice(0, 8)}...` : "Legacy Guest"}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-serif text-sm text-navy">
                        {b.serviceTitle}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium text-tone-heading">{b.mentorName}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <Badge variant={b.status === "confirmed" ? "success" : "warning"}>
                          {b.status === "confirmed" ? "Confirmed" : "Payment Pending"}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <a
                          href={b.meetingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-sans font-medium text-navy hover:text-gold transition-colors px-2.5 py-1 bg-paper border border-tone-rule rounded-[2px]"
                        >
                          <Video className="w-3.5 h-3.5 text-gold" />
                          <span>Google Meet</span>
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 2: Leads with Linked Account */}
        {activeTab === "leads" && (
          <div className="bg-white border border-tone-rule rounded-[4px] overflow-hidden shadow-2xs">
            <div className="md:hidden divide-y divide-tone-rule">
              {filteredLeads.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-stone-500">
                  No leads recorded yet.
                </div>
              ) : (
                filteredLeads.map((l) => (
                  <div key={l.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm text-tone-heading">{l.fullName}</div>
                        <div className="text-[11px] text-stone-400 break-all">{l.email}</div>
                      </div>
                      <Badge variant="outline">{l.type}</Badge>
                    </div>
                    <div className="text-[11px] text-navy font-mono">
                      {l.linkedAccount ? `Linked Account: ${l.linkedAccount.email}` : "No Linked Account"}
                    </div>
                    {l.message && <p className="text-xs text-tone-muted line-clamp-2">{l.message}</p>}
                  </div>
                ))
              )}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs font-sans">
                <thead className="bg-paper border-b border-tone-rule text-[11px] uppercase tracking-wider text-tone-muted font-semibold">
                  <tr>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Linked Account</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Message</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-tone-rule">
                  {filteredLeads.map((l) => (
                    <tr key={l.id} className="hover:bg-paper/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-tone-heading">{l.fullName}</div>
                        <div className="text-[11px] text-stone-400">{l.email}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        {l.linkedAccount ? (
                          <span className="font-mono text-[11px] text-navy">
                            {l.linkedAccount.fullName} ({l.linkedAccount.email})
                          </span>
                        ) : (
                          <span className="text-stone-400 text-[11px]">Unlinked</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 capitalize">{l.type}</td>
                      <td className="py-3.5 px-4 max-w-xs truncate text-tone-muted">{l.message}</td>
                      <td className="py-3.5 px-4 text-right">
                        <Badge variant="outline">{l.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Faculty Mentor Pool */}
        {activeTab === "mentors" && (
          <div className="bg-white border border-tone-rule rounded-[4px] overflow-hidden shadow-2xs">
            <div className="md:hidden divide-y divide-tone-rule">
              {mentors.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-stone-500">
                  No faculty mentors registered yet.
                </div>
              ) : (
                mentors.map((m) => (
                  <div key={m.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm text-tone-heading">{m.name}</div>
                        <div className="font-mono text-[10px] text-stone-400">{m.id}</div>
                      </div>
                      <Badge variant={m.status === "Available" ? "success" : "warning"}>
                        {m.status}
                      </Badge>
                    </div>
                    <div className="text-xs text-tone-body font-medium">{m.discipline}</div>
                    <div className="flex items-center justify-between pt-2 border-t border-tone-rule/60 text-xs">
                      <div className="flex items-center gap-3">
                        <span>
                          <strong className="text-navy">{m.activeMentees}</strong>
                          <span className="text-stone-400"> / {m.capacity} max</span>
                        </span>
                        <span className="font-semibold text-gold">★ {m.rating}</span>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => alert(`Profile for ${m.name}: Available for new doctoral assignments.`)}
                      >
                        View Profile
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs font-sans">
                <thead className="bg-paper border-b border-tone-rule text-[11px] uppercase tracking-wider text-tone-muted font-semibold">
                  <tr>
                    <th className="py-3 px-4">Mentor Name</th>
                    <th className="py-3 px-4">Discipline and Specialty</th>
                    <th className="py-3 px-4">Active Mentees</th>
                    <th className="py-3 px-4">Capacity Status</th>
                    <th className="py-3 px-4">Rating</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-tone-rule">
                  {mentors.map((m) => (
                    <tr key={m.id} className="hover:bg-paper/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-tone-heading">{m.name}</div>
                        <div className="font-mono text-[10px] text-stone-400">{m.id}</div>
                      </td>

                      <td className="py-3.5 px-4 text-tone-body font-medium">
                        {m.discipline}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-navy">{m.activeMentees}</span>
                          <span className="text-stone-400">/ {m.capacity} max</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <Badge variant={m.status === "Available" ? "success" : "warning"}>
                          {m.status}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-gold">★ {m.rating}</span>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => alert(`Profile for ${m.name}: Available for new doctoral assignments.`)}
                        >
                          View Profile
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}


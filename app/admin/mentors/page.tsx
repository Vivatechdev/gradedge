"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function AdminMentorsPage() {
  const [mentors, setMentors] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [discipline, setDiscipline] = useState("");
  const [minCapacity, setMinCapacity] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 25;
  const [notice, setNotice] = useState<string | null>(null);

  // Selected mentor modal for probation / pause / offboard
  const [editingMentor, setEditingMentor] = useState<any>(null);
  const [probationNotes, setProbationNotes] = useState("");
  const [actionReason, setActionReason] = useState("");
  const [offboardChecklist, setOffboardChecklist] = useState({
    activeStudentsReassigned: false,
    finalPayoutSettled: false,
    accessRevoked: false,
  });

  const loadMentors = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (status) qs.set("status", status);
      if (discipline) qs.set("discipline", discipline);
      if (minCapacity) qs.set("minCapacity", minCapacity);
      if (search) qs.set("search", search);
      qs.set("page", String(page));
      qs.set("pageSize", String(pageSize));

      const res = await fetch(`/api/admin/mentors?${qs.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setMentors(data.mentors || []);
        setTotal(data.total || 0);
      }
    } finally {
      setLoading(false);
    }
  }, [status, discipline, minCapacity, search, page]);

  useEffect(() => {
    loadMentors();
  }, [loadMentors]);

  const handleMentorAction = async (
    mentorId: string,
    action: "update_notes" | "confirm_active" | "pause" | "offboard"
  ) => {
    setNotice(null);
    const res = await fetch(`/api/admin/mentors/${mentorId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        probation_notes: probationNotes,
        reason: actionReason,
        checklist: offboardChecklist,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setNotice(`Mentor updated (${data.mentor.status}).`);
      setEditingMentor(null);
      setActionReason("");
      await loadMentors();
    } else {
      setNotice(data.error || "Update failed.");
    }
  };

  return (
    <DashboardShell role="admin" title="Private Mentor Directory">
      <div className="space-y-6">
        <div className="border-b border-tone-rule pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-medium text-tone-heading">
              Private Mentor Directory
            </h2>
            <p className="text-xs text-tone-muted mt-1">
              Internal mentor roster (never publicly exposed). Manage probation, capacity, pauses, and offboarding.
            </p>
          </div>
          <Button href="/admin/mentor-applications" variant="outline" size="sm">
            Onboarding Pipeline
          </Button>
        </div>

        {notice && (
          <div className="p-3 bg-paper border border-gold rounded-[2px] text-sm text-tone-heading">
            {notice}
          </div>
        )}

        {/* Filters */}
        <div className="p-4 bg-white border border-tone-rule rounded-[2px] grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, headline, credentials..."
            className="px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
          />
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 border border-tone-rule rounded-[2px] text-sm bg-white"
          >
            <option value="">All statuses</option>
            <option value="probation">Probation</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="offboarded">Offboarded</option>
          </select>
          <input
            type="text"
            value={discipline}
            onChange={(e) => {
              setDiscipline(e.target.value);
              setPage(1);
            }}
            placeholder="Exact discipline..."
            className="px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
          />
          <input
            type="number"
            min={1}
            value={minCapacity}
            onChange={(e) => {
              setMinCapacity(e.target.value);
              setPage(1);
            }}
            placeholder="Min student capacity"
            className="px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
          />
        </div>

        {/* Table */}
        <div className="bg-white border border-tone-rule rounded-[2px] overflow-x-auto">
          {loading ? (
            <div className="p-6 text-sm text-tone-muted">Loading mentors...</div>
          ) : mentors.length === 0 ? (
            <div className="p-6 text-sm text-tone-muted">No mentors match these filters.</div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="bg-paper border-b border-tone-rule text-xs uppercase text-tone-muted">
                <tr>
                  <th className="p-3">Mentor</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Disciplines</th>
                  <th className="p-3">Capacity</th>
                  <th className="p-3">Share</th>
                  <th className="p-3">Probation Ends</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-tone-rule">
                {mentors.map((m) => (
                  <tr key={m.profile_id} className="hover:bg-paper/50">
                    <td className="p-3">
                      <div className="font-medium text-tone-heading">
                        {m.profiles?.full_name || m.display_first_name}
                      </div>
                      <div className="text-xs text-tone-muted">{m.headline}</div>
                    </td>
                    <td className="p-3">
                      <Badge variant="default">{m.status}</Badge>
                    </td>
                    <td className="p-3 text-xs text-tone-muted">
                      {(m.disciplines || []).join(", ") || "-"}
                    </td>
                    <td className="p-3">
                      {m.max_active_students} students ({m.weekly_hours}h/wk)
                    </td>
                    <td className="p-3">{m.mentor_share_percent}%</td>
                    <td className="p-3 text-xs text-tone-muted">
                      {m.probation_ends_at
                        ? new Date(m.probation_ends_at).toLocaleDateString()
                        : "-"}
                    </td>
                    <td className="p-3 flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditingMentor(m);
                          setProbationNotes(m.probation_notes || "");
                        }}
                      >
                        Manage
                      </Button>
                      {m.application_id && (
                        <Link
                          href={`/admin/mentor-applications/${m.application_id}`}
                          className="text-xs underline text-navy self-center"
                        >
                          Application
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between text-sm text-tone-muted">
          <span>
            Page {page} ({total} total mentors)
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page * pageSize >= total}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>

        {/* Manage Probation / Pause / Offboard Panel */}
        {editingMentor && (
          <div className="p-6 bg-paper border border-gold rounded-[2px] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg font-medium text-tone-heading">
                Manage Mentor: {editingMentor.profiles?.full_name || editingMentor.display_first_name}
              </h3>
              <Button type="button" variant="outline" size="sm" onClick={() => setEditingMentor(null)}>
                Close
              </Button>
            </div>
            <div>
              <label className="block text-sm font-medium text-tone-heading mb-1">
                Probation Notes
              </label>
              <textarea
                rows={3}
                value={probationNotes}
                onChange={(e) => setProbationNotes(e.target.value)}
                className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-tone-heading mb-1">
                Reason (for Pause or Offboard)
              </label>
              <input
                type="text"
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm bg-white"
              />
            </div>
            <div className="space-y-1.5 text-sm">
              <div className="font-medium text-tone-heading">Offboarding Checklist</div>
              {(
                [
                  ["activeStudentsReassigned", "Active students reassigned"],
                  ["finalPayoutSettled", "Final payout settled"],
                  ["accessRevoked", "Mentor portal access revoked"],
                ] as const
              ).map(([k, lbl]) => (
                <label key={k} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={offboardChecklist[k]}
                    onChange={(e) =>
                      setOffboardChecklist((prev) => ({ ...prev, [k]: e.target.checked }))
                    }
                  />
                  <span>{lbl}</span>
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleMentorAction(editingMentor.profile_id, "update_notes")}
              >
                Save Notes
              </Button>
              {editingMentor.status === "probation" && (
                <Button
                  type="button"
                  variant="accent"
                  size="sm"
                  onClick={() => handleMentorAction(editingMentor.profile_id, "confirm_active")}
                >
                  Confirm Active
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleMentorAction(editingMentor.profile_id, "pause")}
              >
                Pause Mentor
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleMentorAction(editingMentor.profile_id, "offboard")}
              >
                Offboard Mentor
              </Button>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}

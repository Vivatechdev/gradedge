"use client";

import { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  formatStatusLabel,
  ALLOWED_TRANSITIONS,
  MentorApplicationStatus,
} from "@/lib/mentor-onboarding/state-machine";
import { SCENARIO_QUESTIONS } from "@/lib/mentor-apply/constants";

export function MentorApplicationDetail({ applicationId }: { applicationId: string }) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Scoring rubric state
  const [rubric, setRubric] = useState<Record<string, any>>({});

  // Action modal state
  const [pendingAction, setPendingAction] = useState<MentorApplicationStatus | null>(null);
  const [actionMessage, setActionMessage] = useState("");
  const [actionReason, setActionReason] = useState("");
  const [internalNotes, setInternalNotes] = useState("");

  // ID verification decision
  const [idReason, setIdReason] = useState("");
  const [profileBioEdit, setProfileBioEdit] = useState("");
  const [profileNotes, setProfileNotes] = useState("");

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/mentor-applications/${applicationId}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Unable to load application.");
      } else {
        setData(json);
        setInternalNotes(json.application?.internal_notes || "");
        setProfileBioEdit(json.application?.profile_bio || "");
        const rMap: Record<string, any> = {};
        for (const a of json.answers || []) {
          rMap[a.question_key] = {
            score_judgment: a.score_judgment || 3,
            score_clarity: a.score_clarity || 3,
            score_boundaries: a.score_boundaries || 3,
            reviewer_notes: a.reviewer_notes || "",
          };
        }
        setRubric(rMap);
      }
    } finally {
      setLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (loading) {
    const handleProfileReview = async (decision: "approved" | "changes_requested") => {
      setBusy(true);
      setNotice(null);
      try {
        const res = await fetch(`/api/admin/mentor-applications/${applicationId}/profile-review`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            decision,
            profile_bio: profileBioEdit,
            notes: profileNotes,
          }),
        });
        const json = await res.json();
        if (res.ok) {
          setNotice(`Profile ${decision === "approved" ? "approved" : "returned for changes"}.`);
          await loadDetail();
        } else {
          setNotice(json.error || "Failed to review profile.");
        }
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="p-6 bg-white border border-tone-rule rounded-[2px] text-sm text-tone-muted">
        Loading application details...
      </div>
    );
  }

  if (error || !data?.application) {
    const handleProfileReview = async (decision: "approved" | "changes_requested") => {
      setBusy(true);
      setNotice(null);
      try {
        const res = await fetch(`/api/admin/mentor-applications/${applicationId}/profile-review`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            decision,
            profile_bio: profileBioEdit,
            notes: profileNotes,
          }),
        });
        const json = await res.json();
        if (res.ok) {
          setNotice(`Profile ${decision === "approved" ? "approved" : "returned for changes"}.`);
          await loadDetail();
        } else {
          setNotice(json.error || "Failed to review profile.");
        }
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-[2px] text-sm text-red-800">
        {error || "Application not found."}
      </div>
    );
  }

  const app = data.application;
  const allowedNext = ALLOWED_TRANSITIONS[app.status as MentorApplicationStatus] || [];

  const handleSaveScores = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const scores = (data.answers || []).map((a: any) => ({
        question_key: a.question_key,
        ...(rubric[a.question_key] || {
          score_judgment: 3,
          score_clarity: 3,
          score_boundaries: 3,
          reviewer_notes: "",
        }),
      }));
      const res = await fetch(`/api/admin/mentor-applications/${applicationId}/score`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scores }),
      });
      const json = await res.json();
      if (res.ok) {
        setNotice(`Scenario rubric saved (avg: ${json.scenario_score_avg}).`);
        await loadDetail();
      } else {
        setNotice(json.error || "Failed to save scores.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleTransitionConfirm = async () => {
    if (!pendingAction) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/mentor-applications/${applicationId}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toStatus: pendingAction,
          message: actionMessage,
          reason: actionReason,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setNotice(`Status updated to ${formatStatusLabel(pendingAction)}.`);
        setPendingAction(null);
        setActionMessage("");
        setActionReason("");
        await loadDetail();
      } else {
        setNotice(json.error || "Failed to transition status.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleIdDecision = async (decision: "verified" | "failed") => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/mentor-applications/${applicationId}/id-decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, reason: idReason }),
      });
      const json = await res.json();
      if (res.ok) {
        setNotice(`ID verification marked ${decision}.`);
        setIdReason("");
        await loadDetail();
      } else {
        setNotice(json.error || "Failed to record ID decision.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNotes = async () => {
    setBusy(true);
    try {
      await fetch(`/api/admin/mentor-applications/${applicationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ internal_notes: internalNotes }),
      });
      setNotice("Internal notes saved.");
      await loadDetail();
    } finally {
      setBusy(false);
    }
  };

  const handleProfileReview = async (decision: "approved" | "changes_requested") => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/mentor-applications/${applicationId}/profile-review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          profile_bio: profileBioEdit,
          notes: profileNotes,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setNotice(`Profile ${decision === "approved" ? "approved" : "returned for changes"}.`);
        await loadDetail();
      } else {
        setNotice(json.error || "Failed to review profile.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Back */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Button href="/admin/mentor-applications" variant="link" size="sm">
            Back to Pipeline
          </Button>
          <h1 className="font-serif text-2xl font-medium text-tone-heading mt-1">
            {app.full_name || app.primary_email}
          </h1>
          <p className="text-xs text-tone-muted">
            {app.primary_email} · {app.country || "No country"} · Submitted{" "}
            {app.submitted_at ? new Date(app.submitted_at).toLocaleDateString() : "Draft"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="default">{formatStatusLabel(app.status)}</Badge>
          {app.scenario_score_avg && (
            <Badge variant="default">Avg Score: {app.scenario_score_avg}/5</Badge>
          )}
        </div>
      </div>

      {notice && (
        <div className="p-3 bg-paper border border-gold rounded-[2px] text-sm text-tone-heading">
          {notice}
        </div>
      )}

      {/* Duplicate Flags */}
      {(data.flags || []).length > 0 && (
        <section className="p-4 bg-red-50 border border-red-300 rounded-[2px] space-y-2">
          <h2 className="text-sm font-semibold text-red-900">Duplicate / Fraud Flags</h2>
          {(data.flags || []).map((f: any) => (
            <div key={f.id} className="text-xs text-red-800">
              [{f.flag_type}] {f.reason}
            </div>
          ))}
        </section>
      )}

      {/* Action Buttons */}
      <section className="p-5 bg-white border border-tone-rule rounded-[2px] space-y-3">
        <h2 className="font-serif text-lg font-medium text-tone-heading">Review Actions</h2>
        <div className="flex flex-wrap gap-2">
          {allowedNext.map((nextSt) => (
            <Button
              key={nextSt}
              type="button"
              variant={
                ["shortlisted", "active"].includes(nextSt)
                  ? "accent"
                  : nextSt === "declined"
                    ? "outline"
                    : "secondary"
              }
              size="sm"
              onClick={() => {
                setPendingAction(nextSt);
                setActionMessage(
                  nextSt === "info_needed"
                    ? "Could you please share an updated copy of your degree certificate or clarify your current supervision load?"
                    : ""
                );
              }}
            >
              {nextSt === "info_needed"
                ? "Request More Info"
                : nextSt === "shortlisted"
                  ? "Shortlist (Start ID)"
                  : nextSt === "active"
                    ? "Approve Activation"
                    : `Move to ${formatStatusLabel(nextSt)}`}
            </Button>
          ))}
        </div>

        {pendingAction && (
          <div className="p-4 bg-paper border border-gold rounded-[2px] space-y-3 mt-3">
            <div className="text-sm font-semibold text-tone-heading">
              Confirm transition to: {formatStatusLabel(pendingAction)}
            </div>
            {pendingAction === "info_needed" && (
              <textarea
                rows={3}
                value={actionMessage}
                onChange={(e) => setActionMessage(e.target.value)}
                placeholder="Message to applicant..."
                className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm bg-white"
              />
            )}
            {["declined", "waitlisted"].includes(pendingAction) && (
              <input
                type="text"
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Reason (included respectfully in decision record / email)..."
                className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm bg-white"
              />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="accent" size="sm" disabled={busy} onClick={handleTransitionConfirm}>
                Confirm
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setPendingAction(null)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* ID Verification Review (compare against degree certificate) */}
      {(data.idVerifications || []).length > 0 && (
        <section className="p-5 bg-white border border-tone-rule rounded-[2px] space-y-4">
          <h2 className="font-serif text-lg font-medium text-tone-heading">
            Identity Verification Review
          </h2>
          {(data.idVerifications || []).map((v: any) => (
            <div key={v.id} className="p-4 bg-paper border border-tone-rule rounded-[2px] space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span>
                  Provider: <strong>{v.provider}</strong> · Ref: {v.reference} · Status:{" "}
                  <strong>{v.status}</strong>
                </span>
                {v.images_deleted_at && (
                  <span className="text-xs text-tone-muted">
                    Images purged {new Date(v.images_deleted_at).toLocaleDateString()}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-3">
                {v.id_signed_url && (
                  <a href={v.id_signed_url} target="_blank" rel="noreferrer" className="underline text-navy font-medium">
                    View Government ID (Signed URL)
                  </a>
                )}
                {v.selfie_signed_url && (
                  <a href={v.selfie_signed_url} target="_blank" rel="noreferrer" className="underline text-navy font-medium">
                    View Selfie (Signed URL)
                  </a>
                )}
              </div>
              {app.status === "id_pending" && (
                <div className="space-y-2 pt-2 border-t border-tone-rule">
                  <input
                    type="text"
                    value={idReason}
                    onChange={(e) => setIdReason(e.target.value)}
                    placeholder="Reason (required if failing ID check)..."
                    className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm bg-white"
                  />
                  <div className="flex gap-2">
                    <Button type="button" variant="accent" size="sm" disabled={busy} onClick={() => handleIdDecision("verified")}>
                      Mark ID Verified & Send Agreement
                    </Button>
                    <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => handleIdDecision("failed")}>
                      Mark ID Failed
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {/* Profile Review (Approve / Edit / Request Changes) */}
      {(app.profile_bio || ["profile_setup", "payout_setup", "pending_activation"].includes(app.status)) && (
        <section className="p-5 bg-white border border-tone-rule rounded-[2px] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-medium text-tone-heading">
              Mentor Profile Approval ({app.profile_approval_status || "pending"})
            </h2>
          </div>
          <div className="text-xs text-tone-muted">
            Display First Name: {app.display_first_name} · Headline: {app.profile_headline || "-"}
          </div>
          <textarea
            rows={3}
            value={profileBioEdit}
            onChange={(e) => setProfileBioEdit(e.target.value)}
            className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
          />
          <input
            type="text"
            value={profileNotes}
            onChange={(e) => setProfileNotes(e.target.value)}
            placeholder="Optional notes for mentor if requesting changes..."
            className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
          />
          <div className="flex gap-2">
            <Button type="button" variant="accent" size="sm" disabled={busy} onClick={() => handleProfileReview("approved")}>
              Approve Profile
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => handleProfileReview("changes_requested")}>
              Request Changes
            </Button>
          </div>
        </section>
      )}

      {/* Documents & Signed URLs */}
      <section className="p-5 bg-white border border-tone-rule rounded-[2px] space-y-3">
        <h2 className="font-serif text-lg font-medium text-tone-heading">
          Submitted Documents & Agreement
        </h2>
        <div className="flex flex-wrap gap-4 text-sm">
          {(data.documents || []).map((d: any) => (
            <a
              key={d.id}
              href={d.signed_url || "#"}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-2 bg-paper border border-tone-rule rounded-[2px] underline text-navy"
            >
              {d.type === "degree_certificate" ? "Degree Certificate / Transcript" : "Academic CV"}
            </a>
          ))}
          {data.agreementPdfSignedUrl && (
            <a
              href={data.agreementPdfSignedUrl}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-2 bg-paper border border-gold rounded-[2px] underline text-navy"
            >
              Signed Agreement PDF (v{app.agreement_version})
            </a>
          )}
        </div>
      </section>

      {/* Profile, Qualifications & Experience */}
      <section className="p-5 bg-white border border-tone-rule rounded-[2px] grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div>
          <h3 className="font-semibold text-tone-heading mb-1">Qualifications</h3>
          <p>{app.highest_degree} in {app.field}</p>
          <p className="text-tone-muted">{app.institution} ({app.institution_country}), {app.degree_year}</p>
          <p className="mt-1">Role: {app.current_role} at {app.employer}</p>
        </div>
        <div>
          <h3 className="font-semibold text-tone-heading mb-1">Expertise & Capacity</h3>
          <p>Disciplines: {(app.disciplines || []).join(", ")}</p>
          <p>Methods: {(app.methods || []).join(", ")}</p>
          <p>Capacity: {app.weekly_hours || "-"} hrs/wk · Max {app.max_students || "-"} students</p>
          <p>Conflicts: {app.conflict_institutions || "None"}</p>
        </div>
      </section>

      {/* Four Scenario Answers + Scoring Rubric */}
      <section className="p-5 bg-white border border-tone-rule rounded-[2px] space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-medium text-tone-heading">
            Scenario Answers & Rubric (1 to 5)
          </h2>
          <Button type="button" variant="accent" size="sm" disabled={busy} onClick={handleSaveScores}>
            Save Rubric Scores
          </Button>
        </div>

        {(data.answers || []).map((a: any) => {
          const qMeta = SCENARIO_QUESTIONS.find((q) => q.key === a.question_key);
          const r = rubric[a.question_key] || {
            score_judgment: 3,
            score_clarity: 3,
            score_boundaries: 3,
            reviewer_notes: "",
          };
          const handleProfileReview = async (decision: "approved" | "changes_requested") => {
            setBusy(true);
            setNotice(null);
            try {
              const res = await fetch(`/api/admin/mentor-applications/${applicationId}/profile-review`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  decision,
                  profile_bio: profileBioEdit,
                  notes: profileNotes,
                }),
              });
              const json = await res.json();
              if (res.ok) {
                setNotice(`Profile ${decision === "approved" ? "approved" : "returned for changes"}.`);
                await loadDetail();
              } else {
                setNotice(json.error || "Failed to review profile.");
              }
            } finally {
              setBusy(false);
            }
          };

          return (
            <div key={a.id} className="p-4 bg-paper border border-tone-rule rounded-[2px] space-y-3">
              <div className="text-sm font-medium text-tone-heading">
                {qMeta?.label || a.question_key}
              </div>
              <p className="text-sm text-tone-body bg-white p-3 border border-tone-rule rounded-[2px] whitespace-pre-wrap">
                {a.answer_text}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {(["score_judgment", "score_clarity", "score_boundaries"] as const).map((field) => (
                  <label key={field} className="block">
                    <span className="font-medium text-tone-muted capitalize">
                      {field.replace("score_", "")} (1-5)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={r[field]}
                      onChange={(e) =>
                        setRubric((prev) => ({
                          ...prev,
                          [a.question_key]: { ...r, [field]: Number(e.target.value) },
                        }))
                      }
                      className="mt-1 w-full px-2 py-1.5 border border-tone-rule rounded-[2px] bg-white text-sm"
                    />
                  </label>
                ))}
              </div>
              <input
                type="text"
                value={r.reviewer_notes}
                onChange={(e) =>
                  setRubric((prev) => ({
                    ...prev,
                    [a.question_key]: { ...r, reviewer_notes: e.target.value },
                  }))
                }
                placeholder="Reviewer notes for this answer..."
                className="w-full px-3 py-1.5 border border-tone-rule rounded-[2px] bg-white text-sm"
              />
            </div>
          );
        })}
      </section>

      {/* Internal Notes & Timeline */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="p-5 bg-white border border-tone-rule rounded-[2px] space-y-3">
          <h2 className="font-serif text-lg font-medium text-tone-heading">Internal Notes</h2>
          <textarea
            rows={4}
            value={internalNotes}
            onChange={(e) => setInternalNotes(e.target.value)}
            className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
          />
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={handleSaveNotes}>
            Save Notes
          </Button>
        </section>

        <section className="p-5 bg-white border border-tone-rule rounded-[2px] space-y-3">
          <h2 className="font-serif text-lg font-medium text-tone-heading">Audit Timeline</h2>
          <ul className="space-y-2 max-h-64 overflow-y-auto text-xs">
            {(data.events || []).map((ev: any) => (
              <li key={ev.id} className="p-2 bg-paper border border-tone-rule rounded-[2px]">
                <div className="font-semibold text-tone-heading">{ev.event_type}</div>
                <div className="text-tone-muted">{new Date(ev.created_at).toLocaleString()}</div>
                {ev.details && Object.keys(ev.details).length > 0 && (
                  <div className="text-tone-body mt-0.5">{JSON.stringify(ev.details)}</div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}


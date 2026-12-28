"use client";

import { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { formatStatusLabel } from "@/lib/mentor-onboarding/state-machine";

interface StageItem {
  key: string;
  label: string;
}

const STAGES: StageItem[] = [
  { key: "application", label: "Application" },
  { key: "review", label: "Review" },
  { key: "id_verification", label: "ID verification" },
  { key: "agreement", label: "Agreement" },
  { key: "training", label: "Training" },
  { key: "profile", label: "Profile" },
  { key: "payout", label: "Payout" },
  { key: "activation", label: "Activation" },
];

function getStageIndex(status: string): number {
  switch (status) {
    case "draft":
      return 0;
    case "submitted":
    case "under_review":
    case "info_needed":
    case "waitlisted":
      return 1;
    case "shortlisted":
    case "id_pending":
    case "id_failed":
      return 2;
    case "id_verified":
    case "agreement_sent":
      return 3;
    case "agreement_signed":
    case "training":
      return 4;
    case "profile_setup":
      return 5;
    case "payout_setup":
      return 6;
    case "pending_activation":
      return 7;
    case "active":
      return 8;
    default:
      return 1;
  }
}

export function MentorApplicationStatusClient() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Reply state
  const [replyText, setReplyText] = useState("");
  const [replyFile, setReplyFile] = useState<File | null>(null);

  // ID Verification state
  const [idConsent, setIdConsent] = useState(false);
  const [idDocFile, setIdDocFile] = useState<File | null>(null);
  const [selfieFile, setSelfieFile] = useState<File | null>(null);

  // Agreement state
  const [sigName, setSigName] = useState("");
  const [agreeChecked, setAgreeChecked] = useState(false);

  // Training & Quiz state
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = useState<any>(null);

  // Profile & Payout state
  const [displayFirstName, setDisplayFirstName] = useState("");
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [availWeekday, setAvailWeekday] = useState(1);
  const [availStart, setAvailStart] = useState("09:00");
  const [availEnd, setAvailEnd] = useState("17:00");
  const [payoutCountry, setPayoutCountry] = useState("Nigeria");
  const [bankName, setBankName] = useState("");
  const [bankCode, setBankCode] = useState("");
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [taxId, setTaxId] = useState("");

  // Withdraw state
  const [withdrawReason, setWithdrawReason] = useState("");

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/mentor-application");
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Unable to load application status.");
      } else {
        setData(json);
      }
    } catch {
      setError("Network error loading application status.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  if (loading) {
    return (
      <div className="p-8 bg-paper border border-tone-rule rounded-[2px] text-sm text-tone-muted">
        Loading your mentor application status...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-red-50 border border-red-300 rounded-[2px] text-sm text-red-800">
        {error}
      </div>
    );
  }

  const app = data?.application;
  if (!app) {
    return (
      <div className="p-8 bg-paper border border-tone-rule rounded-[2px] space-y-4">
        <h1 className="font-serif text-2xl font-medium text-tone-heading">
          Mentor Application Status
        </h1>
        <p className="text-sm text-tone-muted">
          You have not started a mentor application yet.
        </p>
        <Button href="/mentor-apply" variant="accent">
          Start your application
        </Button>
      </div>
    );
  }

  const isDeclined = app.status === "declined";
  const isWithdrawn = app.status === "withdrawn";
  const currentStageIdx = getStageIndex(app.status);

  const scrollToAction = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  const getPrimaryAction = (): { label: string; href?: string; targetId?: string } | null => {
    if (app.status === "draft") return { label: "Continue application", href: "/mentor-apply" };
    if (app.status === "info_needed") return { label: "Reply to reviewer", targetId: "action-messages" };
    if (["shortlisted", "id_failed"].includes(app.status)) {
      return { label: "Complete ID verification", targetId: "action-idv" };
    }
    if (["id_verified", "agreement_sent"].includes(app.status)) {
      return { label: "Review and sign agreement", targetId: "action-agreement" };
    }
    if (app.status === "training") return { label: "Complete training and quiz", targetId: "action-training" };
    if (app.status === "profile_setup") return { label: "Complete profile setup", targetId: "action-profile" };
    if (app.status === "payout_setup") return { label: "Complete payout setup", targetId: "action-payout" };
    if (app.status === "active") return { label: "Open Mentor Portal", href: "/mentor" };
    return null;
  };

  const primaryAction = getPrimaryAction();

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("message", replyText);
      if (replyFile) fd.append("file", replyFile);
      const res = await fetch("/api/mentor-application/message", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) setNotice(json.error || "Failed to send reply.");
      else {
        setReplyText("");
        setReplyFile(null);
        setNotice("Reply sent to our review team.");
        await loadStatus();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleIdUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idDocFile || !selfieFile) {
      setNotice("Please select both a government ID and a selfie image.");
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("consent", String(idConsent));
      fd.append("id_document", idDocFile);
      fd.append("selfie", selfieFile);
      const res = await fetch("/api/mentor-application/id-verify", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) setNotice(json.error || "Unable to submit ID verification.");
      else {
        setNotice("Identity documents uploaded securely for review.");
        await loadStatus();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAgreementSign = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/mentor-application/agreement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signature_name: sigName, accepted: agreeChecked }),
      });
      const json = await res.json();
      if (!res.ok) setNotice(json.error || "Could not sign agreement.");
      else {
        setNotice("Agreement signed and PDF copy emailed. Training is now unlocked.");
        await loadStatus();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteModule = async (moduleId: string) => {
    setBusy(true);
    try {
      await fetch("/api/mentor-application/training", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "complete_module", moduleId }),
      });
      await loadStatus();
    } finally {
      setBusy(false);
    }
  };

  const handleQuizSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/mentor-application/training", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "submit_quiz", answers: quizAnswers }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice(json.error || "Unable to submit quiz.");
      } else {
        setQuizResult(json);
        if (json.passed) {
          setNotice(`Quiz passed (${json.scorePercent}%). Profile setup is now unlocked.`);
        } else {
          setNotice(`Score: ${json.scorePercent}%. Required: ${json.passMark}%. You may retry after 1 hour.`);
        }
        await loadStatus();
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePhotoCropSelect = (file: File | null) => {
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const size = Math.min(img.width, img.height);
      const canvas = document.createElement("canvas");
      canvas.width = 400;
      canvas.height = 400;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const sx = (img.width - size) / 2;
        const sy = (img.height - size) / 2;
        ctx.drawImage(img, sx, sy, size, size, 0, 0, 400, 400);
        canvas.toBlob((blob) => {
          if (blob) {
            setPhotoFile(new File([blob], "profile-square.png", { type: "image/png" }));
            setPhotoPreview(canvas.toDataURL("image/png"));
          }
        }, "image/png");
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const handleOnboardingStep = async (step: "profile_setup" | "payout_setup") => {
    setBusy(true);
    setNotice(null);
    try {
      let res: Response;
      if (step === "profile_setup") {
        const fd = new FormData();
        fd.append(
          "payload",
          JSON.stringify({
            step,
            display_first_name: displayFirstName || app.display_first_name,
            headline,
            bio,
            availability_rules: [
              { weekday: availWeekday, start_time: availStart, end_time: availEnd },
            ],
          })
        );
        if (photoFile) fd.append("photo", photoFile);
        res = await fetch("/api/mentor-application/onboarding-step", {
          method: "POST",
          body: fd,
        });
      } else {
        res = await fetch("/api/mentor-application/onboarding-step", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            step,
            country: payoutCountry,
            bank_name: bankName,
            bank_code: bankCode,
            account_name: accountName,
            account_number: accountNumber,
            tax_id: taxId,
          }),
        });
      }
      const json = await res.json();
      if (!res.ok) setNotice(json.error || "Failed to save step.");
      else {
        setNotice(
          json.stubNotice ||
            (step === "profile_setup"
              ? "Profile details saved and submitted for review."
              : "Payout details saved securely for final activation.")
        );
        await loadStatus();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleWithdrawOrDelete = async (action: "withdraw" | "delete_request") => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/mentor-application/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason: withdrawReason }),
      });
      const json = await res.json();
      if (!res.ok) setNotice(json.error || "Request failed.");
      else {
        setNotice(json.message || "Application updated.");
        await loadStatus();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header & Primary Next Action */}
      <div className="p-6 sm:p-8 bg-paper border border-tone-rule rounded-[2px] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-gold block">
            Mentor Onboarding Status
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-tone-heading">
            {formatStatusLabel(app.status)}
          </h1>
          <p className="text-xs text-tone-muted">
            Applicant: {app.full_name || app.primary_email}
          </p>
        </div>

        {primaryAction && (
          <div>
            {primaryAction.href ? (
              <Button href={primaryAction.href} variant="accent">
                {primaryAction.label}
              </Button>
            ) : (
              <Button
                type="button"
                variant="accent"
                onClick={() => primaryAction.targetId && scrollToAction(primaryAction.targetId)}
              >
                {primaryAction.label}
              </Button>
            )}
          </div>
        )}
      </div>

      {notice && (
        <div className="p-4 bg-white border border-gold rounded-[2px] text-sm text-tone-heading">
          {notice}
        </div>
      )}

      {isDeclined && (
        <div className="p-6 bg-white border border-tone-rule rounded-[2px] space-y-2">
          <h2 className="font-serif text-lg font-medium text-tone-heading">
            Application Decision
          </h2>
          <p className="text-sm text-tone-body">
            Thank you for applying to GradEdge. We are unable to move forward with this application at this time.
          </p>
          {app.decision_reason && (
            <p className="text-sm text-tone-muted">Reason: {app.decision_reason}</p>
          )}
          {app.reapply_after && (
            <p className="text-xs text-tone-muted">
              You may reapply after {new Date(app.reapply_after).toLocaleDateString()}.
            </p>
          )}
        </div>
      )}

      {/* 8-Stage Checklist */}
      <section className="p-6 sm:p-8 bg-white border border-tone-rule rounded-[2px] space-y-4">
        <h2 className="font-serif text-xl font-medium text-tone-heading">Onboarding Checklist</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {STAGES.map((stage, idx) => {
            const state =
              isDeclined || isWithdrawn
                ? idx === 0
                  ? "done"
                  : "waiting"
                : idx < currentStageIdx
                ? "done"
                : idx === currentStageIdx
                ? "current"
                : "waiting";

            return (
              <div
                key={stage.key}
                className={`p-3 border rounded-[2px] ${
                  state === "done"
                    ? "bg-paper border-gold/60"
                    : state === "current"
                    ? "bg-navy text-white border-navy"
                    : "bg-white border-tone-rule text-tone-muted"
                }`}
              >
                <div className="text-[11px] uppercase tracking-wider font-semibold">
                  {state === "done" ? "Done" : state === "current" ? "Current" : "Waiting"}
                </div>
                <div className="text-sm font-medium mt-1">{stage.label}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Admin Messages & Reply (info_needed or any thread messages) */}
      {(app.status === "info_needed" || (data?.messages || []).length > 0) && (
        <section
          id="action-messages"
          className="p-6 sm:p-8 bg-white border border-tone-rule rounded-[2px] space-y-4"
        >
          <h2 className="font-serif text-xl font-medium text-tone-heading">
            Reviewer Messages
          </h2>
          <div className="space-y-3">
            {(data?.messages || []).map((m: any) => (
              <div
                key={m.id}
                className={`p-3 border rounded-[2px] text-sm ${
                  m.sender_role === "admin"
                    ? "bg-paper border-gold/50"
                    : "bg-white border-tone-rule"
                }`}
              >
                <div className="text-xs font-semibold text-tone-muted mb-1">
                  {m.sender_role === "admin" ? "GradEdge Review Team" : "You"} ·{" "}
                  {new Date(m.created_at).toLocaleString()}
                </div>
                <p className="text-tone-body whitespace-pre-wrap">{m.message}</p>
              </div>
            ))}
          </div>

          {!isDeclined && !isWithdrawn && (
            <form onSubmit={handleReplySubmit} className="space-y-3 pt-2 border-t border-tone-rule">
              <div>
                <label className="block text-sm font-medium text-tone-heading mb-1">
                  Reply to reviewer
                </label>
                <textarea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
                  placeholder="Provide the requested clarification or details..."
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-tone-heading mb-1">
                  Supporting document (optional, PDF/JPG/PNG)
                </label>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setReplyFile(e.target.files?.[0] || null)}
                  className="text-sm"
                />
              </div>
              <Button type="submit" variant="accent" disabled={busy}>
                {busy ? "Sending..." : "Send reply"}
              </Button>
            </form>
          )}
        </section>
      )}

      {/* ID Verification (ONLY for shortlisted/id_pending/id_failed; NEVER shown to declined) */}
      {!isDeclined && ["shortlisted", "id_pending", "id_failed"].includes(app.status) && (
        <section
          id="action-idv"
          className="p-6 sm:p-8 bg-white border border-tone-rule rounded-[2px] space-y-4"
        >
          <h2 className="font-serif text-xl font-medium text-tone-heading">
            Identity Verification
          </h2>
          {app.status === "id_pending" ? (
            <p className="text-sm text-tone-body">
              Your government ID and selfie have been received and are under review. We do not store
              your ID number, and verification images are automatically deleted after the retention window.
            </p>
          ) : (
            <form onSubmit={handleIdUpload} className="space-y-4">
              {app.status === "id_failed" && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-[2px] text-sm text-red-800">
                  Previous check could not be verified ({app.id_decision_reason || "unclear document"}).
                  You have one retry available. Please upload a clear, uncropped photo of your ID and selfie.
                </div>
              )}
              <p className="text-sm text-tone-muted">
                Upload a valid government-issued photo ID and a recent selfie. We never store your ID number.
              </p>
              <div>
                <label className="block text-sm font-medium text-tone-heading mb-1">
                  Government-issued ID (PDF, JPG, or PNG) *
                </label>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setIdDocFile(e.target.files?.[0] || null)}
                  required
                  className="text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-tone-heading mb-1">
                  Clear selfie photo (JPG or PNG) *
                </label>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png"
                  onChange={(e) => setSelfieFile(e.target.files?.[0] || null)}
                  required
                  className="text-sm"
                />
              </div>
              <label className="flex items-start gap-2.5 text-sm text-tone-body cursor-pointer">
                <input
                  type="checkbox"
                  checked={idConsent}
                  onChange={(e) => setIdConsent(e.target.checked)}
                  className="mt-1"
                  required
                />
                <span>
                  I consent to GradEdge verifying my identity using these documents and deleting the
                  images automatically after the retention period.
                </span>
              </label>
              <Button type="submit" variant="accent" disabled={busy}>
                {busy ? "Uploading..." : "Submit ID verification"}
              </Button>
            </form>
          )}
        </section>
      )}

      {/* Agreement Signing */}
      {!isDeclined && ["id_verified", "agreement_sent"].includes(app.status) && data?.agreement && (
        <section
          id="action-agreement"
          className="p-6 sm:p-8 bg-white border border-tone-rule rounded-[2px] space-y-4"
        >
          {data.agreement.is_draft && (
            <div className="p-3 bg-paper border border-gold rounded-[2px] text-xs font-medium text-tone-heading">
              Draft: to be reviewed by a qualified legal professional before launch
            </div>
          )}
          <h2 className="font-serif text-xl font-medium text-tone-heading">
            {data.agreement.title} (v{data.agreement.version})
          </h2>
          <div className="p-4 bg-paper border border-tone-rule rounded-[2px] max-h-80 overflow-y-auto text-sm text-tone-body whitespace-pre-wrap">
            {data.agreement.rendered_markdown}
          </div>
          <form onSubmit={handleAgreementSign} className="space-y-4 pt-2">
            <div>
              <label className="block text-sm font-medium text-tone-heading mb-1">
                Type your full legal name as your electronic signature *
              </label>
              <input
                type="text"
                value={sigName}
                onChange={(e) => setSigName(e.target.value)}
                className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
                required
              />
            </div>
            <label className="flex items-start gap-2.5 text-sm text-tone-body cursor-pointer">
              <input
                type="checkbox"
                checked={agreeChecked}
                onChange={(e) => setAgreeChecked(e.target.checked)}
                className="mt-1"
                required
              />
              <span>I have read and agree to the GradEdge Mentor Services Agreement.</span>
            </label>
            <Button type="submit" variant="accent" disabled={busy}>
              {busy ? "Signing..." : "Sign agreement"}
            </Button>
          </form>
        </section>
      )}

      {/* Training & Quiz */}
      {!isDeclined && app.status === "training" && data?.training && (
        <section
          id="action-training"
          className="p-6 sm:p-8 bg-white border border-tone-rule rounded-[2px] space-y-6"
        >
          <h2 className="font-serif text-xl font-medium text-tone-heading">
            Mentor Training and Quiz
          </h2>
          <div className="space-y-4">
            {data.training.modules.map((mod: any) => {
              const done = data.training.completedModuleIds.includes(mod.id);
              return (
                <div key={mod.id} className="p-4 bg-paper border border-tone-rule rounded-[2px] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif text-base font-medium text-tone-heading">{mod.title}</h3>
                    <Button
                      type="button"
                      variant={done ? "secondary" : "outline"}
                      size="sm"
                      disabled={done || busy}
                      onClick={() => handleCompleteModule(mod.id)}
                    >
                      {done ? "Completed" : "Mark complete"}
                    </Button>
                  </div>
                  <p className="text-sm text-tone-body whitespace-pre-wrap">{mod.body_markdown}</p>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleQuizSubmit} className="space-y-5 pt-4 border-t border-tone-rule">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg font-medium text-tone-heading">
                Onboarding Quiz (Pass mark: {data.training.passMark}%)
              </h3>
              {data.training.cooldownRemainingSeconds > 0 && (
                <span className="text-xs font-medium text-red-700">
                  Cooldown: {Math.ceil(data.training.cooldownRemainingSeconds / 60)} min remaining
                </span>
              )}
            </div>

            {data.training.questions.map((q: any, idx: number) => (
              <div key={q.id} className="space-y-2">
                <p className="text-sm font-medium text-tone-heading">
                  {idx + 1}. {q.question}
                </p>
                <div className="space-y-1.5">
                  {(q.options || []).map((opt: string, oIdx: number) => (
                    <label key={oIdx} className="flex items-center gap-2 text-sm text-tone-body cursor-pointer">
                      <input
                        type="radio"
                        name={`q-${q.id}`}
                        checked={quizAnswers[q.id] === oIdx}
                        onChange={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                        required
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
                {quizResult?.feedback?.[q.id] && (
                  <p
                    className={`text-xs ${
                      quizResult.feedback[q.id].correct ? "text-emerald-700" : "text-red-700"
                    }`}
                  >
                    {quizResult.feedback[q.id].correct ? "Correct: " : "Review: "}
                    {quizResult.feedback[q.id].explanation}
                  </p>
                )}
              </div>
            ))}

            <Button
              type="submit"
              variant="accent"
              disabled={busy || data.training.cooldownRemainingSeconds > 0}
            >
              {busy ? "Grading..." : "Submit quiz"}
            </Button>
          </form>
        </section>
      )}

      {/* Profile Setup */}
      {!isDeclined && app.status === "profile_setup" && (
        <section
          id="action-profile"
          className="p-6 sm:p-8 bg-white border border-tone-rule rounded-[2px] space-y-4"
        >
          <h2 className="font-serif text-xl font-medium text-tone-heading">Profile Setup</h2>
          <p className="text-xs text-tone-muted">
            Your mentor profile is private. Students only see your first name, photo, and short bio after assignment.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-tone-heading mb-1">
                First name shown to students *
              </label>
              <input
                type="text"
                value={displayFirstName || app.display_first_name || ""}
                onChange={(e) => setDisplayFirstName(e.target.value)}
                className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-tone-heading mb-1">
                Mentor headline *
              </label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
                placeholder="e.g. Quantitative Social Science & SPSS Mentor"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-tone-heading mb-1">
              Profile photo (auto-cropped 1:1 square, JPG/PNG)
            </label>
            <input
              type="file"
              accept=".jpg,.jpeg,.png"
              onChange={(e) => handlePhotoCropSelect(e.target.files?.[0] || null)}
              className="text-sm"
            />
            {photoPreview && (
              <img
                src={photoPreview}
                alt="Cropped mentor profile preview"
                className="mt-2 w-20 h-20 object-cover border border-tone-rule rounded-[2px]"
              />
            )}
          </div>
          <div>
            <div className="flex justify-between text-sm mb-1">
              <label className="font-medium text-tone-heading">Short bio (10 to 150 words) *</label>
              <span className="text-xs text-tone-muted">
                {bio.trim() ? bio.trim().split(/\s+/).length : 0} / 150 words
              </span>
            </div>
            <textarea
              rows={4}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-tone-muted mb-1">Weekly Day</label>
              <select
                value={availWeekday}
                onChange={(e) => setAvailWeekday(Number(e.target.value))}
                className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm bg-white"
              >
                <option value={1}>Monday</option>
                <option value={2}>Tuesday</option>
                <option value={3}>Wednesday</option>
                <option value={4}>Thursday</option>
                <option value={5}>Friday</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-tone-muted mb-1">Start</label>
              <input
                type="time"
                value={availStart}
                onChange={(e) => setAvailStart(e.target.value)}
                className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-tone-muted mb-1">End</label>
              <input
                type="time"
                value={availEnd}
                onChange={(e) => setAvailEnd(e.target.value)}
                className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
              />
            </div>
          </div>
          <Button type="button" variant="accent" disabled={busy} onClick={() => handleOnboardingStep("profile_setup")}>
            Save profile and continue
          </Button>
        </section>
      )}

      {/* Payout Setup */}
      {!isDeclined && app.status === "payout_setup" && (
        <section
          id="action-payout"
          className="p-6 sm:p-8 bg-white border border-tone-rule rounded-[2px] space-y-4"
        >
          <h2 className="font-serif text-xl font-medium text-tone-heading">Payout Setup</h2>
          <p className="text-xs text-tone-muted">
            Payout schedule: {data?.settings?.payoutScheduleText}. Account numbers are encrypted at rest.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-tone-heading mb-1">Country *</label>
              <input
                type="text"
                value={payoutCountry}
                onChange={(e) => setPayoutCountry(e.target.value)}
                className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-tone-heading mb-1">Bank name *</label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-tone-heading mb-1">Bank code (optional)</label>
              <input
                type="text"
                value={bankCode}
                onChange={(e) => setBankCode(e.target.value)}
                className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-tone-heading mb-1">Account holder name *</label>
              <input
                type="text"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-tone-heading mb-1">Account number *</label>
            <input
              type="text"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
            />
          </div>
          {["US", "UNITED STATES", "GB", "UK", "UNITED KINGDOM", "CA", "CANADA", "DE", "GERMANY", "NG", "NIGERIA"].includes(
            payoutCountry.trim().toUpperCase()
          ) && (
            <div>
              <label className="block text-sm font-medium text-tone-heading mb-1">Tax ID *</label>
              <input
                type="text"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
                className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
              />
            </div>
          )}
          <Button type="button" variant="accent" disabled={busy} onClick={() => handleOnboardingStep("payout_setup")}>
            Submit payout setup
          </Button>
        </section>
      )}

      {/* Emails Sent Log */}
      <section className="p-6 sm:p-8 bg-white border border-tone-rule rounded-[2px] space-y-3">
        <h2 className="font-serif text-xl font-medium text-tone-heading">Emails Sent to You</h2>
        {(data?.emails || []).length === 0 ? (
          <p className="text-sm text-tone-muted">No emails logged yet.</p>
        ) : (
          <ul className="divide-y divide-tone-rule text-sm">
            {(data?.emails || []).map((em: any) => (
              <li key={em.id} className="py-2.5 flex items-center justify-between gap-4">
                <span className="text-tone-heading font-medium">{em.subject}</span>
                <span className="text-xs text-tone-muted shrink-0">
                  {new Date(em.created_at).toLocaleDateString()} ({em.status})
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Withdraw & Data Deletion */}
      {!isWithdrawn && (
        <section className="p-6 bg-paper border border-tone-rule rounded-[2px] space-y-3">
          <h2 className="font-serif text-lg font-medium text-tone-heading">
            Application Controls
          </h2>
          <input
            type="text"
            value={withdrawReason}
            onChange={(e) => setWithdrawReason(e.target.value)}
            placeholder="Optional reason for withdrawal or deletion request"
            className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm bg-white"
          />
          <div className="flex flex-wrap gap-3">
            {!isDeclined && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => handleWithdrawOrDelete("withdraw")}
              >
                Withdraw application
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => handleWithdrawOrDelete("delete_request")}
            >
              Request data deletion
            </Button>
            <Button
              href="/api/mentor-application/export"
              variant="outline"
              size="sm"
            >
              Export my data
            </Button>
          </div>
          {app.deletion_requested_at && (
            <p className="text-xs text-tone-muted">
              Data deletion requested on {new Date(app.deletion_requested_at).toLocaleDateString()}.
            </p>
          )}
        </section>
      )}
    </div>
  );
}


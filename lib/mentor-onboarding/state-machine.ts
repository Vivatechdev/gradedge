import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { sendEmail, renderBrandedLayout } from "@/lib/email";

export type MentorApplicationStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "info_needed"
  | "shortlisted"
  | "id_pending"
  | "id_verified"
  | "id_failed"
  | "agreement_sent"
  | "agreement_signed"
  | "training"
  | "profile_setup"
  | "payout_setup"
  | "pending_activation"
  | "active"
  | "waitlisted"
  | "declined"
  | "withdrawn";

export const ALL_MENTOR_STATUSES: MentorApplicationStatus[] = [
  "draft",
  "submitted",
  "under_review",
  "info_needed",
  "shortlisted",
  "id_pending",
  "id_verified",
  "id_failed",
  "agreement_sent",
  "agreement_signed",
  "training",
  "profile_setup",
  "payout_setup",
  "pending_activation",
  "active",
  "waitlisted",
  "declined",
  "withdrawn",
];

/**
 * Strict server-enforced state machine for Mentor Onboarding.
 * Declined applications cannot transition into shortlisted/id_pending/id_verified.
 */
export const ALLOWED_TRANSITIONS: Record<MentorApplicationStatus, MentorApplicationStatus[]> = {
  draft: ["submitted", "withdrawn"],
  submitted: ["under_review", "info_needed", "shortlisted", "waitlisted", "declined", "withdrawn"],
  under_review: ["info_needed", "shortlisted", "waitlisted", "declined", "withdrawn"],
  info_needed: ["under_review", "shortlisted", "waitlisted", "declined", "withdrawn"],
  shortlisted: ["id_pending", "id_verified", "agreement_sent", "waitlisted", "declined", "withdrawn"],
  id_pending: ["id_verified", "id_failed", "declined", "withdrawn"],
  id_failed: ["id_pending", "id_verified", "declined", "withdrawn"],
  id_verified: ["agreement_sent", "declined", "withdrawn"],
  agreement_sent: ["agreement_signed", "declined", "withdrawn"],
  agreement_signed: ["training", "profile_setup", "declined", "withdrawn"],
  training: ["profile_setup", "declined", "withdrawn"],
  profile_setup: ["payout_setup", "pending_activation", "declined", "withdrawn"],
  payout_setup: ["pending_activation", "declined", "withdrawn"],
  pending_activation: ["active", "declined", "withdrawn"],
  active: ["withdrawn"],
  waitlisted: ["under_review", "shortlisted", "declined", "withdrawn"],
  declined: [],
  withdrawn: [],
};

export function isValidTransition(
  fromStatus: MentorApplicationStatus,
  toStatus: MentorApplicationStatus
): boolean {
  const allowed = ALLOWED_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

const STATUS_TO_EMAIL_TEMPLATE: Partial<Record<MentorApplicationStatus, string>> = {
  submitted: "application_submitted",
  info_needed: "info_needed",
  shortlisted: "shortlisted_id",
  id_verified: "id_verified",
  id_failed: "id_failed",
  agreement_sent: "agreement_sent",
  agreement_signed: "agreement_signed",
  profile_setup: "training_passed",
  waitlisted: "waitlisted",
  declined: "declined",
  active: "mentor_activated",
  withdrawn: "application_withdrawn",
};

const STATUS_LABELS: Record<MentorApplicationStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  under_review: "Under Review",
  info_needed: "Information Needed",
  shortlisted: "Shortlisted (ID Verification)",
  id_pending: "ID Pending Review",
  id_verified: "ID Verified",
  id_failed: "ID Retry Needed",
  agreement_sent: "Agreement Ready",
  agreement_signed: "Agreement Signed",
  training: "Training & Quiz",
  profile_setup: "Profile Setup",
  payout_setup: "Payout Setup",
  pending_activation: "Pending Activation",
  active: "Active Mentor",
  waitlisted: "Waitlisted",
  declined: "Declined",
  withdrawn: "Withdrawn",
};

export function formatStatusLabel(status: string): string {
  return STATUS_LABELS[status as MentorApplicationStatus] || status;
}

export interface TransitionParams {
  applicationId: string;
  toStatus: MentorApplicationStatus;
  actorId: string;
  reason?: string;
  message?: string;
  reapplyAfter?: string | null;
  attachments?: Array<{ filename: string; content: string; isBase64?: boolean }>;
  extraUpdate?: Record<string, any>;
  extraEmailVars?: Record<string, string>;
}

export async function transitionApplicationStatus(
  params: TransitionParams
): Promise<{ ok: true; application: any } | { ok: false; error: string; status: number }> {
  const adminSb = createServiceRoleClient();

  const { data: app, error: fetchErr } = await adminSb
    .from("mentor_applications")
    .select("*")
    .eq("id", params.applicationId)
    .single();

  if (fetchErr || !app) {
    return { ok: false, error: "Application not found.", status: 404 };
  }

  const fromStatus = app.status as MentorApplicationStatus;
  if (fromStatus === params.toStatus) {
    return { ok: false, error: `Application is already in ${params.toStatus} status.`, status: 400 };
  }

  if (!isValidTransition(fromStatus, params.toStatus)) {
    return {
      ok: false,
      error: `Invalid status transition from "${fromStatus}" to "${params.toStatus}".`,
      status: 400,
    };
  }

  const nowIso = new Date().toISOString();
  const updatePayload: Record<string, any> = {
    status: params.toStatus,
    ...(params.extraUpdate || {}),
  };

  if (["shortlisted", "waitlisted", "declined", "active"].includes(params.toStatus)) {
    updatePayload.decided_at = nowIso;
    updatePayload.reviewer_id = params.actorId;
  }
  if (params.reason) {
    updatePayload.decision_reason = params.reason;
  }
  if (params.toStatus === "declined") {
    if (params.reapplyAfter) {
      updatePayload.reapply_after = params.reapplyAfter;
    } else {
      const { data: settingRow } = await adminSb
        .from("settings")
        .select("value")
        .eq("key", "reapply_after_months")
        .maybeSingle();
      const months = Number(settingRow?.value ?? 6) || 6;
      const d = new Date();
      d.setMonth(d.getMonth() + months);
      updatePayload.reapply_after = d.toISOString();
    }
  }
  if (params.toStatus === "withdrawn") {
    updatePayload.withdrawn_at = nowIso;
    if (params.reason) updatePayload.withdrawal_reason = params.reason;
  }

  const { data: updated, error: updateErr } = await adminSb
    .from("mentor_applications")
    .update(updatePayload)
    .eq("id", params.applicationId)
    .select("*")
    .single();

  if (updateErr || !updated) {
    return { ok: false, error: updateErr?.message || "Failed to update application.", status: 500 };
  }

  // Activate mentor role and create/update private mentors record in probation when moving to active
  let probationDaysSnapshot = 30;
  if (params.toStatus === "active") {
    const { data: settingsRows } = await adminSb
      .from("settings")
      .select("key, value")
      .in("key", ["mentor_share_percent", "probation_days"]);

    const sMap: Record<string, any> = {};
    for (const r of settingsRows || []) sMap[r.key] = r.value;
    const shareSnapshot = Number(sMap.mentor_share_percent ?? 70) || 70;
    probationDaysSnapshot = Number(sMap.probation_days ?? 30) || 30;
    const probationEndsAt = new Date(
      Date.now() + probationDaysSnapshot * 24 * 60 * 60 * 1000
    ).toISOString();

    const softwareNames = Array.isArray(updated.software)
      ? updated.software.map((s: any) => (typeof s === "string" ? s : s?.name)).filter(Boolean)
      : [];

    await adminSb.from("mentors").upsert(
      {
        profile_id: updated.user_id,
        application_id: updated.id,
        status: "probation",
        display_first_name:
          updated.display_first_name || (updated.full_name || "").split(" ")[0] || "Mentor",
        headline:
          updated.profile_headline ||
          `${updated.highest_degree || "Academic"} Mentor in ${updated.field || "Research"}`,
        bio: updated.profile_bio || "",
        short_bio: updated.profile_bio || "",
        credentials: `${updated.highest_degree || ""} ${updated.field || ""}`.trim(),
        disciplines: updated.disciplines || [],
        software: softwareNames,
        study_levels: updated.study_levels || [],
        languages: updated.languages || [],
        services_offered: updated.services_offered || [],
        max_active_students: updated.max_students || 3,
        weekly_hours: updated.weekly_hours || 10,
        mentor_share_percent: shareSnapshot,
        probation_ends_at: probationEndsAt,
        photo_url: updated.profile_photo_path || null,
        profile_approval_status: updated.profile_approval_status || "approved",
      },
      { onConflict: "profile_id" }
    );

    await adminSb
      .from("user_roles")
      .upsert({ user_id: updated.user_id, role: "mentor" }, { onConflict: "user_id,role" });
    await adminSb
      .from("profiles")
      .update({ role: "mentor" })
      .eq("id", updated.user_id)
      .neq("role", "admin");
  }

  // Audit & Timeline Events
  await adminSb.from("application_events").insert({
    application_id: params.applicationId,
    actor_id: params.actorId,
    event_type: "status_changed",
    details: {
      from: fromStatus,
      to: params.toStatus,
      reason: params.reason || null,
      message: params.message || null,
    },
  });

  await adminSb.from("audit_logs").insert({
    actor_id: params.actorId,
    action: `mentor_application.${params.toStatus}`,
    entity_type: "mentor_application",
    entity_id: params.applicationId,
    metadata: { from: fromStatus, to: params.toStatus, reason: params.reason || null },
  });

  // Notification in applicant's account
  await adminSb.from("notifications").insert({
    user_id: updated.user_id,
    title: `Mentor Application: ${formatStatusLabel(params.toStatus)}`,
    body:
      params.message ||
      params.reason ||
      `Your mentor application status is now ${formatStatusLabel(params.toStatus)}.`,
    link: "/mentor-application",
    type: "mentor_onboarding",
  });

  // Send matching email from editable template & log to email_log (with secondary email fallback)
  const templateKey =
    params.toStatus === "active" ? "mentor_welcome" : STATUS_TO_EMAIL_TEMPLATE[params.toStatus];
  if (templateKey && updated.primary_email) {
    await sendOnboardingTemplateEmail({
      application: updated,
      templateKey,
      vars: {
        reason: params.reason || "",
        message: params.message || "",
        probation_days: String(probationDaysSnapshot),
        reapply_after: updated.reapply_after
          ? new Date(updated.reapply_after).toLocaleDateString("en-GB", {
            year: "numeric",
            month: "long",
            day: "numeric",
          })
          : "6 months",
        version: updated.agreement_version || "1.0",
        ...(params.extraEmailVars || {}),
      },
      attachments: params.attachments,
      skipNotification: true,
    });
  }

  return { ok: true, application: updated };
}

export async function sendOnboardingTemplateEmail(params: {
  application: any;
  templateKey: string;
  vars?: Record<string, string>;
  attachments?: Array<{ filename: string; content: string; isBase64?: boolean }>;
  skipNotification?: boolean;
}) {
  const adminSb = createServiceRoleClient();
  const app = params.application;
  if (!app?.primary_email) return;

  const { data: tpl } = await adminSb
    .from("mentor_email_templates")
    .select("subject, body_html")
    .eq("template_key", params.templateKey)
    .maybeSingle();

  const vars: Record<string, string> = {
    name: app.full_name || app.display_first_name || "Scholar",
    ...(params.vars || {}),
  };

  const interpolate = (input: string) =>
    input
      .replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? "")
      .replace(/—/g, ",");

  const subject = interpolate(tpl?.subject || `GradEdge Mentor Update`);
  const bodyHtml = interpolate(
    tpl?.body_html || `<p>Hello {{name}},</p><p>There is an update on your GradEdge mentor application.</p>`
  );

  const statusUrl = `${process.env.NEXT_PUBLIC_SITE_URL || "https://getgradedge.com"}/mentor-application`;
  const rendered = renderBrandedLayout({
    title: subject,
    headline: subject,
    bodyHtml: `${bodyHtml}<p><a href="${statusUrl}">View Application Status</a></p>`,
    reason: "You are receiving this email regarding your GradEdge mentor application.",
  });

  let recipientUsed = app.primary_email;
  let emailRes = await sendEmail({
    to: recipientUsed,
    subject,
    html: rendered.html,
    text: rendered.text,
    attachments: params.attachments,
  });

  // Fallback to secondary_email if primary bounces/fails
  if (!emailRes.success && app.secondary_email) {
    recipientUsed = app.secondary_email;
    emailRes = await sendEmail({
      to: recipientUsed,
      subject,
      html: rendered.html,
      text: rendered.text,
      attachments: params.attachments,
    });
  }

  await adminSb.from("email_log").insert({
    recipient: recipientUsed,
    template_key: params.templateKey,
    subject,
    status: emailRes.success ? (emailRes.mocked ? "mocked" : "sent") : "failed",
    related_entity: "mentor_application",
    related_id: app.id,
  });

  if (!params.skipNotification && app.user_id) {
    await adminSb.from("notifications").insert({
      user_id: app.user_id,
      title: subject,
      body: subject,
      link: "/mentor-application",
      type: "mentor_onboarding",
    });
  }
}

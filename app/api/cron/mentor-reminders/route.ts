import { NextRequest } from "next/server";
import { executeCronJob } from "@/lib/cron/logger";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { sendOnboardingTemplateEmail } from "@/lib/mentor-onboarding/state-machine";

export async function GET(request: NextRequest) {
  return runReminders(request);
}

export async function POST(request: NextRequest) {
  return runReminders(request);
}

/**
 * Idempotent reminder cron job:
 * - Draft applications: reminders at Day 1, Day 3, Day 7, and expiry at application_expiry_days.
 * - Stalled active steps: reminders at Day 3 and Day 7.
 * Tracks sent keys in `reminder_stage_sent` JSONB so reminders never duplicate.
 */
async function runReminders(request: NextRequest) {
  return executeCronJob("mentor_onboarding_reminders", request, async () => {
    const adminSb = createServiceRoleClient();
    const { data: expSetting } = await adminSb
      .from("settings")
      .select("value")
      .eq("key", "application_expiry_days")
      .maybeSingle();

    const expiryDays = Math.max(7, Number(expSetting?.value ?? 30) || 30);
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    const { data: apps } = await adminSb
      .from("mentor_applications")
      .select("*")
      .not("status", "in", '("active","declined","withdrawn")')
      .limit(500);

    let sentCount = 0;

    for (const app of apps || []) {
      const sentMap = (app.reminder_stage_sent || {}) as Record<string, string>;
      const ageDays = (now - new Date(app.updated_at || app.created_at).getTime()) / dayMs;

      if (app.status === "draft") {
        let keyToSend: string | null = null;
        let templateKey: string | null = null;

        if (ageDays >= expiryDays && !sentMap.expired) {
          keyToSend = "expired";
          templateKey = "application_expired";
        } else if (ageDays >= 7 && !sentMap.incomplete_day_7) {
          keyToSend = "incomplete_day_7";
          templateKey = "application_incomplete_day7";
        } else if (ageDays >= 3 && !sentMap.incomplete_day_3) {
          keyToSend = "incomplete_day_3";
          templateKey = "application_incomplete_day3";
        } else if (ageDays >= 1 && !sentMap.incomplete_day_1) {
          keyToSend = "incomplete_day_1";
          templateKey = "application_incomplete_day1";
        }

        if (keyToSend && templateKey) {
          await sendOnboardingTemplateEmail({
            application: app,
            templateKey,
            vars: { expiry_days: String(expiryDays) },
          });
          await adminSb
            .from("mentor_applications")
            .update({
              reminder_stage_sent: { ...sentMap, [keyToSend]: new Date().toISOString() },
              ...(keyToSend === "expired" ? { status: "withdrawn", withdrawn_at: new Date().toISOString() } : {}),
            })
            .eq("id", app.id);
          sentCount++;
        }
      } else if (["info_needed", "shortlisted", "agreement_sent", "training", "profile_setup", "payout_setup"].includes(app.status)) {
        const stageKey7 = `stalled_${app.status}_day_7`;
        const stageKey3 = `stalled_${app.status}_day_3`;
        let keyToSend: string | null = null;

        if (ageDays >= 7 && !sentMap[stageKey7]) {
          keyToSend = stageKey7;
        } else if (ageDays >= 3 && !sentMap[stageKey3]) {
          keyToSend = stageKey3;
        }

        if (keyToSend) {
          await sendOnboardingTemplateEmail({
            application: app,
            templateKey: "stalled_reminder",
            vars: { stage: app.status.replace(/_/g, " ") },
          });
          await adminSb
            .from("mentor_applications")
            .update({
              reminder_stage_sent: { ...sentMap, [keyToSend]: new Date().toISOString() },
            })
            .eq("id", app.id);
          sentCount++;
        }
      }
    }

    return { checked: (apps || []).length, sentCount };
  });
}


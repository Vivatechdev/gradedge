import { NextRequest, NextResponse } from "next/server";
import { executeCronJob } from "@/lib/cron/logger";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export async function GET(request: NextRequest) {
  return runPurge(request);
}

export async function POST(request: NextRequest) {
  return runPurge(request);
}

/**
 * Idempotent cron job that deletes government ID and selfie images from the private
 * `id-verification` bucket after `id_retention_days` post-decision.
 */
async function runPurge(request: NextRequest) {
  return executeCronJob("mentor_id_retention_purge", request, async () => {
    const adminSb = createServiceRoleClient();

    const { data: retentionSetting } = await adminSb
      .from("settings")
      .select("value")
      .eq("key", "id_retention_days")
      .maybeSingle();

    const retentionDays = Math.max(1, Number(retentionSetting?.value ?? 30) || 30);
    const cutoffIso = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000).toISOString();

    const { data: expiredRecords, error } = await adminSb
      .from("application_id_verifications")
      .select("id, application_id, id_document_path, selfie_path")
      .is("images_deleted_at", null)
      .not("decided_at", "is", null)
      .lte("decided_at", cutoffIso)
      .limit(200);

    if (error) {
      throw new Error(error.message);
    }

    let purgedCount = 0;
    const nowIso = new Date().toISOString();

    for (const rec of expiredRecords || []) {
      const paths = [rec.id_document_path, rec.selfie_path].filter(
        (p): p is string => Boolean(p && p.trim())
      );

      if (paths.length > 0) {
        await adminSb.storage.from("id-verification").remove(paths);
      }

      await adminSb
        .from("application_id_verifications")
        .update({
          images_deleted_at: nowIso,
          id_document_path: null,
          selfie_path: null,
        })
        .eq("id", rec.id);

      await adminSb
        .from("mentor_applications")
        .update({ id_images_deleted_at: nowIso })
        .eq("id", rec.application_id);

      await adminSb.from("application_events").insert({
        application_id: rec.application_id,
        event_type: "id_images_purged",
        details: { retentionDays, verificationId: rec.id },
      });

      purgedCount++;
    }

    return { retentionDays, cutoffIso, purgedCount };
  });
}


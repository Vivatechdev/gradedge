import { NextRequest } from "next/server";
import { executeCronJob } from "@/lib/cron/logger";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export async function GET(request: NextRequest) {
  return runPrivacyRetention(request);
}

export async function POST(request: NextRequest) {
  return runPrivacyRetention(request);
}

/**
 * Idempotent privacy & retention cron job:
 * 1. Anonymises declined applications 12 months after decision.
 * 2. Deletes application-docs for applicants who requested deletion (unless legal_hold = true).
 */
async function runPrivacyRetention(request: NextRequest) {
  return executeCronJob("mentor_privacy_retention", request, async () => {
    const adminSb = createServiceRoleClient();
    const nowIso = new Date().toISOString();

    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);
    const cutoff12m = twelveMonthsAgo.toISOString();

    const { data: toAnonymise } = await adminSb
      .from("mentor_applications")
      .select("id")
      .eq("status", "declined")
      .is("anonymised_at", null)
      .lte("decided_at", cutoff12m)
      .limit(200);

    let anonymisedCount = 0;
    for (const row of toAnonymise || []) {
      await adminSb
        .from("mentor_applications")
        .update({
          primary_email: `anonymised-${row.id.slice(0, 8)}@redacted.invalid`,
          secondary_email: null,
          academic_email: null,
          full_name: "Anonymised Applicant",
          display_first_name: "Anonymised",
          phone: "",
          profile_bio: "",
          signature_name: "",
          anonymised_at: nowIso,
        })
        .eq("id", row.id);
      await adminSb.from("application_referees").delete().eq("application_id", row.id);
      anonymisedCount++;
    }

    const { data: toDeleteDocs } = await adminSb
      .from("mentor_applications")
      .select("id")
      .not("deletion_requested_at", "is", null)
      .eq("legal_hold", false)
      .limit(200);

    let deletedDocsCount = 0;
    for (const app of toDeleteDocs || []) {
      const { data: docs } = await adminSb
        .from("application_documents")
        .select("id, file_path")
        .eq("application_id", app.id);

      const paths = (docs || []).map((d: any) => d.file_path).filter(Boolean);
      if (paths.length > 0) {
        await adminSb.storage.from("application-docs").remove(paths);
        await adminSb.from("application_documents").delete().eq("application_id", app.id);
        deletedDocsCount += paths.length;
      }
    }

    return { anonymisedCount, deletedDocsCount };
  });
}


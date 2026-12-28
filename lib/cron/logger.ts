import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export interface CronRunContext {
  jobName: string;
  request: NextRequest;
}

export interface CronRunResult {
  success: boolean;
  jobName: string;
  durationMs: number;
  details: Record<string, any>;
  error?: string;
}

export function verifyCronAuth(request: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {

    return false;
  }

  const authHeader = request.headers.get("authorization");
  return authHeader === `Bearer ${cronSecret}`;
}

export async function executeCronJob(
  jobName: string,
  request: NextRequest,
  taskFn: () => Promise<Record<string, any>>
): Promise<NextResponse> {

  if (!verifyCronAuth(request)) {
    return NextResponse.json({ error: "Unauthorized cron invocation" }, { status: 401 });
  }

  const startTime = Date.now();
  let logId: string | null = null;
  const isDbAvailable = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  if (isDbAvailable) {
    try {
      const supabase = createServiceRoleClient();
      const { data } = await supabase
        .from("cron_runs")
        .insert({
          job_name: jobName,
          status: "running",
          started_at: new Date().toISOString(),
        })
        .select("id")
        .single();
      if (data) logId = data.id;
    } catch (e) {
      console.warn(`[Cron Run Initial Log Error (${jobName})]`, e);
    }
  }

  try {

    const details = await taskFn();
    const durationMs = Date.now() - startTime;

    if (isDbAvailable && logId) {
      try {
        const supabase = createServiceRoleClient();
        await supabase
          .from("cron_runs")
          .update({
            status: "success",
            completed_at: new Date().toISOString(),
            duration_ms: durationMs,
            details,
          })
          .eq("id", logId);
      } catch (logErr) {
        console.warn(`[Cron Log Update Error (${jobName})]`, logErr);
      }
    }

    console.log(`[CRON ${jobName}] Completed successfully in ${durationMs}ms`, details);

    return NextResponse.json({
      success: true,
      jobName,
      durationMs,
      details,
    });
  } catch (error: any) {
    const durationMs = Date.now() - startTime;
    const errorMessage = error?.message || String(error);

    if (isDbAvailable && logId) {
      try {
        const supabase = createServiceRoleClient();
        await supabase
          .from("cron_runs")
          .update({
            status: "failed",
            completed_at: new Date().toISOString(),
            duration_ms: durationMs,
            error_message: errorMessage,
          })
          .eq("id", logId);
      } catch (logErr) {
        console.warn(`[Cron Log Failure Update Error (${jobName})]`, logErr);
      }
    }

    console.error(`[CRON ${jobName} FAILED] Duration: ${durationMs}ms:`, errorMessage);

    return NextResponse.json(
      {
        success: false,
        jobName,
        durationMs,
        error: errorMessage,
      },
      { status: 500 }
    );
  }
}


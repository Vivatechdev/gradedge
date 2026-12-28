import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { requireAdminApi } from "@/lib/mentor-onboarding/admin-auth";

export async function GET(req: NextRequest) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status")?.trim() || "";
  const discipline = searchParams.get("discipline")?.trim() || "";
  const country = searchParams.get("country")?.trim() || "";
  const search = searchParams.get("search")?.trim() || "";
  const hasFlags = searchParams.get("flags") === "true";
  const minScore = Number(searchParams.get("minScore") || "0");
  const dateFrom = searchParams.get("dateFrom")?.trim() || "";
  const dateTo = searchParams.get("dateTo")?.trim() || "";
  const page = Math.max(1, Number(searchParams.get("page") || "1"));
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") || "25")));
  const format = searchParams.get("format") || "json";

  const adminSb = createServiceRoleClient();

  // Build fast indexed query
  let query = adminSb
    .from("mentor_applications")
    .select(
      "id, user_id, status, primary_email, full_name, display_first_name, country, highest_degree, field, institution, disciplines, scenario_score_avg, id_verified, submitted_at, created_at, updated_at, pre_approved_steps",
      { count: "exact" }
    )
    .order("created_at", { ascending: false });

  if (status) query = query.eq("status", status);
  if (country) query = query.ilike("country", `%${country}%`);
  if (discipline) query = query.contains("disciplines", [discipline]);
  if (minScore > 0) query = query.gte("scenario_score_avg", minScore);
  if (dateFrom) query = query.gte("created_at", dateFrom);
  if (dateTo) query = query.lte("created_at", `${dateTo}T23:59:59Z`);
  if (search) {
    query = query.or(
      `full_name.ilike.%${search}%,primary_email.ilike.%${search}%,institution.ilike.%${search}%,field.ilike.%${search}%`
    );
  }

  if (hasFlags) {
    const { data: flaggedRows } = await adminSb
      .from("application_flags")
      .select("application_id")
      .eq("resolved", false);
    const flaggedIds = Array.from(new Set((flaggedRows || []).map((f: any) => f.application_id)));
    if (flaggedIds.length === 0) {
      if (format === "csv") {
        return new NextResponse("id,full_name,primary_email,status,country,disciplines,scenario_score_avg,submitted_at\n", {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": 'attachment; filename="mentor-applications.csv"',
          },
        });
      }
      return NextResponse.json({ applications: [], total: 0, page, pageSize, statusCounts: {} });
    }
    query = query.in("id", flaggedIds);
  }

  if (format === "csv") {
    const { data: csvRows, error: csvErr } = await query.limit(5000);
    if (csvErr) return NextResponse.json({ error: csvErr.message }, { status: 500 });
    const header = "id,full_name,primary_email,status,country,highest_degree,field,institution,disciplines,scenario_score_avg,submitted_at,created_at";
    const escapeCsv = (val: any) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const lines = (csvRows || []).map((r: any) =>
      [
        r.id,
        r.full_name,
        r.primary_email,
        r.status,
        r.country,
        r.highest_degree,
        r.field,
        r.institution,
        Array.isArray(r.disciplines) ? r.disciplines.join("; ") : "",
        r.scenario_score_avg ?? "",
        r.submitted_at ?? "",
        r.created_at,
      ]
        .map(escapeCsv)
        .join(",")
    );
    return new NextResponse([header, ...lines].join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="mentor-applications.csv"',
      },
    });
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const { data: rows, count, error } = await query.range(from, to);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const appIds = (rows || []).map((r: any) => r.id);
  const { data: flagCounts } = appIds.length
    ? await adminSb
        .from("application_flags")
        .select("application_id")
        .in("application_id", appIds)
        .eq("resolved", false)
    : { data: [] };

  const flagMap: Record<string, number> = {};
  for (const f of flagCounts || []) {
    flagMap[f.application_id] = (flagMap[f.application_id] || 0) + 1;
  }

  // Lightweight status counts for board header
  const { data: allStatuses } = await adminSb
    .from("mentor_applications")
    .select("status")
    .limit(5000);
  const statusCounts: Record<string, number> = {};
  for (const r of allStatuses || []) {
    statusCounts[r.status] = (statusCounts[r.status] || 0) + 1;
  }

  return NextResponse.json({
    applications: (rows || []).map((r: any) => ({
      ...r,
      flag_count: flagMap[r.id] || 0,
    })),
    total: count || 0,
    page,
    pageSize,
    statusCounts,
  });
}


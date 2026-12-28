import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { requireAdminApi } from "@/lib/mentor-onboarding/admin-auth";

export async function GET(req: NextRequest) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status")?.trim() || "";
  const discipline = searchParams.get("discipline")?.trim() || "";
  const minCapacity = Number(searchParams.get("minCapacity") || "0");
  const search = searchParams.get("search")?.trim() || "";
  const page = Math.max(1, Number(searchParams.get("page") || "1"));
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") || "25")));

  const adminSb = createServiceRoleClient();

  let query = adminSb
    .from("mentors")
    .select(
      "profile_id, application_id, status, display_first_name, headline, short_bio, credentials, disciplines, software, study_levels, languages, services_offered, max_active_students, weekly_hours, mentor_share_percent, probation_ends_at, probation_notes, pause_reason, offboard_reason, created_at, profiles!mentors_profile_id_fkey(full_name, email)",
      { count: "exact" }
    )
    .order("created_at", { ascending: false });

  if (status) query = query.eq("status", status);
  if (discipline) query = query.contains("disciplines", [discipline]);
  if (minCapacity > 0) query = query.gte("max_active_students", minCapacity);
  if (search) {
    query = query.or(
      `display_first_name.ilike.%${search}%,headline.ilike.%${search}%,credentials.ilike.%${search}%`
    );
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const { data, count, error } = await query.range(from, to);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    mentors: data || [],
    total: count || 0,
    page,
    pageSize,
  });
}


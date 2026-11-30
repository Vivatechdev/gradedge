import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export async function GET() {
  try {
    await requireRole("admin");
    const supabase = createServiceRoleClient();

    const { data: profiles, error } = await supabase
      .from("profiles")
      .select(
        "id, full_name, email, institution, study_level, field_of_study, timezone, phone, marketing_opt_in, status, created_at, notification_preferences"
      )
      .eq("role", "student")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const { data: projects } = await supabase
      .from("projects")
      .select("id, student_id, status");

    const { data: bookings } = await supabase
      .from("bookings")
      .select("id, student_id, status");

    const projectCountMap = new Map<string, number>();
    (projects || []).forEach((p: any) => {
      if (p.student_id && p.status !== "completed" && p.status !== "cancelled") {
        projectCountMap.set(p.student_id, (projectCountMap.get(p.student_id) || 0) + 1);
      }
    });

    const sessionCountMap = new Map<string, number>();
    (bookings || []).forEach((b: any) => {
      if (b.student_id && b.status === "completed") {
        sessionCountMap.set(b.student_id, (sessionCountMap.get(b.student_id) || 0) + 1);
      }
    });

    const students = (profiles || []).map((p: any) => {
      const onboarding = (p.notification_preferences as any)?.onboarding || {};
      return {
        id: p.id,
        name: p.full_name || "Unnamed Researcher",
        email: p.email || "",
        institution: p.institution || "",
        level: p.study_level || "",
        fieldOfStudy: p.field_of_study || "",
        timezone: p.timezone || "UTC",
        phone: p.phone || "",
        marketingOptIn: Boolean(p.marketing_opt_in),
        enrolledAt: p.created_at
          ? new Date(p.created_at).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })
          : "",
        activeProjectsCount: projectCountMap.get(p.id) || 0,
        completedSessions: sessionCountMap.get(p.id) || 0,
        status: p.status || "active",
        onboarding: {
          country: onboarding.country || "",
          research_stage: onboarding.research_stage || "",
          primary_goal: onboarding.primary_goal || "",
          target_timeline: onboarding.target_timeline || "",
          referral_source: onboarding.referral_source || "",
        },
      };
    });

    return NextResponse.json({ students });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Unauthorized" }, { status: 401 });
  }
}

import { NextResponse } from "next/server";
import { requireRole, isSuperAdminProfile } from "@/lib/auth/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export async function GET() {
  try {
    const { profile } = await requireRole("admin");
    const supabase = createServiceRoleClient();

    const [
      { count: studentsCount },
      { count: phdCount },
      { count: mastersCount },
      { data: projects },
      { data: mentors },
      { count: bookingsCount },
    ] = await Promise.all([
      supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "student"),
      supabase
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .eq("role", "student")
        .ilike("study_level", "%phd%"),
      supabase
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .eq("role", "student")
        .ilike("study_level", "%master%"),
      supabase
        .from("projects")
        .select("id, title, status, created_at, student_id, mentor_id")
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("profiles")
        .select("id, full_name, field_of_study, status")
        .eq("role", "mentor"),
      supabase
        .from("bookings")
        .select("*", { count: "exact", head: true })
        .eq("status", "confirmed"),
    ]);

    const recentProjects = projects || [];
    const pendingScopingCount = recentProjects.filter(
      (p: any) => p.status === "in_scoping" || p.status === "pending" || !p.mentor_id
    ).length;

    const studentIds = Array.from(
      new Set(recentProjects.map((p: any) => p.student_id).filter(Boolean))
    );
    let studentMap = new Map<string, any>();
    if (studentIds.length > 0) {
      const { data: studentProfiles } = await supabase
        .from("profiles")
        .select("id, full_name, institution, study_level")
        .in("id", studentIds);
      (studentProfiles || []).forEach((sp: any) => studentMap.set(sp.id, sp));
    }

    const mentorList = mentors || [];
    const mentorMap = new Map<string, string>();
    mentorList.forEach((m: any) => mentorMap.set(m.id, m.full_name || "Assigned Mentor"));

    const briefs = recentProjects.map((p: any) => {
      const stu = studentMap.get(p.student_id);
      return {
        id: p.id,
        candidateName: stu?.full_name || "Registered Scholar",
        projectTitle: p.title || "Research Support Brief",
        institution: stu?.institution || "Not specified",
        level: stu?.study_level || "Postgraduate",
        assignedMentor: p.mentor_id ? mentorMap.get(p.mentor_id) || "Assigned" : "Unassigned",
        status: p.status === "active" ? "active" : p.status === "completed" ? "completed" : "in_scoping",
        receivedDate: p.created_at
          ? new Date(p.created_at).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })
          : "",
      };
    });

    const mentorPool = mentorList.map((m: any) => ({
      name: m.full_name || "Faculty Mentor",
      specialty: m.field_of_study || "Research Methodology",
      activeMentees: recentProjects.filter((p: any) => p.mentor_id === m.id && p.status === "active").length,
      capacity: 5,
      status: m.status === "active" ? "Available" : "Offline",
    }));

    return NextResponse.json({
      adminUser: {
        name: profile.full_name || "Platform Administrator",
        email: profile.email,
        isSuperAdmin: isSuperAdminProfile(profile),
      },
      metrics: {
        pendingScoping: pendingScopingCount,
        totalStudents: studentsCount || 0,
        phdStudents: phdCount || 0,
        mastersStudents: mastersCount || 0,
        activeBookings: bookingsCount || 0,
        mentorsCount: mentorPool.length,
      },
      briefs,
      mentorPool,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Unauthorized" }, { status: 401 });
  }
}


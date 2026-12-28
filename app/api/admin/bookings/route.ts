import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export async function GET() {
  try {
    await requireRole("admin");
    const supabase = createServiceRoleClient();

    const [bookingsRes, leadsRes, mentorsRes] = await Promise.all([
      supabase
        .from("bookings")
        .select(
          "id, student_id, guest_name, guest_email, guest_study_level, guest_topic, starts_at, ends_at, status, meeting_url, timezone, session_type, student:profiles!bookings_student_id_fkey(id, full_name, email, study_level), mentor:profiles!bookings_mentor_id_fkey(id, full_name)"
        )
        .order("starts_at", { ascending: false })
        .limit(100),
      supabase
        .from("leads")
        .select("id, full_name, email, type, message, status, created_at")
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("profiles")
        .select("id, full_name, field_of_study, status")
        .eq("role", "mentor"),
    ]);

    const bookingsRows = bookingsRes.data ?? [];
    const leadsRows = leadsRes.data ?? [];

    // Match leads to registered accounts by email so admin sees linked accounts
    const leadEmails = Array.from(
      new Set(leadsRows.map((l: any) => l.email?.toLowerCase()).filter(Boolean))
    );
    const linkedByEmail = new Map<string, { id: string; full_name: string; email: string }>();
    if (leadEmails.length > 0) {
      const { data: matchedProfiles } = await supabase
        .from("profiles")
        .select("id, full_name, email")
        .in("email", leadEmails);
      for (const p of matchedProfiles ?? []) {
        if (p.email) linkedByEmail.set(p.email.toLowerCase(), p);
      }
    }

    const bookings = bookingsRows.map((b: any) => {
      const student = Array.isArray(b.student) ? b.student[0] : b.student;
      const mentor = Array.isArray(b.mentor) ? b.mentor[0] : b.mentor;
      return {
        id: b.id,
        studentId: b.student_id || null,
        linkedAccount: student
          ? { id: student.id, fullName: student.full_name, email: student.email }
          : null,
        candidateName: student?.full_name || b.guest_name || "Guest Booking",
        candidateEmail: student?.email || b.guest_email || "",
        mentorName: mentor?.full_name || "Advisory Pool",
        serviceTitle: b.guest_topic || (b.session_type === "paid_session" ? "Paid Session" : "Free Consultation"),
        scheduledTime: b.starts_at
          ? new Date(b.starts_at).toLocaleString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })
          : "",
        timezone: b.timezone || "UTC",
        meetingUrl: b.meeting_url || "#",
        status: b.status || "confirmed",
      };
    });

    const leads = leadsRows.map((l: any) => {
      const acct = l.email ? linkedByEmail.get(l.email.toLowerCase()) || null : null;
      return {
        id: l.id,
        fullName: l.full_name || "Lead",
        email: l.email || "",
        type: l.type || "inquiry",
        message: l.message || "",
        status: l.status || "new",
        createdAt: l.created_at,
        linkedAccount: acct
          ? { id: acct.id, fullName: acct.full_name, email: acct.email }
          : null,
      };
    });

    const mentors = (mentorsRes.data ?? []).map((m: any) => ({
      id: m.id,
      name: m.full_name || "Faculty Mentor",
      discipline: m.field_of_study || "Academic Advisory",
      activeMentees: 0,
      capacity: 6,
      rating: 5.0,
      status: m.status === "active" ? "Available" : "On Leave",
    }));

    return NextResponse.json({ bookings, leads, mentors });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load bookings" }, { status: 500 });
  }
}


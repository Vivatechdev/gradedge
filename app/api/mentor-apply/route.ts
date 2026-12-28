import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { consumeRateLimit } from "@/lib/auth/server";
import { DraftApplicationSchema } from "@/lib/mentor-apply/validators";

async function ensureApplicantRole(supabase: any, userId: string) {
  await supabase
    .from("user_roles")
    .upsert({ user_id: userId, role: "applicant" }, { onConflict: "user_id,role" });
}

export async function GET() {
  try {
    const authClient = await createClient();
    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const supabase = createServiceRoleClient();

    // Fetch existing applications for this user (most recent first)
    const { data: apps } = await supabase
      .from("mentor_applications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5);

    const existing = apps?.[0] ?? null;

    if (!existing) {
      return NextResponse.json({
        application: null,
        qualifications: [],
        documents: [],
        answers: {},
        referees: [],
        userEmail: user.email || "",
      });
    }

    const [qualsRes, docsRes, ansRes, refsRes] = await Promise.all([
      supabase.from("application_qualifications").select("*").eq("application_id", existing.id),
      supabase.from("application_documents").select("*").eq("application_id", existing.id),
      supabase.from("application_answers").select("*").eq("application_id", existing.id),
      supabase.from("application_referees").select("*").eq("application_id", existing.id),
    ]);

    const answersMap: Record<string, string> = {};
    for (const row of ansRes.data ?? []) {
      answersMap[row.question_key] = row.answer_text || "";
    }

    return NextResponse.json({
      application: existing,
      qualifications: qualsRes.data ?? [],
      documents: docsRes.data ?? [],
      answers: answersMap,
      referees: refsRes.data ?? [],
      userEmail: user.email || "",
    });
  } catch (err: any) {
    console.error("[Mentor Apply GET Error]", err);
    return NextResponse.json({ error: "Failed to load application." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const authClient = await createClient();
    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anonymous";
    const rl = await consumeRateLimit("mentor_apply_save", `${ip}_${user.id}`, 60, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many save requests. Please wait a moment." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = DraftApplicationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const supabase = createServiceRoleClient();

    // Check existing applications for one-active-application & reapply_after enforcement
    const { data: existingApps } = await supabase
      .from("mentor_applications")
      .select("id, status, reapply_after")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    const activeNonDraft = (existingApps ?? []).find(
      (a: any) => !["draft", "declined", "withdrawn"].includes(a.status)
    );
    if (activeNonDraft) {
      return NextResponse.json(
        {
          error: "You already have an active mentor application in progress.",
          status: activeNonDraft.status,
        },
        { status: 409 }
      );
    }

    const declinedBlocked = (existingApps ?? []).find(
      (a: any) =>
        a.status === "declined" &&
        a.reapply_after &&
        new Date(a.reapply_after) > new Date()
    );
    if (declinedBlocked) {
      return NextResponse.json(
        {
          error: `You may reapply after ${new Date(declinedBlocked.reapply_after).toLocaleDateString()}.`,
        },
        { status: 403 }
      );
    }

    const existingDraft = (existingApps ?? []).find((a: any) => a.status === "draft");

    const updateFields: Record<string, any> = {};
    const scalarKeys = [
      "current_step",
      "primary_email",
      "secondary_email",
      "academic_email",
      "full_name",
      "display_first_name",
      "phone",
      "country",
      "timezone",
      "languages",
      "highest_degree",
      "field",
      "institution",
      "institution_country",
      "degree_year",
      "current_role",
      "employer",
      "profile_links",
      "disciplines",
      "sub_fields",
      "methods",
      "software",
      "study_levels",
      "services_offered",
      "supervision_years",
      "students_mentored_range",
      "publications_range",
      "publication_links",
      "editing_coaching_experience",
      "weekly_hours",
      "max_students",
      "preferred_times",
      "start_date",
      "feedback_turnaround_commitment",
      "conflict_institutions",
      "declaration_truthful",
      "declaration_id_consent",
      "declaration_code_of_conduct",
      "signature_name",
    ] as const;

    for (const k of scalarKeys) {
      if ((d as any)[k] !== undefined) {
        updateFields[k] = (d as any)[k];
      }
    }

    let appId: string;
    if (existingDraft) {
      appId = existingDraft.id;
      if (Object.keys(updateFields).length > 0) {
        const { error: updErr } = await supabase
          .from("mentor_applications")
          .update(updateFields)
          .eq("id", appId)
          .eq("user_id", user.id);
        if (updErr) {
          return NextResponse.json({ error: updErr.message }, { status: 500 });
        }
      }
    } else {
      const { data: created, error: insErr } = await supabase
        .from("mentor_applications")
        .insert({
          user_id: user.id,
          status: "draft",
          primary_email: d.primary_email || user.email || "",
          ...updateFields,
        })
        .select("id")
        .single();
      if (insErr || !created) {
        return NextResponse.json({ error: insErr?.message || "Failed to start draft." }, { status: 500 });
      }
      appId = created.id;

      await ensureApplicantRole(supabase, user.id);
      await supabase.from("application_events").insert({
        application_id: appId,
        actor_id: user.id,
        event_type: "application_started",
        details: {},
      });
    }

    // Sync extra qualifications if provided
    if (d.qualifications !== undefined) {
      await supabase.from("application_qualifications").delete().eq("application_id", appId);
      if (d.qualifications.length > 0) {
        await supabase.from("application_qualifications").insert(
          d.qualifications.map((q) => ({
            application_id: appId,
            degree: q.degree,
            field: q.field,
            institution: q.institution,
            institution_country: q.institution_country || "",
            degree_year: q.degree_year ?? null,
          }))
        );
      }
    }

    // Sync scenario answers if provided
    if (d.answers !== undefined) {
      for (const [question_key, answer_text] of Object.entries(d.answers)) {
        await supabase.from("application_answers").upsert(
          {
            application_id: appId,
            question_key,
            answer_text,
          },
          { onConflict: "application_id,question_key" }
        );
      }
    }

    // Sync referees if provided (stored ONLY for internal records; NEVER emailed)
    if (d.referees !== undefined) {
      await supabase.from("application_referees").delete().eq("application_id", appId);
      if (d.referees.length > 0) {
        await supabase.from("application_referees").insert(
          d.referees.map((r) => ({
            application_id: appId,
            name: r.name,
            role: r.role,
            institution: r.institution,
            relationship: r.relationship,
            contact: r.contact || null,
          }))
        );
      }
    }

    return NextResponse.json({ success: true, applicationId: appId });
  } catch (err: any) {
    console.error("[Mentor Apply PATCH Error]", err);
    return NextResponse.json({ error: "Failed to save progress." }, { status: 500 });
  }
}


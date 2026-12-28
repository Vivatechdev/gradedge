import { createServiceRoleClient } from "@/lib/supabase/service-role";

export interface PrivateMentorDirectoryRecord {
  profile_id: string;
  application_id: string | null;
  status: "probation" | "active" | "paused" | "offboarded";
  display_first_name: string;
  headline: string;
  short_bio: string;
  disciplines: string[];
  software: string[];
  study_levels: string[];
  languages: string[];
  services_offered: string[];
  max_active_students: number;
  weekly_hours: number;
  mentor_share_percent: number;
  probation_ends_at: string | null;
  probation_notes: string;
  photo_url: string | null;
  created_at: string;
}

/**
 * Feeds the private mentor directory to internal mentor assignment logic.
 * Never exposed on public routes.
 */
export async function getAvailableMentorsForAssignment(discipline?: string) {
  const adminSb = createServiceRoleClient();
  let query = adminSb
    .from("mentors")
    .select(
      "profile_id, application_id, status, display_first_name, headline, short_bio, disciplines, software, study_levels, languages, services_offered, max_active_students, weekly_hours, mentor_share_percent, probation_ends_at, photo_url"
    )
    .in("status", ["probation", "active"])
    .order("sort_order", { ascending: true })
    .limit(200);

  if (discipline) {
    query = query.contains("disciplines", [discipline]);
  }

  const { data } = await query;
  return data || [];
}


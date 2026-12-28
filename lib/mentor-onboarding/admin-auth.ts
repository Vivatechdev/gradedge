import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export async function requireAdminApi(): Promise<
  { user: { id: string; email?: string }; errorResponse: null } | { user: null; errorResponse: NextResponse }
> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const adminSb = createServiceRoleClient();
  const [{ data: profile }, { data: adminRole }] = await Promise.all([
    adminSb.from("profiles").select("role").eq("id", user.id).maybeSingle(),
    adminSb
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle(),
  ]);

  if (profile?.role !== "admin" && !adminRole) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: "Forbidden: Admin access required" }, { status: 403 }),
    };
  }

  return { user: { id: user.id, email: user.email }, errorResponse: null };
}


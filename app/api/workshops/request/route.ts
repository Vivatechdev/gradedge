import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, recordFailedAttempt } from "@/lib/auth/server";
import { workshopRequestSchema } from "@/lib/validators";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anonymous";
    const rl = await checkRateLimit("workshop_request", ip, 5, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Please wait ${rl.retryAfterSeconds} seconds.` },
        { status: 429 }
      );
    }
    await recordFailedAttempt("workshop_request", ip, 5, 10 * 60 * 1000);

    const body = await request.json();
    const parsed = workshopRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json({ success: true, mocked: true });
    }

    const supabase = createServiceRoleClient();
    const { error } = await supabase.from("workshop_requests").insert(parsed.data);

    if (error) {
      return NextResponse.json({ error: "Failed to submit request" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}


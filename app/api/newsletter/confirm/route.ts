import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, recordFailedAttempt } from "@/lib/auth/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anonymous";
  const rl = await checkRateLimit("newsletter_confirm", ip, 20, 600000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Please wait ${rl.retryAfterSeconds} seconds.` },
      { status: 429 }
    );
  }
  await recordFailedAttempt("newsletter_confirm", ip, 20, 600000);

  const token = request.nextUrl.searchParams.get("token");
  if (!token || !/^[a-zA-Z0-9_-]{8,128}$/.test(token)) {
    return NextResponse.json({ error: "Invalid or missing token" }, { status: 400 });
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ success: true, mocked: true });
  }

  try {
    const supabase = createServiceRoleClient();
    await supabase
      .from("newsletter_subscribers")
      .update({
        status: "confirmed",
        confirmed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .or(`confirm_token.eq.${token},id.eq.${token}`);

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to confirm" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { ConsultationBookingSchema } from "@/lib/validators";
import {
  getBookingSettings,
  getNextAvailableSlots,
  formatSlotForTimezone,
} from "@/lib/booking/availability";
import { generateICSString } from "@/lib/booking/calendar-ics";
import {
  sendBookingConfirmationEmail,
  sendBookingAdminNotificationEmail,
} from "@/lib/email";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { consumeRateLimit } from "@/lib/auth/server";
import { isVerifiedUser } from "@/lib/auth/redirects";

export async function POST(request: NextRequest) {
  try {
    // 1. Server-side authentication & verified email enforcement
    const authClient = await createClient();
    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required. Please sign in or create an account to book a free call." },
        { status: 401 }
      );
    }

    if (!isVerifiedUser(user)) {
      return NextResponse.json(
        { error: "Please verify your email address before booking a free consultation." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = ConsultationBookingSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { starts_at, timezone, full_name, study_level, topic_help, deadline, message } =
      parsed.data;

    const accountEmail = (user.email || parsed.data.email).trim().toLowerCase();

    // 2. Rate limiting (max 5 booking attempts per 15 minutes per IP/user)
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anonymous";
    const rl = await consumeRateLimit(
      "booking_consultation",
      `${ip}_${user.id}`,
      5,
      15 * 60 * 1000
    );
    if (!rl.allowed) {
      const minutes = Math.ceil((rl.retryAfterSeconds || 900) / 60);
      return NextResponse.json(
        { error: `Too many booking requests. Please wait ${minutes} minute(s) before trying again.` },
        { status: 429 }
      );
    }

    const settings = await getBookingSettings();
    const startTime = new Date(starts_at);
    const endTime = new Date(startTime.getTime() + settings.sessionDurationMinutes * 60 * 1000);
    const now = new Date();

    const minNoticeTime = new Date(now.getTime() + settings.minNoticeHours * 60 * 60 * 1000);
    const maxAdvanceTime = new Date(now.getTime() + settings.maxAdvanceDays * 24 * 60 * 60 * 1000);

    if (startTime < minNoticeTime) {
      return NextResponse.json(
        {
          error: `Consultations require at least ${settings.minNoticeHours} hours advance notice. Please select a later time.`,
        },
        { status: 400 }
      );
    }

    if (startTime > maxAdvanceTime) {
      return NextResponse.json(
        {
          error: `Bookings can only be scheduled up to ${settings.maxAdvanceDays} days in advance.`,
        },
        { status: 400 }
      );
    }

    const cancellationToken = crypto.randomBytes(20).toString("hex");
    const meetingUrl = settings.defaultMeetingUrl;
    let bookingId = crypto.randomUUID();

    const supabase = createServiceRoleClient();

    // 3. Free call limits: max 1 upcoming, max 2 total (unless admin raised max_free_calls)
    const { data: profileRow } = await supabase
      .from("profiles")
      .select("max_free_calls")
      .eq("id", user.id)
      .maybeSingle();

    const maxFreeCalls =
      typeof profileRow?.max_free_calls === "number" ? profileRow.max_free_calls : 2;

    const { data: existingFreeBookings } = await supabase
      .from("bookings")
      .select("id, status, starts_at")
      .eq("student_id", user.id)
      .eq("session_type", "consultation")
      .neq("status", "cancelled");

    const activeConsultations = existingFreeBookings ?? [];
    const hasUpcoming = activeConsultations.some(
      (b: any) => b.status === "confirmed" && new Date(b.starts_at) > now
    );

    if (hasUpcoming) {
      return NextResponse.json(
        {
          error:
            "You already have an upcoming free call scheduled. You can reschedule it or book a paid session instead.",
          code: "UPCOMING_LIMIT_REACHED",
        },
        { status: 409 }
      );
    }

    if (activeConsultations.length >= maxFreeCalls) {
      return NextResponse.json(
        {
          error:
            "You have used your free consultation allowance. Book a paid session or send a support request for further assistance.",
          code: "TOTAL_LIMIT_REACHED",
        },
        { status: 409 }
      );
    }

    // 4. Check for conflicting confirmed/pending bookings
    const { data: conflictCheck } = await supabase
      .from("bookings")
      .select("id")
      .in("status", ["confirmed", "pending_payment"])
      .lt("starts_at", endTime.toISOString())
      .gt("ends_at", startTime.toISOString());

    if (conflictCheck && conflictCheck.length > 0) {
      const nextSlots = await getNextAvailableSlots(starts_at, 3, timezone);
      return NextResponse.json(
        {
          error: "Someone just took that time. Here are the next ones.",
          nextSlots,
        },
        { status: 409 }
      );
    }

    const formattedNotes = [
      deadline ? `Deadline: ${deadline}` : null,
      message ? message.trim() : null,
    ]
      .filter(Boolean)
      .join("\n\n");

    // 5. Insert booking linked to student_id
    const { data: inserted, error: insertError } = await supabase
      .from("bookings")
      .insert({
        id: bookingId,
        student_id: user.id,
        guest_name: full_name,
        guest_email: accountEmail,
        guest_study_level: study_level,
        guest_topic: topic_help,
        notes: formattedNotes || null,
        starts_at: startTime.toISOString(),
        ends_at: endTime.toISOString(),
        status: "confirmed",
        session_type: "consultation",
        cancellation_token: cancellationToken,
        meeting_url: meetingUrl,
        timezone,
      })
      .select()
      .single();

    if (insertError) {
      if (insertError.code === "23P01" || insertError.message.includes("overlapping")) {
        const nextSlots = await getNextAvailableSlots(starts_at, 3, timezone);
        return NextResponse.json(
          {
            error: "Someone just took that time. Here are the next ones.",
            nextSlots,
          },
          { status: 409 }
        );
      }

      console.error("[Booking Insert Error]", insertError);
      return NextResponse.json(
        { error: "Failed to confirm booking. Please try again." },
        { status: 500 }
      );
    }

    if (inserted) {
      bookingId = inserted.id;
    }

    // 6. Send confirmation email + .ics to the account email
    const slotInfo = formatSlotForTimezone(startTime, endTime, timezone);
    const dateStr = `${slotInfo.localDate} at ${slotInfo.localTime}`;
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://getgradedge.com";
    const manageUrl = `${siteUrl}/booking/manage/${cancellationToken}`;

    const icsContent = generateICSString({
      uid: bookingId,
      summary: "GradEdge 20-Minute Advisory Consultation",
      description: `Confidential advisory consultation regarding ${topic_help}.\n\nMeeting link: ${meetingUrl}\nManage or reschedule: ${manageUrl}`,
      location: meetingUrl,
      startsAt: startTime,
      endsAt: endTime,
      attendeeName: full_name,
      attendeeEmail: accountEmail,
    });

    await Promise.allSettled([
      sendBookingConfirmationEmail({
        to: accountEmail,
        name: full_name,
        dateStr,
        timezone: slotInfo.timezoneShort,
        meetingUrl,
        manageUrl,
        icsContent,
      }),
      sendBookingAdminNotificationEmail({
        guestName: full_name,
        guestEmail: accountEmail,
        studyLevel: study_level,
        topicHelp: topic_help,
        message: formattedNotes || undefined,
        dateStr,
        timezone: slotInfo.timezoneShort,
        meetingUrl,
      }),
    ]);

    return NextResponse.json({
      success: true,
      bookingId,
      cancellationToken,
      startsAt: startTime.toISOString(),
      endsAt: endTime.toISOString(),
      localDate: slotInfo.localDate,
      localTimeDisplay: slotInfo.localTimeDisplay,
      meetingUrl,
      manageUrl,
    });
  } catch (error) {
    console.error("[Consultation Booking API Error]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

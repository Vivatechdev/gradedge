import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { buildMetadata } from "@/lib/metadata";
import { PageBreadcrumb, PageHero } from "@/components/marketing/page-components";
import { AdvisoryBookingChamber } from "@/components/marketing/advisory-booking-chamber";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { isProfileComplete } from "@/lib/auth/server";
import { isVerifiedUser } from "@/lib/auth/redirects";
import { ShieldCheck, CalendarCheck, Award } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildMetadata({
  title: "Book a Free 20-Minute Advisory Consultation — GradEdge",
  description:
    "Schedule a confidential 20-minute call with an academic advisor. Create a free account first, then pick a time.",
  path: "/book",
});

export default async function BookConsultationPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/register?next=/book&reason=book");
  }

  if (!isVerifiedUser(user)) {
    const emailParam = user.email ? `email=${encodeURIComponent(user.email)}&` : "";
    redirect(`/verify-email?${emailParam}next=/book`);
  }

  const adminSupabase = createServiceRoleClient();
  const { data: profile } = await adminSupabase
    .from("profiles")
    .select("role, full_name, email, study_level, field_of_study, institution, timezone, terms_accepted_at, profile_completed_at")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role === "student" && !isProfileComplete(profile)) {
    redirect("/complete-profile?returnTo=/book");
  }

  // Check free consultation limits (supports optional max_free_calls override column if migrated)
  const now = new Date();
  let maxFreeCalls = 2;
  const { data: limitRow } = await adminSupabase
    .from("profiles")
    .select("max_free_calls")
    .eq("id", user.id)
    .maybeSingle();
  if (typeof (limitRow as any)?.max_free_calls === "number") {
    maxFreeCalls = (limitRow as any).max_free_calls;
  }
  const { data: existingFreeBookings } = await adminSupabase
    .from("bookings")
    .select("id, status, starts_at")
    .eq("student_id", user.id)
    .eq("session_type", "consultation")
    .neq("status", "cancelled");

  const activeConsultations = existingFreeBookings ?? [];
  const hasUpcoming = activeConsultations.some(
    (b: any) => b.status === "confirmed" && new Date(b.starts_at) > now
  );

  let limitReached: { reason: "upcoming" | "total"; message: string } | null = null;
  if (hasUpcoming) {
    limitReached = {
      reason: "upcoming",
      message:
        "You already have an upcoming free call scheduled. You can manage it in your sessions or book a paid session instead.",
    };
  } else if (activeConsultations.length >= maxFreeCalls) {
    limitReached = {
      reason: "total",
      message:
        "You have reached your free consultation limit. Book a paid session or send a support request for further assistance.",
    };
  }

  const validStudyLevels = ["undergraduate", "masters", "phd", "researcher", "other"];
  const rawLevel = (profile?.study_level || "").toLowerCase();
  const studyLevel = validStudyLevels.includes(rawLevel) ? rawLevel : "masters";

  const expectations = [
    {
      title: "We discuss your current milestone",
      desc: "We evaluate your academic level, department expectations, topic scope, and where your committee or drafts feel blocked.",
      icon: CalendarCheck,
    },
    {
      title: "We recommend exact scope",
      desc: "Whether you need a single statistical audit, chapter developmental review, or ongoing membership, we explain what fits.",
      icon: Award,
    },
    {
      title: "Zero obligation to proceed",
      desc: "The consultation is designed to verify compatibility and confirm we have an appropriate specialist in your field.",
      icon: ShieldCheck,
    },
  ];

  return (
    <>
      <PageBreadcrumb items={[{ label: "Home", href: "/" }, { label: "Book a Call" }]} />

      <PageHero
        sectionLabel="Initial Advisory"
        headline="Book a free 20-minute consultation."
        standfirst="Create a free account first, then pick a time. We will evaluate your methodology and tell you honestly whether we can help."
      />

      <div className="site-container py-12 md:py-16 max-w-4xl space-y-12">
        {/* Interactive Advisory Booking Chamber */}
        <section>
          <AdvisoryBookingChamber
            initialProfile={{
              fullName: profile?.full_name || user.user_metadata?.full_name || "",
              email: profile?.email || user.email || "",
              studyLevel,
              timezone: profile?.timezone || "UTC",
            }}
            limitReached={limitReached}
          />
        </section>

        {/* What to expect */}
        <section className="space-y-4 pt-4 border-t border-tone-rule">
          <div className="space-y-1">
            <span className="type-micro text-tone-muted">Advisory Protocol</span>
            <h2 className="font-serif text-2xl text-tone-heading font-medium">What to expect on your call</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {expectations.map((e, idx) => {
              const IconComp = e.icon;
              return (
                <div key={idx} className="p-5 bg-white border border-tone-rule rounded-[2px] space-y-2 shadow-xs">
                  <div className="w-8 h-8 rounded-[2px] bg-cream border border-tone-rule flex items-center justify-center text-gold">
                    <IconComp className="w-4 h-4 text-gold" />
                  </div>
                  <h3 className="font-serif text-base font-semibold text-tone-heading">{e.title}</h3>
                  <p className="text-xs text-tone-muted leading-relaxed">{e.desc}</p>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </>
  );
}

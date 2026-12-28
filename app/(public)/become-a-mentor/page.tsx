import { Fragment } from "react";
import type { Metadata } from "next";
import { buildMetadata } from "@/lib/metadata";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { PageBreadcrumb } from "@/components/marketing/page-components";
import { Button } from "@/components/ui/button";
import { Checklist } from "@/components/ui/checklist";

export const revalidate = 300;

export const metadata: Metadata = buildMetadata({
  title: "Become a Mentor — GradEdge Academic Solutions",
  description:
    "Join GradEdge as an academic mentor. Guide postgraduate researchers through methodology, data analysis, and thesis structure while keeping 70% of every session fee.",
  path: "/become-a-mentor",
});

export default async function BecomeAMentorPage() {
  let mentorSharePercent = 70;
  try {
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const sb = createServiceRoleClient();
      const { data } = await sb
        .from("settings")
        .select("value")
        .eq("key", "mentor_share_percent")
        .maybeSingle();
      if (data?.value !== undefined && data?.value !== null) {
        const num = Number(data.value);
        if (Number.isFinite(num) && num > 0 && num <= 100) {
          mentorSharePercent = num;
        }
      }
    }
  } catch {
    // Keep default 70
  }

  const stages = [
    "Application",
    "Review",
    "ID check",
    "Agreement",
    "Training",
    "Onboarding",
  ];

  const lookingFor = [
    "Doctoral or research-track Master's degree holders with active scholarly experience.",
    "Strong command of research design, literature synthesis, or quantitative and qualitative analysis.",
    "Clear, patient written communication that teaches students how to improve their own drafts.",
    "Commitment to academic integrity: guiding and critiquing work without writing chapters for students.",
    "Reliable turnaround times and honest communication around availability.",
  ];

  const haveReady = [
    "Your highest degree certificate or official academic transcript (PDF, JPG, or PNG).",
    "An up-to-date academic CV.",
    "Links to at least one scholarly profile, such as ORCID, Google Scholar, or LinkedIn.",
    "A government-issued ID (only requested later if your application is shortlisted).",
  ];

  const faqs = [
    {
      q: "Do I write thesis chapters or run analyses on behalf of students?",
      a: "No. GradEdge mentors provide structured feedback, methodological coaching, and line-level review. Authorship and execution always remain with the student.",
    },
    {
      q: "How does mentor pay work?",
      a: `You keep ${mentorSharePercent}% of every session fee. Payouts are tracked in your mentor dashboard and settled on completed sessions.`,
    },
    {
      q: "Can I mentor alongside my university or research role?",
      a: "Yes. You choose your weekly hours, maximum student load, and preferred days and times. We also collect your conflict-of-interest institutions so you are never matched with your own students.",
    },
    {
      q: "Will you contact my referees?",
      a: "No. We keep referee details strictly for our internal records and never send emails to them.",
    },
  ];

  return (
    <>
      <PageBreadcrumb items={[{ label: "Home", href: "/" }, { label: "Become a Mentor" }]} />

      {/* Solid navy header with no photo */}
      <section data-tone="navy" className="tone-navy bg-navy text-white border-b border-tone-rule">
        <div className="site-container max-w-4xl py-14 md:py-20 space-y-5">
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-gold block">
            Academic Mentorship
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-medium leading-tight tracking-tight text-white">
            Guide postgraduate scholars with rigour, clarity, and integrity.
          </h1>
          <p className="text-sm sm:text-base text-white/80 max-w-2xl leading-relaxed">
            Work directly with Master&apos;s and PhD researchers on research design, data analysis, and manuscript quality on a schedule you control.
          </p>
          <div className="pt-2">
            <Button href="/mentor-apply" variant="accent" size="lg">
              Start your application
            </Button>
          </div>
        </div>
      </section>

      <div className="site-container max-w-4xl py-12 md:py-16 space-y-14">
        {/* What the role is */}
        <section className="space-y-3">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-tone-heading">
            What the role is
          </h2>
          <p className="text-sm sm:text-base text-tone-body leading-relaxed">
            GradEdge mentors advise postgraduate students one-on-one. You review draft chapters, audit statistical or qualitative workflows, and help scholars sharpen their arguments ahead of supervision meetings and oral defenses. Every engagement is built around developmental feedback, never ghostwriting.
          </p>
        </section>

        {/* How it works: stages as a simple connected line, titles only */}
        <section className="space-y-5 pt-8 border-t border-tone-rule">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-tone-heading">
            How it works
          </h2>
          <div className="overflow-x-auto pb-2">
            <div className="flex items-center justify-between min-w-[540px] gap-2">
              {stages.map((stage, idx) => (
                <Fragment key={stage}>
                  <div className="flex flex-col items-center text-center shrink-0">
                    <span className="w-2.5 h-2.5 bg-gold inline-block mb-2" aria-hidden="true" />
                    <span className="text-xs font-medium text-tone-heading">{stage}</span>
                  </div>
                  {idx < stages.length - 1 && (
                    <div className="flex-1 h-px bg-tone-rule -mt-5" aria-hidden="true" />
                  )}
                </Fragment>
              ))}
            </div>
          </div>
        </section>

        {/* Pay */}
        <section className="p-6 sm:p-8 bg-paper border border-tone-rule rounded-[2px] space-y-2">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-gold block">
            Compensation
          </span>
          <h2 className="font-serif text-2xl font-medium text-tone-heading">
            You keep {mentorSharePercent}% of every session fee
          </h2>
          <p className="text-sm text-tone-muted leading-relaxed max-w-2xl">
            Set the weekly capacity that fits your academic calendar. Completed mentoring sessions and reviews are credited transparently in your mentor portal.
          </p>
        </section>

        {/* Who we look for & What to have ready */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 pt-4 border-t border-tone-rule">
          <section className="space-y-4">
            <h2 className="font-serif text-2xl font-medium text-tone-heading">
              Who we look for
            </h2>
            <Checklist
              items={lookingFor}
              className="space-y-3"
              itemClassName="text-sm text-tone-body leading-relaxed"
            />
          </section>

          <section className="space-y-4">
            <h2 className="font-serif text-2xl font-medium text-tone-heading">
              What to have ready
            </h2>
            <Checklist
              items={haveReady}
              className="space-y-3"
              itemClassName="text-sm text-tone-body leading-relaxed"
            />
          </section>
        </div>

        {/* Short FAQ */}
        <section className="space-y-5 pt-8 border-t border-tone-rule">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-tone-heading">
            Common questions
          </h2>
          <div className="divide-y divide-tone-rule border-y border-tone-rule">
            {faqs.map((item) => (
              <div key={item.q} className="py-5 space-y-1.5">
                <h3 className="font-serif text-base font-semibold text-tone-heading">
                  {item.q}
                </h3>
                <p className="text-sm text-tone-muted leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-tone-rule p-6 sm:p-8 rounded-[2px]">
          <div className="space-y-1">
            <h2 className="font-serif text-xl font-medium text-tone-heading">
              Ready to apply?
            </h2>
            <p className="text-sm text-tone-muted">
              Your progress saves automatically as you complete each step.
            </p>
          </div>
          <Button href="/mentor-apply" variant="accent" size="lg">
            Start your application
          </Button>
        </section>
      </div>
    </>
  );
}

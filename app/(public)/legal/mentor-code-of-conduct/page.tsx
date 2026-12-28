import type { Metadata } from "next";
import { buildMetadata } from "@/lib/metadata";
import { PageBreadcrumb } from "@/components/marketing/page-components";
import { Checklist } from "@/components/ui/checklist";

export const metadata: Metadata = buildMetadata({
  title: "Mentor Code of Conduct — GradEdge Academic Solutions",
  description:
    "Standards of academic integrity, confidentiality, response times, and conflict-of-interest disclosure for GradEdge mentors.",
  path: "/legal/mentor-code-of-conduct",
});

export default function MentorCodeOfConductPage() {
  const principles = [
    {
      title: "Feedback, not authorship",
      body: "Mentors provide developmental critique, structural guidance, methodological coaching, and line-level commentary. You must never write, rewrite, or generate thesis chapters, datasets, or assignments on behalf of a student.",
    },
    {
      title: "Respect student ownership of the work",
      body: "All research ideas, manuscripts, datasets, and code shared by a student remain the sole intellectual property of that student. Mentors make no claim of co-authorship or ownership over student work.",
    },
    {
      title: "Confidentiality",
      body: "Treat all drafts, research data, institutional details, and session discussions as strictly confidential. Never share, publish, or reuse student materials outside the GradEdge workspace.",
    },
    {
      title: "Honest communication",
      body: "Communicate clearly and candidly about methodological weaknesses, realistic timelines, and what is within your expertise. Never promise specific grades, committee outcomes, or journal acceptance.",
    },
    {
      title: "Response times",
      body: "Honour agreed review turnarounds and scheduled session times. If an unavoidable delay occurs, notify the student and GradEdge operations promptly so expectations stay clear.",
    },
    {
      title: "No taking students off the platform",
      body: "All mentoring sessions, file exchanges, and payments for GradEdge students must remain on the GradEdge platform. Soliciting or accepting direct off-platform arrangements is prohibited.",
    },
    {
      title: "Conflict-of-interest disclosure",
      body: "Disclose all institutions where you currently teach, examine, or supervise so GradEdge never matches you with your own students or candidates under your formal evaluation.",
    },
  ];

  return (
    <>
      <PageBreadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Legal", href: "/legal/terms" },
          { label: "Mentor Code of Conduct" },
        ]}
      />

      <div className="site-container max-w-3xl py-12 md:py-16 space-y-8">
        <div
          role="status"
          className="p-4 bg-cream border border-gold/50 rounded-[2px] text-xs font-sans text-tone-heading"
        >
          <strong>Draft:</strong> to be reviewed by a qualified legal professional before launch
        </div>

        <header className="space-y-3 border-b border-tone-rule pb-6">
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-gold block">
            Governance &amp; Standards
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-tone-heading">
            GradEdge Mentor Code of Conduct
          </h1>
          <p className="text-sm text-tone-muted leading-relaxed">
            Every mentor on GradEdge agrees to uphold these core standards across all advisory sessions and written reviews.
          </p>
        </header>

        <div className="space-y-6">
          {principles.map((p) => (
            <section key={p.title} className="space-y-1.5">
              <h2 className="font-serif text-lg font-semibold text-tone-heading">
                {p.title}
              </h2>
              <p className="text-sm text-tone-body leading-relaxed">{p.body}</p>
            </section>
          ))}
        </div>

        <div className="p-5 bg-paper border border-tone-rule rounded-[2px] space-y-3">
          <h3 className="font-serif text-base font-semibold text-tone-heading">
            Summary commitments
          </h3>
          <Checklist
            items={[
              "Provide feedback and coaching, never proxy writing.",
              "Keep all student manuscripts and data confidential.",
              "Maintain agreed turnaround times and honest scope.",
              "Keep all GradEdge engagements on the platform.",
              "Declare teaching and supervision conflicts upfront.",
            ]}
            className="space-y-2 text-xs text-tone-body"
          />
        </div>
      </div>
    </>
  );
}


import type { Metadata } from "next";
import { buildMetadata } from "@/lib/metadata";
import { createClient } from "@/lib/supabase/server";
import {
  PPP_MEMBERSHIP_PLANS,
  COMPLEXITY_ADJUSTMENT_NOTE,
} from "@/lib/currency/ppp-pricing";
import { getServerDisplayCurrency } from "@/lib/currency/server-currency";
import {
  PageHero,
  PageBreadcrumb,
  MentorTeamBlock,
  CtaStrip,
} from "@/components/marketing/page-components";
import { SectionLabel } from "@/components/ui/editorial";
import { AccordionItem, Accordion } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";

export const revalidate = 3600;

export const metadata: Metadata = buildMetadata({
  title: "Membership Plans — Ongoing Research Mentoring",
  description:
    "GradEdge membership gives you regular access to a dedicated mentor, written feedback on your drafts and priority support. Monthly and annual plans. Cancel any time.",
  path: "/membership",
});

interface Plan {
  id: string;
  slug: string;
  name: string;
  description: string;
  price_ngn: number;
  price_usd: number;
  features: string[];
}

export default async function MembershipPage() {
  const displayCurrency = await getServerDisplayCurrency();
  let dbPlans: any[] = [];

  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("membership_plans")
        .select("*")
        .eq("is_active", true);
      dbPlans = data ?? [];
    } catch {
      dbPlans = [];
    }
  }

  const plans: Plan[] = PPP_MEMBERSHIP_PLANS.map((canonical) => {
    const dbMatch = dbPlans.find((d) => d.slug === canonical.slug);
    return {
      id: dbMatch?.id || canonical.id,
      slug: canonical.slug,
      name: dbMatch?.name || canonical.name,
      description: dbMatch?.description || canonical.description,
      price_ngn: canonical.price_ngn,
      price_usd: canonical.price_usd,
      features: Array.isArray(dbMatch?.perks) && dbMatch.perks.length > 0 ? dbMatch.perks : canonical.features,
    };
  });

  const membershipFaqs = [
    {
      q: "Can I cancel my membership at any time?",
      a: "Yes. You may cancel your renewal with a single click inside your student dashboard. You retain active mentor support and feedback privileges until the conclusion of your current billing period.",
    },
    {
      q: "What is the difference between monthly and annual billing?",
      a: "Annual plans include a discount equivalent to approximately two months free. Monthly billing offers maximum flexibility if your submission date is within 2 to 4 months.",
    },
    {
      q: "Can I upgrade or downgrade my tier?",
      a: "Yes. If your writing pacing increases or you finish a demanding chapter, you can adjust your tier anytime. Upgrades take effect immediately with pro-rated billing.",
    },
    {
      q: "What happens to my assigned mentor if I pause or cancel?",
      a: "If you cancel, your dedicated mentor is released to the mentoring pool. Upon resubscribing, we attempt to reassign the same advisor if their schedule permits, or match an equivalent specialist in your discipline.",
    },
  ];

  return (
    <>
      <PageBreadcrumb items={[{ label: "Home", href: "/" }, { label: "Membership" }]} />

      <PageHero
        sectionNumber={1}
        sectionLabel="Continuous Mentorship"
        headline="Ongoing mentoring without booking one session at a time."
        standfirst="Our membership plans give you regular access to feedback, coaching and support. Structured monthly written cycles and direct consultations. Cancel anytime."
        cta={{ label: "Choose a membership tier", href: "/membership/join" }}
        secondaryCta={{ label: "View one-off services", href: "/services" }}
        image={{
          src: "/images/membership/header.jpg",
          alt: "Postgraduate workspace with laptop, academic journals, and research notes",
          aspectRatio: "21:9",
          caption: "Ongoing monthly advisory and continuous editorial review for researchers.",
        }}
      />

      <div className="site-container py-12 md:py-16 space-y-16 max-w-4xl">
        {/* Comparison Table / Column Grid */}
        <section className="space-y-6">
          <SectionLabel number={1} label="Available Tiers" />
          <h2 className="type-h2 text-tone-heading">Compare membership plans</h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
            {plans.map((p, idx) => (
              <div
                key={p.slug}
                className={`bg-white border p-6 flex flex-col justify-between rounded-[2px] ${
                  idx === 1 ? "border-gold ring-1 ring-gold shadow-sm" : "border-tone-rule"
                }`}
              >
                <div className="space-y-4">
                  {idx === 1 && (
                    <span className="type-micro text-gold block font-semibold">
                      Most Selected
                    </span>
                  )}
                  <h3 className="font-serif text-xl text-tone-heading font-semibold">
                    {p.name}
                  </h3>
                  <div>
                    <span className="font-mono text-2xl text-tone-heading font-medium">
                      {displayCurrency === "NGN"
                        ? `₦${p.price_ngn.toLocaleString()}`
                        : `$${p.price_usd}`}
                    </span>
                    <span className="text-xs text-tone-muted"> / month</span>
                  </div>
                  <p className="text-xs text-tone-muted leading-relaxed border-b border-tone-rule pb-3">
                    {p.description}
                  </p>

                  <ul className="space-y-2.5">
                    {p.features.map((f, i) => (
                      <li key={i} className="text-xs text-tone-muted flex items-start gap-2 leading-relaxed">
                        <span className="text-gold font-bold">&check;</span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-6">
                  <Button
                    variant={idx === 1 ? "accent" : "primary"}
                    size="md"
                    className="w-full"
                    href={`/membership/join?plan=${p.slug}`}
                  >
                    Select {p.name}
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-tone-muted bg-cream/60 border border-tone-rule px-4 py-2.5 rounded-[2px]">
            {COMPLEXITY_ADJUSTMENT_NOTE}
          </p>
        </section>

        {/* What membership includes */}
        <section className="space-y-6 pt-8 border-t border-tone-rule">
          <SectionLabel number={2} label="Membership Standards" />
          <h2 className="type-h2 text-tone-heading">What every membership tier guarantees</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 bg-paper border border-tone-rule rounded-[2px] space-y-1">
              <h4 className="font-serif text-base text-tone-heading font-medium">
                Written chapter annotations
              </h4>
              <p className="text-xs text-tone-muted leading-relaxed">
                Methodological, structural, and syntactic annotations on submitted text.
              </p>
            </div>
            <div className="p-4 bg-paper border border-tone-rule rounded-[2px] space-y-1">
              <h4 className="font-serif text-base text-tone-heading font-medium">
                Milestone tracking dashboard
              </h4>
              <p className="text-xs text-tone-muted leading-relaxed">
                Private project hub with audit trails, milestone pacing, and revision archives.
              </p>
            </div>
            <div className="p-4 bg-paper border border-tone-rule rounded-[2px] space-y-1">
              <h4 className="font-serif text-base text-tone-heading font-medium">
                No long-term commitments
              </h4>
              <p className="text-xs text-tone-muted leading-relaxed">
                Cancel, pause, or switch plans anytime. Transparent subscription management.
              </p>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="space-y-6 pt-8 border-t border-tone-rule">
          <SectionLabel number={3} label="Subscription Questions" />
          <h2 className="type-h2 text-tone-heading">Frequently asked questions</h2>
          <Accordion>
            {membershipFaqs.map((faq, i) => (
              <AccordionItem key={i} title={faq.q} defaultOpen={i === 0}>
                <div className="prose prose-sm text-tone-muted leading-relaxed">
                  {faq.a}
                </div>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      </div>

      <MentorTeamBlock />

      <CtaStrip
        headline="Uncertain which membership matches your timeline?"
        subtext="Schedule a brief introductory consultation. We will recommend the plan suited to your remaining dissertation deliverables."
        ctaLabel="Book a free consultation"
        ctaHref="/book"
      />
    </>
  );
}


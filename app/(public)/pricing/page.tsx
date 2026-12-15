import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { buildMetadata } from "@/lib/metadata";
import { createClient } from "@/lib/supabase/server";
import { formatPrice } from "@/lib/currency/format";
import {
  CURRENCY_COOKIE_NAME,
  DEFAULT_CURRENCY,
  SupportedCurrency,
  isSupportedCurrency,
} from "@/lib/currency/config";
import {
  PPP_SERVICE_PRICES,
  PPP_MEMBERSHIP_PLANS,
  COMPLEXITY_ADJUSTMENT_NOTE,
} from "@/lib/currency/ppp-pricing";
import { getServerDisplayCurrency } from "@/lib/currency/server-currency";
import { getAllServices } from "@/lib/data/services-content";
import {
  PageHero,
  PageBreadcrumb,
  MentorTeamBlock,
  CtaStrip,
  ArrowRight,
} from "@/components/marketing/page-components";
import { SectionLabel } from "@/components/ui/editorial";
import { PricingScopeCalculator } from "@/components/marketing/pricing-scope-calculator";

export const revalidate = 3600;

export const metadata: Metadata = buildMetadata({
  title: "Transparent Pricing — Services, Packages and Membership Plans",
  description:
    "Transparent pricing for every GradEdge service. Sessions, project packages and monthly membership plans. Pay securely in NGN or USD.",
  path: "/pricing",
});

interface ServiceItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  price_ngn: number;
  price_usd: number;
  delivery_mode: string;
}

interface PlanItem {
  slug: string;
  name: string;
  price_ngn: number;
  price_usd: number;
}

export default async function PricingPage() {
  const displayCurrency = await getServerDisplayCurrency();
  let services: ServiceItem[] = [];
  let plans: PlanItem[] = [];

  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    try {
      const supabase = await createClient();
      const [svcRes, planRes] = await Promise.all([
        supabase
          .from("services")
          .select("id, slug, title, category, price_ngn, price_usd, delivery_mode")
          .eq("is_active", true)
          .order("sort_order"),
        supabase
          .from("membership_plans")
          .select("slug, name, price_ngn, price_usd")
          .eq("is_active", true)
          .order("price_ngn"),
      ]);
      services = ((svcRes.data ?? []) as any[]).map((s) => ({
        id: s.id,
        slug: s.slug,
        title: s.title,
        category: s.category,
        price_ngn: Number(s.price_ngn) || PPP_SERVICE_PRICES[s.slug]?.price_ngn || 0,
        price_usd: Number(s.price_usd) || PPP_SERVICE_PRICES[s.slug]?.price_usd || 0,
        delivery_mode: s.delivery_mode,
      }));
      plans = ((planRes.data ?? []) as any[])
        .filter((p) => p.slug)
        .map((p) => {
          const fallback = PPP_MEMBERSHIP_PLANS.find((m) => m.slug === p.slug);
          return {
            slug: p.slug,
            name: p.name,
            price_ngn: Number(p.price_ngn) || fallback?.price_ngn || 0,
            price_usd: Number(p.price_usd) || fallback?.price_usd || 0,
          };
        });
    } catch {
      // Keep fallback
    }
  }

  // Canonical PPP fallback matching /services identically
  if (services.length === 0) {
    services = getAllServices().map((svc, idx) => ({
      id: String(idx + 1),
      slug: svc.slug,
      title: svc.title,
      category: svc.category,
      price_ngn: svc.starting_price_ngn,
      price_usd: svc.starting_price_usd,
      delivery_mode: svc.format_text || "project",
    }));
  } else {
    // Ensure explicit PPP values from canonical catalog are always in sync
    services = services.map((svc) => ({
      ...svc,
      price_ngn: PPP_SERVICE_PRICES[svc.slug]?.price_ngn ?? svc.price_ngn,
      price_usd: PPP_SERVICE_PRICES[svc.slug]?.price_usd ?? svc.price_usd,
    }));
  }

  if (plans.length === 0) {
    plans = PPP_MEMBERSHIP_PLANS.map((p) => ({
      slug: p.slug,
      name: p.name,
      price_ngn: p.price_ngn,
      price_usd: p.price_usd,
    }));
  } else {
    plans = PPP_MEMBERSHIP_PLANS.map((canonical) => {
      const dbPlan = plans.find((p) => p.slug === canonical.slug);
      return {
        slug: canonical.slug,
        name: dbPlan?.name || canonical.name,
        price_ngn: canonical.price_ngn,
        price_usd: canonical.price_usd,
      };
    });
  }

  return (
    <>
      <PageBreadcrumb items={[{ label: "Home", href: "/" }, { label: "Pricing" }]} />

      <PageHero
        sectionLabel="Transparent Investment"
        headline="Transparent pricing for every stage of research."
        standfirst="Every service lists its starting price. The final price depends on your academic level, your timeline and the scope of support you need. Book a free call and we will give you a clear figure before you commit."
        cta={{ label: "Book a consultation", href: "/book" }}
        secondaryCta={{ label: "Explore membership plans", href: "/membership" }}
        image={{
          src: "/images/pricing/header.jpg",
          alt: "Transparent academic consulting fee schedules and scholarly project specifications",
          aspectRatio: "4:3",
          caption: "Transparent milestone pricing with no hidden charges or ghostwriting surcharges.",
        }}
      />

      <div className="site-container py-12 md:py-16 space-y-16 max-w-4xl ui-interface">
        {/* Interactive Scope Calculator */}
        <section className="space-y-4">
          <PricingScopeCalculator />
        </section>

        {/* Services pricing table */}
        <section className="space-y-4">
          <SectionLabel label="Starting Investment by Service" />
          <h2 className="type-h2 text-tone-heading">Services and starting rates</h2>

          <div className="border border-tone-rule bg-white rounded-[2px] overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm divide-y divide-tone-rule">
                <thead className="bg-paper font-serif text-tone-heading">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Service</th>
                    <th className="py-3 px-4 font-semibold">Delivery Mode</th>
                    <th className="py-3 px-4 font-semibold">From</th>
                    <th className="py-3 px-4 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-tone-rule">
                  {services.map((svc) => (
                    <tr key={svc.slug} className="hover:bg-cream/30 transition-colors">
                      <td className="py-3 px-4">
                        <Link
                          href={`/services/${svc.slug}`}
                          className="font-medium text-tone-heading hover:text-navy transition-colors"
                        >
                          {svc.title}
                        </Link>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-block px-2 py-0.5 bg-paper border border-tone-rule text-xs uppercase tracking-wider font-mono text-tone-muted rounded-[2px]">
                          {svc.delivery_mode}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono font-medium text-tone-body">
                        {displayCurrency === "NGN"
                          ? `₦${svc.price_ngn.toLocaleString()}`
                          : `$${svc.price_usd}`}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Link
                          href={`/book?service=${svc.slug}`}
                          className="type-small font-semibold text-gold hover:text-navy transition-colors inline-flex items-center gap-1"
                        >
                          <span>Inquire</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <p className="text-xs text-tone-muted bg-cream/60 border border-tone-rule px-4 py-2.5 rounded-[2px]">
            {COMPLEXITY_ADJUSTMENT_NOTE}
          </p>
        </section>

        {/* Membership pricing */}
        <section className="space-y-4 pt-8 border-t border-tone-rule">
          <SectionLabel label="Monthly Membership Tiers" />
          <h2 className="type-h2 text-tone-heading">Ongoing membership tiers</h2>

          <div className="border border-tone-rule bg-white rounded-[2px] overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm divide-y divide-tone-rule">
                <thead className="bg-paper font-serif text-tone-heading">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Membership Tier</th>
                    <th className="py-3 px-4 font-semibold">Monthly Rate</th>
                    <th className="py-3 px-4 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-tone-rule">
                  {plans.map((p) => (
                    <tr key={p.slug} className="hover:bg-cream/30 transition-colors">
                      <td className="py-3 px-4 font-medium text-tone-heading">
                        {p.name}
                      </td>
                      <td className="py-3 px-4 font-mono font-medium text-tone-body">
                        {displayCurrency === "NGN"
                          ? `₦${p.price_ngn.toLocaleString()}/month`
                          : `$${p.price_usd}/month`}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Link
                          href={`/membership/join?plan=${p.slug}`}
                          className="type-small font-semibold text-gold hover:text-navy transition-colors inline-flex items-center gap-1"
                        >
                          <span>Select</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <p className="text-xs text-tone-muted bg-cream/60 border border-tone-rule px-4 py-2.5 rounded-[2px]">
            {COMPLEXITY_ADJUSTMENT_NOTE}
          </p>
        </section>

        {/* Pricing variables and mechanics */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8 border-t border-tone-rule">
          <section className="space-y-3">
            <SectionLabel label="Pricing Factors and Scoping" />
            <h3 className="type-h3 text-tone-heading">What affects the final price</h3>
            <ul className="space-y-2 text-sm text-tone-muted">
              <li className="flex items-start gap-2">
                <span className="text-gold font-bold">&bull;</span>
                <span><strong>Academic degree level:</strong> Undergraduate, Masters thesis, or Doctoral dissertation.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-gold font-bold">&bull;</span>
                <span><strong>Methodological complexity:</strong> Standard regressions vs. longitudinal SEM, qualitative meta-synthesis.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-gold font-bold">&bull;</span>
                <span><strong>Draft volume:</strong> Individual chapter review vs. complete multi-chapter thesis audit.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-gold font-bold">&bull;</span>
                <span><strong>Pacing and Turnaround:</strong> Standard 5-day feedback cycles vs. expedited committee review requirements.</span>
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <SectionLabel label="Transparent Pricing and Currency" />
            <h3 className="type-h3 text-tone-heading">Currencies and Invoicing</h3>
            <div className="type-body text-tone-body space-y-3 leading-relaxed text-sm text-tone-muted">
              <p>
                All services feature clear, upfront milestone pricing in Nigerian Naira (NGN) and US Dollars (USD). The price listed is the exact total you pay.
              </p>
              <p>
                International researchers may request quotes and invoices in US Dollars (USD) or Nigerian Naira (NGN). We provide transparent quotes before you confirm any engagement.
              </p>
              <p>
                Every engagement generates an official, downloadable invoice available directly inside your student dashboard.
              </p>
            </div>
          </section>
        </div>

        {/* Refunds and cancellation */}
        <section className="p-6 bg-paper border border-tone-rule rounded-[2px] space-y-2">
          <SectionLabel label="Institutional Refund Guarantee" />
          <h3 className="font-serif text-base text-tone-heading font-semibold">
            Refunds and cancellation policy summary
          </h3>
          <p className="text-sm text-tone-muted leading-relaxed">
            One-on-one sessions cancelled with more than 24 hours notice receive a 100% refund. Multi-milestone project packages include pro-rated refunds on uninitiated chapters. Memberships can be cancelled anytime with zero penalty fees. Read our full policy at{" "}
            <Link href="/legal/refunds" className="text-navy font-medium underline">
              GradEdge Refund Policy
            </Link>
            .
          </p>
        </section>
      </div>

      <MentorTeamBlock />

      <CtaStrip
        headline="Need a formal quotation for your thesis?"
        subtext="Schedule an introductory call. We will review your chapters and issue a fixed, transparent fee proposal."
        ctaLabel="Book a free consultation"
        ctaHref="/book"
      />
    </>
  );
}


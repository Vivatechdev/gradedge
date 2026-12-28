"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PageBreadcrumb, PageHero } from "@/components/marketing/page-components";
import { Button } from "@/components/ui/button";
import { GoldSquareMarker } from "@/components/ui/checklist";
import {
  PPP_MEMBERSHIP_PLANS,
  COMPLEXITY_ADJUSTMENT_NOTE,
} from "@/lib/currency/ppp-pricing";
import { useCurrency } from "@/components/currency/currency-context";

interface PlanItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  price_ngn: number;
  price_usd: number;
  features: string[];
}

function PlanSelector() {
  const searchParams = useSearchParams();
  const preselected = searchParams.get("plan");
  const { currency } = useCurrency();

  const [plans, setPlans] = useState<PlanItem[]>(PPP_MEMBERSHIP_PLANS);

  const [selectedSlug, setSelectedSlug] = useState<string>(preselected || "foundation");

  useEffect(() => {
    async function loadPlans() {
      try {
        const res = await fetch("/api/membership/plans");
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            setPlans(
              PPP_MEMBERSHIP_PLANS.map((canonical) => {
                const match = data.find((d: any) => d.slug === canonical.slug);
                return {
                  id: match?.id || canonical.id,
                  slug: canonical.slug,
                  name: match?.name || canonical.name,
                  description: match?.description || canonical.description,
                  price_ngn: canonical.price_ngn,
                  price_usd: canonical.price_usd,
                  features:
                    Array.isArray(match?.perks) && match.perks.length > 0
                      ? match.perks
                      : canonical.features,
                };
              })
            );
          }
        }
      } catch {
        // Keep canonical PPP fallback
      }
    }
    loadPlans();
  }, []);

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        {plans.map((p) => {
          const isSelected = selectedSlug === p.slug;
          return (
            <label
              key={p.slug}
              className={`block p-5 border cursor-pointer transition-all rounded-[2px] ${
                isSelected
                  ? "border-navy bg-cream/30 ring-1 ring-navy"
                  : "border-tone-rule bg-white hover:border-ink-soft"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="membership_plan"
                    value={p.slug}
                    checked={isSelected}
                    onChange={() => setSelectedSlug(p.slug)}
                    className="mt-1 text-navy focus:ring-navy h-4 w-4"
                  />
                  <div>
                    <h3 className="font-serif text-lg font-semibold text-tone-heading">
                      {p.name}
                    </h3>
                    <p className="text-xs text-tone-muted mt-0.5">{p.description}</p>
                    <ul className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-tone-muted">
                      {p.features.map((f, i) => (
                        <li key={i} className="flex items-center gap-1.5">
                          <GoldSquareMarker className="mt-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-mono text-lg font-medium text-tone-heading">
                    {currency === "NGN"
                      ? `₦${p.price_ngn.toLocaleString()}`
                      : `$${p.price_usd}`}
                  </span>
                  <span className="text-xs text-tone-muted block">/ month</span>
                </div>
              </div>
            </label>
          );
        })}
      </div>

      <p className="text-xs text-tone-muted bg-cream/60 border border-tone-rule px-4 py-2.5 rounded-[2px]">
        {COMPLEXITY_ADJUSTMENT_NOTE}
      </p>

      <div className="pt-4 border-t border-tone-rule space-y-4">
        <Button
          variant="accent"
          size="lg"
          className="w-full"
          href={`/checkout/membership?plan=${selectedSlug}&currency=${currency === "NGN" ? "NGN" : "USD"}`}
        >
          Continue to Milestone Confirmation
        </Button>
        <p className="text-xs text-center text-tone-muted">
          Protected by industry-standard 256-bit SSL encryption. Cancel subscription renewal anytime from your student dashboard.
        </p>
      </div>
    </div>
  );
}

export default function MembershipJoinPage() {
  return (
    <>
      <PageBreadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Membership", href: "/membership" },
          { label: "Join" },
        ]}
      />

      <PageHero
        sectionNumber={1}
        sectionLabel="Plan Selection"
        headline="Choose the plan that fits your research stage."
        standfirst="Select your desired mentoring tier. You can upgrade, downgrade, or cancel your subscription at any time."
      />

      <div className="site-container py-12 md:py-16 max-w-2xl">
        <Suspense fallback={<div className="p-8 text-center text-tone-muted">Loading plans...</div>}>
          <PlanSelector />
        </Suspense>
      </div>
    </>
  );
}


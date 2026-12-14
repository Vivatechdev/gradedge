/**
 * Canonical Purchasing Power Parity (PPP) Dual Pricing
 * Explicit fixed NGN and USD rates (no live exchange-rate conversion between NGN and USD).
 */

export const COMPLEXITY_ADJUSTMENT_NOTE =
  "Base rates apply to Undergraduate and Master's projects; PhD/Doctoral projects carry a +35% complexity adjustment.";

export interface PppDualPrice {
  price_ngn: number;
  price_usd: number;
}

export const PPP_SERVICE_PRICES: Record<string, PppDualPrice> = {
  "similarity-report-review": { price_ngn: 20000, price_usd: 35 },
  "referencing-formatting-compliance": { price_ngn: 25000, price_usd: 45 },
  "target-journal-selection-audit": { price_ngn: 35000, price_usd: 60 },
  "topic-proposal-development": { price_ngn: 40000, price_usd: 70 },
  "esl-academic-writing-support": { price_ngn: 50000, price_usd: 85 },
  "defense-presentation-coaching": { price_ngn: 50000, price_usd: 85 },
  "literature-review-support": { price_ngn: 60000, price_usd: 95 },
  "response-to-reviewers-strategy": { price_ngn: 60000, price_usd: 95 },
  "research-design-ethics": { price_ngn: 60000, price_usd: 95 },
  "grant-scholarship-coaching": { price_ngn: 60000, price_usd: 95 },
  "academic-editing-proofreading": { price_ngn: 80000, price_usd: 120 },
  "quantitative-data-analysis": { price_ngn: 95000, price_usd: 150 },
  "journal-article-conversion": { price_ngn: 105000, price_usd: 165 },
  "qualitative-data-analysis": { price_ngn: 110000, price_usd: 175 },
  "mixed-methods-research-design": { price_ngn: 135000, price_usd: 210 },
  "structural-equation-modeling": { price_ngn: 150000, price_usd: 230 },
  "dissertation-thesis-mentoring": { price_ngn: 180000, price_usd: 280 },
  "research-productivity-coaching": { price_ngn: 45000, price_usd: 75 },
  "statistical-software-intensive": { price_ngn: 55000, price_usd: 90 },
  "academic-career-postdoc-guidance": { price_ngn: 60000, price_usd: 95 },
};

export interface PppMembershipTier {
  id: string;
  slug: "scholar" | "foundation" | "fellow";
  name: string;
  description: string;
  price_ngn: number;
  price_usd: number;
  features: string[];
}

export const PPP_MEMBERSHIP_PLANS: PppMembershipTier[] = [
  {
    id: "plan-scholar",
    slug: "scholar",
    name: "Scholar Membership (Basic)",
    description:
      "For scholars drafting literature reviews or early proposals needing monthly oversight.",
    price_ngn: 35000,
    price_usd: 55,
    features: [
      "1 formal written review cycle per month (up to 4,000 words)",
      "1 live 45-minute advisory consultation",
      "Private student dashboard milestone tracker",
      "Email response within 48 business hours",
    ],
  },
  {
    id: "plan-foundation",
    slug: "foundation",
    name: "Research Foundation Membership",
    description:
      "For active dissertation writers producing consistent empirical chapters.",
    price_ngn: 60000,
    price_usd: 90,
    features: [
      "2 formal written review cycles per month (up to 8,000 words total)",
      "2 live 45-minute advisory consultations",
      "Methodological and statistical syntax audit support",
      "Priority email response within 24 business hours",
    ],
  },
  {
    id: "plan-fellow",
    slug: "fellow",
    name: "Fellow Membership (VIP)",
    description:
      "For scholars within 6 months of defense requiring weekly revision audits and priority coaching.",
    price_ngn: 100000,
    price_usd: 150,
    features: [
      "Weekly written review cycles (up to 15,000 words monthly)",
      "4 live 45-minute advisory consultations per month",
      "Pre-submission structural and referencing compliance checks",
      "Dedicated Oral Defense simulation panel",
      "Priority emergency review turnaround (48 hours)",
    ],
  },
];


-- ============================================================================
-- Migration: Purchasing Power Parity (PPP) Dual Pricing (NGN & USD)
-- Stores explicit fixed price_ngn and price_usd on services and membership_plans
-- and updates public.prices without live NGN<->USD exchange conversion.
-- ============================================================================

-- 1. Add explicit price_ngn and price_usd columns to services & membership_plans
ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS price_ngn bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS price_usd bigint NOT NULL DEFAULT 0;

ALTER TABLE public.membership_plans
  ADD COLUMN IF NOT EXISTS slug text UNIQUE,
  ADD COLUMN IF NOT EXISTS price_ngn bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS price_usd bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS price_monthly_minor bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS price_annual_minor bigint NOT NULL DEFAULT 0;

-- 2. Update One-Time Services with fixed PPP dual pricing
UPDATE public.services SET price_ngn = 20000, price_usd = 35, price_from_minor = 2000000, currency = 'NGN' WHERE slug = 'similarity-report-review';
UPDATE public.services SET price_ngn = 25000, price_usd = 45, price_from_minor = 2500000, currency = 'NGN' WHERE slug = 'referencing-formatting-compliance';
UPDATE public.services SET price_ngn = 35000, price_usd = 60, price_from_minor = 3500000, currency = 'NGN' WHERE slug = 'target-journal-selection-audit';
UPDATE public.services SET price_ngn = 40000, price_usd = 70, price_from_minor = 4000000, currency = 'NGN' WHERE slug = 'topic-proposal-development';
UPDATE public.services SET price_ngn = 50000, price_usd = 85, price_from_minor = 5000000, currency = 'NGN' WHERE slug = 'esl-academic-writing-support';
UPDATE public.services SET price_ngn = 50000, price_usd = 85, price_from_minor = 5000000, currency = 'NGN' WHERE slug = 'defense-presentation-coaching';
UPDATE public.services SET price_ngn = 60000, price_usd = 95, price_from_minor = 6000000, currency = 'NGN' WHERE slug = 'literature-review-support';
UPDATE public.services SET price_ngn = 60000, price_usd = 95, price_from_minor = 6000000, currency = 'NGN' WHERE slug = 'response-to-reviewers-strategy';
UPDATE public.services SET price_ngn = 60000, price_usd = 95, price_from_minor = 6000000, currency = 'NGN' WHERE slug = 'research-design-ethics';
UPDATE public.services SET price_ngn = 60000, price_usd = 95, price_from_minor = 6000000, currency = 'NGN' WHERE slug = 'grant-scholarship-coaching';
UPDATE public.services SET price_ngn = 80000, price_usd = 120, price_from_minor = 8000000, currency = 'NGN' WHERE slug = 'academic-editing-proofreading';
UPDATE public.services SET price_ngn = 95000, price_usd = 150, price_from_minor = 9500000, currency = 'NGN' WHERE slug = 'quantitative-data-analysis';
UPDATE public.services SET price_ngn = 105000, price_usd = 165, price_from_minor = 10500000, currency = 'NGN' WHERE slug = 'journal-article-conversion';
UPDATE public.services SET price_ngn = 110000, price_usd = 175, price_from_minor = 11000000, currency = 'NGN' WHERE slug = 'qualitative-data-analysis';
UPDATE public.services SET price_ngn = 135000, price_usd = 210, price_from_minor = 13500000, currency = 'NGN' WHERE slug = 'mixed-methods-research-design';
UPDATE public.services SET price_ngn = 150000, price_usd = 230, price_from_minor = 15000000, currency = 'NGN' WHERE slug = 'structural-equation-modeling';
UPDATE public.services SET price_ngn = 180000, price_usd = 280, price_from_minor = 18000000, currency = 'NGN' WHERE slug = 'dissertation-thesis-mentoring';
UPDATE public.services SET price_ngn = 45000, price_usd = 75, price_from_minor = 4500000, currency = 'NGN' WHERE slug = 'research-productivity-coaching';
UPDATE public.services SET price_ngn = 55000, price_usd = 90, price_from_minor = 5500000, currency = 'NGN' WHERE slug = 'statistical-software-intensive';
UPDATE public.services SET price_ngn = 60000, price_usd = 95, price_from_minor = 6000000, currency = 'NGN' WHERE slug = 'academic-career-postdoc-guidance';

-- 3. Upsert Membership Tiers with fixed PPP dual pricing
INSERT INTO public.membership_plans (slug, name, description, price_ngn, price_usd, price_minor, price_monthly_minor, price_annual_minor, currency, interval, perks, is_active)
VALUES
  (
    'scholar',
    'Scholar Membership (Basic)',
    'For scholars drafting literature reviews or early proposals needing monthly oversight.',
    35000,
    55,
    3500000,
    3500000,
    35000000,
    'NGN',
    'month',
    ARRAY[
      '1 formal written review cycle per month (up to 4,000 words)',
      '1 live 45-minute advisory consultation',
      'Private student dashboard milestone tracker',
      'Email response within 48 business hours'
    ],
    true
  ),
  (
    'foundation',
    'Research Foundation Membership',
    'For active dissertation writers producing consistent empirical chapters.',
    60000,
    90,
    6000000,
    6000000,
    60000000,
    'NGN',
    'month',
    ARRAY[
      '2 formal written review cycles per month (up to 8,000 words total)',
      '2 live 45-minute advisory consultations',
      'Methodological and statistical syntax audit support',
      'Priority email response within 24 business hours'
    ],
    true
  ),
  (
    'fellow',
    'Fellow Membership (VIP)',
    'For scholars within 6 months of defense requiring weekly revision audits and priority coaching.',
    100000,
    150,
    10000000,
    10000000,
    100000000,
    'NGN',
    'month',
    ARRAY[
      'Weekly written review cycles (up to 15,000 words monthly)',
      '4 live 45-minute advisory consultations per month',
      'Pre-submission structural and referencing compliance checks',
      'Dedicated Oral Defense simulation panel',
      'Priority emergency review turnaround (48 hours)'
    ],
    true
  )
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  price_ngn = EXCLUDED.price_ngn,
  price_usd = EXCLUDED.price_usd,
  price_minor = EXCLUDED.price_minor,
  price_monthly_minor = EXCLUDED.price_monthly_minor,
  price_annual_minor = EXCLUDED.price_annual_minor,
  currency = EXCLUDED.currency,
  perks = EXCLUDED.perks,
  is_active = EXCLUDED.is_active;

-- 4. Upsert explicit NGN & USD prices in public.prices (minor units)
INSERT INTO public.prices (item_id, item_type, currency, amount_minor) VALUES
  ('similarity-report-review', 'service_package', 'NGN', 2000000),
  ('similarity-report-review', 'service_package', 'USD', 3500),
  ('referencing-formatting-compliance', 'service_package', 'NGN', 2500000),
  ('referencing-formatting-compliance', 'service_package', 'USD', 4500),
  ('target-journal-selection-audit', 'service_package', 'NGN', 3500000),
  ('target-journal-selection-audit', 'service_package', 'USD', 6000),
  ('topic-proposal-development', 'service_package', 'NGN', 4000000),
  ('topic-proposal-development', 'service_package', 'USD', 7000),
  ('esl-academic-writing-support', 'service_package', 'NGN', 5000000),
  ('esl-academic-writing-support', 'service_package', 'USD', 8500),
  ('defense-presentation-coaching', 'service_package', 'NGN', 5000000),
  ('defense-presentation-coaching', 'service_package', 'USD', 8500),
  ('literature-review-support', 'service_package', 'NGN', 6000000),
  ('literature-review-support', 'service_package', 'USD', 9500),
  ('response-to-reviewers-strategy', 'service_package', 'NGN', 6000000),
  ('response-to-reviewers-strategy', 'service_package', 'USD', 9500),
  ('research-design-ethics', 'service_package', 'NGN', 6000000),
  ('research-design-ethics', 'service_package', 'USD', 9500),
  ('grant-scholarship-coaching', 'service_package', 'NGN', 6000000),
  ('grant-scholarship-coaching', 'service_package', 'USD', 9500),
  ('academic-editing-proofreading', 'service_package', 'NGN', 8000000),
  ('academic-editing-proofreading', 'service_package', 'USD', 12000),
  ('quantitative-data-analysis', 'service_package', 'NGN', 9500000),
  ('quantitative-data-analysis', 'service_package', 'USD', 15000),
  ('journal-article-conversion', 'service_package', 'NGN', 10500000),
  ('journal-article-conversion', 'service_package', 'USD', 16500),
  ('qualitative-data-analysis', 'service_package', 'NGN', 11000000),
  ('qualitative-data-analysis', 'service_package', 'USD', 17500),
  ('mixed-methods-research-design', 'service_package', 'NGN', 13500000),
  ('mixed-methods-research-design', 'service_package', 'USD', 21000),
  ('structural-equation-modeling', 'service_package', 'NGN', 15000000),
  ('structural-equation-modeling', 'service_package', 'USD', 23000),
  ('dissertation-thesis-mentoring', 'service_package', 'NGN', 18000000),
  ('dissertation-thesis-mentoring', 'service_package', 'USD', 28000),
  ('research-productivity-coaching', 'service_package', 'NGN', 4500000),
  ('research-productivity-coaching', 'service_package', 'USD', 7500),
  ('statistical-software-intensive', 'service_package', 'NGN', 5500000),
  ('statistical-software-intensive', 'service_package', 'USD', 9000),
  ('academic-career-postdoc-guidance', 'service_package', 'NGN', 6000000),
  ('academic-career-postdoc-guidance', 'service_package', 'USD', 9500),
  ('scholar', 'membership_plan', 'NGN', 3500000),
  ('scholar', 'membership_plan', 'USD', 5500),
  ('foundation', 'membership_plan', 'NGN', 6000000),
  ('foundation', 'membership_plan', 'USD', 9000),
  ('fellow', 'membership_plan', 'NGN', 10000000),
  ('fellow', 'membership_plan', 'USD', 15000)
ON CONFLICT (item_id, currency) DO UPDATE SET
  item_type = EXCLUDED.item_type,
  amount_minor = EXCLUDED.amount_minor;


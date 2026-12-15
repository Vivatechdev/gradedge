-- ============================================================================
-- Migration: Align Service Package Tiers with PPP Dual Pricing
-- Updates public.packages and public.prices for all 25 service package tiers.
-- ============================================================================

UPDATE public.packages SET price_minor = 28000, currency = 'USD' WHERE id = '98c9be56-ec2b-498d-bc6d-f77753507f80'; -- Single Chapter Intensive Review ($280)
UPDATE public.packages SET price_minor = 40500, currency = 'USD' WHERE id = '32c107cd-fd82-44c8-b1a7-a21d08d1c2a9'; -- Three-Chapter Core Pathway ($405)
UPDATE public.packages SET price_minor = 50500, currency = 'USD' WHERE id = '09109cf2-9861-4115-88fc-f389fdf61273'; -- Full Dissertation Mentorship ($505)
UPDATE public.packages SET price_minor = 15000, currency = 'USD' WHERE id = '7ddd7d82-6aaf-4bf7-9e52-d403174a443b'; -- Model Specification & Syntax Review ($150)
UPDATE public.packages SET price_minor = 22000, currency = 'USD' WHERE id = 'c59694d5-31cf-44a8-8b35-310b507e17b2'; -- Complete Statistical Audit & Results Structuring ($220)
UPDATE public.packages SET price_minor = 12000, currency = 'USD' WHERE id = 'd50fc022-44ec-40a1-9296-104daa31d538'; -- Standard Chapter Proofreading ($120)
UPDATE public.packages SET price_minor = 17500, currency = 'USD' WHERE id = 'b68c4748-c180-4e47-9e4f-0a63be3601c2'; -- Full Dissertation Substantive Edit ($175)

INSERT INTO public.prices (item_id, item_type, currency, amount_minor) VALUES
  ('mentoring-single-chapter', 'service_package', 'NGN', 18000000),
  ('mentoring-single-chapter', 'service_package', 'USD', 28000),
  ('mentoring-three-chapters', 'service_package', 'NGN', 26000000),
  ('mentoring-three-chapters', 'service_package', 'USD', 40500),
  ('mentoring-full-dissertation', 'service_package', 'NGN', 32500000),
  ('mentoring-full-dissertation', 'service_package', 'USD', 50500),
  ('proposal-starter', 'service_package', 'NGN', 4000000),
  ('proposal-starter', 'service_package', 'USD', 7000),
  ('proposal-complete', 'service_package', 'NGN', 6000000),
  ('proposal-complete', 'service_package', 'USD', 10000),
  ('lit-review-single', 'service_package', 'NGN', 6000000),
  ('lit-review-single', 'service_package', 'USD', 9500),
  ('design-ethics-standard', 'service_package', 'NGN', 6000000),
  ('design-ethics-standard', 'service_package', 'USD', 9500),
  ('quant-model-audit', 'service_package', 'NGN', 9500000),
  ('quant-model-audit', 'service_package', 'USD', 15000),
  ('quant-complete-analysis', 'service_package', 'NGN', 14000000),
  ('quant-complete-analysis', 'service_package', 'USD', 22000),
  ('qual-codebook-audit', 'service_package', 'NGN', 11000000),
  ('qual-codebook-audit', 'service_package', 'USD', 17500),
  ('sem-standard', 'service_package', 'NGN', 15000000),
  ('sem-standard', 'service_package', 'USD', 23000),
  ('mixed-methods-standard', 'service_package', 'NGN', 13500000),
  ('mixed-methods-standard', 'service_package', 'USD', 21000),
  ('edit-chapter', 'service_package', 'NGN', 8000000),
  ('edit-chapter', 'service_package', 'USD', 12000),
  ('edit-full-thesis', 'service_package', 'NGN', 11500000),
  ('edit-full-thesis', 'service_package', 'USD', 17500),
  ('referencing-standard', 'service_package', 'NGN', 2500000),
  ('referencing-standard', 'service_package', 'USD', 4500),
  ('similarity-review-standard', 'service_package', 'NGN', 2000000),
  ('similarity-review-standard', 'service_package', 'USD', 3500),
  ('esl-writing-standard', 'service_package', 'NGN', 5000000),
  ('esl-writing-standard', 'service_package', 'USD', 8500),
  ('conversion-standard', 'service_package', 'NGN', 10500000),
  ('conversion-standard', 'service_package', 'USD', 16500),
  ('journal-selection-standard', 'service_package', 'NGN', 3500000),
  ('journal-selection-standard', 'service_package', 'USD', 6000),
  ('response-standard', 'service_package', 'NGN', 6000000),
  ('response-standard', 'service_package', 'USD', 9500),
  ('grant-standard', 'service_package', 'NGN', 6000000),
  ('grant-standard', 'service_package', 'USD', 9500),
  ('defense-intensive', 'service_package', 'NGN', 5000000),
  ('defense-intensive', 'service_package', 'USD', 8500),
  ('productivity-monthly', 'service_package', 'NGN', 4500000),
  ('productivity-monthly', 'service_package', 'USD', 7500),
  ('software-intensive-standard', 'service_package', 'NGN', 5500000),
  ('software-intensive-standard', 'service_package', 'USD', 9000),
  ('career-dossier-standard', 'service_package', 'NGN', 6000000),
  ('career-dossier-standard', 'service_package', 'USD', 9500)
ON CONFLICT (item_id, currency) DO UPDATE SET
  item_type = EXCLUDED.item_type,
  amount_minor = EXCLUDED.amount_minor;


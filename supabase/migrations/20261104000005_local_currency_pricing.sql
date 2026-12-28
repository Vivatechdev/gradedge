CREATE TABLE IF NOT EXISTS public.prices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id TEXT NOT NULL,
  item_type TEXT NOT NULL CHECK (item_type IN ('service_package', 'membership_plan', 'session', 'accelerator')),
  currency TEXT NOT NULL CHECK (currency IN ('USD', 'NGN', 'GBP', 'EUR', 'GHS', 'ZAR', 'KES')),
  amount_minor BIGINT NOT NULL CHECK (amount_minor >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE (item_id, currency)
);

CREATE INDEX IF NOT EXISTS idx_prices_item_currency ON public.prices(item_id, currency);

ALTER TABLE public.prices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view prices" ON public.prices;
CREATE POLICY "Public can view prices" ON public.prices
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins can manage prices" ON public.prices;
CREATE POLICY "Admins can manage prices" ON public.prices
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

INSERT INTO public.prices (item_id, item_type, currency, amount_minor) VALUES
  ('session-60', 'session', 'USD', 7500),
  ('session-60', 'session', 'NGN', 3500000),
  ('session-60', 'session', 'GBP', 6000),
  ('session-60', 'session', 'EUR', 7000),
  ('session-60', 'session', 'GHS', 110000),
  ('session-60', 'session', 'ZAR', 135000),
  ('session-60', 'session', 'KES', 950000)
ON CONFLICT (item_id, currency) DO UPDATE SET amount_minor = EXCLUDED.amount_minor;

INSERT INTO public.prices (item_id, item_type, currency, amount_minor) VALUES
  ('accelerator-full', 'accelerator', 'USD', 120000),
  ('accelerator-full', 'accelerator', 'NGN', 120000000),
  ('accelerator-full', 'accelerator', 'GBP', 95000),
  ('accelerator-full', 'accelerator', 'EUR', 110000),
  ('accelerator-full', 'accelerator', 'GHS', 1800000),
  ('accelerator-full', 'accelerator', 'ZAR', 2200000),
  ('accelerator-full', 'accelerator', 'KES', 15500000)
ON CONFLICT (item_id, currency) DO UPDATE SET amount_minor = EXCLUDED.amount_minor;

INSERT INTO public.prices (item_id, item_type, currency, amount_minor) VALUES
  ('accelerator-installment', 'accelerator', 'USD', 40000),
  ('accelerator-installment', 'accelerator', 'NGN', 40000000),
  ('accelerator-installment', 'accelerator', 'GBP', 32000),
  ('accelerator-installment', 'accelerator', 'EUR', 37000),
  ('accelerator-installment', 'accelerator', 'GHS', 600000),
  ('accelerator-installment', 'accelerator', 'ZAR', 740000),
  ('accelerator-installment', 'accelerator', 'KES', 5200000)
ON CONFLICT (item_id, currency) DO UPDATE SET amount_minor = EXCLUDED.amount_minor;

INSERT INTO public.prices (item_id, item_type, currency, amount_minor) VALUES
  ('scholar', 'membership_plan', 'USD', 9500),
  ('scholar', 'membership_plan', 'NGN', 4500000),
  ('scholar', 'membership_plan', 'GBP', 7500),
  ('scholar', 'membership_plan', 'EUR', 8800),
  ('scholar', 'membership_plan', 'GHS', 145000),
  ('scholar', 'membership_plan', 'ZAR', 175000),
  ('scholar', 'membership_plan', 'KES', 1250000)
ON CONFLICT (item_id, currency) DO UPDATE SET amount_minor = EXCLUDED.amount_minor;

INSERT INTO public.prices (item_id, item_type, currency, amount_minor) VALUES
  ('fellow', 'membership_plan', 'USD', 18000),
  ('fellow', 'membership_plan', 'NGN', 8500000),
  ('fellow', 'membership_plan', 'GBP', 14000),
  ('fellow', 'membership_plan', 'EUR', 16500),
  ('fellow', 'membership_plan', 'GHS', 275000),
  ('fellow', 'membership_plan', 'ZAR', 330000),
  ('fellow', 'membership_plan', 'KES', 2350000)
ON CONFLICT (item_id, currency) DO UPDATE SET amount_minor = EXCLUDED.amount_minor;

INSERT INTO public.prices (item_id, item_type, currency, amount_minor) VALUES
  ('proposal-architecture', 'service_package', 'USD', 45000),
  ('proposal-architecture', 'service_package', 'NGN', 25000000),
  ('proposal-architecture', 'service_package', 'GBP', 36000),
  ('proposal-architecture', 'service_package', 'EUR', 42000),
  ('proposal-architecture', 'service_package', 'GHS', 700000),
  ('proposal-architecture', 'service_package', 'ZAR', 820000),
  ('proposal-architecture', 'service_package', 'KES', 5800000)
ON CONFLICT (item_id, currency) DO UPDATE SET amount_minor = EXCLUDED.amount_minor;

INSERT INTO public.prices (item_id, item_type, currency, amount_minor) VALUES
  ('doctoral-completion-suite', 'service_package', 'USD', 120000),
  ('doctoral-completion-suite', 'service_package', 'NGN', 75000000),
  ('doctoral-completion-suite', 'service_package', 'GBP', 95000),
  ('doctoral-completion-suite', 'service_package', 'EUR', 110000),
  ('doctoral-completion-suite', 'service_package', 'GHS', 1850000),
  ('doctoral-completion-suite', 'service_package', 'ZAR', 2200000),
  ('doctoral-completion-suite', 'service_package', 'KES', 15500000)
ON CONFLICT (item_id, currency) DO UPDATE SET amount_minor = EXCLUDED.amount_minor;

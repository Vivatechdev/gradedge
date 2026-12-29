CREATE TABLE IF NOT EXISTS public.service_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid REFERENCES public.services(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  hero_image text NOT NULL,
  hero_summary text NOT NULL,
  two_sentence_promise text NOT NULL,
  who_its_for text[] NOT NULL DEFAULT '{}',
  signs_you_need_this text[] NOT NULL DEFAULT '{}',
  outcomes text[] NOT NULL DEFAULT '{}',
  deliverables jsonb NOT NULL DEFAULT '[]',
  process_steps jsonb NOT NULL DEFAULT '[]',
  sample_feedback jsonb NOT NULL DEFAULT '{}',
  software_tools text[] NOT NULL DEFAULT '{}',
  turnaround_text text NOT NULL,
  format_text text NOT NULL,
  best_for text NOT NULL DEFAULT 'Graduate Researchers',
  what_we_wont_do text[] NOT NULL DEFAULT '{}',
  faqs jsonb NOT NULL DEFAULT '[]',
  related_service_slugs text[] NOT NULL DEFAULT '{}',
  related_post_slugs text[] NOT NULL DEFAULT '{}',
  packages jsonb NOT NULL DEFAULT '[]',
  seo jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_service_content_slug ON public.service_content(slug);

ALTER TABLE public.service_content ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read access to service_content"
  ON public.service_content
  FOR SELECT
  USING (true);

CREATE POLICY "Allow service_role full access to service_content"
  ON public.service_content
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);


ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS profile_completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS terms_version text DEFAULT '1.0',
  ADD COLUMN IF NOT EXISTS marketing_opt_in boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'UTC';

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_study_level_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_study_level_check
  CHECK (study_level IN ('undergraduate', 'masters', 'phd', 'researcher', 'other'));

CREATE INDEX IF NOT EXISTS idx_profiles_completed ON public.profiles(profile_completed_at);
CREATE INDEX IF NOT EXISTS idx_profiles_terms ON public.profiles(terms_accepted_at);


ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS cancellation_token text UNIQUE DEFAULT encode(gen_random_bytes(24), 'hex'),
  ADD COLUMN IF NOT EXISTS guest_study_level text,
  ADD COLUMN IF NOT EXISTS guest_topic text,
  ADD COLUMN IF NOT EXISTS session_type text NOT NULL DEFAULT 'consultation' CHECK (session_type IN ('consultation', 'paid_session')),
  ADD COLUMN IF NOT EXISTS expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS reminder_24h_sent boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS reminder_1h_sent boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS timezone text DEFAULT 'UTC';

ALTER TABLE public.bookings ALTER COLUMN mentor_id DROP NOT NULL;
ALTER TABLE public.bookings ALTER COLUMN service_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_bookings_cancellation_token ON public.bookings(cancellation_token);
CREATE INDEX IF NOT EXISTS idx_bookings_reminders ON public.bookings(starts_at, reminder_24h_sent, reminder_1h_sent)
  WHERE (status IN ('confirmed', 'pending_payment'));
CREATE INDEX IF NOT EXISTS idx_bookings_expires_at ON public.bookings(expires_at)
  WHERE (status = 'pending_payment');

ALTER TABLE public.program_applications
  ALTER COLUMN applicant_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS full_name text,
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS institution text,
  ADD COLUMN IF NOT EXISTS doctoral_stage text,
  ADD COLUMN IF NOT EXISTS completed_summary text,
  ADD COLUMN IF NOT EXISTS desired_outcomes text,
  ADD COLUMN IF NOT EXISTS preferred_start text,
  ADD COLUMN IF NOT EXISTS secure_payment_token text UNIQUE,
  ADD COLUMN IF NOT EXISTS secure_payment_url text;

CREATE INDEX IF NOT EXISTS idx_program_apps_email ON public.program_applications(email);
CREATE INDEX IF NOT EXISTS idx_program_apps_payment_token ON public.program_applications(secure_payment_token);

INSERT INTO public.settings (key, value, updated_at)
VALUES
  ('booking_min_notice_hours', '12'::jsonb, now()),
  ('booking_max_advance_days', '45'::jsonb, now()),
  ('booking_buffer_minutes', '10'::jsonb, now()),
  ('booking_default_meeting_url', '"https://meet.google.com/lookup/gradedge-consultation"'::jsonb, now()),
  ('admin_notification_email', '"admissions@gradedge.com"'::jsonb, now())
ON CONFLICT (key) DO UPDATE
  SET value = EXCLUDED.value, updated_at = now();

INSERT INTO public.availability_rules (weekday, start_time, end_time, timezone)
SELECT w, '09:00:00'::time, '17:00:00'::time, 'UTC'
FROM unnest(ARRAY[1, 2, 3, 4, 5]) AS w
WHERE NOT EXISTS (
  SELECT 1 FROM public.availability_rules WHERE mentor_id IS NULL AND weekday = w
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'bookings' AND policyname = 'Public insert for consultation bookings'
  ) THEN
    CREATE POLICY "Public insert for consultation bookings"
      ON public.bookings
      FOR INSERT
      TO public
      WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'bookings' AND policyname = 'Public access by cancellation token'
  ) THEN
    CREATE POLICY "Public access by cancellation token"
      ON public.bookings
      FOR SELECT
      TO public
      USING (cancellation_token IS NOT NULL);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'program_applications' AND policyname = 'Public submit program applications'
  ) THEN
    CREATE POLICY "Public submit program applications"
      ON public.program_applications
      FOR INSERT
      TO public
      WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'projects' AND policyname = 'Students create support requests'
  ) THEN
    CREATE POLICY "Students create support requests"
      ON public.projects
      FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = student_id);
  END IF;
END $$;


ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS customer_email text,
  ADD COLUMN IF NOT EXISTS customer_name text,
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS installment_total integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS installment_number integer NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_created_at ON public.payments(created_at DESC);

ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS amount_minor bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS customer_name text,
  ADD COLUMN IF NOT EXISTS customer_email text,
  ADD COLUMN IF NOT EXISTS items jsonb NOT NULL DEFAULT '[]'::jsonb;

INSERT INTO public.settings (key, value, updated_at)
VALUES
  ('business_legal_name', '"GradEdge Academic Solutions Ltd"'::jsonb, now()),
  ('business_address', '"Level 4, Academic Innovation Hub, Victoria Island, Lagos & Oxford Advisory Desk"'::jsonb, now()),
  ('business_tax_id', '"TIN-GE-2026-9481"'::jsonb, now()),
  ('business_finance_email', '"finance@gradedge.com"'::jsonb, now()),
  ('business_phone', '"+234 1 800 GRADEDGE"'::jsonb, now()),
  ('refund_policy_url', '"https://gradedge.com/legal/terms#refunds"'::jsonb, now())
ON CONFLICT (key) DO UPDATE
  SET value = EXCLUDED.value, updated_at = now();

INSERT INTO public.membership_plans (id, name, description, price_minor, currency, interval, perks, is_active)
VALUES
  (
    '00000000-0000-0000-0001-000000000001',
    'Scholar Membership (USD)',
    'Continuous monthly dissertation coaching, weekly written critique, and priority advisor access.',
    9500,
    'USD',
    'month',
    ARRAY['Up to 2 written draft critiques per month', 'Dedicated discipline advisor', 'Monthly 60-minute methodology call', 'Private workspace and code repo audit'],
    true
  ),
  (
    '00000000-0000-0000-0001-000000000002',
    'Scholar Membership (NGN)',
    'Continuous monthly dissertation coaching, weekly written critique, and priority advisor access.',
    4500000,
    'NGN',
    'month',
    ARRAY['Up to 2 written draft critiques per month', 'Dedicated discipline advisor', 'Monthly 60-minute methodology call', 'Private workspace and code repo audit'],
    true
  ),
  (
    '00000000-0000-0000-0001-000000000003',
    'Doctoral Fellow Membership (USD)',
    'Intensive dissertation completion suite with bi-weekly live coaching and unlimited syntax audits.',
    18000,
    'USD',
    'month',
    ARRAY['Bi-weekly 60-minute video coaching calls', 'Line-level developmental review across all chapters', 'Statistical syntax auditing (R, Python, SPSS, Stata)', 'Pre-defense mock examination clearance'],
    true
  ),
  (
    '00000000-0000-0000-0001-000000000004',
    'Doctoral Fellow Membership (NGN)',
    'Intensive dissertation completion suite with bi-weekly live coaching and unlimited syntax audits.',
    8500000,
    'NGN',
    'month',
    ARRAY['Bi-weekly 60-minute video coaching calls', 'Line-level developmental review across all chapters', 'Statistical syntax auditing (R, Python, SPSS, Stata)', 'Pre-defense mock examination clearance'],
    true
  )
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'payments' AND policyname = 'Students view own payments'
  ) THEN
    CREATE POLICY "Students view own payments"
      ON public.payments
      FOR SELECT
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'invoices' AND policyname = 'Students view own invoices'
  ) THEN
    CREATE POLICY "Students view own invoices"
      ON public.invoices
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.payments p
          WHERE p.id = invoices.payment_id AND p.user_id = auth.uid()
        )
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'payments' AND policyname = 'Service role full payments'
  ) THEN
    CREATE POLICY "Service role full payments"
      ON public.payments
      FOR ALL
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'invoices' AND policyname = 'Service role full invoices'
  ) THEN
    CREATE POLICY "Service role full invoices"
      ON public.invoices
      FOR ALL
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND schemaname = 'storage' AND policyname = 'Authenticated students view own invoices'
  ) THEN
    CREATE POLICY "Authenticated students view own invoices"
      ON storage.objects
      FOR SELECT
      TO authenticated
      USING (
        bucket_id = 'invoices' AND
        EXISTS (
          SELECT 1 FROM public.invoices inv
          JOIN public.payments p ON p.id = inv.payment_id
          WHERE p.user_id = auth.uid() AND (inv.pdf_url = name OR inv.number || '.pdf' = name)
        )
      );
  END IF;
END $$;


ALTER TABLE public.files
  ADD COLUMN IF NOT EXISTS version_label text NOT NULL DEFAULT 'v1.0',
  ADD COLUMN IF NOT EXISTS notes text;

CREATE INDEX IF NOT EXISTS idx_files_owner_id ON public.files(owner_id);
CREATE INDEX IF NOT EXISTS idx_files_project_id ON public.files(project_id);

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS notification_preferences jsonb NOT NULL DEFAULT '{
    "email_sessions": true,
    "email_messages": true,
    "email_billing": true,
    "marketing": false
  }'::jsonb;

CREATE TABLE IF NOT EXISTS public.mentor_change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  current_mentor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  reason text NOT NULL,
  preferred_disciplines text[] NOT NULL DEFAULT '{}',
  additional_notes text,
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'under_review', 'resolved', 'declined')),
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mentor_change_student ON public.mentor_change_requests(student_id);

INSERT INTO public.settings (key, value, updated_at)
VALUES
  ('mentor_matching_window', '"48 business hours"'::jsonb, now()),
  ('mentor_response_window', '"24 business hours (Monday–Friday, 9:00 AM – 6:00 PM)"'::jsonb, now()),
  ('data_export_retention_days', '30'::jsonb, now())
ON CONFLICT (key) DO UPDATE
  SET value = EXCLUDED.value, updated_at = now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'files' AND policyname = 'Students manage own files'
  ) THEN
    CREATE POLICY "Students manage own files"
      ON public.files
      FOR ALL
      TO authenticated
      USING (auth.uid() = owner_id)
      WITH CHECK (auth.uid() = owner_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'message_threads' AND policyname = 'Students view own threads'
  ) THEN
    CREATE POLICY "Students view own threads"
      ON public.message_threads
      FOR ALL
      TO authenticated
      USING (auth.uid() = student_id)
      WITH CHECK (auth.uid() = student_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'messages' AND policyname = 'Students manage thread messages'
  ) THEN
    CREATE POLICY "Students manage thread messages"
      ON public.messages
      FOR ALL
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.message_threads t
          WHERE t.id = messages.thread_id AND t.student_id = auth.uid()
        )
      )
      WITH CHECK (
        auth.uid() = sender_id AND
        EXISTS (
          SELECT 1 FROM public.message_threads t
          WHERE t.id = messages.thread_id AND t.student_id = auth.uid()
        )
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'mentor_change_requests' AND policyname = 'Students view own mentor change requests'
  ) THEN
    CREATE POLICY "Students view own mentor change requests"
      ON public.mentor_change_requests
      FOR SELECT
      TO authenticated
      USING (auth.uid() = student_id);

    CREATE POLICY "Students create mentor change requests"
      ON public.mentor_change_requests
      FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = student_id);
  END IF;
END $$;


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


CREATE TABLE IF NOT EXISTS public.cron_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('running', 'success', 'failed')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  completed_at TIMESTAMPTZ,
  duration_ms INTEGER,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_cron_runs_job_status ON public.cron_runs(job_name, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_cron_runs_status ON public.cron_runs(status);

ALTER TABLE public.cron_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view cron runs" ON public.cron_runs;
CREATE POLICY "Admins can view cron runs" ON public.cron_runs
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

ALTER TABLE public.integrity_flags ALTER COLUMN project_id DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'integrity_flags'
    AND column_name = 'message_id'
  ) THEN
    ALTER TABLE public.integrity_flags ADD COLUMN message_id UUID REFERENCES public.messages(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'integrity_flags'
    AND column_name = 'thread_id'
  ) THEN
    ALTER TABLE public.integrity_flags ADD COLUMN thread_id UUID REFERENCES public.message_threads(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'integrity_flags'
    AND column_name = 'message_excerpt'
  ) THEN
    ALTER TABLE public.integrity_flags ADD COLUMN message_excerpt TEXT;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_integrity_flags_message ON public.integrity_flags(message_id);
CREATE INDEX IF NOT EXISTS idx_integrity_flags_thread ON public.integrity_flags(thread_id);

DROP POLICY IF EXISTS "Users can raise integrity flags" ON public.integrity_flags;
CREATE POLICY "Users can raise integrity flags" ON public.integrity_flags
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = raised_by);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
    AND schemaname = 'public'
    AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
EXCEPTION
  WHEN undefined_object THEN NULL;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
    AND schemaname = 'public'
    AND tablename = 'messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
  END IF;
EXCEPTION
  WHEN undefined_object THEN NULL;
END $$;

INSERT INTO public.settings (key, value, updated_at)
VALUES
  ('mentor_response_window', '"24 business hours (Monday–Friday, 9:00 AM – 6:00 PM)"'::jsonb, now()),
  ('email_templates', '{
    "welcome": {
      "subject": "Welcome to GradEdge Academic Solutions",
      "intro": "Welcome to GradEdge. Our mission is to support your academic inquiry with methodological rigor, constructive critique, and scholarly integrity."
    },
    "consultation_confirmed": {
      "subject": "Consultation Confirmed: Academic Scoping Session",
      "intro": "Your 20-minute advisory consultation has been confirmed. A calendar invitation is attached for your convenience."
    },
    "accelerator_accepted": {
      "subject": "GradEdge Accelerator: Acceptance & Enrollment Offer",
      "intro": "We are pleased to inform you that your application for the Graduate Accelerator cohort has been approved by the advisory committee."
    },
    "mentor_assigned": {
      "subject": "Mentor Appointed: Welcome to Your Research Guidance",
      "intro": "We have matched your project with an academic mentor whose research specialization aligns with your methodological framework."
    }
  }'::jsonb, now())
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value, updated_at = now();


ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_super_admin boolean NOT NULL DEFAULT false;

UPDATE public.profiles
SET is_super_admin = true, role = 'admin', status = 'active'
WHERE LOWER(email) = 'musayefreedom@gmail.com';

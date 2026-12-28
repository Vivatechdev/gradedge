CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage audit_logs" ON public.audit_logs;
CREATE POLICY "Admins manage audit_logs"
  ON public.audit_logs FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS max_free_calls integer NOT NULL DEFAULT 2;

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS deadline text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_consultation_requires_student_id'
  ) THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_consultation_requires_student_id
      CHECK (session_type <> 'consultation' OR student_id IS NOT NULL) NOT VALID;
  END IF;
END $$;

DROP POLICY IF EXISTS "Public insert for consultation bookings" ON public.bookings;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'bookings' AND policyname = 'Authenticated users insert own consultation bookings'
  ) THEN
    DROP POLICY IF EXISTS "Authenticated users insert own consultation bookings" ON public.bookings;
CREATE POLICY "Authenticated users insert own consultation bookings" ON public.bookings
      FOR INSERT
      TO authenticated
      WITH CHECK (student_id = auth.uid());
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('student', 'applicant', 'mentor', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role)
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own roles" ON public.user_roles;
CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage user_roles" ON public.user_roles;
CREATE POLICY "Admins manage user_roles" ON public.user_roles FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE OR REPLACE FUNCTION public.user_has_role(uid uuid, target_role text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = uid AND role = target_role
  ) OR EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = uid AND role = target_role
  );
$$;

INSERT INTO public.settings (key, value, updated_at)
VALUES
  ('mentor_share_percent', '70'::jsonb, now()),
  ('reapply_after_months', '6'::jsonb, now()),
  ('quiz_pass_mark', '80'::jsonb, now()),
  ('probation_days', '30'::jsonb, now()),
  ('id_retention_days', '30'::jsonb, now()),
  ('application_expiry_days', '30'::jsonb, now())
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.mentor_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN (
    'draft', 'submitted', 'under_review', 'info_needed', 'shortlisted',
    'id_pending', 'id_verified', 'id_failed', 'agreement_sent',
    'agreement_signed', 'training', 'profile_setup', 'payout_setup',
    'pending_activation', 'active', 'waitlisted', 'declined', 'withdrawn'
  )),
  current_step integer NOT NULL DEFAULT 1,
  primary_email text NOT NULL DEFAULT '',
  secondary_email text,
  academic_email text,
  academic_email_verified boolean NOT NULL DEFAULT false,
  academic_verify_token text,
  full_name text NOT NULL DEFAULT '',
  display_first_name text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT '',
  timezone text NOT NULL DEFAULT 'UTC',
  languages text[] NOT NULL DEFAULT '{}',
  highest_degree text NOT NULL DEFAULT '',
  field text NOT NULL DEFAULT '',
  institution text NOT NULL DEFAULT '',
  institution_country text NOT NULL DEFAULT '',
  degree_year integer,
  "current_role" text NOT NULL DEFAULT '',
  employer text NOT NULL DEFAULT '',
  profile_links jsonb NOT NULL DEFAULT '[]'::jsonb,
  disciplines text[] NOT NULL DEFAULT '{}',
  sub_fields text NOT NULL DEFAULT '',
  methods text[] NOT NULL DEFAULT '{}',
  software jsonb NOT NULL DEFAULT '[]'::jsonb,
  study_levels text[] NOT NULL DEFAULT '{}',
  services_offered text[] NOT NULL DEFAULT '{}',
  supervision_years integer,
  students_mentored_range text NOT NULL DEFAULT '',
  publications_range text NOT NULL DEFAULT '',
  publication_links text[] NOT NULL DEFAULT '{}',
  editing_coaching_experience text NOT NULL DEFAULT '',
  weekly_hours integer,
  max_students integer,
  preferred_times text NOT NULL DEFAULT '',
  start_date text NOT NULL DEFAULT '',
  feedback_turnaround_commitment boolean NOT NULL DEFAULT false,
  conflict_institutions text NOT NULL DEFAULT '',
  declaration_truthful boolean NOT NULL DEFAULT false,
  declaration_id_consent boolean NOT NULL DEFAULT false,
  declaration_code_of_conduct boolean NOT NULL DEFAULT false,
  signature_name text NOT NULL DEFAULT '',
  submitted_at timestamptz,
  decided_at timestamptz,
  decision_reason text,
  reapply_after timestamptz,
  reviewer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mentor_apps_user_id ON public.mentor_applications(user_id);
CREATE INDEX IF NOT EXISTS idx_mentor_apps_status ON public.mentor_applications(status);
DROP TRIGGER IF EXISTS set_mentor_applications_updated_at ON public.mentor_applications;
CREATE TRIGGER set_mentor_applications_updated_at BEFORE UPDATE ON public.mentor_applications
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.mentor_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Applicants read own mentor_applications" ON public.mentor_applications;
CREATE POLICY "Applicants read own mentor_applications" ON public.mentor_applications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Applicants insert own mentor_applications" ON public.mentor_applications;
CREATE POLICY "Applicants insert own mentor_applications" ON public.mentor_applications FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Applicants update own draft mentor_applications" ON public.mentor_applications;
CREATE POLICY "Applicants update own draft mentor_applications" ON public.mentor_applications FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

CREATE TABLE IF NOT EXISTS public.application_qualifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.mentor_applications(id) ON DELETE CASCADE,
  degree text NOT NULL,
  field text NOT NULL,
  institution text NOT NULL,
  institution_country text NOT NULL DEFAULT '',
  degree_year integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_app_quals_app_id ON public.application_qualifications(application_id);
ALTER TABLE public.application_qualifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Applicants manage own application_qualifications" ON public.application_qualifications;
CREATE POLICY "Applicants manage own application_qualifications" ON public.application_qualifications FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.id = application_id AND (ma.user_id = auth.uid() OR public.is_admin())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.id = application_id AND (ma.user_id = auth.uid() OR public.is_admin())
    )
  );

CREATE TABLE IF NOT EXISTS public.application_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.mentor_applications(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('degree_certificate', 'cv')),
  file_path text NOT NULL,
  file_name text NOT NULL DEFAULT '',
  mime_type text NOT NULL DEFAULT '',
  size_bytes bigint,
  status text NOT NULL DEFAULT 'uploaded' CHECK (status IN ('uploaded', 'verified', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_app_docs_app_id ON public.application_documents(application_id);
ALTER TABLE public.application_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Applicants manage own application_documents" ON public.application_documents;
CREATE POLICY "Applicants manage own application_documents" ON public.application_documents FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.id = application_id AND (ma.user_id = auth.uid() OR public.is_admin())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.id = application_id AND (ma.user_id = auth.uid() OR public.is_admin())
    )
  );

CREATE TABLE IF NOT EXISTS public.application_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.mentor_applications(id) ON DELETE CASCADE,
  question_key text NOT NULL,
  answer_text text NOT NULL DEFAULT '',
  score_judgment integer CHECK (score_judgment BETWEEN 1 AND 5),
  score_clarity integer CHECK (score_clarity BETWEEN 1 AND 5),
  score_boundaries integer CHECK (score_boundaries BETWEEN 1 AND 5),
  reviewer_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (application_id, question_key)
);

CREATE INDEX IF NOT EXISTS idx_app_answers_app_id ON public.application_answers(application_id);
ALTER TABLE public.application_answers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Applicants manage own application_answers" ON public.application_answers;
CREATE POLICY "Applicants manage own application_answers" ON public.application_answers FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.id = application_id AND (ma.user_id = auth.uid() OR public.is_admin())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.id = application_id AND (ma.user_id = auth.uid() OR public.is_admin())
    )
  );

CREATE TABLE IF NOT EXISTS public.application_referees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.mentor_applications(id) ON DELETE CASCADE,
  name text NOT NULL,
  role text NOT NULL,
  institution text NOT NULL,
  relationship text NOT NULL,
  contact text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_app_referees_app_id ON public.application_referees(application_id);
ALTER TABLE public.application_referees ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Applicants manage own application_referees" ON public.application_referees;
CREATE POLICY "Applicants manage own application_referees" ON public.application_referees FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.id = application_id AND (ma.user_id = auth.uid() OR public.is_admin())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.id = application_id AND (ma.user_id = auth.uid() OR public.is_admin())
    )
  );

CREATE TABLE IF NOT EXISTS public.application_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.mentor_applications(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_app_events_app_id ON public.application_events(application_id);
ALTER TABLE public.application_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Applicants read own application_events" ON public.application_events;
CREATE POLICY "Applicants read own application_events" ON public.application_events FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.id = application_id AND (ma.user_id = auth.uid() OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "Applicants insert own application_events" ON public.application_events;
CREATE POLICY "Applicants insert own application_events" ON public.application_events FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.id = application_id AND (ma.user_id = auth.uid() OR public.is_admin())
    )
  );

CREATE TABLE IF NOT EXISTS public.application_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.mentor_applications(id) ON DELETE CASCADE,
  flag_type text NOT NULL,
  reason text NOT NULL,
  matched_application_id uuid REFERENCES public.mentor_applications(id) ON DELETE SET NULL,
  resolved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_app_flags_app_id ON public.application_flags(application_id);
ALTER TABLE public.application_flags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage application_flags" ON public.application_flags;
CREATE POLICY "Admins manage application_flags" ON public.application_flags FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.email_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient text NOT NULL,
  template_key text NOT NULL,
  subject text NOT NULL,
  status text NOT NULL DEFAULT 'sent',
  related_entity text,
  related_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.email_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read email_log" ON public.email_log;
CREATE POLICY "Admins read email_log" ON public.email_log FOR SELECT
  TO authenticated
  USING (public.is_admin());

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'application-docs',
    'application-docs',
    false,
    10485760,
    ARRAY['application/pdf', 'image/jpeg', 'image/png']
  ),
  (
    'id-verification',
    'id-verification',
    false,
    10485760,
    ARRAY['application/pdf', 'image/jpeg', 'image/png']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Applicants upload own application-docs" ON storage.objects;
CREATE POLICY "Applicants upload own application-docs" ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'application-docs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Applicants read own application-docs" ON storage.objects;
CREATE POLICY "Applicants read own application-docs" ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'application-docs'
    AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin())
  );

DROP POLICY IF EXISTS "Admins manage id-verification objects" ON storage.objects;
CREATE POLICY "Admins manage id-verification objects" ON storage.objects FOR ALL
  TO authenticated
  USING (bucket_id = 'id-verification' AND public.is_admin())
  WITH CHECK (bucket_id = 'id-verification' AND public.is_admin());

ALTER TABLE public.mentor_applications
  ADD COLUMN IF NOT EXISTS invite_token text,
  ADD COLUMN IF NOT EXISTS invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS pre_approved_steps text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS pre_approved_reason text,
  ADD COLUMN IF NOT EXISTS id_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS id_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS id_provider text,
  ADD COLUMN IF NOT EXISTS id_reference text,
  ADD COLUMN IF NOT EXISTS id_reviewer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS id_decision_reason text,
  ADD COLUMN IF NOT EXISTS id_retry_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS id_images_deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS agreement_version text,
  ADD COLUMN IF NOT EXISTS agreement_signed_at timestamptz,
  ADD COLUMN IF NOT EXISTS agreement_signature_name text,
  ADD COLUMN IF NOT EXISTS agreement_ip text,
  ADD COLUMN IF NOT EXISTS agreement_ua_hash text,
  ADD COLUMN IF NOT EXISTS agreement_pdf_path text,
  ADD COLUMN IF NOT EXISTS training_completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS quiz_passed_at timestamptz,
  ADD COLUMN IF NOT EXISTS quiz_last_score integer,
  ADD COLUMN IF NOT EXISTS quiz_last_attempt_at timestamptz,
  ADD COLUMN IF NOT EXISTS withdrawal_reason text,
  ADD COLUMN IF NOT EXISTS withdrawn_at timestamptz,
  ADD COLUMN IF NOT EXISTS deletion_requested_at timestamptz,
  ADD COLUMN IF NOT EXISTS internal_notes text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS scenario_score_avg numeric(3,2);

CREATE INDEX IF NOT EXISTS idx_mentor_apps_status_submitted
  ON public.mentor_applications(status, submitted_at DESC NULLS LAST, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mentor_apps_country
  ON public.mentor_applications(country);
CREATE INDEX IF NOT EXISTS idx_mentor_apps_score
  ON public.mentor_applications(scenario_score_avg DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_mentor_apps_disciplines_gin
  ON public.mentor_applications USING GIN (disciplines);
CREATE UNIQUE INDEX IF NOT EXISTS idx_mentor_apps_invite_token
  ON public.mentor_applications(invite_token) WHERE invite_token IS NOT NULL;

INSERT INTO public.settings (key, value, updated_at)
VALUES
  ('payout_schedule_text', '"Bi-weekly on the 1st and 15th of each month"'::jsonb, now())
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.application_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.mentor_applications(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  sender_role text NOT NULL CHECK (sender_role IN ('admin', 'applicant')),
  message text NOT NULL,
  attachment_paths jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_app_messages_app_id ON public.application_messages(application_id, created_at ASC);
ALTER TABLE public.application_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Applicants and admins read application_messages" ON public.application_messages;
CREATE POLICY "Applicants and admins read application_messages" ON public.application_messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.id = application_id AND (ma.user_id = (SELECT auth.uid()) OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "Applicants and admins insert application_messages" ON public.application_messages;
CREATE POLICY "Applicants and admins insert application_messages" ON public.application_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.id = application_id AND (ma.user_id = (SELECT auth.uid()) OR public.is_admin())
    )
  );

CREATE TABLE IF NOT EXISTS public.application_id_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.mentor_applications(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'manual',
  reference text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'failed', 'needs_review')),
  consent_captured_at timestamptz NOT NULL,
  id_document_path text,
  selfie_path text,
  reviewer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  decision_reason text,
  decided_at timestamptz,
  images_deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_app_idv_app_id ON public.application_id_verifications(application_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_app_idv_retention
  ON public.application_id_verifications(decided_at)
  WHERE images_deleted_at IS NULL AND decided_at IS NOT NULL;

ALTER TABLE public.application_id_verifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Applicants read own id verification status" ON public.application_id_verifications;
CREATE POLICY "Applicants read own id verification status" ON public.application_id_verifications FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.id = application_id AND (ma.user_id = (SELECT auth.uid()) OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "Shortlisted applicants create own id verification" ON public.application_id_verifications;
CREATE POLICY "Shortlisted applicants create own id verification" ON public.application_id_verifications FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.id = application_id
        AND ma.user_id = (SELECT auth.uid())
        AND ma.status IN ('shortlisted', 'id_pending', 'id_failed')
    )
  );

DROP POLICY IF EXISTS "Admins update id verifications" ON public.application_id_verifications;
CREATE POLICY "Admins update id verifications" ON public.application_id_verifications FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Shortlisted applicants upload own id-verification" ON storage.objects;
CREATE POLICY "Shortlisted applicants upload own id-verification" ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'id-verification'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.user_id = (SELECT auth.uid())
        AND ma.status IN ('shortlisted', 'id_pending', 'id_failed')
    )
  );

DROP POLICY IF EXISTS "Applicants read own id-verification objects" ON storage.objects;
CREATE POLICY "Applicants read own id-verification objects" ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'id-verification'
    AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR public.is_admin())
  );

DROP POLICY IF EXISTS "Applicants read own application email_log" ON public.email_log;
CREATE POLICY "Applicants read own application email_log" ON public.email_log FOR SELECT
  TO authenticated
  USING (
    related_entity = 'mentor_application'
    AND EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.id = related_id AND ma.user_id = (SELECT auth.uid())
    )
  );

CREATE TABLE IF NOT EXISTS public.mentor_agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version text NOT NULL UNIQUE,
  title text NOT NULL,
  body_markdown text NOT NULL,
  is_draft boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.mentor_agreements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users read active mentor_agreements" ON public.mentor_agreements;
CREATE POLICY "Authenticated users read active mentor_agreements" ON public.mentor_agreements FOR SELECT
  TO authenticated
  USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage mentor_agreements" ON public.mentor_agreements;
CREATE POLICY "Admins manage mentor_agreements" ON public.mentor_agreements FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());


CREATE TABLE IF NOT EXISTS public.mentor_training_modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  sort_order integer NOT NULL DEFAULT 1,
  body_markdown text NOT NULL,
  is_published boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.mentor_training_modules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated read published training modules" ON public.mentor_training_modules;
CREATE POLICY "Authenticated read published training modules" ON public.mentor_training_modules FOR SELECT
  TO authenticated
  USING (is_published = true OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage training modules" ON public.mentor_training_modules;
CREATE POLICY "Admins manage training modules" ON public.mentor_training_modules FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.mentor_quiz_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id uuid NOT NULL REFERENCES public.mentor_training_modules(id) ON DELETE CASCADE,
  question text NOT NULL,
  options jsonb NOT NULL,
  correct_index integer NOT NULL,
  explanation text NOT NULL,
  sort_order integer NOT NULL DEFAULT 1
);

ALTER TABLE public.mentor_quiz_questions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated read quiz questions" ON public.mentor_quiz_questions;
CREATE POLICY "Authenticated read quiz questions" ON public.mentor_quiz_questions FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins manage quiz questions" ON public.mentor_quiz_questions;
CREATE POLICY "Admins manage quiz questions" ON public.mentor_quiz_questions FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.mentor_training_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.mentor_applications(id) ON DELETE CASCADE,
  module_id uuid NOT NULL REFERENCES public.mentor_training_modules(id) ON DELETE CASCADE,
  completed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (application_id, module_id)
);

ALTER TABLE public.mentor_training_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Applicants manage own training progress" ON public.mentor_training_progress;
CREATE POLICY "Applicants manage own training progress" ON public.mentor_training_progress FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.id = application_id AND (ma.user_id = (SELECT auth.uid()) OR public.is_admin())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.id = application_id AND (ma.user_id = (SELECT auth.uid()) OR public.is_admin())
    )
  );

CREATE TABLE IF NOT EXISTS public.mentor_quiz_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.mentor_applications(id) ON DELETE CASCADE,
  score_percent integer NOT NULL,
  passed boolean NOT NULL,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  attempted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mentor_quiz_attempts_app
  ON public.mentor_quiz_attempts(application_id, attempted_at DESC);

ALTER TABLE public.mentor_quiz_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Applicants read and insert own quiz attempts" ON public.mentor_quiz_attempts;
CREATE POLICY "Applicants read and insert own quiz attempts" ON public.mentor_quiz_attempts FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.id = application_id AND (ma.user_id = (SELECT auth.uid()) OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "Applicants insert own quiz attempts" ON public.mentor_quiz_attempts;
CREATE POLICY "Applicants insert own quiz attempts" ON public.mentor_quiz_attempts FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.mentor_applications ma
      WHERE ma.id = application_id AND (ma.user_id = (SELECT auth.uid()) OR public.is_admin())
    )
  );


CREATE TABLE IF NOT EXISTS public.mentor_email_templates (
  template_key text PRIMARY KEY,
  name text NOT NULL,
  subject text NOT NULL,
  body_html text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.mentor_email_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage mentor_email_templates" ON public.mentor_email_templates;
CREATE POLICY "Admins manage mentor_email_templates" ON public.mentor_email_templates FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

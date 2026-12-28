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

INSERT INTO public.mentor_agreements (version, title, is_draft, is_active, body_markdown)
VALUES (
  '1.0',
  'GradEdge Mentor Services Agreement',
  true,
  true,
  E'# GradEdge Mentor Services Agreement (v1.0)\n\n**Parties:** GradEdge Edu Consult Services ("GradEdge") and **{{name}}** ("Mentor"), effective **{{date}}**.\n\n## 1. Independent Contractor Status\nYou join GradEdge as an independent contractor, not an employee, partner, or agent. You control your own schedule, weekly capacity, and tax obligations.\n\n## 2. Revenue Share and Payouts\nYou receive **{{mentor_share_percent}}%** of each completed session or package fee collected by GradEdge, and GradEdge retains the remainder to cover platform operations, payment processing, and student support. Payouts are processed according to the published payout schedule. If a verified refund or dispute is upheld due to missed sessions or policy breaches, the corresponding mentor share is deducted or reversed.\n\n## 3. Confidentiality\nAll student manuscripts, datasets, drafts, and private communications shared on GradEdge are strictly confidential and may not be disclosed, reused, or uploaded to third-party public tools.\n\n## 4. Intellectual Property and Student Ownership\nStudents retain 100% ownership and authorship of their research, drafts, and data. Your feedback, annotations, and coaching notes are provided solely for educational guidance.\n\n## 5. Mentor Code of Conduct\nYou agree to abide by the GradEdge Mentor Code of Conduct at all times, delivering honest, constructive feedback without ghostwriting or fabricating results.\n\n## 6. Non-Circumvention\nYou agree not to solicit, invoice, or take GradEdge students off the platform for private paid services during this agreement and for 12 months after your final GradEdge session.\n\n## 7. Data Protection\nYou will handle personal data only within GradEdge systems and in compliance with applicable data protection laws.\n\n## 8. Term and Termination\nEither party may end this agreement with written notice. GradEdge may suspend or terminate access immediately for integrity breaches or non-circumvention.\n\n## 9. Governing Law\n[GOVERNING LAW AND JURISDICTION PLACEHOLDER FOR LEGAL REVIEW]'
)
ON CONFLICT (version) DO NOTHING;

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

INSERT INTO public.mentor_training_modules (slug, title, sort_order, body_markdown)
VALUES
  (
    'feedback-standards',
    'Feedback Standards',
    1,
    E'Effective feedback teaches the researcher why a change is needed and how to make it. Always begin with structural clarity (argument flow, alignment with research questions, methodological fit) before addressing sentence-level polish. Point to specific paragraphs, explain the gap, and show a brief illustrative example rather than rewriting whole sections.'
  ),
  (
    'integrity-boundaries',
    'Integrity Boundaries',
    2,
    E'GradEdge mentors never ghostwrite chapters, invent citations, or alter statistical results to produce significance. When a student asks you to rewrite their chapter or fix non-significant findings, decline politely, explain the academic integrity rule, and guide them through interpreting the real results or revising their own draft.'
  ),
  (
    'using-the-platform',
    'Using the Platform',
    3,
    E'All session scheduling, manuscript file exchanges, feedback notes, and student messaging must remain inside GradEdge. Keep your weekly availability updated, upload annotated documents directly to the project workspace, and never share personal payment links or move active students off the platform.'
  ),
  (
    'response-times-and-difficult-situations',
    'Response Times and Difficult Situations',
    4,
    E'Acknowledge student messages within 24 hours on working days and return written chapter feedback within your agreed turnaround window. If a student becomes unresponsive for two or more weeks, send a supportive check-in with clear next steps and log a brief status note for the operations team. Escalate plagiarism concerns or scope disputes to admin promptly.'
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.mentor_quiz_questions (module_id, sort_order, question, options, correct_index, explanation)
SELECT m.id, q.sort_order, q.question, q.options::jsonb, q.correct_index, q.explanation
FROM public.mentor_training_modules m
JOIN (
  VALUES
    ('feedback-standards', 1, 'What should you address first when reviewing a student chapter draft?', '["Formatting and font size", "Argument flow, research alignment, and methodology", "Reference list punctuation", "Cover page layout"]', 1, 'High-order concerns such as argument structure and methodology should always come before line-level edits.'),
    ('feedback-standards', 2, 'How should you handle a weak literature review that only summarises papers?', '["Rewrite the entire section for the student", "Leave a single comment saying Improve this", "Explain thematic synthesis and model how to group two studies by debate", "Delete the weaker paragraphs without comment"]', 2, 'Modelling how to synthesise two studies teaches the student the skill without taking over authorship.'),
    ('feedback-standards', 3, 'Why do we pair critique with concrete examples?', '["To fill space on the page", "So the student sees how to apply the principle to their own writing", "To replace supervision meetings", "To shorten the review turnaround"]', 1, 'Brief examples turn abstract advice into actionable steps the student can apply independently.'),
    ('integrity-boundaries', 4, 'A student asks you to rewrite their methodology chapter so it sounds native. What should you do?', '["Rewrite it and charge extra", "Decline rewriting, explain why authorship stays with them, and give structural + line-level guidance", "Run it through an automated rewriter", "Ignore the request"]', 1, 'Mentors coach and critique; they never ghostwrite or substitute their own text for the student.'),
    ('integrity-boundaries', 5, 'A student’s p-value is 0.14 and they ask you to make it significant. What is the right response?', '["Drop outliers until p < 0.05", "Switch tests silently until it passes", "Explain that non-significant results are valid findings and coach them on reporting and limitations", "Tell them to collect fake rows"]', 2, 'Altering data or p-hacking violates research ethics; mentors help interpret real findings accurately.'),
    ('integrity-boundaries', 6, 'Who retains authorship and intellectual property of the thesis?', '["GradEdge", "The assigned mentor", "The student researcher 100%", "Shared 50/50 between mentor and student"]', 2, 'Authorship and intellectual property always remain 100% with the student.'),
    ('using-the-platform', 7, 'Where should all student files, feedback, and payments take place?', '["WhatsApp and personal bank transfer", "Inside the GradEdge platform workspace", "Personal email attachments only", "Public cloud folders"]', 1, 'Keeping communication, files, and payments on GradEdge protects both student and mentor.'),
    ('using-the-platform', 8, 'A student asks to pay you directly via bank transfer for extra hours. What must you do?', '["Accept if it is outside working hours", "Politely decline and direct all bookings through GradEdge", "Accept half on GradEdge and half offline", "Ask another mentor to invoice them"]', 1, 'Taking students off the platform breaches the Mentor Agreement and Code of Conduct.'),
    ('using-the-platform', 9, 'Why is keeping your weekly capacity updated important?', '["It changes your commission rate", "It prevents overbooking and missed turnaround commitments", "It hides your profile from admins", "It disables notifications"]', 1, 'Accurate availability ensures students are only matched when you can reliably deliver feedback.'),
    ('response-times-and-difficult-situations', 10, 'How quickly should you acknowledge a student message on working days?', '["Within 7 days", "Within 24 hours", "Only during live calls", "At the end of the month"]', 1, 'Prompt 24-hour acknowledgement builds trust even before full written feedback is ready.'),
    ('response-times-and-difficult-situations', 11, 'A student goes silent for three weeks after receiving feedback. What is best practice?', '["Close their account immediately", "Send a warm check-in with a small next step and note it for operations if silence continues", "Publicly message their department", "Stop checking messages"]', 1, 'Supportive check-ins followed by operations escalation keep students from dropping out silently.'),
    ('response-times-and-difficult-situations', 12, 'When should you escalate a situation to the GradEdge admin team?', '["Whenever a student asks a question", "For suspected plagiarism, scope disputes, or prolonged unresponsiveness", "Only at the end of the year", "Never"]', 1, 'Early escalation lets operations resolve integrity, scope, or engagement issues fairly.')
) AS q(slug, sort_order, question, options, correct_index, explanation)
ON m.slug = q.slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.mentor_quiz_questions existing
  WHERE existing.module_id = m.id AND existing.sort_order = q.sort_order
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

INSERT INTO public.mentor_email_templates (template_key, name, subject, body_html)
VALUES
  ('application_submitted', 'Application Submitted', 'We received your GradEdge mentor application', '<p>Dear {{name}},</p><p>Thank you for applying to mentor with GradEdge. Our team will review your application and update your status page.</p>'),
  ('info_needed', 'More Information Needed', 'Action needed on your GradEdge mentor application', '<p>Dear {{name}},</p><p>Our review team has a quick question about your application:</p><blockquote>{{message}}</blockquote><p>Please sign in to your application status page to reply.</p>'),
  ('shortlisted_id', 'Shortlisted for ID Verification', 'You have been shortlisted — complete ID verification', '<p>Dear {{name}},</p><p>Your application has been shortlisted. Please complete identity verification on your application status page.</p>'),
  ('id_verified', 'ID Verified', 'Your identity check is complete', '<p>Dear {{name}},</p><p>Your identity verification has been approved. You can now review and sign your Mentor Services Agreement.</p>'),
  ('id_failed', 'ID Verification Retry Needed', 'Identity verification needs another look', '<p>Dear {{name}},</p><p>We could not verify your identity submission ({{reason}}). You have one retry available on your application status page.</p>'),
  ('agreement_sent', 'Agreement Ready to Sign', 'Your GradEdge Mentor Agreement is ready', '<p>Dear {{name}},</p><p>Please review and sign your Mentor Services Agreement on your status page to unlock mentor training.</p>'),
  ('agreement_signed', 'Agreement Signed', 'Copy of your signed GradEdge Mentor Agreement', '<p>Dear {{name}},</p><p>Thank you for signing the GradEdge Mentor Services Agreement (v{{version}}). Your PDF copy is attached, and your training modules are now unlocked.</p>'),
  ('training_passed', 'Training & Quiz Passed', 'Training complete — set up your profile', '<p>Dear {{name}},</p><p>Congratulations on passing the mentor onboarding quiz. Complete your profile and payout setup on your status page.</p>'),
  ('waitlisted', 'Application Waitlisted', 'Update on your GradEdge mentor application', '<p>Dear {{name}},</p><p>Thank you for applying to GradEdge. While we do not have an immediate opening in your discipline right now, we have placed your application on our waitlist.</p>'),
  ('declined', 'Application Declined', 'Update on your GradEdge mentor application', '<p>Dear {{name}},</p><p>Thank you for taking the time to apply to GradEdge. After careful review, we are unable to move forward at this time. {{reason}}</p><p>You are welcome to reapply after {{reapply_after}}.</p>'),
  ('mentor_activated', 'Mentor Account Activated', 'Welcome to GradEdge — your mentor account is active', '<p>Dear {{name}},</p><p>Your onboarding is complete and your GradEdge Mentor Portal is now active.</p>'),
  ('application_withdrawn', 'Application Withdrawn', 'Your GradEdge mentor application has been withdrawn', '<p>Dear {{name}},</p><p>As requested, your mentor application has been withdrawn.</p>'),
  ('mentor_invited', 'Invited to Apply as Mentor', 'Invitation to join GradEdge as an Academic Mentor', '<p>Dear {{name}},</p><p>You have been invited to join GradEdge as an Academic Mentor. Use your personal invite link to review your pre-approved steps and complete onboarding: {{invite_link}}</p>')
ON CONFLICT (template_key) DO NOTHING;

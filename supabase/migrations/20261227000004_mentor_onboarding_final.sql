-- ==============================================================================
-- MIGRATION: Mentor Onboarding Portal (Final Part - M3)
-- Private mentor profiles, encrypted payout accounts, probation & directory,
-- reminder idempotency, privacy anonymisation/legal hold, and full email templates.
-- ==============================================================================

-- 1. EXTEND MENTORS TABLE (Strictly private; never publicly exposed)
ALTER TABLE public.mentors
  ADD COLUMN IF NOT EXISTS application_id uuid REFERENCES public.mentor_applications(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'probation' CHECK (status IN ('probation', 'active', 'paused', 'offboarded')),
  ADD COLUMN IF NOT EXISTS display_first_name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS short_bio text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS study_levels text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS languages text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS services_offered text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS max_active_students integer NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS weekly_hours integer NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS mentor_share_percent integer NOT NULL DEFAULT 70,
  ADD COLUMN IF NOT EXISTS probation_ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS probation_notes text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS profile_approval_status text NOT NULL DEFAULT 'approved' CHECK (profile_approval_status IN ('pending', 'approved', 'changes_requested')),
  ADD COLUMN IF NOT EXISTS profile_review_notes text,
  ADD COLUMN IF NOT EXISTS pause_reason text,
  ADD COLUMN IF NOT EXISTS offboard_reason text,
  ADD COLUMN IF NOT EXISTS offboard_checklist jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_mentors_status_created ON public.mentors(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mentors_disciplines_gin ON public.mentors USING GIN (disciplines);
CREATE INDEX IF NOT EXISTS idx_mentors_capacity ON public.mentors(max_active_students);

ALTER TABLE public.mentors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Mentors and admins read private mentors" ON public.mentors;
CREATE POLICY "Mentors and admins read private mentors"
  ON public.mentors FOR SELECT
  TO authenticated
  USING (profile_id = (SELECT auth.uid()) OR public.is_admin());

DROP POLICY IF EXISTS "Mentors update own profile and admins manage all" ON public.mentors;
CREATE POLICY "Mentors update own profile and admins manage all"
  ON public.mentors FOR ALL
  TO authenticated
  USING (profile_id = (SELECT auth.uid()) OR public.is_admin())
  WITH CHECK (profile_id = (SELECT auth.uid()) OR public.is_admin());

-- 2. ENCRYPTED MENTOR PAYOUT ACCOUNTS (Only last4 stored in plaintext)
CREATE TABLE IF NOT EXISTS public.mentor_payout_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  application_id uuid REFERENCES public.mentor_applications(id) ON DELETE SET NULL,
  country text NOT NULL,
  bank_name text NOT NULL,
  bank_code text,
  account_name text NOT NULL,
  account_number_encrypted text NOT NULL,
  account_number_last4 text NOT NULL,
  tax_id_encrypted text,
  paystack_recipient_code text,
  provider_mode text NOT NULL DEFAULT 'stub',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_mentor_payout_accounts_updated_at
  BEFORE UPDATE ON public.mentor_payout_accounts
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.mentor_payout_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Mentors read own payout account and admins manage all"
  ON public.mentor_payout_accounts FOR SELECT
  TO authenticated
  USING (mentor_id = (SELECT auth.uid()) OR public.is_admin());

CREATE POLICY "Mentors upsert own payout account and admins manage all"
  ON public.mentor_payout_accounts FOR ALL
  TO authenticated
  USING (mentor_id = (SELECT auth.uid()) OR public.is_admin())
  WITH CHECK (mentor_id = (SELECT auth.uid()) OR public.is_admin());

-- 3. EXTEND MENTOR_APPLICATIONS FOR PROFILE APPROVAL, REMINDERS & PRIVACY RETENTION
ALTER TABLE public.mentor_applications
  ADD COLUMN IF NOT EXISTS profile_headline text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS profile_bio text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS profile_photo_path text,
  ADD COLUMN IF NOT EXISTS profile_approval_status text NOT NULL DEFAULT 'pending' CHECK (profile_approval_status IN ('pending', 'approved', 'changes_requested')),
  ADD COLUMN IF NOT EXISTS profile_review_notes text,
  ADD COLUMN IF NOT EXISTS reminder_stage_sent jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS legal_hold boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS anonymised_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_mentor_apps_anonymise
  ON public.mentor_applications(decided_at)
  WHERE status = 'declined' AND anonymised_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_mentor_apps_deletion_req
  ON public.mentor_applications(deletion_requested_at)
  WHERE deletion_requested_at IS NOT NULL AND legal_hold = false;

-- 4. SEED COMPLETE EMAIL TEMPLATES (Plain, warm wording, zero em dashes)
INSERT INTO public.mentor_email_templates (template_key, name, subject, body_html)
VALUES
  ('verify_email', 'Verify Your Email', 'Verify your email for GradEdge', '<p>Hello {{name}},</p><p>Please verify your email address to continue your GradEdge mentor application.</p>'),
  ('application_incomplete_day1', 'Incomplete Application Reminder (Day 1)', 'Finish your GradEdge mentor application', '<p>Hello {{name}},</p><p>You started a GradEdge mentor application yesterday. Your progress is saved, and you can pick up right where you left off.</p>'),
  ('application_incomplete_day3', 'Incomplete Application Reminder (Day 3)', 'Your GradEdge mentor application is waiting', '<p>Hello {{name}},</p><p>Just a gentle reminder that your mentor application draft is saved and ready whenever you are.</p>'),
  ('application_incomplete_day7', 'Incomplete Application Reminder (Day 7)', 'Complete your GradEdge mentor application', '<p>Hello {{name}},</p><p>Your GradEdge mentor application draft is still open. Sign in anytime to finish and submit it.</p>'),
  ('application_expired', 'Draft Application Expired', 'Your GradEdge mentor application draft has expired', '<p>Hello {{name}},</p><p>Because your mentor application draft was inactive for {{expiry_days}} days, it has expired. You are welcome to start a fresh application anytime.</p>'),
  ('id_received', 'ID Documents Received', 'We received your identity verification documents', '<p>Hello {{name}},</p><p>Thank you for uploading your identity documents. Our team is reviewing them and will update your status page soon.</p>'),
  ('training_unlocked', 'Training Modules Unlocked', 'Your GradEdge mentor training is ready', '<p>Hello {{name}},</p><p>Your mentor training modules and onboarding quiz are now unlocked on your application status page.</p>'),
  ('training_retry', 'Quiz Attempt Summary', 'Your GradEdge onboarding quiz result', '<p>Hello {{name}},</p><p>You scored {{score}}% (pass mark: {{pass_mark}}%). You can review the modules and retake the quiz after the 1-hour cooldown.</p>'),
  ('profile_approved', 'Mentor Profile Approved', 'Your mentor profile has been approved', '<p>Hello {{name}},</p><p>Your mentor profile and bio have been approved by our review team.</p>'),
  ('profile_changes_requested', 'Mentor Profile Changes Requested', 'Please update your mentor profile', '<p>Hello {{name}},</p><p>Our review team requested a small update to your mentor profile: {{message}}</p>'),
  ('payout_received', 'Payout Details Received', 'Your payout details have been saved', '<p>Hello {{name}},</p><p>Your payout account details (ending in {{last4}}) have been saved securely. Our team will complete your final activation review shortly.</p>'),
  ('stalled_reminder', 'Onboarding Step Reminder', 'Continue your GradEdge mentor onboarding', '<p>Hello {{name}},</p><p>Your mentor onboarding is currently at {{stage}}. Sign in to your status page to complete the next step.</p>'),
  ('mentor_welcome', 'Welcome to GradEdge', 'Welcome to GradEdge, your mentor portal is active', '<p>Hello {{name}},</p><p>Welcome to GradEdge! Your mentor account is now active in its {{probation_days}}-day probation period. You can sign in to your mentor portal anytime.</p>')
ON CONFLICT (template_key) DO NOTHING;

-- Update existing templates to ensure zero em dashes
UPDATE public.mentor_email_templates
SET
  subject = REPLACE(subject, '—', ','),
  body_html = REPLACE(body_html, '—', ',')
WHERE subject LIKE '%—%' OR body_html LIKE '%—%';


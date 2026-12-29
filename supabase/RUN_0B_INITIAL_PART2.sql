CREATE TRIGGER set_blog_revisions_updated_at BEFORE UPDATE ON public.blog_revisions FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TABLE IF NOT EXISTS public.resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('template', 'guide')),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  description text NOT NULL,
  file_path text NOT NULL,
  requires_email boolean NOT NULL DEFAULT true,
  is_published boolean NOT NULL DEFAULT true,
  download_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_resources_published ON public.resources(is_published, type);

CREATE TRIGGER set_resources_updated_at BEFORE UPDATE ON public.resources FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TABLE IF NOT EXISTS public.glossary_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  term text NOT NULL,
  definition text NOT NULL,
  related_term_ids uuid[] NOT NULL DEFAULT '{}',
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_glossary_published ON public.glossary_terms(is_published, slug);

CREATE TRIGGER set_glossary_updated_at BEFORE UPDATE ON public.glossary_terms FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  name text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'unsubscribed')),
  source text NOT NULL DEFAULT 'website',
  confirm_token text,
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_newsletter_status ON public.newsletter_subscribers(status);

CREATE TRIGGER set_newsletter_updated_at BEFORE UPDATE ON public.newsletter_subscribers FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TABLE IF NOT EXISTS public.workshop_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution text NOT NULL,
  contact_name text NOT NULL,
  email text NOT NULL,
  role text NOT NULL,
  expected_attendees integer,
  topics text NOT NULL,
  preferred_dates text NOT NULL,
  message text,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'scheduled', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_workshop_status ON public.workshop_requests(status);

CREATE TRIGGER set_workshops_updated_at BEFORE UPDATE ON public.workshop_requests FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TABLE IF NOT EXISTS public.student_stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  headline text NOT NULL,
  summary text NOT NULL,
  body text NOT NULL,
  student_display_name text NOT NULL,
  study_level text NOT NULL,
  is_published boolean NOT NULL DEFAULT false,
  consent_confirmed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_student_stories ON public.student_stories(is_published, consent_confirmed);

CREATE TRIGGER set_student_stories_updated_at BEFORE UPDATE ON public.student_stories FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TABLE IF NOT EXISTS public.settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mentors ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.availability_rules ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.availability_exceptions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.program_applications ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.message_threads ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.integrity_flags ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.blog_categories ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.blog_tags ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.blog_post_tags ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.blog_revisions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.glossary_terms ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.workshop_requests ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.student_stories ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access to profiles"
ON public.profiles FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Users can read own profile"
ON public.profiles FOR SELECT
TO authenticated
USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

CREATE POLICY "Admins full access to mentors"
ON public.mentors FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Mentors can read own mentor profile"
ON public.mentors FOR SELECT
TO authenticated
USING (auth.uid() = profile_id);

CREATE POLICY "Assigned students can read matched mentor record"
ON public.mentors FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.projects
    WHERE projects.mentor_id = mentors.profile_id AND projects.student_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.bookings
    WHERE bookings.mentor_id = mentors.profile_id AND bookings.student_id = auth.uid()
  )
);

CREATE OR REPLACE VIEW public.assigned_mentors WITH (security_invoker = true) AS
SELECT
  m.profile_id,
  split_part(p.full_name, ' ', 1) AS first_name,
  m.photo_url,
  m.bio,
  m.disciplines,
  m.software
FROM public.mentors m
JOIN public.profiles p ON p.id = m.profile_id;

CREATE POLICY "Public read active services"
ON public.services FOR SELECT
TO anon, authenticated
USING (is_active = true OR public.is_admin());

CREATE POLICY "Admins manage services"
ON public.services FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Public read active packages"
ON public.packages FOR SELECT
TO anon, authenticated
USING (is_active = true OR public.is_admin());

CREATE POLICY "Admins manage packages"
ON public.packages FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Public read published subjects"
ON public.subjects FOR SELECT
TO anon, authenticated
USING (is_published = true OR public.is_admin());

CREATE POLICY "Admins manage subjects"
ON public.subjects FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Public read published faqs"
ON public.faqs FOR SELECT
TO anon, authenticated
USING (is_published = true OR public.is_admin());

CREATE POLICY "Admins manage faqs"
ON public.faqs FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Public read blog categories"
ON public.blog_categories FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Admins manage blog categories"
ON public.blog_categories FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Public read blog tags"
ON public.blog_tags FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Admins manage blog tags"
ON public.blog_tags FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Public read published blog posts"
ON public.blog_posts FOR SELECT
TO anon, authenticated
USING (status = 'published' OR public.is_admin());

CREATE POLICY "Admins manage blog posts"
ON public.blog_posts FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Public read blog post tags"
ON public.blog_post_tags FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Admins manage blog post tags"
ON public.blog_post_tags FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Admins manage blog revisions"
ON public.blog_revisions FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Public read published resources"
ON public.resources FOR SELECT
TO anon, authenticated
USING (is_published = true OR public.is_admin());

CREATE POLICY "Admins manage resources"
ON public.resources FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Public read published glossary terms"
ON public.glossary_terms FOR SELECT
TO anon, authenticated
USING (is_published = true OR public.is_admin());

CREATE POLICY "Admins manage glossary terms"
ON public.glossary_terms FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Public read published stories with confirmed consent"
ON public.student_stories FOR SELECT
TO anon, authenticated
USING ((is_published = true AND consent_confirmed = true) OR public.is_admin());

CREATE POLICY "Admins manage student stories"
ON public.student_stories FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Public can submit leads"
ON public.leads FOR INSERT
TO anon, authenticated
WITH CHECK (true);

CREATE POLICY "Admins manage leads"
ON public.leads FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Public can subscribe to newsletter"
ON public.newsletter_subscribers FOR INSERT
TO anon, authenticated
WITH CHECK (true);

CREATE POLICY "Admins manage newsletter subscribers"
ON public.newsletter_subscribers FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Public can request workshops"
ON public.workshop_requests FOR INSERT
TO anon, authenticated
WITH CHECK (true);

CREATE POLICY "Admins manage workshop requests"
ON public.workshop_requests FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Admins manage all projects"
ON public.projects FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Students view own projects"
ON public.projects FOR SELECT
TO authenticated
USING (student_id = auth.uid());

CREATE POLICY "Students insert own projects"
ON public.projects FOR INSERT
TO authenticated
WITH CHECK (student_id = auth.uid());

CREATE POLICY "Assigned mentors view projects"
ON public.projects FOR SELECT
TO authenticated
USING (mentor_id = auth.uid());

CREATE POLICY "Admins manage all milestones"
ON public.milestones FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Students view milestones for their projects"
ON public.milestones FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.projects
    WHERE projects.id = milestones.project_id AND projects.student_id = auth.uid()
  )
);

CREATE POLICY "Mentors view milestones for assigned projects"
ON public.milestones FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.projects
    WHERE projects.id = milestones.project_id AND projects.mentor_id = auth.uid()
  )
);

CREATE POLICY "Anyone authenticated can view availability rules"
ON public.availability_rules FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Admins manage availability rules"
ON public.availability_rules FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Anyone authenticated can view availability exceptions"
ON public.availability_exceptions FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Admins manage availability exceptions"
ON public.availability_exceptions FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Admins manage all bookings"
ON public.bookings FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Students view own bookings"
ON public.bookings FOR SELECT
TO authenticated
USING (student_id = auth.uid());

CREATE POLICY "Students insert own bookings"
ON public.bookings FOR INSERT
TO authenticated
WITH CHECK (student_id = auth.uid());

CREATE POLICY "Guests can create pending bookings"
ON public.bookings FOR INSERT
TO anon
WITH CHECK (student_id IS NULL AND status = 'pending_payment');

CREATE POLICY "Mentors view assigned bookings"
ON public.bookings FOR SELECT
TO authenticated
USING (mentor_id = auth.uid());

CREATE POLICY "Admins manage all payments"
ON public.payments FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Students view own payments"
ON public.payments FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Admins manage all invoices"
ON public.invoices FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Students view own invoices"
ON public.invoices FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.payments
    WHERE payments.id = invoices.payment_id AND payments.user_id = auth.uid()
  )
);

CREATE POLICY "Public read active membership plans"
ON public.membership_plans FOR SELECT
TO anon, authenticated
USING (is_active = true OR public.is_admin());

CREATE POLICY "Admins manage membership plans"
ON public.membership_plans FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Admins manage memberships"
ON public.memberships FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Users view own membership"
ON public.memberships FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Admins manage all applications"
ON public.program_applications FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Applicants view own applications"
ON public.program_applications FOR SELECT
TO authenticated
USING (applicant_id = auth.uid());

CREATE POLICY "Applicants submit application"
ON public.program_applications FOR INSERT
TO authenticated
WITH CHECK (applicant_id = auth.uid());

CREATE POLICY "Admins manage all files"
ON public.files FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Owners view own files"
ON public.files FOR SELECT
TO authenticated
USING (owner_id = auth.uid());

CREATE POLICY "Owners upload files"
ON public.files FOR INSERT
TO authenticated
WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Mentors view shared project files"
ON public.files FOR SELECT
TO authenticated
USING (
  visibility = 'shared_with_mentor'
  AND EXISTS (
    SELECT 1 FROM public.projects
    WHERE projects.id = files.project_id AND projects.mentor_id = auth.uid()
  )
);

CREATE POLICY "Admins manage threads"
ON public.message_threads FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Participants view threads"
ON public.message_threads FOR SELECT
TO authenticated
USING (student_id = auth.uid() OR mentor_id = auth.uid());

CREATE POLICY "Admins manage messages"
ON public.messages FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Participants view messages in thread"
ON public.messages FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.message_threads
    WHERE message_threads.id = messages.thread_id
    AND (message_threads.student_id = auth.uid() OR message_threads.mentor_id = auth.uid())
  )
);

CREATE POLICY "Participants send messages"
ON public.messages FOR INSERT
TO authenticated
WITH CHECK (
  sender_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.message_threads
    WHERE message_threads.id = messages.thread_id
    AND (message_threads.student_id = auth.uid() OR message_threads.mentor_id = auth.uid())
  )
);

CREATE POLICY "Users view own notifications"
ON public.notifications FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users update own notifications"
ON public.notifications FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins manage notifications"
ON public.notifications FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Admins manage integrity flags"
ON public.integrity_flags FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Mentors can raise integrity flags"
ON public.integrity_flags FOR INSERT
TO authenticated
WITH CHECK (raised_by = auth.uid());

CREATE POLICY "Admins view audit log"
ON public.audit_log FOR SELECT
TO authenticated
USING (public.is_admin());

CREATE POLICY "Public read settings"
ON public.settings FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Admins manage settings"
ON public.settings FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('blog-media', 'blog-media', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']),
  ('resources', 'resources', false, 52428800, NULL),
  ('project-files', 'project-files', false, 26214400, ARRAY[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv',
    'application/x-spss-sav',
    'application/octet-stream',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/png',
    'image/jpeg',
    'application/zip',
    'application/x-zip-compressed'
  ]),
  ('invoices', 'invoices', false, 10485760, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "Public view avatars"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'avatars');

CREATE POLICY "Users upload own avatar"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users update own avatar"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Public view blog media"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'blog-media');

CREATE POLICY "Admins manage blog media"
ON storage.objects FOR ALL
TO authenticated
USING (bucket_id = 'blog-media' AND public.is_admin())
WITH CHECK (bucket_id = 'blog-media' AND public.is_admin());

CREATE POLICY "Admins manage resources storage"
ON storage.objects FOR ALL
TO authenticated
USING (bucket_id = 'resources' AND public.is_admin())
WITH CHECK (bucket_id = 'resources' AND public.is_admin());

CREATE POLICY "Project files access"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'project-files'
  AND (
    public.is_admin()
    OR auth.uid()::text = (storage.foldername(name))[1]
    OR EXISTS (
      SELECT 1 FROM public.projects
      JOIN public.files ON files.project_id = projects.id
      WHERE files.bucket_path = name
      AND (projects.student_id = auth.uid() OR projects.mentor_id = auth.uid())
    )
  )
);

CREATE POLICY "Project files upload"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'project-files'
  AND (public.is_admin() OR auth.uid()::text = (storage.foldername(name))[1])
);

CREATE POLICY "Invoices access"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'invoices'
  AND (
    public.is_admin()
    OR auth.uid()::text = (storage.foldername(name))[1]
  )
);

CREATE POLICY "Admins upload invoices"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'invoices' AND public.is_admin());


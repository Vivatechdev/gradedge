ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_super_admin boolean NOT NULL DEFAULT false;

UPDATE public.profiles
SET is_super_admin = true, role = 'admin', status = 'active'
WHERE LOWER(email) = 'musayefreedom@gmail.com';

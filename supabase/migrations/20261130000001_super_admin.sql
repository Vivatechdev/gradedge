-- ============================================================================
-- Migration: Super Admin Support
-- Adds is_super_admin flag on public.profiles so only the designated
-- Super Admin can add, suspend, or remove other platform administrators.
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_super_admin boolean NOT NULL DEFAULT false;

-- Designate the primary platform owner as Super Admin
UPDATE public.profiles
SET is_super_admin = true, role = 'admin', status = 'active'
WHERE LOWER(email) = 'musayefreedom@gmail.com';

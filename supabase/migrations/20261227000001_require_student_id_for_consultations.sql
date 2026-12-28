-- ==============================================================================
-- MIGRATION: Require authenticated student_id for new free consultation bookings
-- Keeps existing guest bookings readable by admins without deleting them.
-- ==============================================================================

-- 1. Add configurable free consultation limit per account (default 2)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS max_free_calls integer NOT NULL DEFAULT 2;

-- 2. Add optional deadline field to bookings
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS deadline text;

-- 3. Enforce student_id on all new/updated consultation bookings without failing on legacy guest rows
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

-- 4. Replace public insert RLS policy with authenticated-only insert
DROP POLICY IF EXISTS "Public insert for consultation bookings" ON public.bookings;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'bookings' AND policyname = 'Authenticated users insert own consultation bookings'
  ) THEN
    CREATE POLICY "Authenticated users insert own consultation bookings"
      ON public.bookings
      FOR INSERT
      TO authenticated
      WITH CHECK (student_id = auth.uid());
  END IF;
END $$;


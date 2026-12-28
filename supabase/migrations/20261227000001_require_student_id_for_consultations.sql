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
    CREATE POLICY "Authenticated users insert own consultation bookings"
      ON public.bookings
      FOR INSERT
      TO authenticated
      WITH CHECK (student_id = auth.uid());
  END IF;
END $$;

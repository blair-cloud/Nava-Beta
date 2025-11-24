-- Create timetable_uploads table for tracking uploaded files
CREATE TABLE IF NOT EXISTS public.timetable_uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_name TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size INTEGER,
  uploaded_by UUID REFERENCES auth.users(id),
  uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'processing', -- processing, completed, failed
  lessons_count INTEGER DEFAULT 0,
  error_message TEXT,
  CONSTRAINT valid_status CHECK (status IN ('processing', 'completed', 'failed'))
);

-- Enable RLS on timetable_uploads
ALTER TABLE public.timetable_uploads ENABLE ROW LEVEL SECURITY;

-- Admins can view all uploads
CREATE POLICY "Admins can view all uploads" ON public.timetable_uploads
  FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM admin_users WHERE admin_users.id = auth.uid()
  ));

-- Admins can insert uploads
CREATE POLICY "Admins can insert uploads" ON public.timetable_uploads
  FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM admin_users WHERE admin_users.id = auth.uid()
  ));

-- Add room_name column to lessons if it doesn't exist (for backward compatibility)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'lessons' AND column_name = 'room_name'
  ) THEN
    ALTER TABLE public.lessons ADD COLUMN room_name TEXT;
  END IF;
END $$;

-- Enhance rooms table with additional metadata
ALTER TABLE public.rooms 
  ADD COLUMN IF NOT EXISTS floor INTEGER,
  ADD COLUMN IF NOT EXISTS building TEXT,
  ADD COLUMN IF NOT EXISTS amenities TEXT[];

-- Update existing rooms to have default capacity if null
UPDATE public.rooms 
SET capacity = 30 
WHERE capacity IS NULL;

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_lessons_day_time ON public.lessons(day_of_week, start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_lessons_cohort ON public.lessons(cohort_name);
CREATE INDEX IF NOT EXISTS idx_lessons_room ON public.lessons(room_id);

-- Function to get current lesson for a room
CREATE OR REPLACE FUNCTION public.get_current_lesson(room_id_param UUID)
RETURNS TABLE (
  id UUID,
  lesson_name TEXT,
  cohort_name TEXT,
  instructor_name TEXT,
  start_time TIME,
  end_time TIME
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    l.id,
    l.lesson_name,
    l.cohort_name,
    l.instructor_name,
    l.start_time,
    l.end_time
  FROM public.lessons l
  WHERE l.room_id = room_id_param
    AND l.day_of_week = EXTRACT(ISODOW FROM CURRENT_DATE)
    AND CURRENT_TIME BETWEEN l.start_time AND l.end_time
  LIMIT 1;
END;
$$;

-- Function to get next lesson for a room
CREATE OR REPLACE FUNCTION public.get_next_lesson(room_id_param UUID)
RETURNS TABLE (
  id UUID,
  lesson_name TEXT,
  cohort_name TEXT,
  instructor_name TEXT,
  start_time TIME,
  end_time TIME
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    l.id,
    l.lesson_name,
    l.cohort_name,
    l.instructor_name,
    l.start_time,
    l.end_time
  FROM public.lessons l
  WHERE l.room_id = room_id_param
    AND l.day_of_week = EXTRACT(ISODOW FROM CURRENT_DATE)
    AND l.start_time > CURRENT_TIME
  ORDER BY l.start_time ASC
  LIMIT 1;
END;
$$;
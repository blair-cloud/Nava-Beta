-- Add missing columns to existing cohorts table
ALTER TABLE public.cohorts 
ADD COLUMN IF NOT EXISTS display_name TEXT,
ADD COLUMN IF NOT EXISTS program_type TEXT,
ADD COLUMN IF NOT EXISTS section_name TEXT,
ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- Update display_name from name for existing records
UPDATE public.cohorts SET display_name = name WHERE display_name IS NULL;

-- Make display_name NOT NULL after populating
ALTER TABLE public.cohorts ALTER COLUMN display_name SET NOT NULL;

-- Create student_cohorts table for user-cohort relationships
CREATE TABLE IF NOT EXISTS public.student_cohorts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  cohort_id INTEGER NOT NULL REFERENCES public.cohorts(id) ON DELETE CASCADE,
  is_primary BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, cohort_id)
);

-- Create user_schedules table for personalized preferences
CREATE TABLE IF NOT EXISTS public.user_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  cohort_id INTEGER NOT NULL REFERENCES public.cohorts(id) ON DELETE CASCADE,
  preferences JSONB DEFAULT '{}',
  notification_enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id)
);

-- Add cohort_id to lessons table (INTEGER to match cohorts table)
ALTER TABLE public.lessons 
ADD COLUMN IF NOT EXISTS cohort_id INTEGER REFERENCES public.cohorts(id) ON DELETE SET NULL;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_lessons_cohort_id ON public.lessons(cohort_id);
CREATE INDEX IF NOT EXISTS idx_lessons_day_time ON public.lessons(day_of_week, start_time);
CREATE INDEX IF NOT EXISTS idx_student_cohorts_user ON public.student_cohorts(user_id);
CREATE INDEX IF NOT EXISTS idx_student_cohorts_cohort ON public.student_cohorts(cohort_id);
CREATE INDEX IF NOT EXISTS idx_user_schedules_user ON public.user_schedules(user_id);
CREATE INDEX IF NOT EXISTS idx_cohorts_active ON public.cohorts(is_active) WHERE is_active = true;

-- Enable RLS on new tables
ALTER TABLE public.student_cohorts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_schedules ENABLE ROW LEVEL SECURITY;

-- RLS Policies for student_cohorts table
CREATE POLICY "Users can view their own cohort assignments"
  ON public.student_cohorts FOR SELECT
  USING (user_id = auth.uid() OR EXISTS (
    SELECT 1 FROM admin_users WHERE admin_users.id = auth.uid()
  ));

CREATE POLICY "Users can manage their own cohort assignments"
  ON public.student_cohorts FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own cohort assignments"
  ON public.student_cohorts FOR UPDATE
  USING (user_id = auth.uid());

CREATE POLICY "Users can delete their own cohort assignments"
  ON public.student_cohorts FOR DELETE
  USING (user_id = auth.uid());

CREATE POLICY "Admins can manage all cohort assignments"
  ON public.student_cohorts FOR ALL
  USING (EXISTS (
    SELECT 1 FROM admin_users WHERE admin_users.id = auth.uid()
  ));

-- RLS Policies for user_schedules table
CREATE POLICY "Users can view their own schedule"
  ON public.user_schedules FOR SELECT
  USING (user_id = auth.uid() OR EXISTS (
    SELECT 1 FROM admin_users WHERE admin_users.id = auth.uid()
  ));

CREATE POLICY "Users can manage their own schedule"
  ON public.user_schedules FOR ALL
  USING (user_id = auth.uid());

CREATE POLICY "Admins can view all schedules"
  ON public.user_schedules FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM admin_users WHERE admin_users.id = auth.uid()
  ));

-- Trigger for updating updated_at on cohorts
DROP TRIGGER IF EXISTS update_cohorts_updated_at ON public.cohorts;
CREATE TRIGGER update_cohorts_updated_at
  BEFORE UPDATE ON public.cohorts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Trigger for updating updated_at on user_schedules
CREATE TRIGGER update_user_schedules_updated_at
  BEFORE UPDATE ON public.user_schedules
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
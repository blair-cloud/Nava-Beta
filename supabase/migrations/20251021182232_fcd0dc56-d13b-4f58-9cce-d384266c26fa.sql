-- Add onboarding and user preference columns to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS cohort TEXT,
ADD COLUMN IF NOT EXISTS academic_year TEXT,
ADD COLUMN IF NOT EXISTS section TEXT,
ADD COLUMN IF NOT EXISTS location_enabled BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS timetable_setup TEXT CHECK (timetable_setup IN ('uploaded', 'manual', 'later', NULL));

-- Create index for faster queries on onboarding status
CREATE INDEX IF NOT EXISTS idx_profiles_onboarding ON public.profiles(onboarding_completed);

-- Update existing profiles to mark onboarding as completed (existing users don't need onboarding)
UPDATE public.profiles SET onboarding_completed = TRUE WHERE created_at < NOW();
-- Phase 1: Database Architecture & Schema Creation (Final)
-- Create comprehensive schema for professional Kepler system

-- 1. Create cohorts table (Master list of academic cohorts)
CREATE TABLE IF NOT EXISTS cohorts (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL, -- e.g., '25BsBA'
  academic_year TEXT NOT NULL, -- e.g., 'AY2024/2025'
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Create profiles table (Extends Supabase Auth users)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  role TEXT CHECK (role IN ('student', 'instructor', 'admin')) DEFAULT 'student',
  cohort_id INTEGER REFERENCES cohorts(id) ON DELETE SET NULL, -- Optional, for students
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Update rooms table schema to match requirements
ALTER TABLE rooms 
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;

-- 4. Update lessons table schema
ALTER TABLE lessons 
  ADD COLUMN IF NOT EXISTS cohort_id INTEGER REFERENCES cohorts(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS course_name TEXT,
  ADD COLUMN IF NOT EXISTS instructor_name TEXT;

-- Update lesson_name to course_name if needed
UPDATE lessons SET course_name = lesson_name WHERE course_name IS NULL AND lesson_name IS NOT NULL;

-- 5. Update booking_requests table schema
ALTER TABLE booking_requests 
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

-- 6. Create system_logs table (Audit trail for security and debugging)
CREATE TABLE IF NOT EXISTS system_logs (
  id SERIAL PRIMARY KEY,
  event_type TEXT NOT NULL, -- e.g., 'booking_created', 'user_login', 'admin_approval'
  description TEXT,
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  ip_address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default cohorts from existing system
INSERT INTO cohorts (name, academic_year) VALUES
  ('23BsBA', 'AY2023/2024'),
  ('24BsBA', 'AY2024/2025'), 
  ('25BsBA', 'AY2025/2026'),
  ('24SNHU', 'AY2024/2025'),
  ('25SNHU', 'AY2025/2026'),
  ('23BAPM', 'AY2023/2024'),
  ('24BAPM', 'AY2024/2025'),
  ('25BAPM', 'AY2025/2026'),
  ('25SEP', 'AY2025/2026')
ON CONFLICT (name) DO NOTHING;

-- Enable RLS on new tables
ALTER TABLE cohorts ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for cohorts
CREATE POLICY "Everyone can view cohorts" ON cohorts FOR SELECT USING (true);
CREATE POLICY "Admins can manage cohorts" ON cohorts FOR ALL USING (
  EXISTS (SELECT 1 FROM admin_users WHERE id = auth.uid())
);

-- RLS Policies for profiles
CREATE POLICY "Users can view their own profile" ON profiles FOR SELECT USING (id = auth.uid());
CREATE POLICY "Users can update their own profile" ON profiles FOR UPDATE USING (id = auth.uid());
CREATE POLICY "Admins can view all profiles" ON profiles FOR SELECT USING (
  EXISTS (SELECT 1 FROM admin_users WHERE id = auth.uid())
);
CREATE POLICY "Admins can manage all profiles" ON profiles FOR ALL USING (
  EXISTS (SELECT 1 FROM admin_users WHERE id = auth.uid())
);

-- RLS Policies for system_logs
CREATE POLICY "Users can view their own logs" ON system_logs FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Admins can view all logs" ON system_logs FOR SELECT USING (
  EXISTS (SELECT 1 FROM admin_users WHERE id = auth.uid())
);
CREATE POLICY "System can insert logs" ON system_logs FOR INSERT WITH CHECK (true);

-- Enable realtime for new tables
ALTER TABLE cohorts REPLICA IDENTITY FULL;
ALTER TABLE profiles REPLICA IDENTITY FULL;
ALTER TABLE system_logs REPLICA IDENTITY FULL;

-- Safely add new tables to realtime publication
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE cohorts;
  EXCEPTION
    WHEN duplicate_object THEN
      NULL; -- Table already added
  END;
  
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE profiles;
  EXCEPTION
    WHEN duplicate_object THEN
      NULL; -- Table already added
  END;
  
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE system_logs;
  EXCEPTION
    WHEN duplicate_object THEN
      NULL; -- Table already added
  END;
END $$;

-- Create function to automatically create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    'student'
  );
  
  -- Log the user creation
  INSERT INTO public.system_logs (event_type, description, user_id)
  VALUES ('user_signup', 'New user registered', NEW.id);
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for automatic profile creation
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Create function for system logging
CREATE OR REPLACE FUNCTION public.log_system_event(
  event_type_param TEXT,
  description_param TEXT DEFAULT NULL,
  user_id_param UUID DEFAULT auth.uid(),
  ip_address_param TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  log_id UUID;
BEGIN
  INSERT INTO public.system_logs (event_type, description, user_id, ip_address)
  VALUES (event_type_param, description_param, user_id_param, ip_address_param)
  RETURNING id INTO log_id;
  
  RETURN log_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
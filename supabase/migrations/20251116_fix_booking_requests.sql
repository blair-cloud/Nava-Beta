-- Migration: Fix booking_requests table structure
-- Date: 2025-11-16
-- Purpose: Ensure booking_requests table has all required columns and proper constraints

-- 1. Add missing columns if they don't exist
ALTER TABLE booking_requests
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS admin_comment TEXT;

-- 2. Set default status if status column exists without default
ALTER TABLE booking_requests
  ALTER COLUMN status SET DEFAULT 'PENDING';

-- 3. Enable RLS on booking_requests if not already enabled
ALTER TABLE booking_requests ENABLE ROW LEVEL SECURITY;

-- 4. Create RLS Policies for booking_requests
DROP POLICY IF EXISTS "Users can view their own bookings" ON booking_requests;
DROP POLICY IF EXISTS "Admins can view all bookings" ON booking_requests;
DROP POLICY IF EXISTS "Users can insert their own bookings" ON booking_requests;
DROP POLICY IF EXISTS "Admins can manage all bookings" ON booking_requests;

CREATE POLICY "Users can view their own bookings" ON booking_requests 
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Admins can view all bookings" ON booking_requests 
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Users can insert their own bookings" ON booking_requests 
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins can manage all bookings" ON booking_requests 
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- 5. Enable realtime for booking_requests
ALTER TABLE booking_requests REPLICA IDENTITY FULL;

-- 6. Ensure booking_requests is in realtime publication
BEGIN;
  ALTER PUBLICATION supabase_realtime ADD TABLE booking_requests;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END;

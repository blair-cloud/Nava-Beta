-- Fix RLS policy circular reference on admin_users table
-- The current policy requires users to already be in admin_users to query admin_users
-- This prevents users from checking their own admin status after login

-- Drop the existing problematic policies
DROP POLICY IF EXISTS "Admins can view admin users" ON public.admin_users;
DROP POLICY IF EXISTS "Admins can manage admin users" ON public.admin_users;

-- Create new policies that allow users to check their own admin status
-- Allow any authenticated user to check if they exist in admin_users (for admin status verification)
CREATE POLICY "Users can check their own admin status" 
ON public.admin_users 
FOR SELECT 
USING (id = auth.uid());

-- Only existing admins can manage (insert/update/delete) admin users
CREATE POLICY "Admins can manage admin users" 
ON public.admin_users 
FOR ALL 
USING (EXISTS (SELECT 1 FROM admin_users WHERE id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM admin_users WHERE id = auth.uid()));
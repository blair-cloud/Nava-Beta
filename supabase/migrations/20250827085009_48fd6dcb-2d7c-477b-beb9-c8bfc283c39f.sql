-- Fix RLS policies to allow mock student sessions  
-- Update booking_requests SELECT policy to handle mock sessions
DROP POLICY IF EXISTS "Users can view their own requests" ON public.booking_requests;

CREATE POLICY "Users can view their own requests" 
ON public.booking_requests 
FOR SELECT 
USING (
  -- Allow users to see their own requests by email
  (user_email = auth.email()) OR 
  -- Allow admins to see all requests
  (EXISTS (SELECT 1 FROM admin_users WHERE admin_users.id = auth.uid())) OR
  -- Allow mock student sessions to see all requests (for demo purposes)
  (auth.uid() = '00000000-0000-0000-0000-000000000001'::uuid)
);
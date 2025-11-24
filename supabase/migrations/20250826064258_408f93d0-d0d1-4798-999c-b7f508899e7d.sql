-- First, let's create an app_settings table for persistent app configuration
CREATE TABLE public.app_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  primary_color text NOT NULL DEFAULT '#2d7a2d',
  logo_url text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- Allow admins to manage app settings
CREATE POLICY "Admins can manage app settings" 
ON public.app_settings 
FOR ALL 
USING (EXISTS (
  SELECT 1 FROM admin_users 
  WHERE admin_users.id = auth.uid()
));

-- Allow everyone to view app settings (for theme application)
CREATE POLICY "Everyone can view app settings" 
ON public.app_settings 
FOR SELECT 
USING (true);

-- Create trigger for updated_at
CREATE TRIGGER update_app_settings_updated_at
  BEFORE UPDATE ON public.app_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default settings
INSERT INTO public.app_settings (primary_color) VALUES ('#2d7a2d');

-- Add realtime for booking_requests table
ALTER TABLE public.booking_requests REPLICA IDENTITY FULL;
ALTER publication supabase_realtime ADD TABLE public.booking_requests;

-- Add realtime for rooms table  
ALTER TABLE public.rooms REPLICA IDENTITY FULL;
ALTER publication supabase_realtime ADD TABLE public.rooms;

-- Add realtime for app_settings table
ALTER TABLE public.app_settings REPLICA IDENTITY FULL;
ALTER publication supabase_realtime ADD TABLE public.app_settings;
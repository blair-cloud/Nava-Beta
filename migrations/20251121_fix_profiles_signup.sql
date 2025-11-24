-- Migration: diagnose and fix signup-blocking issues for profiles
-- Run this as a DB admin (service_role) in the Supabase SQL editor.
-- This script does three things:
-- 1) Shows which columns in public.profiles are NOT NULL without a default.
-- 2) Makes those columns nullable (so the auth trigger can insert a minimal profile row).
-- 3) Ensures RLS policies exist to allow authenticated users to insert/select/update their own profile.

-- ===== Diagnostic: list NOT NULL columns without defaults in public.profiles =====
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'profiles'
  AND is_nullable = 'NO'
  AND column_default IS NULL
ORDER BY ordinal_position;

-- If the above returns rows (other than "id"), the INSERT from the auth trigger will fail.
-- The following DO block will drop NOT NULL from any such column except the primary key 'id'.
-- IMPORTANT: review the output above before running the block below in production.

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'profiles'
      AND is_nullable = 'NO'
      AND column_default IS NULL
      AND column_name <> 'id'
  LOOP
    RAISE NOTICE 'Dropping NOT NULL on column: %', r.column_name;
    EXECUTE format('ALTER TABLE public.profiles ALTER COLUMN %I DROP NOT NULL;', r.column_name);
  END LOOP;
END$$;

-- ===== Ensure RLS is enabled and add secure policies for profiles =====
-- Enable RLS (safe to run if already enabled)
ALTER TABLE IF EXISTS public.profiles ENABLE ROW LEVEL SECURITY;

-- Create policies that allow authenticated users to insert/select/update their own profile
-- These policies are intentionally strict and use auth.uid() to ensure users only operate on their own row.

-- Insert policy
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_policy p
    JOIN pg_class c ON p.polrelid = c.oid
    JOIN pg_namespace n ON c.relnamespace = n.oid
    WHERE n.nspname = 'public' AND c.relname = 'profiles' AND p.polname = 'profiles_insert_authenticated'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "profiles_insert_authenticated" ON public.profiles
        FOR INSERT
        TO authenticated
        WITH CHECK (auth.uid() = id);
    $policy$;
  END IF;
END$$;

-- Select policy
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_policy p
    JOIN pg_class c ON p.polrelid = c.oid
    JOIN pg_namespace n ON c.relnamespace = n.oid
    WHERE n.nspname = 'public' AND c.relname = 'profiles' AND p.polname = 'profiles_select_authenticated'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "profiles_select_authenticated" ON public.profiles
        FOR SELECT
        TO authenticated
        USING (auth.uid() = id);
    $policy$;
  END IF;
END$$;

-- Update policy
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_policy p
    JOIN pg_class c ON p.polrelid = c.oid
    JOIN pg_namespace n ON c.relnamespace = n.oid
    WHERE n.nspname = 'public' AND c.relname = 'profiles' AND p.polname = 'profiles_update_authenticated'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "profiles_update_authenticated" ON public.profiles
        FOR UPDATE
        TO authenticated
        USING (auth.uid() = id)
        WITH CHECK (auth.uid() = id);
    $policy$;
  END IF;
END$$;

-- ===== Optional: temporary permissive debug policy (only use for debugging) =====
-- To quickly test whether RLS is the cause, you can create a permissive policy, then remove it after testing.
-- WARNING: enabling this in production makes profile inserts allowed for everyone. Only use temporarily.

-- CREATE POLICY "profiles_insert_all_debug" ON public.profiles
--   FOR INSERT
--   TO public
--   WITH CHECK (true);

-- ===== Helpful diagnostic queries =====
-- List triggers on auth.users (the auth trigger auto-creates profiles)
SELECT tgname, pg_get_triggerdef(t.oid) AS trigger_def
FROM pg_trigger t
WHERE t.tgrelid = 'auth.users'::regclass;

-- List function definitions that mention 'profiles' (inspect any that could be called by triggers)
SELECT p.proname, pg_get_functiondef(p.oid) AS func_def
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE pg_get_functiondef(p.oid) ILIKE '%profiles%';

-- End of migration script

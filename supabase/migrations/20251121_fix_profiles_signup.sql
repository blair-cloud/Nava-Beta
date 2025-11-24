-- Migration: diagnose and fix signup-blocking issues for public.profiles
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

-- The following DO block will drop NOT NULL from any such column except the primary key 'id'.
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
ALTER TABLE IF EXISTS public.profiles ENABLE ROW LEVEL SECURITY;

-- Insert policy: allow authenticated users to insert their own profile row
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

-- Helpful diagnostic queries: list triggers on auth.users and functions that mention 'profiles'
SELECT tgname, pg_get_triggerdef(t.oid) AS trigger_def
FROM pg_trigger t
WHERE t.tgrelid = 'auth.users'::regclass;

SELECT p.proname, pg_get_functiondef(p.oid) AS func_def
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE pg_get_functiondef(p.oid) ILIKE '%profiles%';

-- End of migration

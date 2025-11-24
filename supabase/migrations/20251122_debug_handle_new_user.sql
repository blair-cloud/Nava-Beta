-- Debug migration: replace handle_new_user with diagnostic wrapper
-- Run as DB admin (service_role). This function will log any exception raised
-- during the profile INSERT into public.system_logs for easier debugging.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  BEGIN
    INSERT INTO public.profiles (id, email, full_name, role)
    VALUES (
      NEW.id,
      NEW.email,
      COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
      'student'
    );

    -- Also insert a debug system log so we know the trigger ran successfully
    INSERT INTO public.system_logs (event_type, description, user_id)
    VALUES ('signup_trigger', 'handle_new_user executed successfully', NEW.id);

    RETURN NEW;
  EXCEPTION WHEN OTHERS THEN
    -- On error, write the full SQLERRM into system_logs for diagnostics
    BEGIN
      INSERT INTO public.system_logs (event_type, description, user_id)
      VALUES (
        'signup_trigger_error',
        'handle_new_user error: ' || SQLERRM || ' | detail: ' || COALESCE( (pg_catalog.current_setting('server_version')::text), '' ),
        NEW.id
      );
    EXCEPTION WHEN OTHERS THEN
      -- If even logging fails, swallow to avoid masking the original error
      NULL;
    END;
    -- Re-raise the original exception so upstream callers still see the failure
    RAISE;
  END;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate trigger if missing (idempotent)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

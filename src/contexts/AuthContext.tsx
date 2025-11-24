import React, { createContext, useContext, useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { User, Session } from "@supabase/supabase-js";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isAdmin: boolean;
  isStudent: boolean;
  loading: boolean;
  signInStudent: (
    email: string,
    password: string,
    rememberMe?: boolean
  ) => Promise<{ error?: string }>;
  signUpStudent: (
    email: string,
    password: string,
    fullName: string,
    cohort?: string,
    role?: string
  ) => Promise<{ error?: string; message?: string }>;
  signInAdmin: (
    email: string,
    password: string,
    rememberMe?: boolean
  ) => Promise<{ error?: string }>;
  signUpAdmin: (
    email: string,
    password: string,
    username: string
  ) => Promise<{ error?: string; message?: string }>;
  resetPassword: (email: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isStudent, setIsStudent] = useState(false);
  const [loading, setLoading] = useState(true);

  // Check admin status
  const checkAdminStatus = async (userId: string) => {
    try {
      const { data: adminUser } = await supabase
        .from("admin_users")
        .select("id")
        .eq("id", userId)
        .maybeSingle();

      const isUserAdmin = !!adminUser;
      setIsAdmin(isUserAdmin);
      setIsStudent(!isUserAdmin);
    } catch (error) {
      console.error("Error checking admin status:", error);
      setIsAdmin(false);
      setIsStudent(true);
    }
  };

  useEffect(() => {
    // Set up auth state listener
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        await checkAdminStatus(session.user.id);
      } else {
        setIsAdmin(false);
        setIsStudent(false);
      }

      setLoading(false);
    });

    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        checkAdminStatus(session.user.id).then(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signInStudent = async (
    email: string,
    password: string,
    rememberMe: boolean = true
  ) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return { error: error.message };
      }

      if (data.user) {
        return {};
      }

      return { error: "Sign in failed" };
    } catch (error: any) {
      console.error("Student sign in error:", error);
      return { error: "Failed to sign in" };
    }
  };

  const signUpStudent = async (
    email: string,
    password: string,
    fullName: string,
    cohort?: string
  ) => {
    try {
      // No domain restriction, allow any email
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
        },
      });

      if (error) {
        return { error: error.message || "Signup failed" };
      }

      if (data.user) {
        // Create profile with onboarding_completed = false and no role
        try {
          const { error: profileError } = await supabase
            .from("profiles")
            .insert({
              id: data.user.id,
              email: email,
              full_name: fullName,
              onboarding_completed: false,
              role: null,
              program: cohort || null,
            });
        } catch (e) {
          // Don't fail signup if profile creation fails
        }

        return {
          message:
            "Your account has been created. Please check your email inbox to confirm your email before continuing.",
        };
      }

      return { error: "User creation failed" };
    } catch (error: any) {
      return { error: "Failed to create student account" };
    }
  };

  const signInAdmin = async (
    email: string,
    password: string,
    rememberMe: boolean = true
  ) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return { error: error.message };
      }

      if (data.user) {
        return {};
      }

      return { error: "Sign in failed" };
    } catch (error: any) {
      console.error("Admin sign in error:", error);
      return { error: "Failed to sign in" };
    }
  };

  const signUpAdmin = async (
    email: string,
    password: string,
    username: string
  ) => {
    try {
      console.log("Creating admin user account...");

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
        },
      });

      if (error) {
        console.error("Supabase admin signup error:", error);
        return { error: error.message || "Signup failed" };
      }

      if (data.user) {
        console.log("Admin auth signup succeeded:", data.user.id);

        return {
          message:
            "Your account has been created. Please check your Gmail inbox to confirm your email before continuing.",
        };
      }

      return { error: "User creation failed" };
    } catch (error: any) {
      console.error("Admin signup error:", error);
      return { error: "Failed to create admin account" };
    }
  };

  const resetPassword = async (email: string) => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        return { error: error.message };
      }

      return {};
    } catch (error: any) {
      console.error("Password reset error:", error);
      return { error: "Failed to send password reset email" };
    }
  };

  const signOut = async () => {
    setSession(null);
    setUser(null);
    setIsAdmin(false);
    setIsStudent(false);
    await supabase.auth.signOut();
  };

  const value = {
    user,
    session,
    isAdmin,
    isStudent,
    loading,
    signInStudent,
    signUpStudent,
    signInAdmin,
    signUpAdmin,
    resetPassword,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

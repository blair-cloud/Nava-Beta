import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { useAuth } from "@/contexts/AuthContext";
import Register from "./pages/Register";
import StaffAuth from "./pages/auth/StaffAuth";
import AdminAuth from "./pages/auth/AdminAuth";
import Admin from "./pages/Admin";
import AdminProtectedRoute from "@/components/Auth/AdminProtectedRoute";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import Index from "./pages/Index";
import Login from "./pages/Login";
import SignUp from "./pages/SignUp";
import ResetPassword from "./pages/ResetPassword";
import GetStarted from "./pages/GetStarted";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

// Wrapper to check onboarding status and redirect if needed
const OnboardingGuard = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [onboardingComplete, setOnboardingComplete] = useState<boolean | null>(
    null
  );

  useEffect(() => {
    const checkOnboarding = async () => {
      if (!user) {
        setOnboardingChecked(true);
        setOnboardingComplete(null);
        return;
      }
      const { data, error } = await supabase
        .from("profiles")
        .select("onboarding_completed")
        .eq("id", user.id)
        .maybeSingle();
      if (error) {
        setOnboardingComplete(null);
      } else {
        setOnboardingComplete(!!data?.onboarding_completed);
      }
      setOnboardingChecked(true);
    };
    if (user && !onboardingChecked) {
      checkOnboarding();
    }
    if (!user) {
      setOnboardingChecked(true);
      setOnboardingComplete(null);
    }
  }, [user, onboardingChecked]);

  if (loading || !onboardingChecked) {
    return null;
  }
  if (user && onboardingComplete === false) {
    return <Navigate to="/get-started" replace />;
  }

  // Do not force authentication: allow access even when there's no session
  return <>{children}</>;
};

const App = () => {
  const handleGetStartedComplete = () => {
    // After onboarding is complete, redirect to dashboard/home
    window.location.href = "/";
  };

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <AuthProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <Routes>
              {/* Public routes */}
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<SignUp />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/register" element={<Register />} />
              <Route path="/auth/staff" element={<StaffAuth />} />
              <Route path="/auth/admin" element={<AdminAuth />} />
              <Route
                path="/get-started"
                element={<GetStarted onComplete={handleGetStartedComplete} />}
              />

              {/* Protected routes with onboarding guard */}
              <Route
                path="/"
                element={
                  <OnboardingGuard>
                    <Index />
                  </OnboardingGuard>
                }
              />
              {/* Admin area - requires admin login */}
              <Route
                path="/admin"
                element={
                  <AdminProtectedRoute>
                    <Admin />
                  </AdminProtectedRoute>
                }
              />

              {/* Catch-all for undefined routes */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </TooltipProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
};

export default App;

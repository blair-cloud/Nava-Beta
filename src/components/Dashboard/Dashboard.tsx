import React, { useState, useEffect } from "react";
import Header from "@/components/Layout/Header";
import Footer from "@/components/Layout/Footer";
import Home from "@/pages/Home";
import Map from "@/pages/Map";
import Live from "@/pages/Live";
import GotoRoom from "@/pages/GotoRoom";
import Book from "@/pages/Book";
import Schedule from "@/pages/Schedule";
import Admin from "@/pages/Admin";
import GetStarted from "@/pages/GetStarted";
import { MyBookings } from "@/components/Profile/MyBookings";
import { NavaCleoChat } from "@/components/NavaCleo/NavaCleoChat";
import { TabType } from "@/types";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

const Dashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>("home");
  const { user, isAdmin, isStudent, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const [needsOnboarding, setNeedsOnboarding] = useState<boolean>(false);
  const [checkingOnboarding, setCheckingOnboarding] = useState<boolean>(true);

  // Check if user needs onboarding
  useEffect(() => {
    const checkOnboardingStatus = async () => {
      if (!user || loading) {
        setCheckingOnboarding(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("onboarding_completed")
          .eq("id", user.id)
          .single();

        if (error) throw error;

        // If onboarding not completed, show onboarding page
        if (!data?.onboarding_completed) {
          setNeedsOnboarding(true);
          setActiveTab("getstarted");
        }
      } catch (error) {
        console.error("Error checking onboarding status:", error);
      } finally {
        setCheckingOnboarding(false);
      }
    };

    checkOnboardingStatus();
  }, [user, loading]);

  // Auth is optional; do not force dialogs or redirects when unauthenticated.

  // Reset scroll position when navigating between pages
  useEffect(() => {
    // Scroll to top immediately
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });

    // Also scroll any scrollable containers
    document
      .querySelectorAll("[data-radix-scroll-area-viewport]")
      .forEach((el) => {
        el.scrollTop = 0;
      });
  }, [activeTab]);

  const handleOnboardingComplete = () => {
    setNeedsOnboarding(false);
    setActiveTab("home");
  };

  const handleAuthAction = (action: "login" | "admin" | "logout") => {
    switch (action) {
      case "login":
        navigate("/auth/staff");
        break;
      case "admin":
        navigate("/auth/admin");
        break;
      case "logout":
        signOut();
        setActiveTab("home");
        break;
    }
  };

  const handleAuthSuccess = () => {
    // Auth success is handled by the AuthContext
  };

  const handleTabChange = (tab: TabType) => {
    // Prevent navigation if onboarding is not complete
    if (needsOnboarding && tab !== "getstarted") {
      return;
    }

    // Admin tab should always require an authenticated admin.
    if (tab === "admin") {
      if (!user) {
        // Not signed in → send to admin auth page
        navigate("/auth/admin");
        return;
      }
      if (!isAdmin) {
        // Signed in but not an admin → still require admin login/privileges
        navigate("/auth/admin");
        return;
      }
      // Signed in and isAdmin
      setActiveTab(tab);
      return;
    }

    setActiveTab(tab);
  };

  const renderActiveTab = () => {
    if (loading || checkingOnboarding) {
      return (
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center space-y-4">
            <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto"></div>
            <p className="text-muted-foreground">Loading...</p>
          </div>
        </div>
      );
    }

    // Show onboarding if not completed
    if (needsOnboarding || activeTab === "getstarted") {
      return <GetStarted onComplete={handleOnboardingComplete} />;
    }

    switch (activeTab) {
      case "home":
        return <Home onTabChange={handleTabChange} />;
      case "map":
        return <Map onTabChange={handleTabChange} />;
      case "live":
        return <Live />;
      case "gotoroom":
        return <GotoRoom onTabChange={handleTabChange} />;
      case "book":
        return <Book />;
      case "schedule":
        return <Schedule />;
      case "profile":
        return <MyBookings />;
      case "admin":
        return isAdmin ? <Admin /> : <Home onTabChange={handleTabChange} />;
      default:
        return <Home onTabChange={handleTabChange} />;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header - Hide during onboarding */}
      {!needsOnboarding && (
        <Header activeTab={activeTab} onTabChange={handleTabChange} />
      )}

      {/* Main Content */}
      <main className={needsOnboarding ? "" : "pt-16"}>
        <div className={needsOnboarding ? "" : "container mx-auto px-4 py-6"}>
          {renderActiveTab()}
        </div>
      </main>

      {/* Footer - Hide during onboarding */}
      {!needsOnboarding && <Footer />}

      {/* Nava Cleo Chat Assistant - Show only when authenticated and onboarded */}
      {!needsOnboarding && user && <NavaCleoChat />}

      {/* Authentication dialogs removed — auth is optional and handled on /auth/* routes */}
    </div>
  );
};

export default Dashboard;

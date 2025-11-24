import React, { useState } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TabType } from "@/types";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import UserMenu from "./UserMenu";
import logo from "@/assets/upnava.png";

interface HeaderProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
}

const Header: React.FC<HeaderProps> = ({ activeTab, onTabChange }) => {
  const navigate = useNavigate();
  const { isAdmin, user, signOut } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleTabChange = (tab: TabType) => {
    onTabChange(tab);
    setMobileMenuOpen(false);
  };
  const baseTabs: Array<{ id: TabType; label: string; description?: string }> =
    [
      {
        id: "home" as TabType,
        label: "Home",
        description: "Dashboard Overview",
      },
      {
        id: "map" as TabType,
        label: "Map",
        description: "Interactive Campus Map",
      },
      {
        id: "live" as TabType,
        label: "Live",
        description: "Real-time Room Status",
      },
      {
        id: "gotoroom" as TabType,
        label: "Slots",
        description: "Study Room Finder",
      },
      { id: "book" as TabType, label: "Book", description: "Reserve a Room" },
      {
        id: "schedule" as TabType,
        label: "Schedule",
        description: "Personal Timetable",
      },
    ];

  const tabs = isAdmin
    ? [
        ...baseTabs,
        {
          id: "admin" as TabType,
          label: "Admin",
          description: "Management Console",
        },
      ]
    : baseTabs;

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-card border-b border-card-border shadow-header backdrop-blur-sm">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Brand */}
          <div className="flex items-center space-x-3">
            <img
              src={logo}
              alt="Kepler Campus Intelligence Logo"
              className="h-20 w-15 rounded-lg flex items-center justify-center"
            />
            <div>
              <h1 className="text-lg font-bold text-foreground hidden sm:block">
                NAVA SYSTEM
              </h1>
              <p className="text-xs text-muted-foreground hidden sm:block">
                A Campus monitoring system
              </p>
            </div>
          </div>

          {/* Navigation Tabs - Hidden on mobile, visible on md and up */}
          <nav className="hidden md:flex items-center space-x-1 flex-1 justify-center max-w-2xl mx-4">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  // If admin tab clicked, navigate to /admin when admin is signed in
                  if (tab.id === "admin" && isAdmin) {
                    navigate("/admin");
                  } else {
                    onTabChange(tab.id);
                  }
                }}
                className={`px-3 lg:px-4 py-2 rounded-lg font-medium text-sm transition-all duration-200 whitespace-nowrap ${
                  activeTab === tab.id
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent"
                }`}
                title={tab.description}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {/* Right Side - Live Indicator, Hamburger Menu, and Register Button */}
          <div className="flex items-center space-x-3">
            {/* Live Status Indicator */}
            <div className="flex items-center space-x-2">
              <div className="relative">
                <div className="w-2 h-2 bg-success rounded-full animate-pulse"></div>
                <div className="absolute inset-0 w-2 h-2 bg-success rounded-full animate-ping"></div>
              </div>
              <span className="text-xs font-medium text-success animate-pulse hidden sm:inline">
                LIVE
              </span>
            </div>

            {/* Hamburger Menu - Visible on md screens and below */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg hover:bg-accent transition-colors duration-200"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>

            {/* Admin avatar when admin is signed-in; otherwise Register button */}
            <div className="flex items-center">
              {user && isAdmin ? (
                <UserMenu
                  userName={
                    (user.user_metadata?.full_name as string) ||
                    (user.email?.split("@")[0] as string) ||
                    "Admin"
                  }
                  userEmail={user.email || ""}
                  isAdmin={true}
                  onLogout={async () => {
                    await signOut();
                    navigate("/");
                  }}
                  onAdminLogin={() => navigate("/auth/admin")}
                />
              ) : (
                <Button
                  variant="default"
                  size="sm"
                  className="hidden md:inline-flex"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate("/register");
                  }}
                >
                  Register
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Menu - Visible only on md screens and below when open */}
        <div
          className={`md:hidden overflow-hidden transition-all duration-300 ease-in-out ${
            mobileMenuOpen ? "max-h-96 opacity-100" : "max-h-0 opacity-0"
          }`}
        >
          <nav className="flex flex-col space-y-2 pb-4 px-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (tab.id === "admin" && isAdmin) {
                    navigate("/admin");
                  } else {
                    handleTabChange(tab.id);
                  }
                }}
                className={`w-full text-left px-3 py-2 rounded-lg font-medium text-sm transition-all duration-200 ${
                  activeTab === tab.id
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent"
                }`}
                title={tab.description}
              >
                {tab.label}
              </button>
            ))}

            {user && isAdmin ? (
              <div className="w-full text-left px-3 py-2 rounded-lg font-medium text-sm">
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => navigate("/admin")}
                >
                  Admin Dashboard
                </Button>
                <Button
                  variant="ghost"
                  className="w-full mt-2 text-destructive"
                  onClick={async () => {
                    await signOut();
                    navigate("/");
                  }}
                >
                  Sign Out
                </Button>
              </div>
            ) : (
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate("/register");
                }}
                className="w-full text-left px-3 py-2 rounded-lg font-medium text-sm bg-primary text-primary-foreground"
              >
                Register
              </button>
            )}
          </nav>
        </div>
      </div>
    </header>
  );
};

export default Header;

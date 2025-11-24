import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../integrations/supabase/client";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../hooks/use-toast";

// UI primitives
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const STUDENT_PROGRAMS: Record<string, string[]> = {
  "BAPM 2023": ["Section A", "Section B", "Section C"],
  "BAPM 2024": ["Section A"],
  "BAPM 2025": ["Section A", "Section B", "Section C", "Section D"],
  "BsBA 2024": ["Section A"],
  "BsBA 2025": ["Section A"],
  "SNHU 2023": ["Section A"],
  "SNHU 2024": ["Section A", "Section B", "Section C", "Section D"],
  "SNHU 2025": ["Section A", "Section B", "Section C", "Section D"],
  Iteme: ["Section A", "Section B"],
};

const INSTRUCTOR_COURSES = [
  "AS Study Group - Career Choice and Job Readiness",
  "AS Study Group - Data Driven Decision",
  "AS Study Group - On-Boarding Class",
  "BA Research",
  "Bayesian Statistics for Business",
  "Business Ethics and Corporate Governance",
  "Business Finance",
  "Business Forecasting",
  "Calculus for Business",
  "Capstone II: Strategic Project Management",
  "Computer Applications 2",
  "Critical Thinking and Ethical Problem Solving",
  "Data Warehousing and Mining",
  "English Communication Skills 4: Business Writing",
  "English Communications 2: Academic Writing",
  "English Communications 3: Public Speaking",
  "Entrepreneurship and Design Thinking",
  "Fundamentals of Economics",
  "General Accounting",
  "Human Resource Management",
  "Iteme Course",
  "Managerial Economics",
  "Organizational Behavior",
  "Principles of Marketing",
  "Project Design and Scope Management",
  "Project Procurement and Supply Chain Management",
  "Quantitative Methods and Statistics",
  "Statistics for Decision Making",
];

type Role = "student" | "instructor" | "guest" | "admin";

type GetStartedProps = {
  onComplete?: () => void;
};

export default function GetStarted({ onComplete }: GetStartedProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [step, setStep] = useState<number>(1);
  const [isValidating, setIsValidating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const totalSteps = 4;

  // common fields
  const [role, setRole] = useState<Role | null>(null);
  const [email, setEmail] = useState<string>(user?.email ?? "");
  const [locationEnabled, setLocationEnabled] = useState(false);

  // student
  const [selectedProgram, setSelectedProgram] = useState<string | null>(null);
  const [selectedSection, setSelectedSection] = useState<string | null>(null);

  // instructor
  const [selectedCourses, setSelectedCourses] = useState<string[]>([]);

  useEffect(() => {
    if (!user) return;
    setEmail(user.email ?? "");
  }, [user]);

  const programOptions = useMemo(() => Object.keys(STUDENT_PROGRAMS), []);
  const sectionsForProgram = useMemo(
    () => (selectedProgram ? STUDENT_PROGRAMS[selectedProgram] : []),
    [selectedProgram]
  );

  const next = () => {
    setStep((s) => Math.min(totalSteps, s + 1));
  };

  const back = () => {
    setStep((s) => Math.max(1, s - 1));
  };

  const validateStep1 = async (): Promise<boolean> => {
    if (!role) {
      toast({
        variant: "destructive",
        title: "Choose an account type",
      });
      return false;
    }

    if (!email) {
      toast({
        variant: "destructive",
        title: "Email required",
      });
      return false;
    }

    if (role === "student") {
      if (!email.endsWith("@keplercollege.ac.rw")) {
        toast({
          variant: "destructive",
          title: "Invalid Student Email",
          description: "Student email must end with @keplercollege.ac.rw",
        });
        return false;
      }
    }

    if (role === "instructor") {
      setIsValidating(true);
      try {
        const { data, error } = await (supabase as any)
          .from("staff_members")
          .select("email")
          .eq("email", email)
          .maybeSingle();

        if (error) {
          console.error("staff lookup error", error);
          throw error;
        }

        if (!data) {
          toast({
            variant: "destructive",
            title: "Email Not Registered",
            description:
              "This email is not registered as an instructor/staff member.",
          });
          setIsValidating(false);
          return false;
        }
      } catch (e) {
        console.error("staff lookup error", e);
        toast({
          variant: "destructive",
          title: "Staff Validation Failed",
          description: "Error checking staff membership. Try again later.",
        });
        setIsValidating(false);
        return false;
      }
      setIsValidating(false);
    }

    return true;
  };

  const handleStep1Continue = async () => {
    const ok = await validateStep1();
    if (ok) next();
  };

  const toggleCourse = (course: string) => {
    setSelectedCourses((prev) =>
      prev.includes(course)
        ? prev.filter((c) => c !== course)
        : [...prev, course]
    );
  };

  const handleAdminRequest = async () => {
    if (!user?.id || !user?.email) {
      toast({
        variant: "destructive",
        title: "User not signed in",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase.from("admin_users").insert({
        username: user.email,
        password_hash: "",
      });

      if (error) throw error;

      toast({
        title: "Admin Request Submitted",
        description: "An administrator will review your request soon.",
      });
      next();
    } catch (e) {
      console.error("admin request error", e);
      toast({
        variant: "destructive",
        title: "Submission Failed",
        description: "Could not submit admin request. Try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleComplete = async () => {
    if (!user?.id) {
      toast({
        variant: "destructive",
        title: "User not signed in",
      });
      return;
    }

    // Ensure role is valid before submitting
    const allowedRoles = ["student", "instructor", "guest", "admin"];
    if (!role || !allowedRoles.includes(role)) {
      toast({
        variant: "destructive",
        title: "Account type required",
        description:
          "Please select a valid account type before finishing onboarding.",
      });
      return;
    }

    // No need to re-validate staff email here; already checked in validateStep1

    setIsSubmitting(true);

    try {
      let payload: Record<string, unknown> = {
        onboarding_completed: true,
        role,
        location_enabled: locationEnabled,
      };

      if (role === "student") {
        payload.program = selectedProgram || null;
        payload.section = selectedSection || null;
      }

      if (role === "instructor") {
        payload.courses = selectedCourses.length > 0 ? selectedCourses : null;
      }

      // You can add more role-specific payload modifications here if needed

      const { error } = await supabase
        .from("profiles")
        .update(payload)
        .eq("id", user.id);

      if (error) {
        console.error("Update error details:", error);
        throw error;
      }

      toast({
        title: "Welcome to Nava! 🎉",
        description: "Your onboarding is complete.",
      });

      if (onComplete) {
        onComplete();
      } else {
        navigate("/");
      }
    } catch (e) {
      console.error("complete onboarding error", e);
      toast({
        variant: "destructive",
        title: "Onboarding Failed",
        description: "Could not complete onboarding. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const requestLocationPermission = async () => {
    try {
      const permission = await navigator.permissions.query({
        name: "geolocation" as PermissionName,
      });

      if (permission.state === "granted") {
        setLocationEnabled(true);
        toast({ title: "Location enabled" });
        return;
      }

      navigator.geolocation.getCurrentPosition(
        () => {
          setLocationEnabled(true);
          toast({ title: "Location enabled" });
        },
        () => {
          toast({
            variant: "destructive",
            title: "Location Denied",
            description: "Location access was denied",
          });
          setLocationEnabled(false);
        },
        { timeout: 5000 }
      );
    } catch (error) {
      console.error("Location permission error:", error);
      toast({
        variant: "destructive",
        title: "Location Error",
        description: "Could not request location permission",
      });
    }
  };

  // Renderers
  const renderProgress = () => (
    <div className="w-full mb-6">
      <div className="flex justify-between text-sm mb-2">
        <div>
          Step {step} of {totalSteps}
        </div>
        <div>{Math.round((step / totalSteps) * 100)}%</div>
      </div>
      <div className="h-2 bg-muted rounded">
        <div
          className="h-2 bg-primary rounded transition-all duration-300"
          style={{ width: `${(step / totalSteps) * 100}%` }}
        />
      </div>
    </div>
  );

  const renderStep1 = () => (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Choose Account Type</h1>
        <p className="text-sm text-muted-foreground mt-2">
          Select the account type that best describes you.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <label
          className={`p-4 border rounded cursor-pointer transition-all ${
            role === "student"
              ? "border-primary border-2 bg-primary/5"
              : "border-muted"
          }`}
        >
          <input
            type="radio"
            name="role"
            checked={role === "student"}
            onChange={() => setRole("student")}
            className="mr-2"
          />
          <span className="font-semibold">Student Account</span>
          <div className="text-sm text-muted-foreground mt-1">
            Students must use a Kepler email.
          </div>
        </label>

        <label
          className={`p-4 border rounded cursor-pointer transition-all ${
            role === "instructor"
              ? "border-primary border-2 bg-primary/5"
              : "border-muted"
          }`}
        >
          <input
            type="radio"
            name="role"
            checked={role === "instructor"}
            onChange={() => setRole("instructor")}
            className="mr-2"
          />
          <span className="font-semibold">Instructor/Staff Account</span>
          <div className="text-sm text-muted-foreground mt-1">
            Your email must be registered as staff.
          </div>
        </label>

        <label
          className={`p-4 border rounded cursor-pointer transition-all ${
            role === "guest"
              ? "border-primary border-2 bg-primary/5"
              : "border-muted"
          }`}
        >
          <input
            type="radio"
            name="role"
            checked={role === "guest"}
            onChange={() => setRole("guest")}
            className="mr-2"
          />
          <span className="font-semibold">Guest Account</span>
          <div className="text-sm text-muted-foreground mt-1">
            Limited access; no schedule.
          </div>
        </label>

        <label
          className={`p-4 border rounded cursor-pointer transition-all ${
            role === "admin"
              ? "border-primary border-2 bg-primary/5"
              : "border-muted"
          }`}
        >
          <input
            type="radio"
            name="role"
            checked={role === "admin"}
            onChange={() => setRole("admin")}
            className="mr-2"
          />
          <span className="font-semibold">Admin Account</span>
          <div className="text-sm text-muted-foreground mt-1">
            Requires admin approval.
          </div>
        </label>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium">Email</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full p-2 border rounded focus:outline-none focus:ring-2 focus:ring-primary"
          placeholder="your.email@keplercollege.ac.rw"
          disabled={!!user?.email}
        />
      </div>

      <div className="flex justify-between gap-4">
        <Button variant="outline" onClick={back} disabled>
          Back
        </Button>
        <Button onClick={handleStep1Continue} disabled={isValidating}>
          {isValidating ? "Validating..." : "Continue"}
        </Button>
      </div>
    </div>
  );

  const renderStep2 = () => {
    if (role === "student") {
      return (
        <div className="space-y-6">
          <h2 className="text-2xl font-bold">
            Student: Choose Program & Section
          </h2>

          <div className="space-y-2">
            <label className="block text-sm font-medium">Program *</label>
            <select
              value={selectedProgram ?? ""}
              onChange={(e) => {
                setSelectedProgram(e.target.value);
                setSelectedSection(null);
              }}
              className="w-full p-2 border rounded focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">Select program</option>
              {programOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          {selectedProgram && (
            <div className="space-y-2">
              <label className="block text-sm font-medium">Section *</label>
              <select
                value={selectedSection ?? ""}
                onChange={(e) => setSelectedSection(e.target.value)}
                className="w-full p-2 border rounded focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Select section</option>
                {sectionsForProgram.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex justify-between gap-4">
            <Button variant="outline" onClick={back}>
              Back
            </Button>
            <Button
              onClick={next}
              disabled={!selectedProgram || !selectedSection}
            >
              Continue
            </Button>
          </div>
        </div>
      );
    }

    if (role === "instructor") {
      return (
        <div className="space-y-6">
          <h2 className="text-2xl font-bold">
            Instructor: Select Your Courses
          </h2>
          <p className="text-sm text-muted-foreground">
            Select at least one course you teach.
          </p>

          <Card>
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-96 overflow-auto">
                {INSTRUCTOR_COURSES.map((c) => (
                  <label
                    key={c}
                    className="flex items-start gap-2 p-3 border rounded cursor-pointer hover:bg-muted transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={selectedCourses.includes(c)}
                      onChange={() => toggleCourse(c)}
                      className="mt-1"
                    />
                    <span className="text-sm">{c}</span>
                  </label>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-between gap-4">
            <Button variant="outline" onClick={back}>
              Back
            </Button>
            <Button onClick={next} disabled={selectedCourses.length === 0}>
              Continue
            </Button>
          </div>
        </div>
      );
    }

    if (role === "guest") {
      return (
        <div className="space-y-6">
          <h2 className="text-2xl font-bold">Guest: Quick Setup</h2>
          <p className="text-muted-foreground">
            Guests have limited access and will be redirected to shared location
            features.
          </p>

          <div className="flex justify-between gap-4">
            <Button variant="outline" onClick={back}>
              Back
            </Button>
            <Button onClick={next}>Continue</Button>
          </div>
        </div>
      );
    }

    if (role === "admin") {
      return (
        <div className="space-y-6">
          <h2 className="text-2xl font-bold">Admin Request</h2>
          <p className="text-muted-foreground">
            Submit a request for admin access. An administrator will review your
            request and get back to you within 24 hours.
          </p>

          <div className="flex justify-between gap-4">
            <Button variant="outline" onClick={back}>
              Back
            </Button>
            <Button onClick={handleAdminRequest} disabled={isSubmitting}>
              {isSubmitting ? "Submitting..." : "Submit Admin Request"}
            </Button>
          </div>
        </div>
      );
    }

    return null;
  };

  const renderStep3 = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">
          Enhanced Campus Experience with Location Services
        </h2>
        <p className="text-muted-foreground mt-2">
          Make the most of Nava with location-aware features
        </p>
      </div>

      <Card>
        <CardContent className="pt-6 space-y-6">
          <div>
            <h3 className="font-semibold text-lg mb-2">
              Your Privacy & Security Are Our Priority
            </h3>
            <p className="text-sm">
              We believe in transparent data practices. By enabling location
              services, you'll enjoy:
            </p>
            <ul className="list-disc list-inside mt-3 space-y-1 text-sm">
              <li>Campus Navigation: Find buildings and classes easily</li>
              <li>Study Group Finder: Connect with nearby classmates</li>
              <li>Campus Safety: Quick access to emergency services</li>
              <li>Personalized Alerts: Location-based notifications</li>
            </ul>
          </div>

          <div className="border-t pt-4">
            <p className="font-semibold text-sm mb-2">Our Commitment to You:</p>
            <ul className="list-disc list-inside space-y-1 text-sm">
              <li>Your location data is encrypted and never sold</li>
              <li>You can disable location sharing anytime</li>
              <li>Data used only to enhance your campus experience</li>
              <li>We comply with GDPR and privacy standards</li>
            </ul>
          </div>

          <div className="border-t pt-4 italic text-sm">
            "Your trust is the foundation of everything we build."
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <Button
          onClick={async () => {
            await requestLocationPermission();
            next();
          }}
          className="w-full"
        >
          Enable Campus Location Features
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            setLocationEnabled(false);
            next();
          }}
          className="w-full"
        >
          Use App Without Location
        </Button>
      </div>

      <div className="flex justify-start">
        <Button variant="ghost" onClick={back}>
          Back
        </Button>
      </div>
    </div>
  );

  const renderStep4 = () => (
    <div className="space-y-6 text-center">
      <div className="space-y-2">
        <h2 className="text-4xl font-bold"> You're All Set!</h2>
        <p className="text-lg text-muted-foreground">
          Welcome to the Nava community
        </p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <h3 className="font-semibold mb-4">What's Next:</h3>
          <ul className="space-y-2 text-sm">
            <li>✓ Your profile is configured</li>
            {role === "student" && <li>✓ Your program and section are set</li>}
            {role === "instructor" && <li>✓ Your courses are registered</li>}
            <li>✓ Campus features are activated</li>
          </ul>
        </CardContent>
      </Card>

      <Button
        onClick={handleComplete}
        size="lg"
        className="w-full"
        disabled={isSubmitting}
      >
        {isSubmitting ? "Completing..." : "Finish and Go to Dashboard"}
      </Button>
    </div>
  );

  return (
    <div className="min-h-screen bg-background py-12 px-4">
      <div className="max-w-2xl mx-auto">
        {renderProgress()}
        <div className="bg-card p-8 rounded-lg shadow-sm border">
          {step === 1 && renderStep1()}
          {step === 2 && renderStep2()}
          {step === 3 && renderStep3()}
          {step === 4 && renderStep4()}
        </div>
      </div>
    </div>
  );
}

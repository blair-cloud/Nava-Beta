import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import logoImage from "@/assets/Kepler_logo.png"; // Update this path to your logo

const LoginPage = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { signInStudent, resetPassword, user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);

  useEffect(() => {
    if (user) {
      navigate("/");
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email || !password) {
      toast({
        variant: "destructive",
        title: "Missing Information",
        description: "Please enter both email and password.",
      });
      return;
    }

    setIsLoading(true);

    const result = await signInStudent(email, password, true);

    if (result.error) {
      toast({
        variant: "destructive",
        title: "Login Failed",
        description: result.error,
      });
    } else {
      toast({
        title: "Welcome Back!",
        description: "Successfully logged in to Nava.",
      });
      navigate("/");
    }

    setIsLoading(false);
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-2"
      style={{ backgroundColor: "hsl(93, 100%, 93%)" }}
    >
      <div className="w-full max-w-xs sm:max-w-md bg-white rounded-xl shadow-2xl transition-all duration-300 p-4 sm:p-6">
        {/* Logo Section */}
        <div className="flex flex-col items-center mb-4 flex-shrink-0">
          <div className="h-8 w-23">
            <img
              src={logoImage}
              alt="Nava Logo"
              className="h-full w-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
          </div>
          <h2 className="text-lg sm:text-2xl font-bold text-gray-800 tracking-tight text-center">
            Nava | Kepler College
          </h2>
        </div>

        {/* Forgot Password Inline Form */}
        {showForgot ? (
          <div className="space-y-3 mb-4">
            <Label
              htmlFor="forgot-email"
              className="text-xs sm:text-sm font-medium text-gray-700 mb-1"
            >
              Enter your email to reset password
            </Label>
            <Input
              id="forgot-email"
              type="email"
              placeholder="name@keplercollege.ac.rw"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              className="h-9 sm:h-10 bg-muted/30 border-border text-xs sm:text-sm"
              required
              disabled={forgotLoading || forgotSent}
            />
            <Button
              className="w-full h-9 sm:h-10 text-xs sm:text-base font-semibold text-white"
              style={{ backgroundColor: "hsl(142, 76%, 36%)" }}
              disabled={forgotLoading || forgotSent || !forgotEmail}
              onClick={async () => {
                if (!forgotEmail) return;
                setForgotLoading(true);
                const result = await resetPassword(forgotEmail);
                setForgotLoading(false);
                if (result.error) {
                  toast({
                    variant: "destructive",
                    title: "Reset Failed",
                    description: result.error,
                  });
                } else {
                  setForgotSent(true);
                  toast({
                    title: "Reset Email Sent",
                    description: "Check your inbox for a password reset link.",
                  });
                }
              }}
            >
              {forgotLoading
                ? "Sending..."
                : forgotSent
                ? "Email Sent"
                : "Send Reset Email"}
            </Button>
            <Button
              variant="ghost"
              className="w-full h-9 sm:h-10 text-xs sm:text-base"
              onClick={() => {
                setShowForgot(false);
                setForgotEmail("");
                setForgotSent(false);
              }}
            >
              Back to Login
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-2 sm:space-y-3">
            {/* Email Input */}
            <div>
              <Label
                htmlFor="email"
                className="text-xs sm:text-sm font-medium text-gray-700 mb-1"
              >
                Email address
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="name@keplercollege.ac.rw"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-9 sm:h-10 bg-muted/30 border-border text-xs sm:text-sm"
                required
              />
            </div>

            {/* Password Input with Toggle */}
            <div>
              <Label
                htmlFor="password"
                className="text-xs sm:text-sm font-medium text-gray-700 mb-1"
              >
                Password
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-9 sm:h-10 bg-muted/30 border-border pr-10 text-xs sm:text-sm"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4 sm:w-5 sm:h-5" />
                  ) : (
                    <Eye className="w-4 h-4 sm:w-5 sm:h-5" />
                  )}
                </button>
              </div>
            </div>

            {/* Forgot Password Link */}
            <div className="text-right">
              <button
                type="button"
                className="text-xs sm:text-sm font-medium hover:underline"
                style={{ color: "hsl(120, 61%, 50%)" }}
                onClick={() => setShowForgot(true)}
              >
                Forgot Password?
              </button>
            </div>

            {/* Sign In Button */}
            <Button
              type="submit"
              className="w-full h-9 sm:h-10 text-xs sm:text-base font-semibold text-white mt-3 sm:mt-4"
              style={{ backgroundColor: "hsl(140, 90%, 45%)" }}
              disabled={isLoading}
            >
              {isLoading ? "Signing In..." : "Sign In"}
            </Button>
          </form>
        )}

        {/* Separator */}
        <div className="my-3 sm:my-5 flex items-center">
          <div className="flex-grow border-t border-gray-300"></div>
          <span className="flex-shrink mx-2 text-xs sm:text-sm text-gray-400">
            OR
          </span>
          <div className="flex-grow border-t border-gray-300"></div>
        </div>

        {/* Google Sign In Button */}
        <Button
          variant="outline"
          className="w-full h-9 sm:h-10 text-xs"
          disabled
        >
          <svg
            className="w-4 h-4 sm:w-5 sm:h-5 mr-2"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              fill="#4285F4"
            />
            <path
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              fill="#34A853"
            />
            <path
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              fill="#FBBC05"
            />
            <path
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              fill="#EA4335"
            />
          </svg>
          Continue with Google
        </Button>

        {/* Sign Up Link */}
        <p className="mt-4 sm:mt-6 text-center text-xs sm:text-sm text-gray-600">
          Don't have an account yet?{" "}
          <Link
            to="/signup"
            className="font-semibold hover:underline"
            style={{ color: "hsl(120, 61%, 50%)" }}
          >
            Register
          </Link>
        </p>
      </div>
    </div>
  );
};

export default LoginPage;

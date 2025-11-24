import React, { useState } from "react";
import {
  Lock,
  User,
  Shield,
  LogIn,
  UserPlus,
  AlertCircle,
  CheckCircle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

interface AuthDialogProps {
  isOpen: boolean;
  onClose: () => void;
  mode: "student" | "admin";
  onAuthSuccess: () => void;
}

const AuthDialog: React.FC<AuthDialogProps> = ({
  isOpen,
  onClose,
  mode,
  onAuthSuccess,
}) => {
  const { toast } = useToast();
  const {
    signInStudent,
    signUpStudent,
    signInAdmin,
    signUpAdmin,
    resetPassword,
  } = useAuth();
  const [credentials, setCredentials] = useState({
    email: "",
    username: "",
    password: "",
    fullName: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  const validatePassword = (password: string) => {
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    const hasSymbol = /[!@#$%^&*(),.?":{}|<>]/.test(password);
    const isLongEnough = password.length >= 8;

    return {
      isValid:
        hasUpperCase && hasLowerCase && hasNumber && hasSymbol && isLongEnough,
      checks: {
        hasUpperCase,
        hasLowerCase,
        hasNumber,
        hasSymbol,
        isLongEnough,
      },
    };
  };

  const passwordValidation = validatePassword(credentials.password);

  const handleForgotPassword = async () => {
    if (!credentials.email) {
      toast({
        variant: "destructive",
        title: "Email Required",
        description: "Please enter your email address to reset your password.",
      });
      return;
    }

    setIsLoading(true);
    const result = await resetPassword(credentials.email);

    if (result.error) {
      toast({
        variant: "destructive",
        title: "Password Reset Failed",
        description: result.error,
      });
    } else {
      toast({
        title: "Password Reset Email Sent",
        description: "Check your email for a link to reset your password.",
      });
      setShowForgotPassword(false);
    }

    setIsLoading(false);
  };

  const handleStudentAuth = async () => {
    if (isSignUp && !passwordValidation.isValid) {
      toast({
        variant: "destructive",
        title: "Weak Password",
        description: "Please meet all password requirements.",
      });
      return;
    }

    setIsLoading(true);

    let result;
    if (isSignUp) {
      result = await signUpStudent(
        credentials.email,
        credentials.password,
        credentials.fullName
      );
    } else {
      result = await signInStudent(
        credentials.email,
        credentials.password,
        rememberMe
      );
    }

    if (result.error) {
      toast({
        variant: "destructive",
        title: isSignUp ? "Sign Up Failed" : "Access Denied",
        description: result.error,
      });
    } else {
      const successMessage =
        result.message ||
        (isSignUp
          ? "Your account has been created. Please check your Gmail inbox to confirm your email before continuing."
          : "Welcome to Kepler Campus Intelligence!");
      toast({
        title: isSignUp ? "Account Created" : "Access Granted",
        description: successMessage,
      });

      if (!isSignUp) {
        onAuthSuccess();
        onClose();
      }
    }

    setIsLoading(false);
  };

  const handleAdminAuth = async () => {
    if (isSignUp && !passwordValidation.isValid) {
      toast({
        variant: "destructive",
        title: "Weak Password",
        description: "Please meet all password requirements.",
      });
      return;
    }

    setIsLoading(true);

    let result;
    if (isSignUp) {
      result = await signUpAdmin(
        credentials.email,
        credentials.password,
        credentials.username
      );
    } else {
      result = await signInAdmin(
        credentials.email,
        credentials.password,
        rememberMe
      );
    }

    if (result.error) {
      toast({
        variant: "destructive",
        title: isSignUp ? "Sign Up Failed" : "Authentication Failed",
        description: result.error,
      });
    } else {
      const successMessage =
        result.message ||
        (isSignUp
          ? "Your account has been created. Please check your Gmail inbox to confirm your email before continuing."
          : "Welcome to the admin dashboard!");
      toast({
        title: isSignUp ? "Account Created" : "Admin Access Granted",
        description: successMessage,
      });

      if (!isSignUp) {
        onAuthSuccess();
        onClose();
      }
    }

    setIsLoading(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (mode === "student") {
      handleStudentAuth();
    } else {
      handleAdminAuth();
    }
  };

  const resetForm = () => {
    setCredentials({ email: "", username: "", password: "", fullName: "" });
    setIsSignUp(false);
    setShowForgotPassword(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            {mode === "admin" ? (
              <>
                <Shield className="w-5 h-5 text-primary" />
                <span>Admin Authentication</span>
              </>
            ) : (
              <>
                <User className="w-5 h-5 text-primary" />
                <span>Student Access</span>
              </>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {showForgotPassword ? (
            <>
              {/* Forgot Password Form */}
              <Card className="bg-primary/5 border-primary/20">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center">
                    <Lock className="w-5 h-5 mr-2 text-primary" />
                    Reset Password
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    Enter your email address and we'll send you a link to reset
                    your password.
                  </p>
                </CardContent>
              </Card>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="reset-email">Email</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                    <Input
                      id="reset-email"
                      type="email"
                      placeholder="your.email@kepler.org"
                      value={credentials.email}
                      onChange={(e) =>
                        setCredentials((prev) => ({
                          ...prev,
                          email: e.target.value,
                        }))
                      }
                      className="pl-10"
                      required
                    />
                  </div>
                </div>

                <Button
                  type="button"
                  onClick={handleForgotPassword}
                  className="w-full"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <Lock className="w-4 h-4 mr-2 animate-spin" />
                      Sending Reset Link...
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4 mr-2" />
                      Send Reset Link
                    </>
                  )}
                </Button>

                <div className="text-center">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setShowForgotPassword(false)}
                    className="text-sm"
                  >
                    Back to Sign In
                  </Button>
                </div>
              </div>
            </>
          ) : mode === "student" ? (
            <>
              {/* Student Authentication */}
              <Card className="bg-success/5 border-success/20">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex flex-col items-center justify-center space-y-2">
                    <img
                      src="/placeholder.svg"
                      alt="Kepler College Logo"
                      className="w-16 h-16 object-contain"
                    />
                    <span className="text-xl font-semibold">
                      Kepler College | Nava
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    {isSignUp
                      ? "Create your student account to access campus resources."
                      : "Sign in to your student account to access campus resources."}
                  </p>
                </CardContent>
              </Card>

              <form onSubmit={handleSubmit} className="space-y-4">
                {isSignUp && (
                  <div className="space-y-2">
                    <Label htmlFor="student-fullname">Full Name</Label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                      <Input
                        id="student-fullname"
                        type="text"
                        placeholder="Your full name"
                        value={credentials.fullName}
                        onChange={(e) =>
                          setCredentials((prev) => ({
                            ...prev,
                            fullName: e.target.value,
                          }))
                        }
                        className="pl-10"
                        required
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="student-email">Email</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                    <Input
                      id="student-email"
                      type="email"
                      placeholder="your.email@kepler.org"
                      value={credentials.email}
                      onChange={(e) =>
                        setCredentials((prev) => ({
                          ...prev,
                          email: e.target.value,
                        }))
                      }
                      className="pl-10"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="student-password">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                    <Input
                      id="student-password"
                      type="password"
                      placeholder="Enter your password"
                      value={credentials.password}
                      onChange={(e) =>
                        setCredentials((prev) => ({
                          ...prev,
                          password: e.target.value,
                        }))
                      }
                      className="pl-10"
                      required
                      minLength={8}
                    />
                  </div>
                  {isSignUp && credentials.password && (
                    <div className="space-y-1 text-xs mt-2">
                      <div
                        className={`flex items-center gap-1 ${
                          passwordValidation.checks.isLongEnough
                            ? "text-success"
                            : "text-muted-foreground"
                        }`}
                      >
                        {passwordValidation.checks.isLongEnough ? (
                          <CheckCircle className="w-3 h-3" />
                        ) : (
                          <AlertCircle className="w-3 h-3" />
                        )}
                        At least 8 characters
                      </div>
                      <div
                        className={`flex items-center gap-1 ${
                          passwordValidation.checks.hasUpperCase
                            ? "text-success"
                            : "text-muted-foreground"
                        }`}
                      >
                        {passwordValidation.checks.hasUpperCase ? (
                          <CheckCircle className="w-3 h-3" />
                        ) : (
                          <AlertCircle className="w-3 h-3" />
                        )}
                        One uppercase letter
                      </div>
                      <div
                        className={`flex items-center gap-1 ${
                          passwordValidation.checks.hasLowerCase
                            ? "text-success"
                            : "text-muted-foreground"
                        }`}
                      >
                        {passwordValidation.checks.hasLowerCase ? (
                          <CheckCircle className="w-3 h-3" />
                        ) : (
                          <AlertCircle className="w-3 h-3" />
                        )}
                        One lowercase letter
                      </div>
                      <div
                        className={`flex items-center gap-1 ${
                          passwordValidation.checks.hasNumber
                            ? "text-success"
                            : "text-muted-foreground"
                        }`}
                      >
                        {passwordValidation.checks.hasNumber ? (
                          <CheckCircle className="w-3 h-3" />
                        ) : (
                          <AlertCircle className="w-3 h-3" />
                        )}
                        One number
                      </div>
                      <div
                        className={`flex items-center gap-1 ${
                          passwordValidation.checks.hasSymbol
                            ? "text-success"
                            : "text-muted-foreground"
                        }`}
                      >
                        {passwordValidation.checks.hasSymbol ? (
                          <CheckCircle className="w-3 h-3" />
                        ) : (
                          <AlertCircle className="w-3 h-3" />
                        )}
                        One special character
                      </div>
                    </div>
                  )}
                </div>

                {!isSignUp && (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="remember-me"
                        checked={rememberMe}
                        onCheckedChange={(checked) =>
                          setRememberMe(checked as boolean)
                        }
                      />
                      <Label
                        htmlFor="remember-me"
                        className="text-sm font-normal cursor-pointer"
                      >
                        Remember me
                      </Label>
                    </div>
                    <Button
                      type="button"
                      variant="link"
                      onClick={() => setShowForgotPassword(true)}
                      className="text-sm p-0 h-auto"
                    >
                      Forgot Password?
                    </Button>
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full"
                  disabled={
                    isLoading || (isSignUp && !passwordValidation.isValid)
                  }
                >
                  {isLoading ? (
                    <>
                      <Lock className="w-4 h-4 mr-2 animate-spin" />
                      {isSignUp ? "Creating Account..." : "Signing In..."}
                    </>
                  ) : (
                    <>
                      {isSignUp ? (
                        <>
                          <UserPlus className="w-4 h-4 mr-2" />
                          Create Student Account
                        </>
                      ) : (
                        <>
                          <LogIn className="w-4 h-4 mr-2" />
                          Sign In
                        </>
                      )}
                    </>
                  )}
                </Button>

                <div className="text-center">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setIsSignUp(!isSignUp)}
                    className="text-sm"
                  >
                    {isSignUp
                      ? "Already have an account? Sign in"
                      : "Need an account? Sign up"}
                  </Button>
                </div>
              </form>
            </>
          ) : (
            <>
              {/* Admin Authentication */}
              <Card className="bg-primary/5 border-primary/20">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center">
                    <Shield className="w-5 h-5 mr-2 text-primary" />
                    Administrator Access
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    Enter your administrator credentials to access the
                    management console.
                  </p>
                </CardContent>
              </Card>

              <form onSubmit={handleSubmit} className="space-y-4">
                {isSignUp && (
                  <div className="space-y-2">
                    <Label htmlFor="admin-username">Username</Label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                      <Input
                        id="admin-username"
                        type="text"
                        placeholder="Administrator username"
                        value={credentials.username}
                        onChange={(e) =>
                          setCredentials((prev) => ({
                            ...prev,
                            username: e.target.value,
                          }))
                        }
                        className="pl-10"
                        required
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="admin-email">Email</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                    <Input
                      id="admin-email"
                      type="email"
                      placeholder="Administrator email"
                      value={credentials.email}
                      onChange={(e) =>
                        setCredentials((prev) => ({
                          ...prev,
                          email: e.target.value,
                        }))
                      }
                      className="pl-10"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="admin-password">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                    <Input
                      id="admin-password"
                      type="password"
                      placeholder="Administrator password"
                      value={credentials.password}
                      onChange={(e) =>
                        setCredentials((prev) => ({
                          ...prev,
                          password: e.target.value,
                        }))
                      }
                      className="pl-10"
                      required
                      minLength={8}
                    />
                  </div>
                  {isSignUp && credentials.password && (
                    <div className="space-y-1 text-xs mt-2">
                      <div
                        className={`flex items-center gap-1 ${
                          passwordValidation.checks.isLongEnough
                            ? "text-success"
                            : "text-muted-foreground"
                        }`}
                      >
                        {passwordValidation.checks.isLongEnough ? (
                          <CheckCircle className="w-3 h-3" />
                        ) : (
                          <AlertCircle className="w-3 h-3" />
                        )}
                        At least 8 characters
                      </div>
                      <div
                        className={`flex items-center gap-1 ${
                          passwordValidation.checks.hasUpperCase
                            ? "text-success"
                            : "text-muted-foreground"
                        }`}
                      >
                        {passwordValidation.checks.hasUpperCase ? (
                          <CheckCircle className="w-3 h-3" />
                        ) : (
                          <AlertCircle className="w-3 h-3" />
                        )}
                        One uppercase letter
                      </div>
                      <div
                        className={`flex items-center gap-1 ${
                          passwordValidation.checks.hasLowerCase
                            ? "text-success"
                            : "text-muted-foreground"
                        }`}
                      >
                        {passwordValidation.checks.hasLowerCase ? (
                          <CheckCircle className="w-3 h-3" />
                        ) : (
                          <AlertCircle className="w-3 h-3" />
                        )}
                        One lowercase letter
                      </div>
                      <div
                        className={`flex items-center gap-1 ${
                          passwordValidation.checks.hasNumber
                            ? "text-success"
                            : "text-muted-foreground"
                        }`}
                      >
                        {passwordValidation.checks.hasNumber ? (
                          <CheckCircle className="w-3 h-3" />
                        ) : (
                          <AlertCircle className="w-3 h-3" />
                        )}
                        One number
                      </div>
                      <div
                        className={`flex items-center gap-1 ${
                          passwordValidation.checks.hasSymbol
                            ? "text-success"
                            : "text-muted-foreground"
                        }`}
                      >
                        {passwordValidation.checks.hasSymbol ? (
                          <CheckCircle className="w-3 h-3" />
                        ) : (
                          <AlertCircle className="w-3 h-3" />
                        )}
                        One special character
                      </div>
                    </div>
                  )}
                </div>

                {!isSignUp && (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="admin-remember-me"
                        checked={rememberMe}
                        onCheckedChange={(checked) =>
                          setRememberMe(checked as boolean)
                        }
                      />
                      <Label
                        htmlFor="admin-remember-me"
                        className="text-sm font-normal cursor-pointer"
                      >
                        Remember me
                      </Label>
                    </div>
                    <Button
                      type="button"
                      variant="link"
                      onClick={() => setShowForgotPassword(true)}
                      className="text-sm p-0 h-auto"
                    >
                      Forgot Password?
                    </Button>
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full"
                  disabled={
                    isLoading || (isSignUp && !passwordValidation.isValid)
                  }
                >
                  {isLoading ? (
                    <>
                      <Shield className="w-4 h-4 mr-2 animate-spin" />
                      {isSignUp ? "Creating Account..." : "Authenticating..."}
                    </>
                  ) : (
                    <>
                      {isSignUp ? (
                        <>
                          <UserPlus className="w-4 h-4 mr-2" />
                          Create Admin Account
                        </>
                      ) : (
                        <>
                          <Shield className="w-4 h-4 mr-2" />
                          Access Admin Dashboard
                        </>
                      )}
                    </>
                  )}
                </Button>

                <div className="text-center">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setIsSignUp(!isSignUp)}
                    className="text-sm"
                  >
                    {isSignUp
                      ? "Already have an account? Sign in"
                      : "Need an account? Sign up"}
                  </Button>
                </div>
              </form>
            </>
          )}

          <div className="text-center">
            <Button variant="ghost" onClick={handleClose} className="text-sm">
              Cancel
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AuthDialog;

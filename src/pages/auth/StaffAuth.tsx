import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { User, UserPlus, ArrowLeft, Eye, EyeOff } from "lucide-react";
import logoImage from "@/assets/Kepler_logo.png";

const StaffAuth: React.FC = () => {
  const { signInStudent, signUpStudent } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const result = await signInStudent(email, password);
    setLoading(false);
    if (result.error) {
      toast({
        variant: "destructive",
        title: "Sign in failed",
        description: result.error,
      });
    } else {
      toast({ title: "Signed in" });
      navigate("/");
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const result = await signUpStudent(email, password, fullName);
    setLoading(false);
    if (result.error) {
      toast({
        variant: "destructive",
        title: "Sign up failed",
        description: result.error,
      });
    } else {
      toast({ title: "Account created", description: result.message });
      navigate("/");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted/20 p-4">
      <div className="w-full max-w-md">
        <div className="mb-4 flex items-center">
          <Button variant="ghost" onClick={() => navigate(-1)} className="mr-2">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <h2 className="text-lg font-semibold">
            {mode === "signin" ? "Staff Sign In" : "Staff Sign Up"}
          </h2>
        </div>

        <Card className="shadow-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-2 w-24 h-10 flex items-center justify-center">
              <img
                src={logoImage}
                alt="Kepler Logo"
                className="h-full object-contain"
              />
            </div>
            <CardTitle className="text-2xl font-bold">
              {mode === "signin" ? "Welcome back" : "Create your staff account"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex justify-center gap-2 mb-4">
              <Button
                variant={mode === "signin" ? "default" : "outline"}
                onClick={() => setMode("signin")}
              >
                Sign In
              </Button>
              <Button
                variant={mode === "signup" ? "default" : "outline"}
                onClick={() => setMode("signup")}
              >
                Sign Up
              </Button>
            </div>

            <form
              onSubmit={mode === "signin" ? handleSignIn : handleSignUp}
              className="space-y-4"
            >
              {mode === "signup" && (
                <div>
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input
                    id="fullName"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
              )}

              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div>
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 transform -translate-y-1/2 text-muted-foreground"
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {mode === "signin"
                  ? loading
                    ? "Signing in..."
                    : "Sign In"
                  : loading
                  ? "Signing up..."
                  : "Sign Up"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default StaffAuth;

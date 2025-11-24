import React from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users, ShieldCheck, ArrowLeft } from "lucide-react";

const Register: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col items-center justify-start bg-gradient-to-br from-background to-muted/20 p-6">
      <div className="w-full max-w-4xl mt-8 px-2">
        <div className="flex items-center mb-6">
          <Button variant="ghost" onClick={() => navigate(-1)} className="mr-2">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <h2 className="text-lg font-semibold">
            Register / Choose account type
          </h2>
        </div>

        <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-6">
          <div
            role="button"
            tabIndex={0}
            onClick={() => navigate("/auth/staff")}
            onKeyDown={(e) => e.key === "Enter" && navigate("/auth/staff")}
            className="rounded-lg shadow-sm hover:shadow-md bg-card p-6 cursor-pointer transition"
          >
            <div className="text-center">
              <div className="mx-auto mb-4 w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center">
                <Users className="w-7 h-7 text-primary" />
              </div>
              <h3 className="text-xl font-bold">Staff / Instructor Account</h3>
              <p className="text-muted-foreground mt-3">
                Sign in or sign up as a staff or instructor to access staff
                features.
              </p>
              <div className="mt-4 flex justify-center">
                <Button onClick={() => navigate("/auth/staff")}>
                  Continue
                </Button>
              </div>
            </div>
          </div>

          <div
            role="button"
            tabIndex={0}
            onClick={() => navigate("/auth/admin")}
            onKeyDown={(e) => e.key === "Enter" && navigate("/auth/admin")}
            className="rounded-lg shadow-sm hover:shadow-md bg-card p-6 cursor-pointer transition"
          >
            <div className="text-center">
              <div className="mx-auto mb-4 w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center">
                <ShieldCheck className="w-7 h-7 text-primary" />
              </div>
              <h3 className="text-xl font-bold">Admin Account</h3>
              <p className="text-muted-foreground mt-3">
                Sign in or sign up as an admin to access administrative tools.
              </p>
              <div className="mt-4 flex justify-center">
                <Button onClick={() => navigate("/auth/admin")}>
                  Continue
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;

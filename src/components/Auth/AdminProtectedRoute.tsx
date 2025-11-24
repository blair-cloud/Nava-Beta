import React from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";

interface Props {
  children: React.ReactNode;
}

const AdminProtectedRoute: React.FC<Props> = ({ children }) => {
  const { user, isAdmin, loading } = useAuth();

  if (loading) return null;

  if (user && isAdmin) {
    return <>{children}</>;
  }

  // Not an authenticated admin — redirect to admin auth page
  return <Navigate to="/auth/admin" replace />;
};

export default AdminProtectedRoute;

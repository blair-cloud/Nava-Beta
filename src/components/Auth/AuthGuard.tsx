import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import AuthDialog from './AuthDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Lock, User, Shield } from 'lucide-react';

interface AuthGuardProps {
  children: React.ReactNode;
}

const AuthGuard: React.FC<AuthGuardProps> = ({ children }) => {
  const { user, loading } = useAuth();
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'student' | 'admin'>('student');

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted/20 p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
              <Lock className="w-6 h-6 text-primary" />
            </div>
            <CardTitle className="text-2xl font-bold">Welcome to Kepler</CardTitle>
            <CardDescription>
              Campus Intelligence System
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-center text-muted-foreground text-sm">
              Please sign in to access campus resources and facilities.
            </p>
            
            <div className="space-y-3">
              <Button 
                onClick={() => {
                  setAuthMode('student');
                  setAuthDialogOpen(true);
                }}
                className="w-full"
                size="lg"
              >
                <User className="w-4 h-4 mr-2" />
                Student Access
              </Button>
              
              <Button 
                onClick={() => {
                  setAuthMode('admin');
                  setAuthDialogOpen(true);
                }}
                variant="outline"
                className="w-full"
                size="lg"
              >
                <Shield className="w-4 h-4 mr-2" />
                Administrator Access
              </Button>
            </div>
          </CardContent>
        </Card>

        <AuthDialog
          isOpen={authDialogOpen}
          onClose={() => setAuthDialogOpen(false)}
          mode={authMode}
          onAuthSuccess={() => setAuthDialogOpen(false)}
        />
      </div>
    );
  }

  return <>{children}</>;
};

export default AuthGuard;
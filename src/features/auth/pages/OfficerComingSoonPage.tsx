import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Shield } from 'lucide-react';
import { BackButton } from '@/shared/components/BackButton';
import { BrandLogo, Button, Card, ThemeToggle } from '@/shared/components/ui';
import { APP_CONFIG } from '@/shared/constants/config';
import { useAuthStore } from '@/store/authStore';

export const OfficerComingSoonPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();

  useEffect(() => {
    document.title = `Officer Portal Coming Soon — ${APP_CONFIG.appName}`;
  }, []);

  const handleLogout = async () => {
    await logout('You have been logged out.');
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg-primary text-text-primary">
      <header className="border-b border-border bg-bg-surface">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between px-4 py-3 sm:px-6">
          <BrandLogo size="sm" />
          <ThemeToggle showLabel />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-10">
        <div className="mb-4">
          <BackButton to="/login" label="Back to login" onClick={handleLogout} />
        </div>
        <Card padding="lg" elevated className="text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-primary-soft text-brand-primary">
            <Shield className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-text-primary">Officer Portal is coming soon</h1>
          <p className="mt-2 text-sm text-text-secondary leading-relaxed">
            Signed in as <strong>{user?.fullName || 'Investigator'}</strong>. The Investigator workspace (evidence graph, chain of custody, and case triage) is scheduled for the next release. This build contains the Citizen Portal only.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="primary" onClick={handleLogout} leftIcon={<LogOut className="h-4 w-4" />}>
              Logout
            </Button>
            <Button variant="outline" onClick={handleLogout}>
              Back to login
            </Button>
          </div>
        </Card>
      </main>
    </div>
  );
};


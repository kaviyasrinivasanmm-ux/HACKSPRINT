import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Ban, FileQuestion, PhoneCall, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/shared/components/PageHeader';
import { Accordion, Alert, BrandLogo, Button, Card, ThemeToggle } from '@/shared/components/ui';
import { APP_CONFIG } from '@/shared/constants/config';
import { useAuthStore } from '@/store/authStore';

const PublicWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (isAuthenticated) {
    return <>{children}</>;
  }
  return (
    <div className="min-h-screen flex flex-col bg-bg-primary text-text-primary">
      <header className="border-b border-border bg-bg-surface">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between px-4 py-3 sm:px-6">
          <Link to="/login">
            <BrandLogo size="sm" />
          </Link>
          <ThemeToggle showLabel />
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6">
        {children}
      </main>
    </div>
  );
};

export const PrivacyPage: React.FC = () => {
  useEffect(() => {
    document.title = `Privacy Policy — ${APP_CONFIG.appName}`;
  }, []);

  return (
    <PublicWrapper>
      <PageHeader
        title="Privacy Policy"
        subtitle="How HACKSPRINT protects your personal information and submitted evidence."
      />
      <Card padding="lg" className="space-y-4 text-sm text-text-secondary leading-relaxed">
        <section>
          <h2 className="text-base font-semibold text-text-primary">1. Check Content Privacy</h2>
          <p className="mt-1">
            When you use Check Content, your pasted URL, message, or screenshot is analyzed without permanent storage unless you explicitly turn on "Save to my check history" or choose to report it as a case.
          </p>
        </section>
        <section>
          <h2 className="text-base font-semibold text-text-primary">2. Case & Evidence Data</h2>
          <p className="mt-1">
            Reports and uploaded files are hashed client-side (SHA-256) to preserve integrity and are used solely for investigating your reported incident.
          </p>
        </section>
        <section>
          <h2 className="text-base font-semibold text-text-primary">3. Sensitive Information</h2>
          <p className="mt-1">
            Never share your banking passwords, PINs, CVVs, or OTPs inside any report description.
          </p>
        </section>
      </Card>
    </PublicWrapper>
  );
};

export const TermsPage: React.FC = () => {
  useEffect(() => {
    document.title = `Terms of Service — ${APP_CONFIG.appName}`;
  }, []);

  return (
    <PublicWrapper>
      <PageHeader
        title="Terms of Service"
        subtitle="Guidelines for using the HACKSPRINT Citizen Portal."
      />
      <Card padding="lg" className="space-y-4 text-sm text-text-secondary leading-relaxed">
        <section>
          <h2 className="text-base font-semibold text-text-primary">1. Accurate Reporting</h2>
          <p className="mt-1">
            Information submitted in a cybercrime complaint must be truthful to the best of your knowledge. Filing knowingly false complaints may be subject to legal action.
          </p>
        </section>
        <section>
          <h2 className="text-base font-semibold text-text-primary">2. Automated Content Check Disclaimer</h2>
          <p className="mt-1">
            Check Content provides automated risk indicators to help you stay safe. It is not a legal verdict or a guarantee that a link or message is safe.
          </p>
        </section>
      </Card>
    </PublicWrapper>
  );
};

export const HelpPage: React.FC = () => {
  useEffect(() => {
    document.title = `Help & Cyber Safety — ${APP_CONFIG.appName}`;
  }, []);

  return (
    <PublicWrapper>
      <PageHeader
        title="Help & Cyber Safety Guide"
        subtitle="Plain-language answers and immediate steps if you encounter a scam."
      />
      <div className="space-y-6">
        <Alert tone="info" title="Emergency Financial Fraud Steps">
          1. Call <strong>{APP_CONFIG.emergencyHelpline}</strong> immediately. 2. Call your bank to block your card/UPI/net banking. 3. Save screenshots and transaction IDs before deleting anything.
        </Alert>
        <Accordion
          items={[
            {
              id: 'faq-1',
              title: 'How do I block a suspicious sender on SMS or WhatsApp?',
              content:
                'Open the chat, tap the sender name or three-dot menu, and select "Block" and "Report Spam". Do not reply or click any links inside the message.',
            },
            {
              id: 'faq-2',
              title: 'What if I already clicked a phishing link or shared an OTP?',
              content:
                'Immediately change your banking/email passwords from a clean device, call your bank to freeze transactions, enable 2-factor authentication, and file a report here.',
            },
            {
              id: 'faq-3',
              title: 'What evidence should I upload when reporting?',
              content:
                'Original uncropped screenshots of chats, payment/UPI transaction receipts, caller phone numbers, and suspicious URLs (copied as text, never opened).',
            },
          ]}
        />
      </div>
    </PublicWrapper>
  );
};

export const ContactPage: React.FC = () => {
  useEffect(() => {
    document.title = `Contact & Emergency Help — ${APP_CONFIG.appName}`;
  }, []);

  return (
    <PublicWrapper>
      <PageHeader
        title="Contact & Emergency Help"
        subtitle="Reach out for urgent cybercrime assistance or portal support."
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card padding="lg" className="space-y-3">
          <div className="flex items-center gap-2 text-semantic-danger">
            <PhoneCall className="h-5 w-5" />
            <h2 className="text-lg font-bold text-text-primary">National Cyber Helpline</h2>
          </div>
          <p className="text-sm text-text-secondary">
            For active financial fraud or urgent cybercrime assistance, dial{' '}
            <strong className="text-text-primary">{APP_CONFIG.emergencyHelpline}</strong> (24x7) or report at{' '}
            <span className="font-semibold text-text-primary">{APP_CONFIG.emergencyPortalUrl}</span>.
          </p>
        </Card>
        <Card padding="lg" className="space-y-3">
          <div className="flex items-center gap-2 text-brand-primary">
            <ShieldCheck className="h-5 w-5" />
            <h2 className="text-lg font-bold text-text-primary">Citizen Portal Support</h2>
          </div>
          <p className="text-sm text-text-secondary">
            Email: <strong>support@hacksprint.test</strong>
            <br />
            For case-specific questions, use the "Contact support" button inside your Case Details page.
          </p>
        </Card>
      </div>
    </PublicWrapper>
  );
};

export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return (
    <PublicWrapper>
      <PageHeader title="Page not found" />
      <Card padding="lg" className="max-w-md mx-auto text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-bg-muted text-text-muted">
          <FileQuestion className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold text-text-primary">404 — We couldn't find that page</h2>
        <p className="mt-2 text-sm text-text-secondary">
          The link may be outdated or moved. Use Back or return to your home page.
        </p>
        <Button
          variant="primary"
          className="mt-5"
          onClick={() => navigate(isAuthenticated ? '/home' : '/login')}
        >
          {isAuthenticated ? 'Go to Home' : 'Go to Sign In'}
        </Button>
      </Card>
    </PublicWrapper>
  );
};

export const ForbiddenPage: React.FC = () => {
  const navigate = useNavigate();
  return (
    <PublicWrapper>
      <PageHeader title="Access restricted" />
      <Card padding="lg" className="max-w-md mx-auto text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-semantic-danger-bg text-semantic-danger">
          <Ban className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold text-text-primary">403 — Access not permitted</h2>
        <p className="mt-2 text-sm text-text-secondary">
          Your current account role does not have permission to view this page.
        </p>
        <Button variant="primary" className="mt-5" onClick={() => navigate('/home')}>
          Return to Home
        </Button>
      </Card>
    </PublicWrapper>
  );
};


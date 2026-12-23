import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, Shield, UserCheck, X } from 'lucide-react';
import { authService } from '@/services';
import { HttpApiError } from '@/services/api/client';
import { InfoTicker } from '@/shared/components/InfoTicker';
import {
  Alert,
  BrandLogo,
  Button,
  Card,
  Checkbox,
  Input,
  Modal,
  OtpInput,
  PasswordInput,
  SegmentedControl,
  ThemeToggle,
} from '@/shared/components/ui';
import { APP_CONFIG } from '@/shared/constants/config';
import type { User, UserRole } from '@/shared/types/models';
import { useAuthStore } from '@/store/authStore';
import { appendAudit } from '@/services/officer/officerCaseService';
import { loginSchema, type LoginFormValues } from '../schemas';
import { LOGIN_TICKER_MESSAGES } from '../tickerMessages';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    selectedLoginRole,
    setSelectedLoginRole,
    setSession,
    logoutNotice,
    clearLogoutNotice,
  } = useAuthStore();

  const [authError, setAuthError] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutRemaining, setLockoutRemaining] = useState(0);
  const [showDevHint, setShowDevHint] = useState(APP_CONFIG.enableDevTools);
  const [googleModalOpen, setGoogleModalOpen] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [pendingOfficerAuth, setPendingOfficerAuth] = useState<{
    user: User;
    rememberMe: boolean;
  } | null>(null);
  const [officerOtp, setOfficerOtp] = useState('');
  const [officerOtpError, setOfficerOtpError] = useState<string | null>(null);
  const [verifyingOfficerOtp, setVerifyingOfficerOtp] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onBlur',
    defaultValues: {
      identifier: '',
      password: '',
      rememberMe: true,
    },
  });

  useEffect(() => {
    document.title = `Sign In — ${APP_CONFIG.appName}`;
  }, []);

  useEffect(() => {
    if (lockoutRemaining <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutRemaining((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutRemaining]);

  const navigateAfterAuth = (role: UserRole) => {
    if (role === 'officer') {
      navigate('/officer/dashboard', { replace: true });
      return;
    }
    const returnTo = searchParams.get('returnTo');
    if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('/login')) {
      navigate(returnTo, { replace: true });
    } else {
      navigate('/home', { replace: true });
    }
  };

  const onSubmit = async (values: LoginFormValues) => {
    if (lockoutRemaining > 0) return;
    setAuthError(null);
    clearLogoutNotice();

    try {
      const res = await authService.login({
        identifier: values.identifier,
        password: values.password,
        role: selectedLoginRole,
        rememberMe: values.rememberMe,
      });
      setFailedAttempts(0);
      if (res.user.role === 'officer') {
        setPendingOfficerAuth({ user: res.user, rememberMe: values.rememberMe });
        setOfficerOtp('');
        setOfficerOtpError(null);
        return;
      }
      setSession(res.user, values.rememberMe);
      navigateAfterAuth(res.user.role);
    } catch (err) {
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);
      if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
        setLockoutRemaining(LOCKOUT_SECONDS);
        setAuthError(
          `Too many failed attempts. Please wait ${LOCKOUT_SECONDS} seconds before trying again.`
        );
      } else if (err instanceof HttpApiError) {
        setAuthError(err.message);
      } else {
        setAuthError('Username or password is incorrect.');
      }
    }
  };

  const handleSimulatedGoogleLogin = async () => {
    setGoogleLoading(true);
    setAuthError(null);
    try {
      const res = await authService.googleLogin(selectedLoginRole, true);
      setGoogleModalOpen(false);
      if (res.user.role === 'officer') {
        setPendingOfficerAuth({ user: res.user, rememberMe: true });
        setOfficerOtp('');
        setOfficerOtpError(null);
        return;
      }
      setSession(res.user, true);
      navigateAfterAuth(res.user.role);
    } catch (err) {
      setGoogleModalOpen(false);
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleVerifyOfficerOtp = async () => {
    if (!pendingOfficerAuth) return;
    if (officerOtp.length < 6) {
      setOfficerOtpError('Enter the 6-digit second factor code.');
      return;
    }
    setVerifyingOfficerOtp(true);
    setOfficerOtpError(null);
    try {
      await authService.verifyOtp(officerOtp);
      setSession(pendingOfficerAuth.user, pendingOfficerAuth.rememberMe);
      appendAudit({
        action: 'LOGIN',
        actor: pendingOfficerAuth.user,
        summary: `Officer ${pendingOfficerAuth.user.fullName} signed in with 2FA`,
      });
      setPendingOfficerAuth(null);
      navigateAfterAuth('officer');
    } catch (err) {
      setOfficerOtpError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setVerifyingOfficerOtp(false);
    }
  };

  const fillDemoCredentials = (role: UserRole) => {
    setSelectedLoginRole(role);
    setAuthError(null);
    if (role === 'citizen') {
      setValue('identifier', 'demo@hacksprint.test', { shouldValidate: true });
      setValue('password', 'Demo@1234', { shouldValidate: true });
    } else {
      setValue('identifier', 'officer@hacksprint.test', { shouldValidate: true });
      setValue('password', 'Officer@1234', { shouldValidate: true });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg-primary text-text-primary">
      {/* Header Strip */}
      <header className="border-b border-border bg-bg-surface">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between px-4 py-3 sm:px-6">
          <BrandLogo size="sm" showTagline />
          <div className="flex items-center gap-3">
            <Link
              to="/help"
              className="hidden sm:inline-block text-sm font-medium text-text-secondary hover:text-text-primary"
            >
              Cyber Safety Help
            </Link>
            <ThemeToggle showLabel />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1200px] flex-1 items-center px-4 py-6 sm:px-6 sm:py-10">
        <div className="grid w-full grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column (Desktop Brand + Information Strip #1) / Top on Mobile */}
          <div className="lg:col-span-6 flex flex-col gap-6">
            <div className="hidden lg:block">
              <span className="inline-flex items-center gap-2 rounded-full bg-brand-primary-soft px-3 py-1 text-xs font-semibold text-brand-primary">
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                Trusted Cyber Incident Portal
              </span>
              <h1 className="mt-4 text-3xl xl:text-4xl font-bold tracking-tight text-text-primary">
                Check suspicious content. Report cybercrime safely.
              </h1>
              <p className="mt-3 text-base text-text-secondary leading-relaxed">
                HACKSPRINT helps citizens verify suspicious links or messages before acting, file structured reports with tamper-evident evidence, and track every case step by step.
              </p>
            </div>

            {/* Information Strip #1 */}
            <InfoTicker messages={LOGIN_TICKER_MESSAGES} />

            {/* Emergency quick notice */}
            <div className="hidden lg:flex items-center gap-3 rounded-card border border-border bg-bg-surface p-4 text-sm text-text-secondary">
              <Lock className="h-5 w-5 shrink-0 text-brand-accent" aria-hidden="true" />
              <span>
                Lost money to financial fraud? Call{' '}
                <strong className="text-text-primary">{APP_CONFIG.emergencyHelpline}</strong>{' '}
                immediately and notify your bank.
              </span>
            </div>
          </div>

          {/* Right Column: Role Selector + Login Form */}
          <div className="lg:col-span-6">
            <Card padding="lg" elevated className="mx-auto max-w-lg lg:max-w-none">
              <div className="mb-5">
                <h2 className="text-xl sm:text-2xl font-bold text-text-primary lg:hidden mb-1">
                  Welcome to HACKSPRINT
                </h2>
                <p className="text-sm text-text-muted mb-4">
                  Choose your portal to sign in
                </p>

                {/* Role Selector */}
                <SegmentedControl<UserRole>
                  ariaLabel="Login role selector"
                  fullWidth
                  value={selectedLoginRole}
                  onChange={(role) => {
                    setSelectedLoginRole(role);
                    setAuthError(null);
                  }}
                  options={[
                    { value: 'citizen', label: 'Citizen login', icon: <UserCheck className="h-4 w-4" /> },
                    { value: 'officer', label: 'Investigator login', icon: <Shield className="h-4 w-4" /> },
                  ]}
                />
              </div>

              {logoutNotice && (
                <Alert tone="info" className="mb-4">
                  {logoutNotice}
                </Alert>
              )}

              {authError && (
                <Alert tone="danger" className="mb-4">
                  {authError}
                </Alert>
              )}

              <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
                <Input
                  label="Username or Email"
                  placeholder={
                    selectedLoginRole === 'citizen'
                      ? 'demo@hacksprint.test'
                      : 'officer@hacksprint.test'
                  }
                  autoComplete="username"
                  required
                  error={errors.identifier?.message}
                  {...register('identifier')}
                />

                <PasswordInput
                  label="Password"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                  error={errors.password?.message}
                  {...register('password')}
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Checkbox label="Remember me" {...register('rememberMe')} />
                  <Link
                    to="/forgot-password"
                    className="text-sm font-medium text-brand-primary hover:underline py-2"
                  >
                    Forgot password?
                  </Link>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={isSubmitting}
                  disabled={lockoutRemaining > 0}
                >
                  {lockoutRemaining > 0
                    ? `Locked (${lockoutRemaining}s)`
                    : selectedLoginRole === 'citizen'
                    ? 'Login as Citizen'
                    : 'Login as Investigator'}
                </Button>
              </form>

              {/* Divider */}
              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-border" />
                <span className="text-xs font-medium uppercase text-text-muted">or</span>
                <div className="h-px flex-1 bg-border" />
              </div>

              {/* Mock Google Sign-in */}
              <Button
                variant="outline"
                fullWidth
                onClick={() => setGoogleModalOpen(true)}
              >
                <span className="inline-flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-bg-muted text-xs font-bold text-brand-primary">
                    G
                  </span>
                  <span>Login with Google</span>
                </span>
              </Button>

              <p className="mt-5 text-center text-sm text-text-secondary">
                New to HACKSPRINT?{' '}
                <Link
                  to="/register"
                  className="font-semibold text-brand-primary hover:underline"
                >
                  Create an account
                </Link>
              </p>

              {/* Dev-only demo credentials hint */}
              {showDevHint && (
                <div className="mt-5 rounded-card border border-border bg-bg-muted/70 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-semibold text-text-primary">
                      Demo Accounts (Dev Hint)
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowDevHint(false)}
                      aria-label="Dismiss demo hint"
                      className="rounded p-1 text-text-muted hover:bg-bg-surface hover:text-text-primary"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() => fillDemoCredentials('citizen')}
                      className="flex-1 rounded-control border border-border bg-bg-surface px-2.5 py-2 text-left hover:border-brand-primary"
                    >
                      <p className="font-semibold text-brand-primary">Citizen Demo</p>
                      <p className="text-text-muted">demo@hacksprint.test / Demo@1234</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => fillDemoCredentials('officer')}
                      className="flex-1 rounded-control border border-border bg-bg-surface px-2.5 py-2 text-left hover:border-brand-primary"
                    >
                      <p className="font-semibold text-brand-primary">Investigator Demo</p>
                      <p className="text-text-muted">officer@hacksprint.test / Officer@1234</p>
                    </button>
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>
      </main>

      {/* Simulated Google OAuth Consent Modal */}
      <Modal
        open={googleModalOpen}
        onClose={() => !googleLoading && setGoogleModalOpen(false)}
        title="Simulated Google Sign-In"
        description="Demo OAuth consent screen (real OAuth requires backend + Google Client ID)."
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setGoogleModalOpen(false)}
              disabled={googleLoading}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={googleLoading}
              onClick={handleSimulatedGoogleLogin}
            >
              Continue as {selectedLoginRole === 'citizen' ? 'Ananya Sharma' : 'Inspector Verma'}
            </Button>
          </>
        }
      >
        <div className="rounded-card border border-border bg-bg-muted/50 p-4 text-sm text-text-secondary">
          <p className="font-medium text-text-primary mb-1">
            HACKSPRINT wants to access your basic profile
          </p>
          <p>
            This simulated sign-in authenticates the demo{' '}
            <strong>{selectedLoginRole}</strong> account without contacting external Google servers.
          </p>
        </div>
      </Modal>

      {/* Officer Second-Factor (2FA) Modal */}
      <Modal
        open={Boolean(pendingOfficerAuth)}
        onClose={() => !verifyingOfficerOtp && setPendingOfficerAuth(null)}
        title="Investigator Two-Factor Verification"
        description="Officers access sensitive evidence and must complete 2FA. Demo OTP: 123456"
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setPendingOfficerAuth(null)}
              disabled={verifyingOfficerOtp}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={verifyingOfficerOtp}
              onClick={handleVerifyOfficerOtp}
            >
              Verify & enter portal
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Alert tone="info">
            Enter 6-digit verification code (Demo: <strong>123456</strong>) for{' '}
            <strong>{pendingOfficerAuth?.user.fullName}</strong>.
          </Alert>
          <OtpInput
            value={officerOtp}
            onChange={setOfficerOtp}
            error={officerOtpError || undefined}
          />
        </div>
      </Modal>
    </div>
  );
};


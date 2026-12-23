import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { authService } from '@/services';
import { BackButton } from '@/shared/components/BackButton';
import {
  Alert,
  BrandLogo,
  Button,
  Card,
  Input,
  OtpInput,
  PasswordInput,
  ThemeToggle,
} from '@/shared/components/ui';
import { APP_CONFIG } from '@/shared/constants/config';
import { passwordComplexitySchema } from '../schemas';

const MAX_RESENDS = 3;

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [identifier, setIdentifier] = useState('');
  const [idError, setIdError] = useState<string | null>(null);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [resendCount, setResendCount] = useState(0);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = `Reset Password — ${APP_CONFIG.appName}`;
  }, []);

  const handleStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) {
      setIdError('Please enter your registered email or mobile number.');
      return;
    }
    setIdError(null);
    setLoading(true);
    try {
      await authService.requestPasswordReset(identifier);
      setStep(2);
    } finally {
      setLoading(false);
    }
  };

  const handleStep2 = async () => {
    if (otp.length < 6) {
      setOtpError('Please enter the 6-digit verification code.');
      return;
    }
    setOtpError(null);
    setLoading(true);
    try {
      await authService.verifyOtp(otp);
      setStep(3);
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Invalid code.');
    } finally {
      setLoading(false);
    }
  };

  const handleStep3 = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = passwordComplexitySchema.safeParse(newPassword);
    if (!parsed.success) {
      setPwError(parsed.error.issues[0]?.message || 'Invalid password');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Passwords do not match.');
      return;
    }
    setPwError(null);
    setLoading(true);
    try {
      await authService.resetPassword(identifier, newPassword);
      setStep(4);
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (step === 1) navigate('/login');
    else if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
    else navigate('/login');
  };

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

      <main className="mx-auto w-full max-w-md flex-1 px-4 py-8 sm:px-6">
        <div className="mb-4">
          <BackButton onClick={handleBack} />
        </div>

        <Card padding="lg" elevated>
          {step === 1 && (
            <form onSubmit={handleStep1} className="flex flex-col gap-4">
              <h1 className="text-2xl font-bold text-text-primary">Reset your password</h1>
              <p className="text-sm text-text-secondary">
                Enter your email address or mobile number. If an account matches, we will send a verification code.
              </p>
              <Input
                label="Email or Mobile"
                placeholder="demo@hacksprint.test"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                error={idError || undefined}
                required
              />
              <Button type="submit" variant="primary" fullWidth loading={loading}>
                Send verification code
              </Button>
            </form>
          )}

          {step === 2 && (
            <div className="flex flex-col gap-4">
              <h1 className="text-2xl font-bold text-text-primary">Enter verification code</h1>
              <p className="text-sm text-text-secondary">
                If an account exists for your entered contact, a 6-digit code has been sent.
              </p>
              <Alert tone="info">
                Demo OTP code: <strong>123456</strong>
              </Alert>
              <OtpInput value={otp} onChange={setOtp} error={otpError || undefined} />
              <Button variant="primary" fullWidth loading={loading} onClick={handleStep2}>
                Verify code
              </Button>
              <Button
                variant="ghost"
                disabled={resendCount >= MAX_RESENDS}
                onClick={() => setResendCount((c) => c + 1)}
              >
                {resendCount >= MAX_RESENDS
                  ? 'Maximum resend limit reached (3)'
                  : `Resend code (${MAX_RESENDS - resendCount} left)`}
              </Button>
            </div>
          )}

          {step === 3 && (
            <form onSubmit={handleStep3} className="flex flex-col gap-4">
              <h1 className="text-2xl font-bold text-text-primary">Create a new password</h1>
              <PasswordInput
                label="New password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                helperText="8+ chars with upper, lower, number, and symbol."
                required
              />
              <PasswordInput
                label="Confirm new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                error={pwError || undefined}
                required
              />
              <Button type="submit" variant="primary" fullWidth loading={loading}>
                Save new password
              </Button>
            </form>
          )}

          {step === 4 && (
            <div className="text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-semantic-success-bg text-semantic-success">
                <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
              </div>
              <h1 className="text-2xl font-bold text-text-primary">Password updated</h1>
              <p className="mt-2 text-sm text-text-secondary">
                You can now sign in with your new password.
              </p>
              <Button
                variant="primary"
                fullWidth
                className="mt-6"
                onClick={() => navigate('/login')}
              >
                Back to Sign In
              </Button>
            </div>
          )}
        </Card>
      </main>
    </div>
  );
};


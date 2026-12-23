import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, CheckCircle2 } from 'lucide-react';
import { authService } from '@/services';
import { HttpApiError } from '@/services/api/client';
import { BackButton } from '@/shared/components/BackButton';
import {
  Alert,
  BrandLogo,
  Button,
  Card,
  Checkbox,
  DatePicker,
  Input,
  OtpInput,
  PasswordInput,
  ThemeToggle,
} from '@/shared/components/ui';
import { ProgressBar } from '@/shared/components/DataFlow';
import { APP_CONFIG } from '@/shared/constants/config';
import { maskPhone } from '@/shared/utils/formatters';
import { cn } from '@/shared/utils/cn';
import {
  getPasswordChecks,
  registerSchema,
  type RegisterFormValues,
} from '../schemas';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<'form' | 'otp' | 'success'>('form');
  const [serverError, setServerError] = useState<string | null>(null);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [resendTimer, setResendTimer] = useState(30);
  const [maskedContact, setMaskedContact] = useState('');
  const [verifying, setVerifying] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onBlur',
    defaultValues: {
      fullName: '',
      email: '',
      mobile: '',
      username: '',
      password: '',
      confirmPassword: '',
      dob: '',
      state: '',
      city: '',
    },
  });

  const passwordVal = watch('password') || '';
  const checks = getPasswordChecks(passwordVal);
  const metCount = checks.filter((c) => c.met).length;
  const strengthScore = (metCount / checks.length) * 100;

  useEffect(() => {
    document.title = `Create Account — ${APP_CONFIG.appName}`;
  }, []);

  useEffect(() => {
    if (step !== 'otp' || resendTimer <= 0) return;
    const t = window.setInterval(() => {
      setResendTimer((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [step, resendTimer]);

  const onSubmitForm = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const res = await authService.register(values);
      setMaskedContact(maskPhone(res.maskedContact));
      setResendTimer(30);
      setStep('otp');
    } catch (err) {
      if (err instanceof HttpApiError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to create account right now. Please try again.');
      }
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.length < 6) {
      setOtpError('Please enter the 6-digit verification code.');
      return;
    }
    setOtpError(null);
    setVerifying(true);
    try {
      await authService.verifyOtp(otp);
      setStep('success');
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setVerifying(false);
    }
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

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 sm:px-6">
        <div className="mb-4">
          {step === 'otp' ? (
            <BackButton onClick={() => setStep('form')} />
          ) : (
            <BackButton to="/login" />
          )}
        </div>

        {step === 'form' && (
          <Card padding="lg" elevated>
            <h1 className="text-2xl font-bold text-text-primary">Create Citizen Account</h1>
            <p className="mt-1 text-sm text-text-secondary">
              Register to report cyber incidents, save content checks, and track your cases.
            </p>

            {serverError && (
              <Alert tone="danger" className="mt-4">
                {serverError}
              </Alert>
            )}

            <form onSubmit={handleSubmit(onSubmitForm)} noValidate className="mt-6 flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Full name"
                  placeholder="e.g., Ananya Sharma"
                  required
                  error={errors.fullName?.message}
                  {...register('fullName')}
                />
                <Input
                  label="Username"
                  placeholder="e.g., ananya.sharma"
                  required
                  error={errors.username?.message}
                  {...register('username')}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Email address"
                  type="email"
                  placeholder="you@example.com"
                  required
                  error={errors.email?.message}
                  {...register('email')}
                />
                <Input
                  label="Mobile number"
                  type="tel"
                  placeholder="+919876543210"
                  required
                  error={errors.mobile?.message}
                  {...register('mobile')}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <DatePicker label="Date of birth (optional)" {...register('dob')} />
                <Input label="State (optional)" placeholder="Karnataka" {...register('state')} />
                <Input label="City (optional)" placeholder="Bengaluru" {...register('city')} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <PasswordInput
                  label="Password"
                  placeholder="Create a strong password"
                  required
                  error={errors.password?.message}
                  {...register('password')}
                />
                <PasswordInput
                  label="Confirm password"
                  placeholder="Re-enter password"
                  required
                  error={errors.confirmPassword?.message}
                  {...register('confirmPassword')}
                />
              </div>

              {/* Password strength meter & live checklist */}
              <div className="rounded-card border border-border bg-bg-muted/50 p-3.5">
                <ProgressBar
                  value={strengthScore}
                  label="Password strength"
                  tone={strengthScore >= 80 ? 'success' : strengthScore >= 40 ? 'warning' : 'danger'}
                />
                <ul className="mt-2.5 grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-xs">
                  {checks.map((c) => (
                    <li
                      key={c.label}
                      className={cn(
                        'flex items-center gap-1.5',
                        c.met ? 'text-semantic-success font-medium' : 'text-text-muted'
                      )}
                    >
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{c.label}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Checkbox
                label={
                  <span>
                    I agree to the{' '}
                    <Link to="/terms" className="text-brand-primary underline">
                      Terms of Service
                    </Link>{' '}
                    and{' '}
                    <Link to="/privacy" className="text-brand-primary underline">
                      Privacy Policy
                    </Link>
                    .
                  </span>
                }
                error={errors.acceptTerms?.message}
                {...register('acceptTerms')}
              />

              <Button type="submit" variant="primary" size="lg" fullWidth loading={isSubmitting}>
                Continue to verification
              </Button>
            </form>
          </Card>
        )}

        {step === 'otp' && (
          <Card padding="lg" elevated className="max-w-md mx-auto">
            <h1 className="text-2xl font-bold text-text-primary">Verify your mobile</h1>
            <p className="mt-1.5 text-sm text-text-secondary">
              We sent a 6-digit verification code to <strong>{maskedContact}</strong>.
            </p>
            <Alert tone="info" className="mt-4">
              Demo OTP code: <strong>123456</strong>
            </Alert>

            <div className="mt-5">
              <OtpInput value={otp} onChange={setOtp} error={otpError || undefined} />
            </div>

            <div className="mt-6 flex flex-col gap-3">
              <Button variant="primary" fullWidth loading={verifying} onClick={handleVerifyOtp}>
                Verify & complete registration
              </Button>
              <Button
                variant="ghost"
                disabled={resendTimer > 0}
                onClick={() => setResendTimer(30)}
              >
                {resendTimer > 0 ? `Resend code in ${resendTimer}s` : 'Resend code'}
              </Button>
            </div>
          </Card>
        )}

        {step === 'success' && (
          <Card padding="lg" elevated className="max-w-md mx-auto text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-semantic-success-bg text-semantic-success">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-bold text-text-primary">Account created!</h1>
            <p className="mt-2 text-sm text-text-secondary">
              Your HACKSPRINT Citizen account is ready. Sign in to check suspicious content or report an incident.
            </p>
            <Button
              variant="primary"
              fullWidth
              className="mt-6"
              onClick={() => navigate('/login')}
            >
              Go to Sign In
            </Button>
          </Card>
        )}
      </main>
    </div>
  );
};


import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileCheck2,
  Lock,
  PhoneCall,
  SearchCheck,
  Upload,
  UserCheck,
} from 'lucide-react';
import { PageHeader } from '@/shared/components/PageHeader';
import { Alert, Button, Card } from '@/shared/components/ui';
import { APP_CONFIG } from '@/shared/constants/config';
import { useAuthStore } from '@/store/authStore';
import { useReportDraftStore } from '@/store/reportDraftStore';

const PROCESS_STEPS = [
  {
    num: 1,
    title: 'Case Enrollment',
    desc: 'Confirm your contact details and who you are reporting for.',
    Icon: UserCheck,
  },
  {
    num: 2,
    title: 'Case Details',
    desc: 'Share what happened, when it occurred, and any suspect clues.',
    Icon: FileCheck2,
  },
  {
    num: 3,
    title: 'Evidence Upload',
    desc: 'Attach screenshots, receipts, or logs with SHA-256 integrity.',
    Icon: Upload,
  },
  {
    num: 4,
    title: 'Case Creation',
    desc: 'Review and submit to receive your unique Case ID (HS-YYYY-XXXXXX).',
    Icon: CheckCircle2,
  },
];

export const ReportIntroPage: React.FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const { hasDraft, currentStep, clearDraft, initFromUser } = useReportDraftStore();

  const handleStartFresh = () => {
    clearDraft(user);
    initFromUser(user);
    navigate('/report/new/1');
  };

  const handleResume = () => {
    navigate(`/report/new/${currentStep || 1}`);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Report a Cybercrime"
        subtitle="We will guide you step by step in plain language. Your draft is saved automatically."
        backTo="/home"
      />

      {/* Emergency Notice */}
      <Alert
        tone="warning"
        title="Financial fraud emergency?"
        action={
          <a
            href={`tel:${APP_CONFIG.emergencyHelpline}`}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-control bg-semantic-warning px-3.5 py-2 text-xs font-bold text-white hover:opacity-90"
          >
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
            Call {APP_CONFIG.emergencyHelpline}
          </a>
        }
      >
        If money was recently debited, call helpline <strong>{APP_CONFIG.emergencyHelpline}</strong> and inform your bank immediately to freeze the transaction before completing this form.
      </Alert>

      {/* 4-Step Process Overview */}
      <section aria-label="How reporting works">
        <h2 className="text-lg font-semibold text-text-primary mb-3">How the process works</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PROCESS_STEPS.map(({ num, title, desc, Icon }) => (
            <Card key={num} padding="md" className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-control bg-brand-primary-soft text-brand-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="text-xs font-bold text-text-muted">Step {num}</span>
              </div>
              <h3 className="text-base font-semibold text-text-primary mt-1">{title}</h3>
              <p className="text-sm text-text-secondary">{desc}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* What you'll need + Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="lg" className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-text-primary">What you'll need</h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-bg-muted px-3 py-1 text-xs font-medium text-text-secondary">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              ~10 minutes
            </span>
          </div>
          <ul className="space-y-2 text-sm text-text-secondary">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-semantic-success" />
              <span>Approximate date and time of the incident</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-semantic-success" />
              <span>Screenshots, emails, chat logs, or payment/UPI transaction IDs (if available)</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-semantic-success" />
              <span>Any phone numbers, handles, or links used by the suspect (optional)</span>
            </li>
          </ul>
          <div className="flex items-center gap-2 rounded-control bg-bg-muted/60 p-3 text-xs text-text-secondary">
            <Lock className="h-4 w-4 shrink-0 text-brand-accent" aria-hidden="true" />
            <span>
              Your information is encrypted and used only for investigating your report. Never enter your passwords or OTPs.
            </span>
          </div>
        </Card>

        <Card padding="lg" elevated className="lg:col-span-5 flex flex-col justify-between gap-5">
          <div>
            <h2 className="text-lg font-semibold text-text-primary">Ready to begin?</h2>
            <p className="mt-1 text-sm text-text-secondary">
              You can save your progress at any step and return later.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            {hasDraft && (
              <Button
                variant="primary"
                size="lg"
                fullWidth
                onClick={handleResume}
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                Resume saved draft (Step {currentStep})
              </Button>
            )}
            <Button
              variant={hasDraft ? 'outline' : 'primary'}
              size="lg"
              fullWidth
              onClick={handleStartFresh}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              {hasDraft ? 'Start a new report' : 'Start report'}
            </Button>
            <Link
              to="/check"
              className="mt-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control text-sm font-medium text-brand-primary hover:bg-brand-primary-soft/50 px-3"
            >
              <SearchCheck className="h-4 w-4" aria-hidden="true" />
              <span>Not sure? Check suspicious content first</span>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
};


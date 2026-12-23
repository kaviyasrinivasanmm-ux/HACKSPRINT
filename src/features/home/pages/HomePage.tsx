import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  FilePlus2,
  FolderSearch,
  PhoneCall,
  SearchCheck,
  ShieldCheck,
} from 'lucide-react';
import { caseService } from '@/services';
import { BackButton } from '@/shared/components/BackButton';
import {
  Alert,
  Button,
  Card,
  Skeleton,
  StatusBadge,
} from '@/shared/components/ui';
import { APP_CONFIG } from '@/shared/constants/config';
import { CASE_STATUS_META } from '@/shared/constants/caseStatus';
import type { Case } from '@/shared/types/models';
import { formatRelativeTime } from '@/shared/utils/formatters';
import { useAuthStore } from '@/store/authStore';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const [latestCase, setLatestCase] = useState<Case | null>(null);
  const [totalCases, setTotalCases] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    caseService
      .list({ page: 1, pageSize: 1, sort: 'updated' })
      .then((res) => {
        if (!active) return;
        setLatestCase(res.items[0] || null);
        setTotalCases(res.total);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const firstName = user?.fullName?.split(' ')[0] || 'Citizen';

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <BackButton isHomeRoot to="/home" className="-ml-2" />
      </div>

      {/* Greeting */}
      <section>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
          Hello, {firstName}
        </h1>
        <p className="mt-1 text-base text-text-secondary">
          You are in a safe place. Check anything suspicious before acting, or report a cyber incident step by step.
        </p>
      </section>

      {/* Emergency Help Banner */}
      <Alert
        tone="warning"
        title="Lost money or facing an active financial fraud?"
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
        Call the national cybercrime helpline <strong>{APP_CONFIG.emergencyHelpline}</strong> immediately, inform your bank to freeze the account/card, or visit{' '}
        <span className="font-semibold text-text-primary">{APP_CONFIG.emergencyPortalUrl}</span>.
      </Alert>

      {/* Two Large Action Cards */}
      <section aria-label="Primary actions" className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card padding="lg" elevated className="flex flex-col justify-between gap-5">
          <div>
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-card bg-brand-accent-soft text-brand-accent">
              <SearchCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-bold text-text-primary">
              Check suspicious content
            </h2>
            <p className="mt-2 text-sm text-text-secondary leading-relaxed">
              Received a strange link, SMS, WhatsApp message, email, or screenshot? Check it safely here before you click or reply.
            </p>
          </div>
          <Button
            variant="primary"
            size="lg"
            onClick={() => navigate('/check')}
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Check content now
          </Button>
        </Card>

        <Card padding="lg" elevated className="flex flex-col justify-between gap-5">
          <div>
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-card bg-brand-primary-soft text-brand-primary">
              <FilePlus2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-bold text-text-primary">
              Report a cybercrime
            </h2>
            <p className="mt-2 text-sm text-text-secondary leading-relaxed">
              File an official complaint with incident details and tamper-evident evidence. Takes about 10 minutes and generates a Case ID.
            </p>
          </div>
          <Button
            variant="outline"
            size="lg"
            onClick={() => navigate('/report')}
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Start a report
          </Button>
        </Card>
      </section>

      {/* Latest Case Status + Safety Tip */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card padding="md" className="lg:col-span-7">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <FolderSearch className="h-5 w-5 text-brand-primary" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-text-primary">Latest case update</h2>
            </div>
            <Link to="/cases" className="text-sm font-semibold text-brand-primary hover:underline">
              View all ({totalCases})
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : latestCase ? (
            <div className="flex flex-col gap-3 rounded-card border border-border bg-bg-muted/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-sm font-bold text-brand-primary">
                  {latestCase.caseId}
                </span>
                <StatusBadge status={latestCase.status} />
              </div>
              <p className="text-sm font-semibold text-text-primary">{latestCase.title}</p>
              <p className="text-xs text-text-secondary">
                {CASE_STATUS_META[latestCase.status].explanation}
              </p>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-text-muted">
                  Updated {formatRelativeTime(latestCase.updatedAt)}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate(`/cases/${latestCase.caseId}`)}
                >
                  Open case tracker
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-text-muted">
              You have not reported any incidents yet.
            </p>
          )}
        </Card>

        <Card padding="md" className="lg:col-span-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <ShieldCheck className="h-5 w-5 text-semantic-success" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-text-primary">Daily Safety Tip</h2>
            </div>
            <p className="text-sm text-text-secondary leading-relaxed">
              Never install screen-sharing apps like AnyDesk or TeamViewer on someone's call to "complete KYC" or "receive a refund." Scammers use these apps to read your OTPs and drain bank accounts.
            </p>
          </div>
          <Link
            to="/help"
            className="text-sm font-semibold text-brand-primary hover:underline self-start"
          >
            Read more safety guides →
          </Link>
        </Card>
      </section>
    </div>
  );
};


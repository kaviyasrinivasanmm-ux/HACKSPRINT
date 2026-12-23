import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, FolderSearch, Home, PlusCircle, Printer } from 'lucide-react';
import { caseService } from '@/services';
import { CopyButton } from '@/shared/components/DataFlow';
import { PageHeader } from '@/shared/components/PageHeader';
import { Button, Card } from '@/shared/components/ui';
import type { Case } from '@/shared/types/models';
import { formatDateTime } from '@/shared/utils/formatters';

export const ReportSuccessPage: React.FC = () => {
  const { caseId } = useParams<{ caseId: string }>();
  const navigate = useNavigate();
  const [caseItem, setCaseItem] = useState<Case | null>(null);

  useEffect(() => {
    if (!caseId) return;
    caseService
      .getById(caseId)
      .then(setCaseItem)
      .catch(() => setCaseItem(null));
  }, [caseId]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Report Submitted" backTo="/cases" backLabel="All Cases" />

      <Card padding="lg" elevated className="mx-auto max-w-2xl w-full text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-semantic-success-bg text-semantic-success animate-bounce">
          <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
        </div>

        <h2 className="text-2xl font-bold text-text-primary">
          Your complaint has been received
        </h2>
        <p className="mt-2 text-sm text-text-secondary">
          Save your Case ID below to track updates or share with your bank if needed.
        </p>

        <div className="mt-5 inline-flex flex-wrap items-center justify-center gap-3 rounded-card border border-border bg-bg-muted/60 px-5 py-3">
          <span className="font-mono text-xl font-bold tracking-wide text-brand-primary">
            {caseId}
          </span>
          {caseId && <CopyButton text={caseId} label="Copy ID" />}
        </div>

        <p className="mt-3 text-xs text-text-muted">
          Submitted on {formatDateTime(caseItem?.submittedAt || new Date().toISOString())}
        </p>

        {/* 3 Plain What Happens Next Steps */}
        <div className="mt-6 rounded-card border border-border bg-bg-surface p-5 text-left">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-text-muted mb-3">
            What happens next
          </h3>
          <ol className="space-y-2.5 text-sm text-text-secondary">
            <li>
              <strong className="text-text-primary">1. Initial review:</strong> An intake coordinator checks your report and attached evidence for completeness.
            </li>
            <li>
              <strong className="text-text-primary">2. Investigation updates:</strong> You will receive notifications here whenever your case status changes.
            </li>
            <li>
              <strong className="text-text-primary">3. Action requests:</strong> If any extra details are needed, you can reply directly from Case Details.
            </li>
          </ol>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 no-print">
          <Button
            variant="primary"
            onClick={() => navigate(`/cases/${caseId}`)}
            leftIcon={<FolderSearch className="h-4 w-4" />}
          >
            Track this case
          </Button>
          <Button
            variant="outline"
            onClick={() => window.print()}
            leftIcon={<Printer className="h-4 w-4" />}
          >
            Print receipt
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate('/report')}
            leftIcon={<PlusCircle className="h-4 w-4" />}
          >
            Report another incident
          </Button>
          <Button
            variant="ghost"
            onClick={() => navigate('/home')}
            leftIcon={<Home className="h-4 w-4" />}
          >
            Go to home
          </Button>
        </div>
      </Card>
    </div>
  );
};


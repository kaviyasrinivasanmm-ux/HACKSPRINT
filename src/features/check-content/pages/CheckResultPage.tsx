import React, { Suspense, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookmarkCheck,
  CheckCircle2,
  Copy,
  FilePlus2,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
} from 'lucide-react';
import { PageHeader } from '@/shared/components/PageHeader';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  RiskBadge,
  Skeleton,
} from '@/shared/components/ui';
import { useAuthStore } from '@/store/authStore';
import { useCheckHistoryStore } from '@/store/checkHistoryStore';
import { useReportDraftStore } from '@/store/reportDraftStore';
import { useUiStore } from '@/store/uiStore';

const LazyRiskGauge = React.lazy(() =>
  import('@/shared/components/DataFlow').then((m) => ({ default: m.RiskGauge }))
);

export const CheckResultPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const addToast = useUiStore((s) => s.addToast);
  const { getResultById, savedHistory, saveResultToHistory, markHandled } =
    useCheckHistoryStore();
  const prefillFromCheck = useReportDraftStore((s) => s.prefillFromCheck);

  const [blockModalOpen, setBlockModalOpen] = useState(false);

  const result = id ? getResultById(id) : undefined;
  const isSaved = Boolean(id && savedHistory.some((h) => h.id === id));

  if (!result) {
    return (
      <div>
        <PageHeader title="Result not found" backTo="/check" />
        <EmptyState
          icon={<AlertTriangle className="h-6 w-6" />}
          title="Result not found"
          message="This check result may have expired from your session because history saving was off."
          actionLabel="Check another item"
          onAction={() => navigate('/check')}
        />
      </div>
    );
  }

  const isSafe = result.recommendation === 'safe';
  const isNeedsReview = result.recommendation === 'needs_review';

  const handleReportAsCase = () => {
    prefillFromCheck(result, user);
    markHandled(result.id, 'reported_as_case');
    navigate('/report/new/1');
  };

  const handleCopySummary = async () => {
    const summaryText = [
      `HACKSPRINT Content Check Summary`,
      `Threat Type: ${result.threatType}`,
      `Risk Score: ${result.riskScore}/100 (${result.riskLevel.toUpperCase()})`,
      `Recommendation: ${isSafe ? 'No significant threat detected' : 'Potential threat detected'}`,
      `Summary: ${result.summary}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summaryText);
      addToast({ tone: 'success', message: 'Summary copied to clipboard.' });
    } catch {
      addToast({ tone: 'info', message: 'Unable to copy automatically.' });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Content Analysis Result"
        subtitle="Review the findings below and choose your safest next step."
        backTo="/check"
      />

      {/* Checked Content Preview (inert text only, never clickable link) */}
      <Card padding="sm" className="bg-bg-muted/40 space-y-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Checked {result.inputType.toUpperCase()} (shown as inert text)
          </p>
          <p className="mt-1 break-all font-mono text-sm text-text-primary select-all">
            {result.rawInputPreview}
          </p>
        </div>
        {result.extractedText && (
          <div className="border-t border-border pt-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Extracted Text from Image (OCR)
            </p>
            <p className="mt-1 whitespace-pre-wrap font-mono text-xs text-text-secondary">
              {result.extractedText}
            </p>
          </div>
        )}
      </Card>

      {/* Three Result Cards: Threat Type, Risk Score, Indicators */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Card 1: Threat Type */}
        <Card padding="md" className="flex flex-col justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Threat Type
            </p>
            <h2 className="mt-2 text-xl font-bold text-text-primary">{result.threatType}</h2>
            <p className="mt-2 text-sm text-text-secondary leading-relaxed">{result.summary}</p>
          </div>
          <p className="text-[11px] text-text-muted border-t border-border pt-2">
            Automated analysis. Not a legal verdict.
          </p>
        </Card>

        {/* Card 2: Risk Score */}
        <Card padding="md" className="flex flex-col items-center justify-center gap-3 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Risk Score
          </p>
          <Suspense fallback={<Skeleton className="h-28 w-44" />}>
            <LazyRiskGauge score={result.riskScore} level={result.riskLevel} />
          </Suspense>
          <RiskBadge level={result.riskLevel} score={result.riskScore} />
          {typeof result.confidence === 'number' && (
            <span className="text-xs text-text-muted">
              Confidence: <strong className="text-text-primary">{result.confidence}%</strong>
            </span>
          )}
        </Card>

        {/* Card 3: Indicators */}
        <Card padding="md" className="flex flex-col gap-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Indicators ({result.indicators.length})
          </p>
          <ul className="flex flex-col gap-2.5">
            {result.indicators.map((ind) => (
              <li
                key={ind.id}
                className="rounded-control border border-border bg-bg-muted/30 p-3 text-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-text-primary">{ind.label}</span>
                  <Badge
                    tone={
                      ind.severity === 'high'
                        ? 'danger'
                        : ind.severity === 'medium'
                        ? 'warning'
                        : 'success'
                    }
                  >
                    {ind.severity}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-text-secondary">{ind.description}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Recommendation Panel (Branching: Safe/Low vs Needs Review vs Suspicious) */}
      {isSafe ? (
        <Card
          padding="lg"
          className="border-semantic-success-border bg-semantic-success-bg/50"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldCheck
                className="mt-0.5 h-7 w-7 shrink-0 text-semantic-success"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-lg font-bold text-text-primary">
                  No significant threat detected
                </h2>
                <p className="mt-1 text-sm text-text-secondary">
                  This looks safe based on our automated patterns, though you should still avoid sharing OTPs, PINs, or passwords if anything feels unusual.
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              onClick={handleReportAsCase}
              leftIcon={<FilePlus2 className="h-4 w-4" />}
              className="shrink-0"
            >
              Report as case anyway
            </Button>
          </div>
        </Card>
      ) : isNeedsReview ? (
        <Card
          padding="lg"
          className="border-semantic-warning-border bg-semantic-warning-bg/40"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="mt-0.5 h-7 w-7 shrink-0 text-semantic-warning"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-lg font-bold text-text-primary">
                  Needs Review — Could Not Verify Automatically
                </h2>
                <p className="mt-1 text-sm text-text-secondary">
                  {result.summary}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Button variant="outline" onClick={() => navigate('/check')}>
                Paste text or URL instead
              </Button>
              <Button
                variant="primary"
                onClick={handleReportAsCase}
                leftIcon={<FilePlus2 className="h-4 w-4" />}
              >
                Report as case
              </Button>
            </div>
          </div>
        </Card>
      ) : (
        <Card
          padding="lg"
          className="border-semantic-danger-border bg-semantic-danger-bg/40"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-start gap-3">
              <ShieldAlert
                className="mt-0.5 h-7 w-7 shrink-0 text-semantic-danger"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-lg font-bold text-text-primary">
                  Potential threat detected
                </h2>
                <p className="mt-1 text-sm text-text-secondary">
                  Do not click any links, reply, or transfer money. Choose whether you want step-by-step guidance to block and stay safe, or file an official report.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Button
                variant="outline"
                onClick={() => setBlockModalOpen(true)}
                leftIcon={<ShieldOff className="h-4 w-4" />}
              >
                Block / Avoid
              </Button>
              <Button
                variant="primary"
                onClick={handleReportAsCase}
                leftIcon={<FilePlus2 className="h-4 w-4" />}
              >
                Report as case
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Secondary Actions */}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={() => navigate('/check')}>
          Check another
        </Button>
        <Button
          variant="outline"
          onClick={handleCopySummary}
          leftIcon={<Copy className="h-4 w-4" />}
        >
          Copy summary
        </Button>
        {!isSaved && (
          <Button
            variant="outline"
            onClick={() => {
              saveResultToHistory(result);
              addToast({ tone: 'success', message: 'Saved to your check history.' });
            }}
            leftIcon={<BookmarkCheck className="h-4 w-4" />}
          >
            Save to history
          </Button>
        )}
      </div>

      {/* Block / Avoid Guidance Modal */}
      <Modal
        open={blockModalOpen}
        onClose={() => setBlockModalOpen(false)}
        title="How to Block & Stay Safe"
        description="Follow these calm steps to protect yourself right away."
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setBlockModalOpen(false)}>
              Close
            </Button>
            <Button
              variant="primary"
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
              onClick={() => {
                markHandled(result.id, 'blocked_avoided');
                setBlockModalOpen(false);
                addToast({
                  tone: 'success',
                  message: 'Marked as handled in your check history.',
                });
              }}
            >
              Mark as handled
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-sm text-text-secondary">
          <Alert tone="warning" title="1. Do not click, reply, or pay">
            Never respond to scammers or open links they send. Engaging confirms your number or email is active.
          </Alert>
          <div>
            <h3 className="font-semibold text-text-primary">2. Block the sender</h3>
            <ul className="mt-1 list-disc pl-5 space-y-1">
              <li><strong>SMS:</strong> Open the message → tap details/menu → Block & Report Spam.</li>
              <li><strong>WhatsApp:</strong> Open chat → tap contact name → scroll down → Block & Report.</li>
              <li><strong>Email:</strong> Mark as Phishing or Spam without downloading attachments.</li>
            </ul>
          </div>
          <div>
            <h3 className="font-semibold text-text-primary">3. If you already clicked or shared details</h3>
            <p className="mt-1">
              Immediately change your banking and email passwords from a clean device, call your bank, and consider filing a report here.{' '}
              <Link to="/help" className="text-brand-primary font-semibold underline">
                Read full safety guide
              </Link>
              .
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
};


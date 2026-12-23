import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  FilePlus,
  Loader2,
  Play,
  RefreshCw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import { aiHealthService } from '@/services/ai';
import type { AiHealthStatus } from '@/services/ai/aiClient';
import { officerCaseService } from '@/services/officer/officerCaseService';
import { ProgressBar } from '@/shared/components/DataFlow';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  RiskBadge,
} from '@/shared/components/ui';
import type { AiInsight, ExtendedCase } from '@/shared/types/officer';
import { formatDateTime } from '@/shared/utils/formatters';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';

export interface AiInsightsTabProps {
  caseData: ExtendedCase;
  onCaseUpdated: (c: ExtendedCase) => void;
}

export const AiInsightsTab: React.FC<AiInsightsTabProps> = ({
  caseData,
  onCaseUpdated,
}) => {
  const user = useAuthStore((s) => s.user);
  const addToast = useUiStore((s) => s.addToast);
  const [health, setHealth] = useState<AiHealthStatus | null>(null);
  const [running, setRunning] = useState(false);
  const [stageLabel, setStageLabel] = useState('');
  const [progress, setProgress] = useState(0);
  const [showDismissed, setShowDismissed] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    void aiHealthService.check().then(setHealth);
  }, []);

  const handleRunAnalysis = async () => {
    if (!user) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setProgress(10);
    setStageLabel('Starting AI pipeline…');

    try {
      const { updatedCase, usedMock } = await officerCaseService.runFullAiAnalysis(
        caseData.caseId,
        user,
        (label, pct) => {
          setStageLabel(label);
          setProgress(pct);
        },
        controller.signal
      );
      onCaseUpdated({ ...updatedCase });
      addToast({
        tone: 'success',
        message: `AI analysis complete (${usedMock ? 'demo mode' : 'FastAPI service'}).`,
      });
    } catch (err) {
      if (!controller.signal.aborted) {
        addToast({
          tone: 'danger',
          message: err instanceof Error ? err.message : 'AI analysis failed.',
        });
      }
    } finally {
      setRunning(false);
      abortRef.current = null;
    }
  };

  const handleInsightAction = async (
    ins: AiInsight,
    patch: Partial<Pick<AiInsight, 'reviewStatus' | 'addedToReport' | 'feedback'>>
  ) => {
    if (!user) return;
    const updated = await officerCaseService.updateInsightReview(
      caseData.caseId,
      ins.id,
      patch,
      user
    );
    onCaseUpdated({ ...updated });
  };

  const insights = (caseData.aiInsights || []).filter(
    (i) => showDismissed || i.reviewStatus !== 'dismissed'
  );

  return (
    <div className="space-y-5">
      {health?.usingMock && (
        <Alert tone="info">
          <strong>AI service offline: using demo analysis.</strong> Deterministic rule-based heuristics are active. Start <code>/ai-service</code> and set <code>VITE_USE_AI_MOCK=false</code> to use the FastAPI ML backend.
        </Alert>
      )}

      {/* Header & Controls */}
      <Card padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-5 w-5 text-brand-primary" />
            <h2 className="text-lg font-semibold text-text-primary">AI-Assisted Insights</h2>
            <Badge tone="neutral">{caseData.aiModelVersion || health?.modelVersion || 'demo-v1'}</Badge>
          </div>
          <p className="mt-1 text-xs text-text-muted">
            AI assistance only. Officer review required.{' '}
            {caseData.lastAnalyzedAt
              ? `Last analyzed: ${formatDateTime(caseData.lastAnalyzedAt)}`
              : 'Not yet analyzed.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowDismissed((v) => !v)}
          >
            {showDismissed ? 'Hide dismissed' : 'Show dismissed'}
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={running}
            leftIcon={caseData.lastAnalyzedAt ? <RefreshCw className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            onClick={handleRunAnalysis}
          >
            {caseData.lastAnalyzedAt ? 'Re-run analysis' : 'Run analysis'}
          </Button>
        </div>
      </Card>

      {/* Running Progress */}
      {running && (
        <Card padding="md" className="space-y-3" aria-live="polite">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-brand-primary">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{stageLabel}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => abortRef.current?.abort()}
            >
              Cancel
            </Button>
          </div>
          <ProgressBar value={progress} />
        </Card>
      )}

      {/* Citizen Pre-Check Result (if reported from Check Content) */}
      {caseData.citizenPreCheckResult && (
        <Card padding="md" className="border-border bg-bg-muted/30 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-text-muted">
              Citizen Pre-Check Result
            </span>
            <RiskBadge
              level={caseData.citizenPreCheckResult.riskLevel}
              score={caseData.citizenPreCheckResult.riskScore}
            />
          </div>
          <p className="text-sm font-semibold text-text-primary">
            {caseData.citizenPreCheckResult.threatType}
          </p>
          <p className="text-xs text-text-secondary">
            {caseData.citizenPreCheckResult.summary}
          </p>
        </Card>
      )}

      {/* Insights List */}
      {insights.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title="No AI insights yet"
          message="Click 'Run analysis' to extract entities, detect cross-case links, and generate investigative insights."
          actionLabel="Run analysis"
          onAction={handleRunAnalysis}
        />
      ) : (
        <div className="space-y-3">
          {insights.map((ins) => {
            const confLabel =
              ins.confidence >= 0.8 ? 'High' : ins.confidence >= 0.55 ? 'Medium' : 'Low';
            return (
              <Card key={ins.id} padding="md" className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      tone={
                        ins.severity === 'important'
                          ? 'danger'
                          : ins.severity === 'notable'
                          ? 'warning'
                          : 'info'
                      }
                    >
                      {ins.severity}
                    </Badge>
                    <Badge tone="neutral">
                      Confidence: {confLabel} ({Math.round(ins.confidence * 100)}%)
                    </Badge>
                    {ins.reviewStatus === 'accepted' && (
                      <Badge tone="success">Accepted by {ins.acceptedBy}</Badge>
                    )}
                    {ins.reviewStatus === 'dismissed' && (
                      <Badge tone="neutral">Dismissed</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Mark insight useful"
                      onClick={() => handleInsightAction(ins, { feedback: 'useful' })}
                      className={`p-1.5 rounded hover:bg-bg-muted ${
                        ins.feedback === 'useful' ? 'text-semantic-success' : 'text-text-muted'
                      }`}
                    >
                      <ThumbsUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Mark insight not useful"
                      onClick={() => handleInsightAction(ins, { feedback: 'not_useful' })}
                      className={`p-1.5 rounded hover:bg-bg-muted ${
                        ins.feedback === 'not_useful' ? 'text-semantic-danger' : 'text-text-muted'
                      }`}
                    >
                      <ThumbsDown className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <h3 className="text-base font-semibold text-text-primary">{ins.title}</h3>
                <p className="text-sm text-text-secondary">{ins.explanation}</p>

                <div className="rounded-control bg-bg-muted/50 px-3 py-2 text-xs text-text-muted">
                  <strong>Why?</strong> {ins.reason}
                </div>

                {ins.linkedCaseIds && ins.linkedCaseIds.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-text-muted">Cross-case leads:</span>
                    {ins.linkedCaseIds.map((cid) => (
                      <Link
                        key={cid}
                        to={`/officer/cases/${cid}/overview`}
                        className="font-mono font-semibold text-brand-primary underline"
                      >
                        {cid}
                      </Link>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {ins.reviewStatus !== 'accepted' && (
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<Check className="h-3.5 w-3.5" />}
                      onClick={() => handleInsightAction(ins, { reviewStatus: 'accepted' })}
                    >
                      Accept
                    </Button>
                  )}
                  {ins.reviewStatus !== 'dismissed' && (
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<X className="h-3.5 w-3.5" />}
                      onClick={() => handleInsightAction(ins, { reviewStatus: 'dismissed' })}
                    >
                      Dismiss
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<FilePlus className="h-3.5 w-3.5" />}
                    onClick={() =>
                      handleInsightAction(ins, {
                        reviewStatus: 'accepted',
                        addedToReport: true,
                      })
                    }
                  >
                    {ins.addedToReport ? 'Added to report ✓' : 'Add to report'}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

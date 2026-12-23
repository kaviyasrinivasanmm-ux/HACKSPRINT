import React, { Suspense, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Ban,
  FolderSearch,
  Lock,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { HttpApiError } from '@/services/api/client';
import { custodyService } from '@/services/officer/custodyService';
import { officerCaseService } from '@/services/officer/officerCaseService';
import { ALLOWED_STATUS_TRANSITIONS } from '@/services/officer/priorityUtils';
import { CopyButton } from '@/shared/components/DataFlow';
import { PageHeader } from '@/shared/components/PageHeader';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Modal,
  RiskBadge,
  Select,
  Skeleton,
  StatusBadge,
  Tabs,
  Textarea,
} from '@/shared/components/ui';
import type { CaseStatus } from '@/shared/types/models';
import type { ExtendedCase } from '@/shared/types/officer';
import { formatDateTime, formatRelativeTime } from '@/shared/utils/formatters';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';
import { AiInsightsTab } from '../tabs/AiInsightsTab';
import { CustodyTab } from '../tabs/CustodyTab';
import { EntitiesTab } from '../tabs/EntitiesTab';
import { EvidenceTab } from '../tabs/EvidenceTab';
import { InvestigationTab } from '../tabs/InvestigationTab';
import { OverviewTab } from '../tabs/OverviewTab';
import { TimelineTab } from '../tabs/TimelineTab';

const LazyGraphTab = React.lazy(() =>
  import('../tabs/GraphTab').then((m) => ({ default: m.GraphTab }))
);
const LazyReportTab = React.lazy(() =>
  import('../tabs/ReportTab').then((m) => ({ default: m.ReportTab }))
);
const LazyExportTab = React.lazy(() =>
  import('../tabs/ExportTab').then((m) => ({ default: m.ExportTab }))
);

const WORKSPACE_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'evidence', label: 'Evidence' },
  { id: 'ai', label: 'AI Insights' },
  { id: 'entities', label: 'Entities' },
  { id: 'graph', label: 'Graph' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'custody', label: 'Custody' },
  { id: 'investigation', label: 'Investigation' },
  { id: 'report', label: 'Report' },
  { id: 'export', label: 'Export' },
] as const;

export const CaseWorkspacePage: React.FC = () => {
  const { caseId, tab = 'overview' } = useParams<{ caseId: string; tab?: string }>();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const addToast = useUiStore((s) => s.addToast);

  const [caseData, setCaseData] = useState<ExtendedCase | null>(null);
  const [chainIntact, setChainIntact] = useState<'intact' | 'broken' | 'empty'>('intact');
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Status Modal
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [nextStatus, setNextStatus] = useState<CaseStatus>('in_progress');
  const [statusNote, setStatusNote] = useState('');
  const [shareWithCitizen, setShareWithCitizen] = useState(true);

  // Assign Modal
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [targetOfficerId, setTargetOfficerId] = useState('');

  const officers = officerCaseService.getOfficers();

  useEffect(() => {
    if (!caseId || !user) return;
    setLoading(true);
    setErrorStatus(null);
    setErrorMessage(null);
    officerCaseService
      .openCase(caseId, user)
      .then(async (res) => {
        setCaseData(res);
        const allowed = ALLOWED_STATUS_TRANSITIONS[res.status] || [];
        if (allowed[0]) setNextStatus(allowed[0]);
        setTargetOfficerId(res.assignedOfficerId || user.id);
        const chain = await custodyService.verifyChain(res.caseId);
        setChainIntact(chain.status);
      })
      .catch((err) => {
        if (err instanceof HttpApiError) {
          setErrorStatus(err.status);
          setErrorMessage(err.message);
        } else {
          setErrorStatus(500);
          setErrorMessage('Unable to open case workspace.');
        }
      })
      .finally(() => setLoading(false));
  }, [caseId, user]);

  if (loading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Opening Case Workspace..." backTo="/officer/queue" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (errorStatus === 403) {
    return (
      <div>
        <PageHeader title="Access restricted" backTo="/officer/queue" />
        <EmptyState
          icon={<Ban className="h-6 w-6 text-semantic-danger" />}
          title="Access restricted"
          message={errorMessage || 'You are not assigned to this case.'}
          actionLabel="Back to queue"
          onAction={() => navigate('/officer/queue')}
        />
      </div>
    );
  }

  if (errorStatus || !caseData) {
    return (
      <div>
        <PageHeader title="Case not found" backTo="/officer/queue" />
        <EmptyState
          icon={<FolderSearch className="h-6 w-6" />}
          title="Case not found"
          message={errorMessage || 'Could not locate that case.'}
          actionLabel="Back to queue"
          onAction={() => navigate('/officer/queue')}
        />
      </div>
    );
  }

  const allowedTransitions = ALLOWED_STATUS_TRANSITIONS[caseData.status] || [];
  const hasMismatch = caseData.evidence.some((e) => e.integrityStatus === 'mismatch');

  const handleStatusChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !statusNote.trim()) return;
    const updated = await officerCaseService.changeStatus({
      caseId: caseData.caseId,
      nextStatus,
      note: statusNote,
      shareWithCitizen,
      officer: user,
    });
    setCaseData({ ...updated });
    setStatusModalOpen(false);
    setStatusNote('');
    addToast({
      tone: 'success',
      message: `Status updated to ${nextStatus.replace('_', ' ')}.`,
    });
  };

  const handleAssign = async () => {
    if (!user) return;
    const target = officers.find((o) => o.id === targetOfficerId);
    if (!target) return;
    const updated = await officerCaseService.assignCase(caseData.caseId, target, user);
    setCaseData({ ...updated });
    setAssignModalOpen(false);
    addToast({ tone: 'success', message: `Assigned to ${target.fullName}.` });
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={caseData.title}
        backTo="/officer/queue"
        backLabel="Queue"
        actions={
          <div className="flex flex-wrap gap-2 no-print">
            {allowedTransitions.length > 0 && (
              <Button variant="primary" size="sm" onClick={() => setStatusModalOpen(true)}>
                Change status
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              leftIcon={<UserPlus className="h-4 w-4" />}
              onClick={() => setAssignModalOpen(true)}
            >
              Assign
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/officer/cases/${caseData.caseId}/report`)}
            >
              Report
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Lock className="h-3.5 w-3.5" />}
              onClick={() => navigate(`/officer/cases/${caseData.caseId}/export`)}
            >
              Export
            </Button>
          </div>
        }
      />

      {/* Persistent Case Metadata Header */}
      <Card padding="md" className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-base font-bold text-brand-primary">
              {caseData.caseId}
            </span>
            <CopyButton text={caseData.caseId} label="Copy" />
            <StatusBadge status={caseData.status} />
            {caseData.aiRiskLevel && (
              <RiskBadge level={caseData.aiRiskLevel} score={caseData.aiRiskScore} />
            )}
            {caseData.priorityScore !== undefined && (
              <Badge tone="brand">Priority {caseData.priorityScore}</Badge>
            )}
            {chainIntact === 'broken' || hasMismatch ? (
              <Badge tone="danger" icon={<AlertTriangle className="h-3 w-3" />}>
                Integrity Alert
              </Badge>
            ) : (
              <Badge tone="success" icon={<ShieldCheck className="h-3 w-3" />}>
                Integrity: Verified
              </Badge>
            )}
          </div>
          <p className="text-xs text-text-muted">
            {caseData.category} • Submitted {formatDateTime(caseData.submittedAt)} • Last activity{' '}
            {formatRelativeTime(caseData.updatedAt)}
          </p>
        </div>
        <div className="text-xs text-text-secondary lg:text-right">
          Assigned: <strong className="text-text-primary">{caseData.assignedOfficer}</strong>
        </div>
      </Card>

      {/* Deep-linked Workspace Tabs */}
      <Tabs
        activeTab={tab}
        onChange={(nextTab) => navigate(`/officer/cases/${caseData.caseId}/${nextTab}`)}
        tabs={WORKSPACE_TABS.map((t) => ({
          id: t.id,
          label: t.label,
          badge:
            t.id === 'evidence'
              ? caseData.evidence.length
              : t.id === 'entities' && caseData.entities
              ? caseData.entities.length
              : undefined,
        }))}
      />

      {/* Tab Body */}
      <div>
        {tab === 'overview' && <OverviewTab caseData={caseData} />}
        {tab === 'evidence' && (
          <EvidenceTab caseData={caseData} onCaseUpdated={setCaseData} />
        )}
        {tab === 'ai' && (
          <AiInsightsTab caseData={caseData} onCaseUpdated={setCaseData} />
        )}
        {tab === 'entities' && (
          <EntitiesTab caseData={caseData} onCaseUpdated={setCaseData} />
        )}
        {tab === 'graph' && (
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <LazyGraphTab
              caseData={caseData}
              onRunAi={() => navigate(`/officer/cases/${caseData.caseId}/ai`)}
            />
          </Suspense>
        )}
        {tab === 'timeline' && (
          <TimelineTab caseData={caseData} onCaseUpdated={setCaseData} />
        )}
        {tab === 'custody' && <CustodyTab caseData={caseData} />}
        {tab === 'investigation' && (
          <InvestigationTab caseData={caseData} onCaseUpdated={setCaseData} />
        )}
        {tab === 'report' && (
          <Suspense fallback={<Skeleton className="h-72 w-full" />}>
            <LazyReportTab caseData={caseData} />
          </Suspense>
        )}
        {tab === 'export' && (
          <Suspense fallback={<Skeleton className="h-72 w-full" />}>
            <LazyExportTab caseData={caseData} />
          </Suspense>
        )}
      </div>

      {/* Change Status Modal */}
      <Modal
        open={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        title="Change Case Status"
        size="sm"
      >
        <form onSubmit={handleStatusChange} className="space-y-4">
          <Select
            label="Next status"
            value={nextStatus}
            onChange={(e) => setNextStatus(e.target.value as CaseStatus)}
            options={allowedTransitions.map((s) => ({
              value: s,
              label: s.replace('_', ' ').toUpperCase(),
            }))}
          />
          <Textarea
            label="Status change note (required)"
            required
            placeholder="Explain the reason for this status change..."
            value={statusNote}
            onChange={(e) => setStatusNote(e.target.value)}
          />
          <Checkbox
            label="Share this update with the citizen (plain-language timeline & notification)"
            checked={shareWithCitizen}
            onChange={(e) => setShareWithCitizen(e.target.checked)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setStatusModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!statusNote.trim()}>
              Update status
            </Button>
          </div>
        </form>
      </Modal>

      {/* Assign Modal */}
      <Modal
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title="Assign Case"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setAssignModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleAssign}>
              Assign
            </Button>
          </>
        }
      >
        <Select
          label="Investigator"
          value={targetOfficerId}
          onChange={(e) => setTargetOfficerId(e.target.value)}
          options={officers.map((o) => ({
            value: o.id,
            label: `${o.fullName} (${o.badgeId})`,
          }))}
        />
      </Modal>
    </div>
  );
};

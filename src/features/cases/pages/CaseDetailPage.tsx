import React, { Suspense, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  FilePlus,
  FolderSearch,
  MessageSquare,
  Printer,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { caseService } from '@/services';
import { CaseTracker, Timeline } from '@/shared/components/CaseTracker';
import { CopyButton } from '@/shared/components/DataFlow';
import { FileDropzone, FileList } from '@/shared/components/FileUpload';
import { PageHeader } from '@/shared/components/PageHeader';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Modal,
  Skeleton,
  StatusBadge,
  Tabs,
  Textarea,
} from '@/shared/components/ui';
import { APP_CONFIG } from '@/shared/constants/config';
import { CASE_STATUS_META, WITHDRAWABLE_STATUSES } from '@/shared/constants/caseStatus';
import type { Case, Evidence } from '@/shared/types/models';
import { formatDateTime, formatRelativeTime } from '@/shared/utils/formatters';
import { computeFileSha256, validateEvidenceFile } from '@/shared/utils/validators';
import { useNotificationStore } from '@/store/notificationStore';
import { useUiStore } from '@/store/uiStore';

const LazyFilePreviewModal = React.lazy(() =>
  import('@/shared/components/FileUpload').then((m) => ({
    default: m.FilePreviewModal,
  }))
);

export const CaseDetailPage: React.FC = () => {
  const { caseId } = useParams<{ caseId: string }>();
  const navigate = useNavigate();
  const addToast = useUiStore((s) => s.addToast);
  const addNotification = useNotificationStore((s) => s.addNotification);

  const [caseData, setCaseData] = useState<Case | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [reverseChronological, setReverseChronological] = useState(true);
  const [previewFile, setPreviewFile] = useState<Evidence | null>(null);

  // Additional info response state
  const [responseText, setResponseText] = useState('');
  const [responseFiles, setResponseFiles] = useState<Evidence[]>([]);
  const [responding, setResponding] = useState(false);

  // Add evidence modal
  const [addEvidenceOpen, setAddEvidenceOpen] = useState(false);
  const [pendingEvidence, setPendingEvidence] = useState<Evidence[]>([]);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);

  // Contact support modal
  const [supportOpen, setSupportOpen] = useState(false);
  const [supportMessage, setSupportMessage] = useState('');

  // Withdraw modal
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawReason, setWithdrawReason] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);

  const loadCase = async () => {
    if (!caseId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await caseService.getById(caseId);
      setCaseData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Case not found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCase();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId]);

  const handlePrepareFiles = async (
    fileList: FileList | File[],
    current: Evidence[],
    setter: React.Dispatch<React.SetStateAction<Evidence[]>>
  ) => {
    for (const file of Array.from(fileList)) {
      const totalBytes = current.reduce((a, f) => a + f.sizeBytes, 0);
      const val = validateEvidenceFile(file, current.length, totalBytes);
      const id = `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      if (!val.valid) {
        setter((prev) => [
          ...prev,
          {
            id,
            fileName: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
            sha256: '',
            evidenceType: 'Other',
            uploadedAt: new Date().toISOString(),
            status: 'rejected',
            errorReason: val.error,
          },
        ]);
        continue;
      }
      const sha256 = await computeFileSha256(file);
      const previewUrl =
        file.type.startsWith('image/') || file.type === 'application/pdf'
          ? URL.createObjectURL(file)
          : undefined;
      setter((prev) => [
        ...prev,
        {
          id,
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          sha256,
          evidenceType: file.type.startsWith('image/') ? 'Screenshot' : 'Other',
          uploadedAt: new Date().toISOString(),
          status: 'ready',
          previewUrl,
        },
      ]);
    }
  };

  const handleSubmitInfoResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseData || !responseText.trim()) return;
    setResponding(true);
    try {
      const updated = await caseService.respondToInfoRequest(
        caseData.caseId,
        responseText,
        responseFiles.filter((f) => f.status === 'ready')
      );
      setCaseData({ ...updated });
      setResponseText('');
      setResponseFiles([]);
      addToast({ tone: 'success', message: 'Your response has been submitted.' });
    } finally {
      setResponding(false);
    }
  };

  const handleSaveAddedEvidence = async () => {
    if (!caseData) return;
    const ready = pendingEvidence.filter((e) => e.status === 'ready');
    if (ready.length === 0) return;
    setUploadingEvidence(true);
    try {
      const updated = await caseService.addEvidence(caseData.caseId, ready);
      setCaseData({ ...updated });
      setPendingEvidence([]);
      setAddEvidenceOpen(false);
      addToast({ tone: 'success', message: 'Evidence added with SHA-256 fingerprint.' });
    } finally {
      setUploadingEvidence(false);
    }
  };

  const handleWithdraw = async () => {
    if (!caseData || !withdrawReason.trim()) return;
    setWithdrawing(true);
    try {
      const updated = await caseService.withdraw(caseData.caseId, withdrawReason);
      setCaseData({ ...updated });
      setWithdrawOpen(false);
      addToast({ tone: 'info', message: `Case ${caseData.caseId} has been withdrawn.` });
    } finally {
      setWithdrawing(false);
    }
  };

  const handleSimulateUpdate = async () => {
    if (!caseData) return;
    const { updatedCase, notification } = await caseService.simulateStatusAdvance(
      caseData.caseId
    );
    setCaseData({ ...updatedCase });
    addNotification(notification);
    addToast({
      tone: 'info',
      title: notification.title,
      message: notification.message,
    });
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Loading case..." backTo="/cases" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error || !caseData) {
    return (
      <div>
        <PageHeader title="Case not found" backTo="/cases" />
        <EmptyState
          icon={<FolderSearch className="h-6 w-6" />}
          title="Case not found"
          message={error || 'We could not find a case with that ID.'}
          actionLabel="Back to all cases"
          onAction={() => navigate('/cases')}
        />
      </div>
    );
  }

  const statusMeta = CASE_STATUS_META[caseData.status];
  const canWithdraw = WITHDRAWABLE_STATUSES.includes(caseData.status);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={caseData.title}
        backTo="/cases"
        backLabel="All Cases"
        actions={
          <div className="flex flex-wrap items-center gap-2 no-print">
            {APP_CONFIG.enableDevTools && caseData.status !== 'resolved' && caseData.status !== 'withdrawn' && (
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Sparkles className="h-4 w-4" />}
                onClick={handleSimulateUpdate}
              >
                Simulate update
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Printer className="h-4 w-4" />}
              onClick={() => window.print()}
            >
              Download summary
            </Button>
          </div>
        }
      />

      {/* Case Header Card */}
      <Card padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-base font-bold text-brand-primary">
              {caseData.caseId}
            </span>
            <CopyButton text={caseData.caseId} label="Copy ID" />
            <StatusBadge status={caseData.status} />
          </div>
          <p className="text-xs text-text-muted">
            Category: <strong className="text-text-secondary">{caseData.category}</strong> • Submitted{' '}
            {formatDateTime(caseData.submittedAt)} • Updated {formatRelativeTime(caseData.updatedAt)}
          </p>
        </div>
        <div className="text-xs text-text-muted sm:text-right">
          Assigned officer: <strong className="text-text-primary">{caseData.assignedOfficer}</strong>
        </div>
      </Card>

      {/* Action Required CTA Card */}
      {caseData.status === 'info_required' && (
        <Card padding="lg" className="border-semantic-warning-border bg-semantic-warning-bg/40">
          <div className="flex items-start gap-3 mb-4">
            <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-semantic-warning" />
            <div>
              <h2 className="text-lg font-bold text-text-primary">
                Additional Information Required
              </h2>
              <p className="text-sm text-text-secondary">
                Please provide the requested details or supporting files below so your case can move forward.
              </p>
            </div>
          </div>
          <form onSubmit={handleSubmitInfoResponse} className="space-y-4">
            <Textarea
              label="Your response"
              placeholder="Write your reply or clarification here..."
              required
              value={responseText}
              onChange={(e) => setResponseText(e.target.value)}
            />
            <FileDropzone
              onFilesSelected={(files) =>
                void handlePrepareFiles(files, responseFiles, setResponseFiles)
              }
            />
            <FileList
              files={responseFiles}
              editable
              onRemove={(id) =>
                setResponseFiles((prev) => prev.filter((f) => f.id !== id))
              }
              onPreview={setPreviewFile}
            />
            <Button type="submit" variant="primary" loading={responding}>
              Submit response
            </Button>
          </form>
        </Card>
      )}

      {/* Tabs */}
      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'overview', label: 'Overview & Tracker' },
          { id: 'updates', label: 'Updates', badge: caseData.timeline.length },
          { id: 'evidence', label: 'Evidence', badge: caseData.evidence.length },
          { id: 'details', label: 'Submitted Details' },
        ]}
      />

      {/* Tab 1: Overview & Tracker */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          <Card padding="lg">
            <h2 className="text-base font-semibold text-text-primary mb-5">Case Progress Tracker</h2>
            <CaseTracker status={caseData.status} />
            <Alert tone="info" className="mt-6" title={statusMeta.label}>
              <p>{statusMeta.explanation}</p>
              <p className="mt-1 text-xs text-text-muted">
                <strong>Next step:</strong> {statusMeta.expectedNextStep}
              </p>
            </Alert>
          </Card>

          <div className="flex flex-wrap gap-3 no-print">
            <Button
              variant="outline"
              leftIcon={<MessageSquare className="h-4 w-4" />}
              onClick={() => setSupportOpen(true)}
            >
              Contact support
            </Button>
            {canWithdraw && (
              <Button
                variant="ghost"
                className="text-semantic-danger hover:bg-semantic-danger-bg"
                leftIcon={<XCircle className="h-4 w-4" />}
                onClick={() => setWithdrawOpen(true)}
              >
                Withdraw complaint
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Updates / Timeline */}
      {activeTab === 'updates' && (
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-text-primary">Case Timeline</h2>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setReverseChronological((v) => !v)}
            >
              {reverseChronological ? 'Newest first' : 'Oldest first'}
            </Button>
          </div>
          <Timeline events={caseData.timeline} reverseChronological={reverseChronological} />
        </Card>
      )}

      {/* Tab 3: Evidence */}
      {activeTab === 'evidence' && (
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-text-primary">
              Submitted Evidence ({caseData.evidence.length})
            </h2>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<FilePlus className="h-4 w-4" />}
              onClick={() => setAddEvidenceOpen(true)}
            >
              Add more evidence
            </Button>
          </div>

          {caseData.evidence.length === 0 ? (
            <EmptyState
              icon={<FilePlus className="h-6 w-6" />}
              title="No evidence files attached"
              message="You can upload screenshots, transaction receipts, or chat logs at any time."
              actionLabel="Upload evidence"
              onAction={() => setAddEvidenceOpen(true)}
            />
          ) : (
            <FileList
              files={caseData.evidence}
              editable={false}
              onPreview={setPreviewFile}
            />
          )}
        </Card>
      )}

      {/* Tab 4: Submitted Details */}
      {activeTab === 'details' && (
        <Card padding="lg" className="space-y-5">
          <h2 className="text-base font-semibold text-text-primary">Submitted Incident Details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-text-muted">Incident Date</p>
              <p className="font-medium text-text-primary">{caseData.complaint.incidentDate}</p>
            </div>
            <div>
              <p className="text-xs text-text-muted">Location</p>
              <p className="font-medium text-text-primary">
                {caseData.complaint.city}, {caseData.complaint.state}, {caseData.complaint.country}
              </p>
            </div>
            <div>
              <p className="text-xs text-text-muted">Victim</p>
              <p className="font-medium text-text-primary">
                {caseData.complaint.victimName} ({caseData.complaint.victimAgeRange})
              </p>
            </div>
            <div>
              <p className="text-xs text-text-muted">Platform / App</p>
              <p className="font-medium text-text-primary">
                {caseData.complaint.platformOrApp || 'Not specified'}
              </p>
            </div>
          </div>
          <div>
            <p className="text-xs text-text-muted mb-1">Description</p>
            <p className="whitespace-pre-wrap rounded-control border border-border bg-bg-muted/40 p-3.5 text-sm text-text-secondary">
              {caseData.complaint.description}
            </p>
          </div>
        </Card>
      )}

      {/* Add Evidence Modal */}
      <Modal
        open={addEvidenceOpen}
        onClose={() => setAddEvidenceOpen(false)}
        title="Add More Evidence"
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddEvidenceOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={uploadingEvidence}
              disabled={pendingEvidence.filter((e) => e.status === 'ready').length === 0}
              onClick={handleSaveAddedEvidence}
            >
              Upload to case
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <FileDropzone
            onFilesSelected={(files) =>
              void handlePrepareFiles(files, pendingEvidence, setPendingEvidence)
            }
          />
          <FileList
            files={pendingEvidence}
            editable
            onRemove={(id) =>
              setPendingEvidence((prev) => prev.filter((f) => f.id !== id))
            }
            onPreview={setPreviewFile}
          />
        </div>
      </Modal>

      {/* Contact Support Modal */}
      <Modal
        open={supportOpen}
        onClose={() => setSupportOpen(false)}
        title="Contact Citizen Support"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setSupportOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!supportMessage.trim()}
              onClick={() => {
                setSupportOpen(false);
                setSupportMessage('');
                addToast({
                  tone: 'success',
                  message: `Support inquiry sent for ${caseData.caseId}.`,
                });
              }}
            >
              Send message
            </Button>
          </>
        }
      >
        <Textarea
          label={`Message regarding ${caseData.caseId}`}
          placeholder="How can our support team help you?"
          value={supportMessage}
          onChange={(e) => setSupportMessage(e.target.value)}
        />
      </Modal>

      {/* Withdraw Confirmation Modal */}
      <Modal
        open={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        title="Withdraw complaint"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setWithdrawOpen(false)}>
              Keep complaint open
            </Button>
            <Button
              variant="danger"
              loading={withdrawing}
              disabled={!withdrawReason.trim()}
              onClick={handleWithdraw}
            >
              Confirm withdrawal
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Alert tone="warning">
            Withdrawing stops active review of your case. This action cannot be undone.
          </Alert>
          <Textarea
            label="Reason for withdrawal"
            required
            placeholder="e.g., Issue resolved with bank / Duplicate report"
            value={withdrawReason}
            onChange={(e) => setWithdrawReason(e.target.value)}
          />
        </div>
      </Modal>

      <Suspense fallback={null}>
        {previewFile && (
          <LazyFilePreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />
        )}
      </Suspense>
    </div>
  );
};

export { ErrorState };


import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Download, MessageSquarePlus, ShieldCheck } from 'lucide-react';
import { officerCaseService } from '@/services/officer/officerCaseService';
import { ReAuthModal } from '@/features/officer/components/ReAuthModal';
import { CopyButton } from '@/shared/components/DataFlow';
import { PageHeader } from '@/shared/components/PageHeader';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Skeleton,
  Textarea,
} from '@/shared/components/ui';
import type { ExtendedCase, ExtendedEvidence } from '@/shared/types/officer';
import { formatDateTime, formatFileSize } from '@/shared/utils/formatters';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';

export const EvidenceDetailPage: React.FC = () => {
  const { caseId, evidenceId } = useParams<{ caseId: string; evidenceId: string }>();
  const user = useAuthStore((s) => s.user);
  const addToast = useUiStore((s) => s.addToast);

  const [caseData, setCaseData] = useState<ExtendedCase | null>(null);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState('');
  const [regionText, setRegionText] = useState('');
  const [downloadModal, setDownloadModal] = useState(false);
  const [downloadReason, setDownloadReason] = useState('');
  const [reAuthOpen, setReAuthOpen] = useState(false);

  useEffect(() => {
    if (!caseId || !user) return;
    officerCaseService
      .openCase(caseId, user)
      .then(setCaseData)
      .finally(() => setLoading(false));
  }, [caseId, user]);

  if (loading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Loading evidence..." backTo={`/officer/cases/${caseId}/evidence`} />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  const ev: ExtendedEvidence | undefined = caseData?.evidence.find((e) => e.id === evidenceId);

  if (!caseData || !ev) {
    return (
      <div>
        <PageHeader title="Evidence not found" backTo={`/officer/cases/${caseId}/evidence`} />
        <EmptyState
          icon={<ShieldCheck className="h-6 w-6" />}
          title="Evidence not found"
          message="This evidence item could not be located."
        />
      </div>
    );
  }

  const fileAnnotations = (caseData.annotations || []).filter((a) => a.evidenceId === ev.id);
  const fileEntities = (caseData.entities || []).filter((ent) =>
    ent.sources.some((s) => s.evidenceId === ev.id || s.field.includes(ev.fileName))
  );

  const handleAddAnnotation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !noteText.trim()) return;
    const updated = await officerCaseService.addEvidenceAnnotation(
      caseData.caseId,
      ev.id,
      noteText,
      regionText,
      user
    );
    setCaseData({ ...updated });
    setNoteText('');
    setRegionText('');
    addToast({ tone: 'success', message: 'Annotation saved and logged in custody.' });
  };

  const performDownload = async () => {
    if (!user) return;
    await officerCaseService.logEvidenceDownload(caseData.caseId, ev.id, downloadReason, user);
    // NOTE: In production, serve files through an authorized, audited backend endpoint.
    const content = ev.textContent || `Evidence metadata for ${ev.fileName}\nSHA-256: ${ev.sha256}`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = ev.fileName;
    a.click();
    URL.revokeObjectURL(url);
    setDownloadReason('');
    addToast({ tone: 'success', message: 'Download logged to Chain of Custody.' });
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={ev.fileName}
        subtitle={`Evidence in ${caseData.caseId} • Read-only forensic view`}
        backTo={`/officer/cases/${caseData.caseId}/evidence`}
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={() => setDownloadModal(true)}
          >
            Download original
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Viewer + Annotations */}
        <div className="lg:col-span-7 space-y-5">
          <Card padding="md" className="space-y-3">
            <h2 className="text-base font-semibold text-text-primary">Read-Only Preview</h2>
            {ev.textContent ? (
              <pre className="whitespace-pre-wrap rounded-control border border-border bg-bg-muted/40 p-4 font-mono text-xs text-text-primary">
                {ev.textContent}
              </pre>
            ) : ev.previewUrl && ev.mimeType.startsWith('image/') ? (
              <img src={ev.previewUrl} alt={ev.fileName} className="max-h-96 rounded border border-border object-contain" />
            ) : (
              <Alert tone="info">
                Binary file ({ev.mimeType}, {formatFileSize(ev.sizeBytes)}). Use "Download original" (audited) to inspect offline.
              </Alert>
            )}
          </Card>

          <Card padding="md" className="space-y-4">
            <h2 className="text-base font-semibold text-text-primary">
              Officer Annotations ({fileAnnotations.length})
            </h2>
            {fileAnnotations.map((a) => (
              <div key={a.id} className="rounded-control border border-border bg-bg-muted/30 p-3 text-sm">
                <div className="flex justify-between text-xs text-text-muted">
                  <strong>{a.authorName}</strong>
                  <span>{formatDateTime(a.createdAt)}</span>
                </div>
                {a.regionOrRange && (
                  <Badge tone="neutral" className="mt-1">
                    Ref: {a.regionOrRange}
                  </Badge>
                )}
                <p className="mt-1.5 text-text-primary">{a.note}</p>
              </div>
            ))}

            <form onSubmit={handleAddAnnotation} className="space-y-3 border-t border-border pt-3">
              <Input
                label="Text range or region (optional)"
                placeholder="e.g., Line 2-3 / Top-right timestamp"
                value={regionText}
                onChange={(e) => setRegionText(e.target.value)}
              />
              <Textarea
                label="Add annotation (stored separately; never modifies original)"
                required
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                leftIcon={<MessageSquarePlus className="h-4 w-4" />}
              >
                Save annotation
              </Button>
            </form>
          </Card>
        </div>

        {/* Right: Fingerprint Card & Extracted Entities */}
        <div className="lg:col-span-5 space-y-5">
          <Card padding="md" className="space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-brand-accent" />
              <h2 className="text-base font-semibold text-text-primary">Evidence Fingerprint</h2>
            </div>
            <div className="space-y-2 text-xs">
              <div>
                <span className="text-text-muted">Algorithm:</span>{' '}
                <strong className="text-text-primary">SHA-256</strong>
              </div>
              <div className="rounded-control bg-bg-muted p-2.5 font-mono text-[11px] break-all text-text-primary">
                {ev.sha256}
              </div>
              <CopyButton text={ev.sha256} label="Copy SHA-256" />
              <div className="pt-2 space-y-1 text-text-secondary">
                <p>Size: {formatFileSize(ev.sizeBytes)} • MIME: {ev.mimeType}</p>
                <p>First recorded by: {ev.uploaderName || 'Citizen'} ({ev.uploadedBy || 'citizen'})</p>
                <p>Timestamp: {formatDateTime(ev.uploadedAt)}</p>
              </div>
            </div>
          </Card>

          <Card padding="md" className="space-y-3">
            <h2 className="text-base font-semibold text-text-primary">
              Entities in this File ({fileEntities.length})
            </h2>
            {fileEntities.length === 0 ? (
              <p className="text-xs text-text-muted">
                No entities linked yet. Run AI analysis in the AI Insights tab.
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {fileEntities.map((ent) => (
                  <li key={ent.id} className="flex items-center justify-between rounded border border-border p-2">
                    <span className="font-mono font-semibold text-text-primary">{ent.normalizedValue}</span>
                    <Badge tone="brand">{ent.type}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {/* Download Reason Modal */}
      <Modal
        open={downloadModal}
        onClose={() => setDownloadModal(false)}
        title="Download Original Evidence"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setDownloadModal(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!downloadReason.trim()}
              onClick={() => {
                setDownloadModal(false);
                setReAuthOpen(true);
              }}
            >
              Continue to verify
            </Button>
          </>
        }
      >
        <Textarea
          label="Reason for downloading original"
          required
          placeholder="e.g., Offline forensic verification / Court submission"
          value={downloadReason}
          onChange={(e) => setDownloadReason(e.target.value)}
        />
      </Modal>

      <ReAuthModal
        open={reAuthOpen}
        onClose={() => setReAuthOpen(false)}
        actionDescription="Confirm your password to download original evidence."
        onVerified={() => {
          setReAuthOpen(false);
          void performDownload();
        }}
      />
    </div>
  );
};

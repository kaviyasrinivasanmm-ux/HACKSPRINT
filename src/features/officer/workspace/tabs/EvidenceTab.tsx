import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FilePlus,
  ShieldCheck,
} from 'lucide-react';
import { officerCaseService } from '@/services/officer/officerCaseService';
import { CopyButton } from '@/shared/components/DataFlow';
import { FileDropzone } from '@/shared/components/FileUpload';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Modal,
} from '@/shared/components/ui';
import type { ExtendedCase, ExtendedEvidence } from '@/shared/types/officer';
import { formatDateTime, formatFileSize } from '@/shared/utils/formatters';
import { computeFileSha256, validateEvidenceFile } from '@/shared/utils/validators';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';

export interface EvidenceTabProps {
  caseData: ExtendedCase;
  onCaseUpdated: (c: ExtendedCase) => void;
}

export const EvidenceTab: React.FC<EvidenceTabProps> = ({ caseData, onCaseUpdated }) => {
  const user = useAuthStore((s) => s.user);
  const addToast = useUiStore((s) => s.addToast);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<ExtendedEvidence[]>([]);
  const [shareWithCitizen, setShareWithCitizen] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleVerify = async (ev: ExtendedEvidence) => {
    if (!user) return;
    setVerifyingId(ev.id);
    try {
      const res = await officerCaseService.verifyEvidenceIntegrity(
        caseData.caseId,
        ev.id,
        user
      );
      const refreshed = await officerCaseService.openCase(caseData.caseId, user);
      onCaseUpdated(refreshed);
      addToast({
        tone: res.matched ? 'success' : 'danger',
        title: res.matched ? 'Integrity Verified' : 'HASH MISMATCH DETECTED',
        message: res.matched
          ? `${ev.fileName} SHA-256 matches recorded fingerprint.`
          : `${ev.fileName} failed SHA-256 verification!`,
      });
    } finally {
      setVerifyingId(null);
    }
  };

  const handleFilesSelected = async (fileList: FileList | File[]) => {
    for (const file of Array.from(fileList)) {
      const totalBytes = pendingFiles.reduce((a, f) => a + f.sizeBytes, 0);
      const val = validateEvidenceFile(file, pendingFiles.length, totalBytes);
      const id = `ev-off-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      if (!val.valid) {
        addToast({ tone: 'danger', message: val.error || 'Invalid file' });
        continue;
      }
      const sha256 = await computeFileSha256(file);
      const textContent = file.type.startsWith('text/') ? await file.text() : undefined;
      setPendingFiles((prev) => [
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
          textContent,
        },
      ]);
    }
  };

  const handleConfirmUpload = async () => {
    if (!user || pendingFiles.length === 0) return;
    setUploading(true);
    try {
      const updated = await officerCaseService.addOfficerEvidence(
        caseData.caseId,
        pendingFiles,
        shareWithCitizen,
        user
      );
      onCaseUpdated(updated);
      setPendingFiles([]);
      setUploadOpen(false);
      addToast({ tone: 'success', message: 'Officer evidence added and fingerprinted.' });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-text-primary">
            Evidence Inventory ({caseData.evidence.length})
          </h2>
          <p className="text-xs text-text-muted">
            Originals are read-only. Every item carries a SHA-256 + metadata + timestamp fingerprint.
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          leftIcon={<FilePlus className="h-4 w-4" />}
          onClick={() => setUploadOpen(true)}
        >
          Add officer evidence
        </Button>
      </div>

      {caseData.evidence.some((e) => e.integrityStatus === 'mismatch') && (
        <Alert tone="danger" title="Critical Integrity Warning">
          One or more evidence items failed SHA-256 verification. Do not rely on tampered files until audited.
        </Alert>
      )}

      {caseData.evidence.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-6 w-6" />}
          title="No evidence files"
          message="No evidence has been attached to this case yet."
          actionLabel="Add officer evidence"
          onAction={() => setUploadOpen(true)}
        />
      ) : (
        <div className="space-y-3">
          {caseData.evidence.map((ev) => {
            const isMismatch = ev.integrityStatus === 'mismatch';
            const isVerified = ev.integrityStatus === 'verified';
            return (
              <Card
                key={ev.id}
                padding="md"
                className={isMismatch ? 'border-semantic-danger bg-semantic-danger-bg/20' : ''}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-text-primary">{ev.fileName}</span>
                      <Badge tone="neutral">{ev.evidenceType}</Badge>
                      <Badge tone={ev.uploadedBy === 'officer' ? 'brand' : 'info'}>
                        By {ev.uploadedBy === 'officer' ? 'Officer' : 'Citizen'}
                      </Badge>
                      {isVerified && (
                        <Badge tone="success" icon={<CheckCircle2 className="h-3 w-3" />}>
                          Verified
                        </Badge>
                      )}
                      {isMismatch && (
                        <Badge tone="danger" icon={<AlertTriangle className="h-3 w-3" />}>
                          Hash Mismatch
                        </Badge>
                      )}
                      {!isVerified && !isMismatch && <Badge tone="warning">Unverified</Badge>}
                    </div>
                    <p className="text-xs text-text-muted">
                      {formatFileSize(ev.sizeBytes)} • {ev.mimeType} • Uploaded{' '}
                      {formatDateTime(ev.uploadedAt)}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-text-muted">
                      <span>SHA-256: {ev.sha256.slice(0, 24)}…</span>
                      <CopyButton text={ev.sha256} label="Copy hash" />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      loading={verifyingId === ev.id}
                      onClick={() => handleVerify(ev)}
                      leftIcon={<ShieldCheck className="h-4 w-4" />}
                    >
                      Verify integrity
                    </Button>
                    <Link
                      to={`/officer/cases/${caseData.caseId}/evidence/${ev.id}`}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-control border border-border-strong px-3 py-1.5 text-sm font-medium text-text-primary hover:bg-bg-muted"
                    >
                      <span>Inspect</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Add Officer Evidence"
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={uploading}
              disabled={pendingFiles.length === 0}
              onClick={handleConfirmUpload}
            >
              Upload & fingerprint
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <FileDropzone onFilesSelected={handleFilesSelected} />
          {pendingFiles.length > 0 && (
            <ul className="space-y-2 text-xs">
              {pendingFiles.map((f) => (
                <li key={f.id} className="rounded border border-border p-2">
                  <strong>{f.fileName}</strong> — SHA-256: {f.sha256.slice(0, 16)}…
                </li>
              ))}
            </ul>
          )}
          <Checkbox
            label="Share this evidence item with the citizen"
            checked={shareWithCitizen}
            onChange={(e) => setShareWithCitizen(e.target.checked)}
          />
        </div>
      </Modal>
    </div>
  );
};

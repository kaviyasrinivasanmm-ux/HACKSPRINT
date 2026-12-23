import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { custodyService } from '@/services/officer/custodyService';
import {
  createEncryptedExportPackage,
  verifyEncryptedExportPackage,
  type ExportManifest,
} from '@/services/officer/exportCrypto';
import { officerCaseService } from '@/services/officer/officerCaseService';
import { ReAuthModal } from '@/features/officer/components/ReAuthModal';
import { Stepper } from '@/shared/components/DataFlow';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Input,
  Modal,
  PasswordInput,
  Textarea,
} from '@/shared/components/ui';
import type { ExtendedCase } from '@/shared/types/officer';
import { formatDateTime, formatFileSize } from '@/shared/utils/formatters';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';

export interface ExportTabProps {
  caseData: ExtendedCase;
}

export const ExportTab: React.FC<ExportTabProps> = ({ caseData }) => {
  const user = useAuthStore((s) => s.user);
  const addToast = useUiStore((s) => s.addToast);

  const [step, setStep] = useState(1);
  const [includeReport, setIncludeReport] = useState(true);
  const [includeManifest, setIncludeManifest] = useState(true);
  const [includeCustody, setIncludeCustody] = useState(true);
  const [includeEntities, setIncludeEntities] = useState(true);
  const [includeTimeline, setIncludeTimeline] = useState(true);

  const [purpose, setPurpose] = useState('');
  const [recipient, setRecipient] = useState('');
  const [caseRef, setCaseRef] = useState(caseData.caseId);
  const [passphrase, setPassphrase] = useState('');
  const [overrideJustification, setOverrideJustification] = useState('');
  const [integrityWarning, setIntegrityWarning] = useState<string | null>(null);
  const [reAuthOpen, setReAuthOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [lastExportResult, setLastExportResult] = useState<{
    packageSha256: string;
    sizeBytes: number;
    fileName: string;
  } | null>(null);

  // Verify package modal
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [verifyPassphrase, setVerifyPassphrase] = useState('');
  const [verifyFileText, setVerifyFileText] = useState('');
  const [verifyFileName, setVerifyFileName] = useState('');
  const [verifyResult, setVerifyResult] = useState<{
    status: 'intact' | 'tampered';
    manifest: ExportManifest;
    mismatches: string[];
  } | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const exportHistory = officerCaseService.listExports(caseData.caseId);

  if (!user) return null;

  const checkIntegrityBeforeExport = async () => {
    const chainRes = await custodyService.verifyChain(caseData.caseId);
    const hasHashMismatch = caseData.evidence.some((e) => e.integrityStatus === 'mismatch');
    if (chainRes.status === 'broken' || hasHashMismatch) {
      setIntegrityWarning(
        chainRes.status === 'broken'
          ? 'Custody chain is BROKEN. Official export is blocked unless an override justification is recorded.'
          : 'One or more evidence items have a SHA-256 hash MISMATCH. Export is blocked unless an override justification is recorded.'
      );
      return false;
    }
    setIntegrityWarning(null);
    return true;
  };

  const handleProceedToReAuth = async () => {
    const ok = await checkIntegrityBeforeExport();
    if (!ok && !overrideJustification.trim()) {
      return;
    }
    setReAuthOpen(true);
  };

  const performExport = async () => {
    setExporting(true);
    try {
      const chainRes = await custodyService.verifyChain(caseData.caseId);
      const files: { name: string; data: string }[] = [];

      if (includeManifest) {
        files.push({
          name: 'evidence-manifest.json',
          data: JSON.stringify(caseData.evidence, null, 2),
        });
      }
      if (includeCustody) {
        files.push({
          name: 'custody-log.json',
          data: JSON.stringify(custodyService.read(caseData.caseId), null, 2),
        });
      }
      if (includeEntities) {
        files.push({
          name: 'entities.json',
          data: JSON.stringify(
            (caseData.entities || []).filter((e) => e.reviewStatus === 'confirmed'),
            null,
            2
          ),
        });
      }
      if (includeTimeline) {
        files.push({
          name: 'incident-timeline.json',
          data: JSON.stringify(caseData.aiTimeline || [], null, 2),
        });
      }
      if (includeReport) {
        const rep = officerCaseService.listReports(caseData.caseId)[0];
        files.push({
          name: 'investigation-report.txt',
          data: rep
            ? rep.sections.map((s) => `${s.title}\n${s.content}`).join('\n\n')
            : `Case ${caseData.caseId} — ${caseData.title}\n${caseData.complaint.description}`,
        });
      }

      const pkg = await createEncryptedExportPackage({
        files,
        passphrase,
        manifestMeta: {
          caseId: caseData.caseId,
          exportedAt: new Date().toISOString(),
          exportedBy: `${user.fullName} (${user.badgeId})`,
          purpose,
          recipient,
          caseRef,
          custodyHeadHash: chainRes.headHash,
          overrideJustification: overrideJustification.trim() || undefined,
        },
      });

      const fileName = `${caseData.caseId}-export.hsx`;
      const url = URL.createObjectURL(pkg.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);

      await officerCaseService.recordExport(
        {
          id: `exp-${Date.now()}`,
          caseId: caseData.caseId,
          exportedBy: user.fullName,
          exportedAt: new Date().toISOString(),
          recipient,
          purpose,
          caseRef,
          contentsSummary: files.map((f) => f.name),
          packageSha256: pkg.packageSha256,
          sizeBytes: pkg.sizeBytes,
          overrideJustification: overrideJustification.trim() || undefined,
        },
        user
      );

      setLastExportResult({
        packageSha256: pkg.packageSha256,
        sizeBytes: pkg.sizeBytes,
        fileName,
      });
      setStep(5);
      addToast({ tone: 'success', message: 'Encrypted .hsx package exported.' });
    } finally {
      setExporting(false);
    }
  };

  const handleVerifyPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyError(null);
    setVerifyResult(null);
    try {
      const res = await verifyEncryptedExportPackage(verifyFileText, verifyPassphrase);
      setVerifyResult(res);
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'Verification failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-text-primary">Secure Encrypted Export (.hsx)</h2>
          <p className="text-xs text-text-muted">
            Packages selected artifacts into a ZIP encrypted with PBKDF2-SHA-256 (310,000 iterations) + AES-256-GCM.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          leftIcon={<ShieldCheck className="h-4 w-4" />}
          onClick={() => setVerifyOpen(true)}
        >
          Verify .hsx package
        </Button>
      </div>

      <Stepper
        currentStepIndex={step - 1}
        steps={[
          { id: '1', label: 'Contents' },
          { id: '2', label: 'Purpose' },
          { id: '3', label: 'Passphrase' },
          { id: '4', label: 'Verify & Auth' },
          { id: '5', label: 'Download' },
        ]}
      />

      <Card padding="lg" className="space-y-5">
        {step === 1 && (
          <div className="space-y-3">
            <h3 className="text-base font-semibold">1. Select Package Contents</h3>
            <Checkbox label="Investigation Report" checked={includeReport} onChange={(e) => setIncludeReport(e.target.checked)} />
            <Checkbox label="Evidence Manifest (SHA-256 & metadata)" checked={includeManifest} onChange={(e) => setIncludeManifest(e.target.checked)} />
            <Checkbox label="Chain of Custody Log (JSON)" checked={includeCustody} onChange={(e) => setIncludeCustody(e.target.checked)} />
            <Checkbox label="Confirmed Entities (JSON)" checked={includeEntities} onChange={(e) => setIncludeEntities(e.target.checked)} />
            <Checkbox label="Incident Timeline (JSON)" checked={includeTimeline} onChange={(e) => setIncludeTimeline(e.target.checked)} />
            <Button variant="primary" onClick={() => setStep(2)}>Continue</Button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h3 className="text-base font-semibold">2. Purpose & Recipient</h3>
            <Input
              label="Recipient agency or official"
              required
              placeholder="e.g., Cyber Crime Nodal Cell / Magistrate Court"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
            />
            <Input
              label="Purpose / Reason"
              required
              placeholder="e.g., Official bank freeze request & prosecution docket"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
            />
            <Input label="Case Reference" value={caseRef} onChange={(e) => setCaseRef(e.target.value)} />
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
              <Button
                variant="primary"
                disabled={!recipient.trim() || !purpose.trim()}
                onClick={() => setStep(3)}
              >
                Continue
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h3 className="text-base font-semibold">3. Encryption Passphrase</h3>
            <Alert tone="info">
              Passphrase is never stored. Share it with the recipient via a separate secure channel.
            </Alert>
            <PasswordInput
              label="Encryption passphrase (minimum 12 characters)"
              required
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
            />
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
              <Button
                variant="primary"
                disabled={passphrase.length < 12}
                onClick={async () => {
                  await checkIntegrityBeforeExport();
                  setStep(4);
                }}
              >
                Continue
              </Button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h3 className="text-base font-semibold">4. Integrity Check & Re-Authentication</h3>
            {integrityWarning ? (
              <div className="space-y-3">
                <Alert tone="danger" title="Export Blocked by Integrity Check">
                  {integrityWarning}
                </Alert>
                <Textarea
                  label="Override justification (required to proceed with broken/mismatched data)"
                  required
                  value={overrideJustification}
                  onChange={(e) => setOverrideJustification(e.target.value)}
                />
              </div>
            ) : (
              <Alert tone="success">
                Chain of custody and evidence hashes passed pre-export verification.
              </Alert>
            )}
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(3)}>Back</Button>
              <Button
                variant="primary"
                loading={exporting}
                disabled={Boolean(integrityWarning && !overrideJustification.trim())}
                leftIcon={<Lock className="h-4 w-4" />}
                onClick={handleProceedToReAuth}
              >
                Re-authenticate & generate .hsx
              </Button>
            </div>
          </div>
        )}

        {step === 5 && lastExportResult && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-semantic-success">
              <CheckCircle2 className="h-6 w-6" />
              <h3 className="text-lg font-bold text-text-primary">Export Package Generated</h3>
            </div>
            <p className="text-sm text-text-secondary">
              File: <strong>{lastExportResult.fileName}</strong> ({formatFileSize(lastExportResult.sizeBytes)})
            </p>
            <div className="rounded-control bg-bg-muted p-3 font-mono text-xs break-all">
              Package SHA-256: {lastExportResult.packageSha256}
            </div>
            <Alert tone="warning">
              Remember to share the encryption passphrase through a separate channel.
            </Alert>
            <Button variant="outline" onClick={() => setStep(1)}>
              Create another export
            </Button>
          </div>
        )}
      </Card>

      {/* Export History */}
      {exportHistory.length > 0 && (
        <Card padding="md" className="space-y-2">
          <h3 className="text-sm font-semibold text-text-primary">Export History</h3>
          <ul className="space-y-2 text-xs">
            {exportHistory.map((ex) => (
              <li key={ex.id} className="border-b border-border/60 pb-2 last:border-0">
                <div className="flex justify-between">
                  <strong>{ex.recipient}</strong>
                  <span className="text-text-muted">{formatDateTime(ex.exportedAt)}</span>
                </div>
                <p className="text-text-secondary">{ex.purpose}</p>
                <p className="font-mono text-text-muted">SHA-256: {ex.packageSha256.slice(0, 20)}…</p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ReAuthModal
        open={reAuthOpen}
        onClose={() => setReAuthOpen(false)}
        actionDescription="Confirm your password to sign and encrypt the official export package."
        onVerified={() => {
          setReAuthOpen(false);
          void performExport();
        }}
      />

      {/* Verify Package Modal */}
      <Modal
        open={verifyOpen}
        onClose={() => setVerifyOpen(false)}
        title="Verify .hsx Export Package"
        description="Decrypts the .hsx package client-side and verifies every file against MANIFEST.json SHA-256 hashes."
        size="md"
      >
        <form onSubmit={handleVerifyPackage} className="space-y-4">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Download className="h-4 w-4" />}
              onClick={() => fileInputRef.current?.click()}
            >
              Select .hsx file
            </Button>
            <span className="text-xs text-text-muted">{verifyFileName || 'No file selected'}</span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".hsx"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setVerifyFileName(f.name);
                  setVerifyFileText(await f.text());
                }
              }}
            />
          </div>

          <PasswordInput
            label="Package passphrase"
            required
            value={verifyPassphrase}
            onChange={(e) => setVerifyPassphrase(e.target.value)}
          />

          {verifyError && <Alert tone="danger">{verifyError}</Alert>}

          {verifyResult && (
            <Alert
              tone={verifyResult.status === 'intact' ? 'success' : 'danger'}
              title={verifyResult.status === 'intact' ? 'Package Intact' : 'Package Tampered'}
            >
              <p>
                Case: <strong>{verifyResult.manifest.caseId}</strong> • Files verified:{' '}
                {verifyResult.manifest.files.length}
              </p>
              {verifyResult.mismatches.length > 0 && (
                <p className="mt-1">{verifyResult.mismatches.join(', ')}</p>
              )}
            </Alert>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setVerifyOpen(false)}>
              Close
            </Button>
            <Button type="submit" variant="primary" disabled={!verifyFileText || !verifyPassphrase}>
              Decrypt & verify
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export { AlertTriangle, Badge };

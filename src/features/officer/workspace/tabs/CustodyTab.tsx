import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import {
  custodyService,
  type ChainVerificationResult,
} from '@/services/officer/custodyService';
import { appendAudit } from '@/services/officer/officerCaseService';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Select,
  Tooltip,
} from '@/shared/components/ui';
import { APP_CONFIG } from '@/shared/constants/config';
import type { CustodyEntry, ExtendedCase } from '@/shared/types/officer';
import { formatDateTime } from '@/shared/utils/formatters';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';

export interface CustodyTabProps {
  caseData: ExtendedCase;
}

export const CustodyTab: React.FC<CustodyTabProps> = ({ caseData }) => {
  const user = useAuthStore((s) => s.user);
  const addToast = useUiStore((s) => s.addToast);
  const [entries, setEntries] = useState<CustodyEntry[]>([]);
  const [verification, setVerification] = useState<ChainVerificationResult | null>(null);
  const [actionFilter, setActionFilter] = useState('all');

  const refresh = async () => {
    setEntries(custodyService.read(caseData.caseId));
    const res = await custodyService.verifyChain(caseData.caseId);
    setVerification(res);
  };

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseData.caseId]);

  const handleExportLog = () => {
    const blob = new Blob([JSON.stringify(entries, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `custody-${caseData.caseId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    if (user) {
      appendAudit({
        caseId: caseData.caseId,
        action: 'EXPORT_AUDIT',
        actor: user,
        summary: `Exported custody log JSON for ${caseData.caseId}`,
      });
    }
    addToast({ tone: 'success', message: 'Custody log exported.' });
  };

  const filtered =
    actionFilter === 'all'
      ? entries
      : entries.filter((e) => e.action === actionFilter);

  return (
    <div className="space-y-5">
      {/* Chain Status Banner */}
      {verification && (
        <Alert
          tone={
            verification.status === 'broken'
              ? 'danger'
              : verification.status === 'intact'
              ? 'success'
              : 'info'
          }
          title={
            verification.status === 'broken'
              ? `Custody Chain BROKEN at entry #${(verification.brokenAtIndex ?? 0) + 1}`
              : verification.status === 'intact'
              ? `Chain of Custody Intact (${verification.totalEntries} entries)`
              : 'No custody entries yet'
          }
          action={
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => void refresh()}>
                Verify chain
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Download className="h-4 w-4" />}
                onClick={handleExportLog}
              >
                Export JSON
              </Button>
            </div>
          }
        >
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono">Head hash: {verification.headHash.slice(0, 20)}…</span>
            <Tooltip content="Client/mock hash chain demonstrates the design; production appends entries server-side in a write-once store.">
              <span className="underline cursor-help">How this works</span>
            </Tooltip>
          </div>
        </Alert>
      )}

      {/* Filter + Dev Tamper Demo */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-60">
          <Select
            aria-label="Filter custody actions"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All actions' },
              { value: 'UPLOADED', label: 'UPLOADED' },
              { value: 'VIEWED', label: 'VIEWED' },
              { value: 'HASH_VERIFIED', label: 'HASH_VERIFIED' },
              { value: 'HASH_MISMATCH_DETECTED', label: 'HASH_MISMATCH_DETECTED' },
              { value: 'AI_ANALYSIS_RUN', label: 'AI_ANALYSIS_RUN' },
              { value: 'STATUS_CHANGED', label: 'STATUS_CHANGED' },
              { value: 'EXPORTED', label: 'EXPORTED' },
            ]}
          />
        </div>

        {APP_CONFIG.enableDevTools && (
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="text-semantic-danger"
              leftIcon={<AlertTriangle className="h-3.5 w-3.5" />}
              onClick={() => {
                custodyService.devSimulateTamper(caseData.caseId);
                void refresh();
              }}
            >
              Simulate tampering
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => {
                custodyService.devRestoreTamper(caseData.caseId);
                void refresh();
              }}
            >
              Restore
            </Button>
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-6 w-6" />}
          title="No custody entries"
          message="Actions on this case and its evidence are logged here automatically."
        />
      ) : (
        <ol className="space-y-3">
          {[...filtered].reverse().map((entry) => (
            <li key={entry.id}>
              <Card padding="sm" className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                    <Badge tone={entry.action.includes('MISMATCH') || entry.action === 'ACCESS_DENIED' ? 'danger' : 'brand'}>
                      {entry.action}
                    </Badge>
                    <span className="text-sm font-semibold text-text-primary">
                      {entry.actorName}
                    </span>
                    <span className="text-xs text-text-muted">({entry.actorRole})</span>
                  </div>
                  <span className="text-xs text-text-muted">
                    {formatDateTime(entry.timestamp)}
                  </span>
                </div>
                <p className="text-xs font-mono text-text-muted break-all">
                  Prev: {entry.previousHash.slice(0, 14)}… → Entry: {entry.entryHash.slice(0, 14)}…
                </p>
                {Object.keys(entry.details).length > 0 && (
                  <p className="text-xs text-text-secondary">
                    {JSON.stringify(entry.details)}
                  </p>
                )}
              </Card>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};

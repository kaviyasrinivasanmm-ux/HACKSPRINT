import React, { useMemo, useState } from 'react';
import { Download, History } from 'lucide-react';
import { appendAudit, officerCaseService } from '@/services/officer/officerCaseService';
import { Pagination, SearchInput } from '@/shared/components/DataFlow';
import { PageHeader } from '@/shared/components/PageHeader';
import { Badge, Button, Card, EmptyState, Select } from '@/shared/components/ui';
import { formatDateTime } from '@/shared/utils/formatters';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';

const PAGE_SIZE = 12;

export const AuditLogPage: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const addToast = useUiStore((s) => s.addToast);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [page, setPage] = useState(1);

  const logs = officerCaseService.listAuditLogs();

  const filtered = useMemo(() => {
    return logs.filter((l) => {
      if (actionFilter !== 'all' && l.action !== actionFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          l.summary.toLowerCase().includes(q) ||
          (l.caseId || '').toLowerCase().includes(q) ||
          l.actorName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [logs, actionFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleExportCsv = () => {
    const header = 'timestamp,action,actor,caseId,summary\n';
    const rows = filtered
      .map(
        (l) =>
          `"${l.timestamp}","${l.action}","${l.actorName}","${l.caseId || ''}","${l.summary.replace(/"/g, '""')}"`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hacksprint-audit-log.csv`;
    a.click();
    URL.revokeObjectURL(url);
    if (user) {
      appendAudit({
        action: 'EXPORT_AUDIT',
        actor: user,
        summary: `Exported ${filtered.length} audit log entries to CSV`,
      });
    }
    addToast({ tone: 'success', message: 'Audit log exported as CSV.' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Investigator Audit Log"
        subtitle="Read-only, append-only trail of officer logins, case views, reveals, and exports."
        backTo="/officer/dashboard"
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={handleExportCsv}
          >
            Export CSV
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8">
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search summary, Case ID, or officer..."
            ariaLabel="Search audit logs"
          />
        </div>
        <div className="sm:col-span-4">
          <Select
            aria-label="Filter by action"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All actions' },
              { value: 'LOGIN', label: 'LOGIN' },
              { value: 'VIEWED', label: 'VIEWED' },
              { value: 'ASSIGNED', label: 'ASSIGNED' },
              { value: 'STATUS_CHANGED', label: 'STATUS_CHANGED' },
              { value: 'REVEALED_SENSITIVE_FIELD', label: 'REVEALED_SENSITIVE_FIELD' },
              { value: 'AI_ANALYSIS_RUN', label: 'AI_ANALYSIS_RUN' },
              { value: 'EXPORTED', label: 'EXPORTED' },
              { value: 'ACCESS_DENIED', label: 'ACCESS_DENIED' },
            ]}
          />
        </div>
      </div>

      {paged.length === 0 ? (
        <EmptyState
          icon={<History className="h-6 w-6" />}
          title="No audit entries"
          message="No logged actions match your current filter."
        />
      ) : (
        <>
          <div className="space-y-2.5">
            {paged.map((entry) => (
              <Card key={entry.id} padding="sm" className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={entry.action === 'ACCESS_DENIED' ? 'danger' : 'brand'}>
                      {entry.action}
                    </Badge>
                    {entry.caseId && (
                      <span className="font-mono text-xs font-semibold text-brand-primary">
                        {entry.caseId}
                      </span>
                    )}
                    <span className="text-xs text-text-muted">{entry.actorName}</span>
                  </div>
                  <p className="text-sm text-text-primary">{entry.summary}</p>
                </div>
                <span className="text-xs text-text-muted shrink-0">
                  {formatDateTime(entry.timestamp)}
                </span>
              </Card>
            ))}
          </div>
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}
    </div>
  );
};

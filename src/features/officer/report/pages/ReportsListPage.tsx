import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { officerCaseService } from '@/services/officer/officerCaseService';
import { SearchInput } from '@/shared/components/DataFlow';
import { PageHeader } from '@/shared/components/PageHeader';
import { Badge, Button, Card, EmptyState, Select } from '@/shared/components/ui';
import { formatDateTime } from '@/shared/utils/formatters';

export const ReportsListPage: React.FC = () => {
  const { reportId } = useParams<{ reportId?: string }>();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'final'>('all');

  const allReports = officerCaseService.listReports();

  if (reportId) {
    const rep = officerCaseService.getReport(reportId);
    if (!rep) {
      return (
        <div>
          <PageHeader title="Report not found" backTo="/officer/reports" />
          <EmptyState
            icon={<FileText className="h-6 w-6" />}
            title="Report not found"
            message="Could not locate that report version."
            actionLabel="Back to reports"
            onAction={() => navigate('/officer/reports')}
          />
        </div>
      );
    }
    return (
      <div className="space-y-5">
        <PageHeader
          title={rep.title}
          subtitle={`Version ${rep.version} (${rep.status}) • By ${rep.createdBy} (${rep.createdByBadge})`}
          backTo="/officer/reports"
          actions={
            <Link
              to={`/officer/cases/${rep.caseId}/report`}
              className="inline-flex min-h-[40px] items-center rounded-control bg-brand-primary px-3.5 text-sm font-medium text-text-inverse"
            >
              Open in Case Builder
            </Link>
          }
        />
        <Card padding="lg" className="space-y-5">
          {rep.sections
            .filter((s) => s.enabled)
            .map((s) => (
              <section key={s.id} className="space-y-1 border-b border-border/60 pb-4 last:border-0">
                <h2 className="text-base font-bold text-text-primary">{s.title}</h2>
                <p className="whitespace-pre-wrap text-sm text-text-secondary">{s.content}</p>
              </section>
            ))}
          <p className="text-xs text-text-muted pt-2 border-t border-border">
            Confidential: for official use • {rep.contentHash ? `SHA-256: ${rep.contentHash}` : 'Draft'}
          </p>
        </Card>
      </div>
    );
  }

  const filtered = allReports.filter((r) => {
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return r.caseId.toLowerCase().includes(q) || r.title.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Case Reports"
        subtitle="Draft and finalized investigation reports across cases."
        backTo="/officer/dashboard"
      />

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search by Case ID or report title..."
            ariaLabel="Search reports"
          />
        </div>
        <div className="sm:col-span-4">
          <Select
            aria-label="Filter by report status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'draft' | 'final')}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'draft', label: 'Draft' },
              { value: 'final', label: 'Finalized' },
            ]}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="No reports generated yet"
          message="Open any case workspace and go to the Report tab to build and finalize an investigation report."
          actionLabel="Open case queue"
          onAction={() => navigate('/officer/queue')}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => (
            <Card key={r.id} padding="md" className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-brand-primary">{r.caseId}</span>
                  <Badge tone={r.status === 'final' ? 'success' : 'neutral'}>
                    v{r.version} • {r.status}
                  </Badge>
                </div>
                <p className="mt-1 font-semibold text-text-primary">{r.title}</p>
                <p className="text-xs text-text-muted">
                  By {r.createdBy} • {formatDateTime(r.createdAt)}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/officer/reports/${r.id}`)}
              >
                View report
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

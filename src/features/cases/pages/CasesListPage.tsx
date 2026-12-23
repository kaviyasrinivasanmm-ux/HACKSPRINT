import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FilePlus2, FolderSearch } from 'lucide-react';
import { caseService } from '@/services';
import { ResponsiveTable } from '@/shared/components/CaseTracker';
import { FilterChips, Pagination, SearchInput } from '@/shared/components/DataFlow';
import { PageHeader } from '@/shared/components/PageHeader';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Select,
  Skeleton,
  StatusBadge,
} from '@/shared/components/ui';
import { INCIDENT_TYPES } from '@/shared/constants/incidentTypes';
import type { Case } from '@/shared/types/models';
import { formatDate, formatRelativeTime } from '@/shared/utils/formatters';

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'case_created', label: 'Case Created' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'info_required', label: 'Action Needed' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'withdrawn', label: 'Withdrawn' },
];

export const CasesListPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const statusParam = searchParams.get('status') || 'all';
  const categoryParam = searchParams.get('category') || 'all';
  const sortParam = (searchParams.get('sort') as 'newest' | 'oldest' | 'updated') || 'newest';
  const pageParam = Math.max(1, Number(searchParams.get('page')) || 1);
  const queryParam = searchParams.get('q') || '';

  const [searchInput, setSearchInput] = useState(queryParam);
  const [cases, setCases] = useState<Case[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Debounce search (300ms)
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (searchInput !== queryParam) {
        const next = new URLSearchParams(searchParams);
        if (searchInput.trim()) next.set('q', searchInput.trim());
        else next.delete('q');
        next.set('page', '1');
        setSearchParams(next, { replace: true });
      }
    }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput, queryParam, searchParams, setSearchParams]);

  const loadCases = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await caseService.list({
        search: queryParam,
        status: statusParam,
        category: categoryParam,
        sort: sortParam,
        page: pageParam,
        pageSize: 6,
      });
      setCases(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load cases.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCases();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusParam, categoryParam, sortParam, pageParam, queryParam]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all') next.delete(key);
    else next.set(key, value);
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next);
  };

  const clearFilters = () => {
    setSearchInput('');
    setSearchParams(new URLSearchParams());
  };

  const hasActiveFilters =
    Boolean(queryParam) || statusParam !== 'all' || categoryParam !== 'all';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Case Details & Tracker"
        subtitle="Track the status of your submitted cybercrime reports."
        backTo="/home"
        actions={
          <Button
            variant="primary"
            size="sm"
            leftIcon={<FilePlus2 className="h-4 w-4" />}
            onClick={() => navigate('/report')}
          >
            New report
          </Button>
        }
      />

      {/* Filters */}
      <Card padding="md" className="flex flex-col gap-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5">
            <SearchInput
              value={searchInput}
              onChange={setSearchInput}
              placeholder="Search by Case ID (HS-...) or title"
              ariaLabel="Search cases"
            />
          </div>
          <div className="md:col-span-4">
            <Select
              aria-label="Filter by category"
              value={categoryParam}
              onChange={(e) => updateParam('category', e.target.value)}
              options={[
                { value: 'all', label: 'All categories' },
                ...INCIDENT_TYPES.map((t) => ({ value: t.label, label: t.label })),
              ]}
            />
          </div>
          <div className="md:col-span-3">
            <Select
              aria-label="Sort cases"
              value={sortParam}
              onChange={(e) => updateParam('sort', e.target.value)}
              options={[
                { value: 'newest', label: 'Newest first' },
                { value: 'oldest', label: 'Oldest first' },
                { value: 'updated', label: 'Recently updated' },
              ]}
            />
          </div>
        </div>

        <FilterChips
          ariaLabel="Filter by status"
          options={STATUS_FILTERS}
          value={statusParam}
          onChange={(val) => updateParam('status', val)}
        />
      </Card>

      {/* Results */}
      {error ? (
        <ErrorState message={error} onRetry={loadCases} />
      ) : loading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : cases.length === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            icon={<FolderSearch className="h-6 w-6" />}
            title="No matching cases"
            message="Try adjusting your search or clearing the active filters."
            actionLabel="Clear filters"
            onAction={clearFilters}
          />
        ) : (
          <EmptyState
            icon={<FolderSearch className="h-6 w-6" />}
            title="You haven't reported anything yet"
            message="When you submit a cybercrime report, it will appear here with a live progress tracker."
            actionLabel="Report an incident"
            onAction={() => navigate('/report')}
          />
        )
      ) : (
        <>
          <p className="text-xs text-text-muted">
            Showing {cases.length} of {total} case(s)
          </p>
          <ResponsiveTable
            data={cases}
            keyExtractor={(c) => c.caseId}
            onRowClick={(c) => navigate(`/cases/${c.caseId}`)}
            columns={[
              {
                key: 'caseId',
                header: 'Case ID',
                render: (c) => (
                  <span className="font-mono font-bold text-brand-primary">{c.caseId}</span>
                ),
              },
              {
                key: 'title',
                header: 'Title',
                render: (c) => <span className="font-medium text-text-primary">{c.title}</span>,
              },
              {
                key: 'category',
                header: 'Category',
                render: (c) => <span className="text-text-secondary">{c.category}</span>,
              },
              {
                key: 'submitted',
                header: 'Submitted',
                render: (c) => <span className="text-text-muted">{formatDate(c.submittedAt)}</span>,
              },
              {
                key: 'updated',
                header: 'Last updated',
                render: (c) => (
                  <span className="text-text-muted">{formatRelativeTime(c.updatedAt)}</span>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                render: (c) => <StatusBadge status={c.status} short />,
              },
            ]}
            renderMobileCard={(c) => (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-brand-primary">
                    {c.caseId}
                  </span>
                  <StatusBadge status={c.status} short />
                </div>
                <p className="text-sm font-semibold text-text-primary">{c.title}</p>
                <p className="text-xs text-text-secondary">{c.category}</p>
                <p className="text-[11px] text-text-muted">
                  Submitted {formatDate(c.submittedAt)} • Updated {formatRelativeTime(c.updatedAt)}
                </p>
              </div>
            )}
          />

          <Pagination
            page={pageParam}
            totalPages={totalPages}
            onPageChange={(p) => updateParam('page', String(p))}
          />
        </>
      )}
    </div>
  );
};


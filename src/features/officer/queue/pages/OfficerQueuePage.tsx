import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Inbox, UserCheck, UserPlus } from 'lucide-react';
import { officerCaseService } from '@/services/officer/officerCaseService';
import { computePriorityScore } from '@/services/officer/priorityUtils';
import { ResponsiveTable } from '@/shared/components/CaseTracker';
import { FilterChips, Pagination, SearchInput } from '@/shared/components/DataFlow';
import { PageHeader } from '@/shared/components/PageHeader';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  ErrorState,
  Modal,
  RiskBadge,
  Select,
  Skeleton,
  StatusBadge,
  Tooltip,
} from '@/shared/components/ui';
import { INCIDENT_TYPES } from '@/shared/constants/incidentTypes';
import type { ExtendedCase } from '@/shared/types/officer';
import { formatDate, formatRelativeTime } from '@/shared/utils/formatters';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';

export interface OfficerQueuePageProps {
  presetAssigned?: 'me' | 'all';
  pageTitle?: string;
  pageSubtitle?: string;
}

export const OfficerQueuePage: React.FC<OfficerQueuePageProps> = ({
  presetAssigned,
  pageTitle = 'Case Queue',
  pageSubtitle = 'Triage, assign, and manage incoming cybercrime complaints.',
}) => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const addToast = useUiStore((s) => s.addToast);
  const [searchParams, setSearchParams] = useSearchParams();

  const statusParam = searchParams.get('status') || 'all';
  const categoryParam = searchParams.get('category') || 'all';
  const riskParam = searchParams.get('risk') || 'all';
  const assignedParam =
    presetAssigned ||
    (searchParams.get('assigned') as 'all' | 'me' | 'unassigned' | 'other') ||
    'all';
  const sortParam =
    (searchParams.get('sort') as 'priority' | 'newest' | 'oldest' | 'updated') ||
    'priority';
  const pageParam = Math.max(1, Number(searchParams.get('page')) || 1);
  const queryParam = searchParams.get('q') || '';

  const [searchInput, setSearchInput] = useState(queryParam);
  const [items, setItems] = useState<ExtendedCase[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [assignModalCase, setAssignModalCase] = useState<ExtendedCase | null>(null);
  const [targetOfficerId, setTargetOfficerId] = useState('');

  const officers = officerCaseService.getOfficers();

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

  const load = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const res = await officerCaseService.listQueue(user, {
        search: queryParam,
        status: statusParam,
        category: categoryParam,
        risk: riskParam,
        assigned: assignedParam,
        sort: sortParam,
        page: pageParam,
        pageSize: 10,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load queue.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusParam, categoryParam, riskParam, assignedParam, sortParam, pageParam, queryParam, user?.id]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all') next.delete(key);
    else next.set(key, value);
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next);
  };

  const handleAssignToMe = async (c: ExtendedCase) => {
    if (!user) return;
    await officerCaseService.assignCase(c.caseId, user, user);
    addToast({ tone: 'success', message: `${c.caseId} assigned to you.` });
    void load();
  };

  const handleBulkAssign = async () => {
    if (!user || selectedIds.size === 0) return;
    await officerCaseService.bulkAssignToMe(Array.from(selectedIds), user);
    addToast({ tone: 'success', message: `Assigned ${selectedIds.size} case(s) to you.` });
    setSelectedIds(new Set());
    void load();
  };

  const handleModalAssign = async () => {
    if (!user || !assignModalCase) return;
    const target = officers.find((o) => o.id === targetOfficerId);
    if (!target) return;
    await officerCaseService.assignCase(assignModalCase.caseId, target, user);
    addToast({
      tone: 'success',
      message: `${assignModalCase.caseId} assigned to ${target.fullName}.`,
    });
    setAssignModalCase(null);
    void load();
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={pageTitle}
        subtitle={pageSubtitle}
        backTo="/officer/dashboard"
        actions={
          selectedIds.size > 0 ? (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<UserCheck className="h-4 w-4" />}
              onClick={handleBulkAssign}
            >
              Assign {selectedIds.size} to me
            </Button>
          ) : undefined
        }
      />

      <Card padding="md" className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <SearchInput
              value={searchInput}
              onChange={setSearchInput}
              placeholder="Case ID, title, phone, UPI, domain..."
              ariaLabel="Search queue"
            />
          </div>
          <div className="md:col-span-3">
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
          <div className="md:col-span-2">
            <Select
              aria-label="Filter by AI risk"
              value={riskParam}
              onChange={(e) => updateParam('risk', e.target.value)}
              options={[
                { value: 'all', label: 'All risks' },
                { value: 'high', label: 'High risk' },
                { value: 'medium', label: 'Medium risk' },
                { value: 'low', label: 'Low risk' },
              ]}
            />
          </div>
          <div className="md:col-span-3">
            <Select
              aria-label="Sort cases"
              value={sortParam}
              onChange={(e) => updateParam('sort', e.target.value)}
              options={[
                { value: 'priority', label: 'Highest priority' },
                { value: 'updated', label: 'Last activity' },
                { value: 'newest', label: 'Newest submitted' },
                { value: 'oldest', label: 'Oldest submitted' },
              ]}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <FilterChips
            ariaLabel="Filter by status"
            value={statusParam}
            onChange={(v) => updateParam('status', v)}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'submitted', label: 'Submitted' },
              { value: 'case_created', label: 'Created' },
              { value: 'under_review', label: 'Under Review' },
              { value: 'in_progress', label: 'In Progress' },
              { value: 'info_required', label: 'Action Needed' },
              { value: 'resolved', label: 'Resolved' },
            ]}
          />
          {!presetAssigned && (
            <FilterChips
              ariaLabel="Filter by assignment"
              value={assignedParam}
              onChange={(v) => updateParam('assigned', v)}
              options={[
                { value: 'all', label: 'All' },
                { value: 'unassigned', label: 'Unassigned' },
                { value: 'me', label: 'Assigned to me' },
              ]}
            />
          )}
        </div>
      </Card>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-6 w-6" />}
          title="No cases match these filters"
          message="Try clearing filters or switching assignment view."
          actionLabel="Clear filters"
          onAction={() => {
            setSearchInput('');
            setSearchParams(new URLSearchParams());
          }}
        />
      ) : (
        <>
          <p className="text-xs text-text-muted">Showing {items.length} of {total} case(s)</p>
          <ResponsiveTable
            data={items}
            keyExtractor={(c) => c.caseId}
            onRowClick={(c) => navigate(`/officer/cases/${c.caseId}/overview`)}
            columns={[
              {
                key: 'select',
                header: '',
                render: (c) => (
                  <div onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      label=""
                      aria-label={`Select ${c.caseId}`}
                      checked={selectedIds.has(c.caseId)}
                      onChange={(e) => {
                        const next = new Set(selectedIds);
                        if (e.target.checked) next.add(c.caseId);
                        else next.delete(c.caseId);
                        setSelectedIds(next);
                      }}
                    />
                  </div>
                ),
              },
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
                render: (c) => (
                  <div className="max-w-xs">
                    <p className="font-medium text-text-primary truncate">{c.title}</p>
                    <p className="text-xs text-text-muted truncate">{c.category}</p>
                  </div>
                ),
              },
              {
                key: 'risk',
                header: 'Risk',
                render: (c) =>
                  c.aiRiskLevel ? (
                    <RiskBadge level={c.aiRiskLevel} score={c.aiRiskScore} />
                  ) : (
                    <Badge>N/A</Badge>
                  ),
              },
              {
                key: 'priority',
                header: 'Priority',
                render: (c) => {
                  const p = computePriorityScore(c);
                  return (
                    <Tooltip
                      content={p.breakdown.map((b) => `${b.label}: +${b.points}`).join(' | ')}
                    >
                      <Badge tone={p.score >= 70 ? 'danger' : p.score >= 45 ? 'warning' : 'neutral'}>
                        {p.score}
                      </Badge>
                    </Tooltip>
                  );
                },
              },
              {
                key: 'status',
                header: 'Status',
                render: (c) => <StatusBadge status={c.status} short />,
              },
              {
                key: 'assigned',
                header: 'Assigned',
                render: (c) => (
                  <span className="text-xs text-text-secondary">
                    {c.assignedOfficerId ? c.assignedOfficer : 'Unassigned'}
                  </span>
                ),
              },
              {
                key: 'actions',
                header: 'Actions',
                render: (c) => (
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    {!c.assignedOfficerId && (
                      <Button size="sm" variant="outline" onClick={() => handleAssignToMe(c)}>
                        Assign to me
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setAssignModalCase(c);
                        setTargetOfficerId(c.assignedOfficerId || officers[0]?.id || '');
                      }}
                      aria-label={`Assign ${c.caseId}`}
                    >
                      <UserPlus className="h-4 w-4" />
                    </Button>
                  </div>
                ),
              },
            ]}
            renderMobileCard={(c) => (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-brand-primary">{c.caseId}</span>
                  <StatusBadge status={c.status} short />
                </div>
                <p className="text-sm font-semibold text-text-primary">{c.title}</p>
                <div className="flex flex-wrap items-center gap-2">
                  {c.aiRiskLevel && <RiskBadge level={c.aiRiskLevel} />}
                  <Badge tone="brand">Priority {c.priorityScore}</Badge>
                </div>
                <div className="flex items-center justify-between pt-1 text-xs text-text-muted">
                  <span>{c.assignedOfficerId ? c.assignedOfficer : 'Unassigned'}</span>
                  <span>{formatDate(c.submittedAt)} • {formatRelativeTime(c.updatedAt)}</span>
                </div>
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

      <Modal
        open={Boolean(assignModalCase)}
        onClose={() => setAssignModalCase(null)}
        title={`Assign ${assignModalCase?.caseId}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setAssignModalCase(null)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleModalAssign}>
              Confirm assignment
            </Button>
          </>
        }
      >
        <Select
          label="Select investigator"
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

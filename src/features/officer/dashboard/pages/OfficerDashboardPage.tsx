import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Clock,
  FileText,
  FolderSearch,
  Inbox,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { officerCaseService } from '@/services/officer/officerCaseService';
import { PageHeader } from '@/shared/components/PageHeader';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  RiskBadge,
  Skeleton,
  StatusBadge,
} from '@/shared/components/ui';
import { formatRelativeTime } from '@/shared/utils/formatters';
import { useAuthStore } from '@/store/authStore';

export const OfficerDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const [data, setData] = useState<Awaited<ReturnType<typeof officerCaseService.getDashboardMetrics>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const res = await officerCaseService.getDashboardMetrics(user);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  if (!user) return null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`Welcome, ${user.rank || 'Officer'} ${user.fullName}`}
        subtitle={`${user.station || 'Cyber Crime Unit'} • Badge ${user.badgeId || 'N/A'} • ${user.department || 'Investigation'}`}
        isHomeRoot
        backTo="/officer/dashboard"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" onClick={() => navigate('/officer/queue')}>
              Open queue
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate('/officer/reports')}>
              Create report draft
            </Button>
          </div>
        }
      />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading || !data ? (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <section aria-label="Case metrics" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              {
                label: 'Unassigned Queue',
                count: data.counts.unassigned,
                to: '/officer/queue?assigned=unassigned',
                Icon: Inbox,
                tone: 'text-brand-primary',
              },
              {
                label: 'My Open Cases',
                count: data.counts.myOpen,
                to: '/officer/my-cases',
                Icon: UserCheck,
                tone: 'text-brand-accent',
              },
              {
                label: 'Awaiting Citizen',
                count: data.counts.awaitingCitizen,
                to: '/officer/queue?status=info_required',
                Icon: AlertCircle,
                tone: 'text-semantic-warning',
              },
              {
                label: 'High-Risk Cases',
                count: data.counts.highRisk,
                to: '/officer/queue?risk=high',
                Icon: ShieldAlert,
                tone: 'text-semantic-danger',
              },
              {
                label: 'Overdue Activity',
                count: data.counts.overdue,
                to: '/officer/queue?sort=oldest',
                Icon: Clock,
                tone: 'text-text-muted',
              },
            ].map(({ label, count, to, Icon, tone }) => (
              <Link key={label} to={to} className="block">
                <Card padding="md" className="hover:border-brand-primary transition-colors h-full">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-text-muted">{label}</span>
                    <Icon className={`h-4 w-4 ${tone}`} aria-hidden="true" />
                  </div>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-text-primary">{count}</p>
                </Card>
              </Link>
            ))}
          </section>

          {/* Priorities + Recent AI Insights */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card padding="md" className="lg:col-span-7 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-text-primary">My Priorities</h2>
                <Link to="/officer/queue" className="text-xs font-semibold text-brand-primary hover:underline">
                  View all
                </Link>
              </div>
              {data.topPriorities.length === 0 ? (
                <EmptyState
                  icon={<FolderSearch className="h-6 w-6" />}
                  title="No priority cases"
                  message="Your queue is currently clear."
                />
              ) : (
                <ul className="divide-y divide-border">
                  {data.topPriorities.map((c) => (
                    <li key={c.caseId} className="py-3 first:pt-0 last:pb-0">
                      <button
                        type="button"
                        onClick={() => navigate(`/officer/cases/${c.caseId}/overview`)}
                        className="flex w-full flex-col sm:flex-row sm:items-center justify-between gap-2 text-left hover:bg-bg-muted/40 rounded-control p-2 -mx-2"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-brand-primary">
                              {c.caseId}
                            </span>
                            <Badge tone="brand">Priority {c.priorityScore}</Badge>
                            {c.aiRiskLevel && <RiskBadge level={c.aiRiskLevel} />}
                          </div>
                          <p className="mt-1 truncate text-sm font-semibold text-text-primary">
                            {c.title}
                          </p>
                          <p className="text-xs text-text-muted">
                            {c.category} • {formatRelativeTime(c.updatedAt)}
                          </p>
                        </div>
                        <StatusBadge status={c.status} short />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card padding="md" className="lg:col-span-5 flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-brand-accent" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-text-primary">Recent AI Insights</h2>
              </div>
              {data.recentInsights.length === 0 ? (
                <p className="text-sm text-text-muted py-4">
                  Open a case and run AI analysis to generate cross-case leads and entity insights.
                </p>
              ) : (
                <ul className="space-y-3">
                  {data.recentInsights.map((ins) => (
                    <li
                      key={ins.id}
                      className="rounded-control border border-border bg-bg-muted/30 p-3 text-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          to={`/officer/cases/${ins.caseId}/ai`}
                          className="font-mono text-xs font-bold text-brand-primary hover:underline"
                        >
                          {ins.caseId}
                        </Link>
                        <Badge tone="info">{Math.round(ins.confidence * 100)}% conf</Badge>
                      </div>
                      <p className="mt-1 font-semibold text-text-primary">{ins.title}</p>
                      <p className="mt-0.5 text-xs text-text-secondary line-clamp-2">
                        {ins.explanation}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          {/* Trend Charts (Theme-aware) & Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card padding="md" className="lg:col-span-7 space-y-4">
              <h2 className="text-lg font-semibold text-text-primary">Cases by Category</h2>
              <div className="space-y-2.5" aria-label="Cases by category distribution">
                {Object.entries(data.categoryCounts)
                  .slice(0, 6)
                  .map(([cat, count]) => {
                    const max = Math.max(...Object.values(data.categoryCounts), 1);
                    const pct = Math.round((count / max) * 100);
                    return (
                      <div key={cat} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-text-secondary truncate pr-2">{cat}</span>
                          <span className="font-semibold text-text-primary tabular-nums">{count}</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-brand-primary"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </Card>

            <Card padding="md" className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-text-primary">Recent Activity</h2>
                <Link to="/officer/audit" className="text-xs font-semibold text-brand-primary hover:underline">
                  Audit log
                </Link>
              </div>
              {data.ownAudit.length === 0 ? (
                <p className="text-sm text-text-muted">No recent actions logged.</p>
              ) : (
                <ul className="space-y-2.5 text-xs">
                  {data.ownAudit.map((a) => (
                    <li key={a.id} className="flex items-start justify-between gap-2 border-b border-border/60 pb-2 last:border-0">
                      <div>
                        <p className="font-medium text-text-primary">{a.summary}</p>
                        <p className="text-text-muted">{a.action}</p>
                      </div>
                      <span className="text-text-muted shrink-0">
                        {formatRelativeTime(a.timestamp)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
};

export { FileText };

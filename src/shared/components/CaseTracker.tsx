import React from 'react';
import {
  AlertCircle,
  Ban,
  Check,
  Clock,
  FileCheck,
  MessageSquarePlus,
  Send,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { CASE_STATUS_META, TRACKER_STAGES } from '@/shared/constants/caseStatus';
import type { CaseStatus, TimelineEvent } from '@/shared/types/models';
import { formatDate, formatDateTime, formatRelativeTime } from '@/shared/utils/formatters';
import { cn } from '@/shared/utils/cn';
import { Alert, Badge } from './ui/Containers';

export interface CaseTrackerProps {
  status: CaseStatus;
  className?: string;
}

export const CaseTracker: React.FC<CaseTrackerProps> = ({ status, className }) => {
  const meta = CASE_STATUS_META[status];

  if (status === 'withdrawn' || status === 'rejected') {
    return (
      <Alert
        tone={status === 'withdrawn' ? 'warning' : 'danger'}
        title={meta.label}
        className={className}
      >
        <p>{meta.explanation}</p>
        <p className="mt-1 text-xs text-text-muted">{meta.expectedNextStep}</p>
      </Alert>
    );
  }

  const currentIdx = meta.trackerStageIndex;

  return (
    <div className={cn('w-full', className)} aria-label="Case progress tracker">
      {/* Desktop horizontal stepper */}
      <ol className="hidden md:flex items-start justify-between gap-2">
        {TRACKER_STAGES.map((stage, idx) => {
          const isCompleted = idx < currentIdx || (status === 'resolved' && idx === 5);
          const isCurrent = idx === currentIdx && status !== 'resolved';

          return (
            <li
              key={stage.status}
              aria-current={isCurrent ? 'step' : undefined}
              className="flex flex-1 flex-col items-center text-center relative"
            >
              {idx < TRACKER_STAGES.length - 1 && (
                <div
                  aria-hidden="true"
                  className={cn(
                    'absolute top-4 left-1/2 h-0.5 w-full',
                    idx < currentIdx ? 'bg-semantic-success' : 'bg-border'
                  )}
                />
              )}
              <div
                className={cn(
                  'relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-colors',
                  isCompleted && 'bg-semantic-success text-text-inverse',
                  isCurrent && 'bg-brand-primary text-text-inverse ring-4 ring-brand-primary-soft',
                  !isCompleted && !isCurrent && 'bg-bg-muted text-text-muted border border-border'
                )}
              >
                {isCompleted ? <Check className="h-4 w-4" aria-hidden="true" /> : idx + 1}
              </div>
              <span
                className={cn(
                  'mt-2 text-xs leading-tight px-1',
                  isCurrent
                    ? 'font-semibold text-text-primary'
                    : isCompleted
                    ? 'font-medium text-text-secondary'
                    : 'text-text-muted'
                )}
              >
                {stage.label}
              </span>
            </li>
          );
        })}
      </ol>

      {/* Mobile vertical stepper */}
      <ol className="flex flex-col gap-3 md:hidden">
        {TRACKER_STAGES.map((stage, idx) => {
          const isCompleted = idx < currentIdx || (status === 'resolved' && idx === 5);
          const isCurrent = idx === currentIdx && status !== 'resolved';

          return (
            <li
              key={stage.status}
              aria-current={isCurrent ? 'step' : undefined}
              className="flex items-center gap-3"
            >
              <div
                className={cn(
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                  isCompleted && 'bg-semantic-success text-text-inverse',
                  isCurrent && 'bg-brand-primary text-text-inverse ring-4 ring-brand-primary-soft',
                  !isCompleted && !isCurrent && 'bg-bg-muted text-text-muted border border-border'
                )}
              >
                {isCompleted ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : idx + 1}
              </div>
              <span
                className={cn(
                  'text-sm',
                  isCurrent
                    ? 'font-semibold text-text-primary'
                    : isCompleted
                    ? 'font-medium text-text-secondary'
                    : 'text-text-muted'
                )}
              >
                {stage.label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

function getEventIcon(type: TimelineEvent['type']) {
  switch (type) {
    case 'status_change':
      return ShieldAlert;
    case 'evidence_added':
      return FileCheck;
    case 'info_requested':
      return AlertCircle;
    case 'citizen_response':
      return MessageSquarePlus;
    default:
      return Send;
  }
}

export interface TimelineProps {
  events: TimelineEvent[];
  reverseChronological?: boolean;
}

export const Timeline: React.FC<TimelineProps> = ({
  events,
  reverseChronological = true,
}) => {
  const sorted = [...events].sort((a, b) => {
    const diff = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
    return reverseChronological ? -diff : diff;
  });

  // Group by date label
  const groups: { dateLabel: string; items: TimelineEvent[] }[] = [];
  for (const ev of sorted) {
    const label = formatDate(ev.timestamp);
    const existing = groups.find((g) => g.dateLabel === label);
    if (existing) {
      existing.items.push(ev);
    } else {
      groups.push({ dateLabel: label, items: [ev] });
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => (
        <div key={group.dateLabel}>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
            {group.dateLabel}
          </p>
          <ol className="relative border-l-2 border-border pl-5 space-y-5 ml-2.5">
            {group.items.map((ev) => {
              const Icon = getEventIcon(ev.type);
              const needsAction = ev.requiresAction && !ev.actionResolved;

              return (
                <li key={ev.id} className="relative">
                  <span
                    className={cn(
                      'absolute -left-[31px] flex h-6 w-6 items-center justify-center rounded-full border',
                      needsAction
                        ? 'border-semantic-warning bg-semantic-warning-bg text-semantic-warning'
                        : 'border-border bg-bg-surface text-brand-primary'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>

                  <div
                    className={cn(
                      'rounded-card border p-3.5',
                      needsAction
                        ? 'border-semantic-warning-border bg-semantic-warning-bg/50'
                        : 'border-border bg-bg-surface'
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-semibold text-text-primary">{ev.title}</h4>
                        {needsAction && <Badge tone="warning">Action needed</Badge>}
                      </div>
                      <span
                        title={formatDateTime(ev.timestamp)}
                        className="inline-flex items-center gap-1 text-xs text-text-muted"
                      >
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {formatRelativeTime(ev.timestamp)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-text-secondary leading-relaxed">
                      {ev.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </div>
  );
};

export interface TableColumn<T> {
  key: string;
  header: string;
  render: (item: T) => React.ReactNode;
  className?: string;
}

export interface ResponsiveTableProps<T> {
  data: T[];
  columns: TableColumn<T>[];
  keyExtractor: (item: T) => string;
  onRowClick?: (item: T) => void;
  renderMobileCard: (item: T) => React.ReactNode;
}

export function ResponsiveTable<T>({
  data,
  columns,
  keyExtractor,
  onRowClick,
  renderMobileCard,
}: ResponsiveTableProps<T>) {
  return (
    <>
      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto rounded-card border border-border bg-bg-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-border bg-bg-muted/60 text-xs font-semibold uppercase tracking-wider text-text-muted">
            <tr>
              {columns.map((col) => (
                <th key={col.key} className={cn('px-4 py-3', col.className)}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.map((item) => (
              <tr
                key={keyExtractor(item)}
                onClick={onRowClick ? () => onRowClick(item) : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onRowClick(item);
                        }
                      }
                    : undefined
                }
                className={cn(
                  'transition-colors',
                  onRowClick && 'cursor-pointer hover:bg-bg-muted/50 focus-visible:bg-bg-muted/50'
                )}
              >
                {columns.map((col) => (
                  <td key={col.key} className={cn('px-4 py-3.5 text-text-primary', col.className)}>
                    {col.render(item)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked Cards */}
      <div className="flex flex-col gap-3 md:hidden">
        {data.map((item) => (
          <div
            key={keyExtractor(item)}
            onClick={onRowClick ? () => onRowClick(item) : undefined}
            role={onRowClick ? 'button' : undefined}
            tabIndex={onRowClick ? 0 : undefined}
            onKeyDown={
              onRowClick
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onRowClick(item);
                    }
                  }
                : undefined
            }
            className={cn(
              'rounded-card border border-border bg-bg-surface p-4 shadow-sm',
              onRowClick && 'cursor-pointer active:bg-bg-muted/50'
            )}
          >
            {renderMobileCard(item)}
          </div>
        ))}
      </div>
    </>
  );
}

// Re-export unused icons to avoid lint noise if needed
export { Ban, XCircle };


import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { FilterChips } from '@/shared/components/DataFlow';
import { PageHeader } from '@/shared/components/PageHeader';
import { Badge, Button, Card, EmptyState, IconButton } from '@/shared/components/ui';
import { formatRelativeTime } from '@/shared/utils/formatters';
import { cn } from '@/shared/utils/cn';
import { useNotificationStore } from '@/store/notificationStore';

export const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const { items, loaded, fetchNotifications, markRead, markAllRead, removeNotification } =
    useNotificationStore();
  const [filter, setFilter] = useState<'all' | 'unread' | 'case_update'>('all');

  useEffect(() => {
    if (!loaded) {
      void fetchNotifications();
    }
  }, [loaded, fetchNotifications]);

  const filtered = items.filter((n) => {
    if (filter === 'unread') return !n.read;
    if (filter === 'case_update') return n.type === 'case_update' || n.type === 'action_required';
    return true;
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Notifications"
        subtitle="Stay updated on your reported cases and cyber safety alerts."
        backTo="/home"
        actions={
          items.some((n) => !n.read) ? (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<CheckCheck className="h-4 w-4" />}
              onClick={() => void markAllRead()}
            >
              Mark all read
            </Button>
          ) : undefined
        }
      />

      <FilterChips
        ariaLabel="Filter notifications"
        value={filter}
        onChange={(v) => setFilter(v as 'all' | 'unread' | 'case_update')}
        options={[
          { value: 'all', label: 'All', count: items.length },
          { value: 'unread', label: 'Unread', count: items.filter((n) => !n.read).length },
          { value: 'case_update', label: 'Case updates' },
        ]}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No notifications"
          message="You're all caught up."
        />
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((n) => (
            <Card
              key={n.id}
              padding="md"
              className={cn(
                'flex flex-col sm:flex-row sm:items-center justify-between gap-3',
                !n.read && 'border-brand-primary/50 bg-brand-primary-soft/20'
              )}
            >
              <div
                onClick={() => {
                  void markRead(n.id);
                  if (n.relatedCaseId) navigate(`/cases/${n.relatedCaseId}`);
                }}
                className={cn('flex-1', n.relatedCaseId && 'cursor-pointer')}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    tone={
                      n.type === 'action_required'
                        ? 'warning'
                        : n.type === 'case_update'
                        ? 'info'
                        : 'neutral'
                    }
                  >
                    {n.type.replace('_', ' ')}
                  </Badge>
                  {!n.read && <Badge tone="brand">New</Badge>}
                  <span className="text-xs text-text-muted">{formatRelativeTime(n.createdAt)}</span>
                </div>
                <h2 className="mt-1.5 text-sm font-semibold text-text-primary">{n.title}</h2>
                <p className="mt-0.5 text-sm text-text-secondary">{n.message}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!n.read && (
                  <Button variant="ghost" size="sm" onClick={() => void markRead(n.id)}>
                    Mark read
                  </Button>
                )}
                {n.relatedCaseId && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      void markRead(n.id);
                      navigate(`/cases/${n.relatedCaseId}`);
                    }}
                  >
                    View case
                  </Button>
                )}
                <IconButton
                  label="Delete notification"
                  size="sm"
                  onClick={() => void removeNotification(n.id)}
                >
                  <Trash2 className="h-4 w-4 text-text-muted" />
                </IconButton>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};


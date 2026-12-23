import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { officerCaseService } from '@/services/officer/officerCaseService';
import { PageHeader } from '@/shared/components/PageHeader';
import { Badge, Button, Card, EmptyState } from '@/shared/components/ui';
import { formatRelativeTime } from '@/shared/utils/formatters';

export const OfficerNotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState(() => officerCaseService.listOfficerNotifications());

  const refresh = () => setItems(officerCaseService.listOfficerNotifications());

  return (
    <div className="space-y-6">
      <PageHeader
        title="Investigator Notifications"
        subtitle="Assignments, citizen responses, AI completions, and integrity alerts."
        backTo="/officer/dashboard"
        actions={
          items.some((n) => !n.read) ? (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<CheckCheck className="h-4 w-4" />}
              onClick={() => {
                officerCaseService.markAllOfficerNotificationsRead();
                refresh();
              }}
            >
              Mark all read
            </Button>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No alerts"
          message="You're all caught up."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Card
              key={n.id}
              padding="md"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <Badge tone={n.type === 'integrity_alert' ? 'danger' : 'brand'}>
                    {n.type.replace('_', ' ')}
                  </Badge>
                  {!n.read && <Badge tone="info">New</Badge>}
                  <span className="text-xs text-text-muted">{formatRelativeTime(n.createdAt)}</span>
                </div>
                <p className="mt-1 text-sm font-semibold text-text-primary">{n.title}</p>
                <p className="text-sm text-text-secondary">{n.message}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                {n.relatedCaseId && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      officerCaseService.markOfficerNotificationRead(n.id);
                      navigate(
                        n.type === 'integrity_alert'
                          ? `/officer/cases/${n.relatedCaseId}/evidence`
                          : `/officer/cases/${n.relatedCaseId}/overview`
                      );
                    }}
                  >
                    Open case
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

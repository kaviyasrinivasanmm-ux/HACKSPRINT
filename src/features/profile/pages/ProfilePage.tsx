import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Edit3,
  FolderSearch,
  LogOut,
  SearchCheck,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { caseService } from '@/services';
import { Avatar } from '@/shared/components/DataFlow';
import { PageHeader } from '@/shared/components/PageHeader';
import { Badge, Button, Card } from '@/shared/components/ui';
import { formatDate, maskPhone } from '@/shared/utils/formatters';
import { useAuthStore } from '@/store/authStore';
import { useCheckHistoryStore } from '@/store/checkHistoryStore';
import { useNotificationStore } from '@/store/notificationStore';
import { useReportDraftStore } from '@/store/reportDraftStore';

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const checkCount = useCheckHistoryStore((s) => s.savedHistory.length);
  const resetCheckSession = useCheckHistoryStore((s) => s.resetSession);
  const clearDraft = useReportDraftStore((s) => s.clearDraft);
  const resetNotifications = useNotificationStore((s) => s.reset);
  const [caseStats, setCaseStats] = useState({ cases: 0, evidence: 0 });

  useEffect(() => {
    caseService.list({ pageSize: 50 }).then((res) => {
      const evCount = res.items.reduce((acc, c) => acc + c.evidence.length, 0);
      setCaseStats({ cases: res.total, evidence: evCount });
    });
  }, []);

  if (!user) return null;

  const handleLogout = async () => {
    clearDraft(null);
    resetCheckSession();
    resetNotifications();
    await logout('You have been logged out.');
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="My Profile"
        subtitle="Manage your personal information, security, and portal preferences."
        backTo="/home"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Edit3 className="h-4 w-4" />}
              onClick={() => navigate('/profile/edit')}
            >
              Edit profile
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Settings className="h-4 w-4" />}
              onClick={() => navigate('/profile/settings')}
            >
              Settings
            </Button>
          </div>
        }
      />

      {/* Profile Summary Card */}
      <Card padding="lg" elevated className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <Avatar name={user.fullName} src={user.avatarUrl} size="lg" />
          <div>
            <h2 className="text-xl font-bold text-text-primary">{user.fullName}</h2>
            <p className="text-sm text-text-muted">@{user.username}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {user.emailVerified && (
                <Badge tone="success" icon={<CheckCircle2 className="h-3 w-3" />}>
                  Email verified
                </Badge>
              )}
              {user.mobileVerified && (
                <Badge tone="success" icon={<ShieldCheck className="h-3 w-3" />}>
                  Mobile verified
                </Badge>
              )}
            </div>
          </div>
        </div>
        <div className="text-xs text-text-muted sm:text-right">
          Member since <strong className="text-text-primary">{formatDate(user.memberSince)}</strong>
        </div>
      </Card>

      {/* Activity Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link to="/cases" className="block">
          <Card padding="md" className="hover:border-brand-primary transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-text-muted">Submitted Cases</span>
              <FolderSearch className="h-5 w-5 text-brand-primary" />
            </div>
            <p className="mt-2 text-2xl font-bold text-text-primary">{caseStats.cases}</p>
          </Card>
        </Link>
        <Link to="/check" className="block">
          <Card padding="md" className="hover:border-brand-primary transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-text-muted">Saved Content Checks</span>
              <SearchCheck className="h-5 w-5 text-brand-accent" />
            </div>
            <p className="mt-2 text-2xl font-bold text-text-primary">{checkCount}</p>
          </Card>
        </Link>
        <Link to="/cases" className="block">
          <Card padding="md" className="hover:border-brand-primary transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-text-muted">Evidence Files</span>
              <ShieldCheck className="h-5 w-5 text-semantic-success" />
            </div>
            <p className="mt-2 text-2xl font-bold text-text-primary">{caseStats.evidence}</p>
          </Card>
        </Link>
      </div>

      {/* Details Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card padding="md" className="space-y-3">
          <h3 className="text-base font-semibold text-text-primary">Contact Details</h3>
          <div className="space-y-2 text-sm">
            <div>
              <span className="text-text-muted">Email:</span>{' '}
              <span className="font-medium text-text-primary">{user.email}</span>
            </div>
            <div>
              <span className="text-text-muted">Mobile:</span>{' '}
              <span className="font-medium text-text-primary">{maskPhone(user.mobile)}</span>
            </div>
          </div>
        </Card>

        <Card padding="md" className="space-y-3">
          <h3 className="text-base font-semibold text-text-primary">Address & Emergency Contact</h3>
          <div className="space-y-2 text-sm">
            <div>
              <span className="text-text-muted">Location:</span>{' '}
              <span className="font-medium text-text-primary">
                {[user.city, user.state].filter(Boolean).join(', ') || 'Not specified'}
              </span>
            </div>
            <div>
              <span className="text-text-muted">Emergency contact:</span>{' '}
              <span className="font-medium text-text-primary">
                {user.emergencyContact?.name
                  ? `${user.emergencyContact.name} (${user.emergencyContact.relation})`
                  : 'Not added'}
              </span>
            </div>
          </div>
        </Card>
      </div>

      <div>
        <Button
          variant="outline"
          className="text-semantic-danger border-semantic-danger-border hover:bg-semantic-danger-bg"
          leftIcon={<LogOut className="h-4 w-4" />}
          onClick={handleLogout}
        >
          Log out
        </Button>
      </div>
    </div>
  );
};


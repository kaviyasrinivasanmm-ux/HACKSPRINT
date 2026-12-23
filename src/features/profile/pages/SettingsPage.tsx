import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, RotateCcw, Trash2 } from 'lucide-react';
import { resetAllDemoData, userService } from '@/services';
import { PageHeader } from '@/shared/components/PageHeader';
import {
  Alert,
  Button,
  Card,
  Input,
  Modal,
  PasswordInput,
  SegmentedControl,
  Toggle,
} from '@/shared/components/ui';
import { APP_CONFIG } from '@/shared/constants/config';
import { useAuthStore } from '@/store/authStore';
import { useCheckHistoryStore } from '@/store/checkHistoryStore';
import { useNotificationStore } from '@/store/notificationStore';
import { type TextSizeMode, type ThemeMode, useThemeStore } from '@/store/themeStore';
import { useUiStore } from '@/store/uiStore';

export const SettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout, updateUser } = useAuthStore();
  const { theme, setTheme, textSize, setTextSize, reducedMotion, setReducedMotion } =
    useThemeStore();
  const clearHistory = useCheckHistoryStore((s) => s.clearHistory);
  const fetchNotifications = useNotificationStore((s) => s.fetchNotifications);
  const addToast = useUiStore((s) => s.addToast);

  // Notification toggles (Email & SMS are mock-only)
  const [inAppNotifs, setInAppNotifs] = useState(true);
  const [emailNotifs, setEmailNotifs] = useState(true);
  const [smsNotifs, setSmsNotifs] = useState(false);

  // Password change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwStatus, setPwStatus] = useState<string | null>(null);

  // Delete account modal
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (!user) return null;

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwStatus(null);
    try {
      await userService.changePassword(user.id, currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      addToast({ tone: 'success', message: 'Password updated.' });
    } catch (err) {
      setPwStatus(err instanceof Error ? err.message : 'Unable to change password.');
    }
  };

  const handleDownloadData = () => {
    // MOCK ONLY: exports local user profile & check history as JSON
    const payload = {
      exportedAt: new Date().toISOString(),
      user,
      checkHistory: useCheckHistoryStore.getState().savedHistory,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hacksprint-citizen-data-${user.username}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addToast({ tone: 'success', message: 'Your data export has started.' });
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'DELETE') {
      setDeleteError('Please type DELETE in all caps to confirm.');
      return;
    }
    try {
      await userService.deleteAccount(user.id, deletePassword);
      setDeleteOpen(false);
      await logout('Your account has been deleted.');
      navigate('/login', { replace: true });
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete account.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Settings"
        subtitle="Customize appearance, notifications, security, and privacy."
        backTo="/profile"
      />

      {/* Appearance */}
      <Card padding="lg" className="space-y-4">
        <h2 className="text-lg font-semibold text-text-primary">Appearance</h2>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-text-secondary">Color Theme</span>
          <SegmentedControl<ThemeMode>
            ariaLabel="Color theme"
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
          />
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-text-secondary">Text Size</span>
          <SegmentedControl<TextSizeMode>
            ariaLabel="Text size"
            value={textSize}
            onChange={setTextSize}
            options={[
              { value: 'normal', label: 'Normal' },
              { value: 'large', label: 'Large' },
            ]}
          />
        </div>

        <Toggle
          label="Reduce motion"
          description="Minimize animations and transitions across the portal."
          checked={reducedMotion}
          onChange={setReducedMotion}
        />
      </Card>

      {/* Notifications */}
      <Card padding="lg" className="space-y-2">
        <h2 className="text-lg font-semibold text-text-primary mb-2">Notifications</h2>
        <Toggle
          label="In-app notifications"
          description="Show case updates and safety alerts inside the portal."
          checked={inAppNotifs}
          onChange={setInAppNotifs}
        />
        {/* MOCK ONLY: email and SMS toggles do not send real messages */}
        <Toggle
          label="Email updates (Mock)"
          description="Simulated preference for email notifications."
          checked={emailNotifs}
          onChange={setEmailNotifs}
        />
        <Toggle
          label="SMS alerts (Mock)"
          description="Simulated preference for SMS notifications."
          checked={smsNotifs}
          onChange={setSmsNotifs}
        />
      </Card>

      {/* Security */}
      <Card padding="lg" className="space-y-5">
        <h2 className="text-lg font-semibold text-text-primary">Security</h2>

        <Toggle
          label="Two-factor authentication (Mock)"
          description="Require an extra verification step when signing in."
          checked={Boolean(user.twoFactorEnabled)}
          onChange={(val) => {
            updateUser({ ...user, twoFactorEnabled: val });
            addToast({
              tone: 'info',
              message: `Two-factor authentication ${val ? 'enabled' : 'disabled'} (mock).`,
            });
          }}
        />

        <form onSubmit={handlePasswordChange} className="space-y-3 border-t border-border pt-4 max-w-md">
          <h3 className="text-sm font-semibold text-text-primary">Change password</h3>
          {pwStatus && <Alert tone="danger">{pwStatus}</Alert>}
          <PasswordInput
            label="Current password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
          <PasswordInput
            label="New password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <Button type="submit" variant="outline" size="sm">
            Update password
          </Button>
        </form>
      </Card>

      {/* Privacy & Demo Controls */}
      <Card padding="lg" className="space-y-4">
        <h2 className="text-lg font-semibold text-text-primary">Privacy & Data</h2>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={handleDownloadData}
          >
            Download my data (JSON)
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              clearHistory();
              addToast({ tone: 'success', message: 'Check history cleared.' });
            }}
          >
            Clear check history
          </Button>
          {APP_CONFIG.enableDevTools && (
            <Button
              variant="secondary"
              leftIcon={<RotateCcw className="h-4 w-4" />}
              onClick={() => {
                resetAllDemoData();
                void fetchNotifications();
                addToast({ tone: 'success', message: 'Demo data reset to defaults.' });
              }}
            >
              Reset demo data
            </Button>
          )}
        </div>

        <div className="border-t border-border pt-4">
          <Button
            variant="ghost"
            className="text-semantic-danger hover:bg-semantic-danger-bg"
            leftIcon={<Trash2 className="h-4 w-4" />}
            onClick={() => setDeleteOpen(true)}
          >
            Delete account (Mock)
          </Button>
        </div>
      </Card>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete Account"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDeleteAccount}>
              Permanently delete
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Alert tone="danger">
            Warning: Deleting your account will remove your profile access. Any active cases remain logged with authorities.
          </Alert>
          {deleteError && <Alert tone="danger">{deleteError}</Alert>}
          <Input
            label="Type DELETE to confirm"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
          />
          <PasswordInput
            label="Confirm your password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
};


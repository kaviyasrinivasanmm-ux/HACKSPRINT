import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  FilePlus2,
  FolderSearch,
  LogOut,
  SearchCheck,
  User as UserIcon,
  WifiOff,
  ChevronRight,
} from 'lucide-react';
import { matchRouteMeta } from '@/core/routes';
import {
  Alert,
  Avatar,
  BrandLogo,
  Button,
  ConfirmDialog,
  Dropdown,
  Modal,
  ThemeToggle,
} from '@/shared/components/ui';
import { UnsavedChangesModal } from '@/shared/components/UnsavedChangesModal';
import { APP_CONFIG } from '@/shared/constants/config';
import { formatRelativeTime } from '@/shared/utils/formatters';
import { cn } from '@/shared/utils/cn';
import { useAuthStore } from '@/store/authStore';
import { useCheckHistoryStore } from '@/store/checkHistoryStore';
import { useNotificationStore } from '@/store/notificationStore';
import { useReportDraftStore } from '@/store/reportDraftStore';
import { useUiStore } from '@/store/uiStore';

const PRIMARY_TABS = [
  { to: '/report', label: 'Report', Icon: FilePlus2 },
  { to: '/check', label: 'Check Content', Icon: SearchCheck },
  { to: '/cases', label: 'Case Details', Icon: FolderSearch },
  { to: '/profile', label: 'Profile', Icon: UserIcon },
] as const;

export const CitizenLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { items: notifications, loaded, fetchNotifications, markRead } = useNotificationStore();
  const { isDirty, saveDraftNow, clearDraft } = useReportDraftStore();
  const resetCheckSession = useCheckHistoryStore((s) => s.resetSession);
  const resetNotifications = useNotificationStore((s) => s.reset);
  const {
    isOffline,
    setOffline,
    sessionExpiredOpen,
    closeSessionExpired,
    inactivityWarningOpen,
    setInactivityWarningOpen,
  } = useUiStore();

  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [pendingNavTo, setPendingNavTo] = useState<string | null>(null);

  const routeMeta = matchRouteMeta(location.pathname);
  const unreadCount = notifications.filter((n) => !n.read).length;
  const latestFive = notifications.slice(0, 5);

  useEffect(() => {
    if (!loaded) {
      void fetchNotifications();
    }
  }, [loaded, fetchNotifications]);

  // Document title & focus management on route change
  useEffect(() => {
    const title = routeMeta?.title
      ? `${routeMeta.title} — ${APP_CONFIG.appName}`
      : APP_CONFIG.appName;
    document.title = title;
    window.scrollTo(0, 0);
  }, [location.pathname, routeMeta?.title]);

  // Online/offline listener
  useEffect(() => {
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [setOffline]);

  const performLogout = async () => {
    clearDraft(null);
    resetCheckSession();
    resetNotifications();
    await logout('You have been logged out.');
    navigate('/login', { replace: true });
  };

  const handleLogoutRequest = () => {
    if (isDirty) {
      setLogoutConfirmOpen(true);
    } else {
      void performLogout();
    }
  };

  const handleTabClick = (e: React.MouseEvent, to: string) => {
    if (
      isDirty &&
      location.pathname.startsWith('/report/new') &&
      !to.startsWith('/report')
    ) {
      e.preventDefault();
      setPendingNavTo(to);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-bg-primary text-text-primary">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Offline Banner */}
      {isOffline && (
        <div className="no-print bg-semantic-warning-bg border-b border-semantic-warning-border px-4 py-2 text-center text-xs font-medium text-text-primary flex items-center justify-center gap-2">
          <WifiOff className="h-4 w-4 text-semantic-warning" aria-hidden="true" />
          <span>You appear to be offline. Some updates may pause until your connection returns.</span>
        </div>
      )}

      {/* Top Header */}
      <header className="no-print sticky top-0 z-sticky border-b border-border bg-bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4 min-w-0">
            <Link to="/home" className="shrink-0 rounded-control">
              <BrandLogo size="sm" />
            </Link>

            {routeMeta && (
              <nav aria-label="Breadcrumb" className="hidden lg:flex items-center gap-1.5 text-xs text-text-muted">
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="font-medium text-text-secondary truncate">
                  {routeMeta.breadcrumb}
                </span>
              </nav>
            )}
          </div>

          {/* Desktop & Tablet Primary 4-Tab Nav */}
          <nav aria-label="Primary navigation" className="hidden sm:flex items-center gap-1">
            {PRIMARY_TABS.map(({ to, label, Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={(e) => handleTabClick(e, to)}
                className={({ isActive }) =>
                  cn(
                    'inline-flex min-h-[44px] items-center gap-2 rounded-control px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-brand-primary-soft text-brand-primary font-semibold'
                      : 'text-text-secondary hover:bg-bg-muted hover:text-text-primary'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span aria-current={isActive ? 'page' : undefined} className="hidden md:inline">
                      {label}
                    </span>
                    <span className="md:hidden text-xs">{label.split(' ')[0]}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Right Utilities */}
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />

            {/* Notification Bell Dropdown */}
            <Dropdown
              trigger={
                <button
                  type="button"
                  aria-label={`Notifications (${unreadCount} unread)`}
                  className="relative flex h-11 w-11 items-center justify-center rounded-control border border-border bg-bg-surface text-text-secondary hover:bg-bg-muted hover:text-text-primary"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-semantic-danger px-1 text-[11px] font-bold text-white">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>
              }
            >
              <div className="w-72 sm:w-80 p-2">
                <div className="flex items-center justify-between px-2 pb-2 border-b border-border">
                  <span className="text-sm font-semibold text-text-primary">Notifications</span>
                  <Link
                    to="/notifications"
                    className="text-xs font-semibold text-brand-primary hover:underline"
                  >
                    View all
                  </Link>
                </div>
                {latestFive.length === 0 ? (
                  <p className="py-6 text-center text-xs text-text-muted">No notifications yet.</p>
                ) : (
                  <ul className="divide-y divide-border max-h-72 overflow-y-auto">
                    {latestFive.map((n) => (
                      <li key={n.id}>
                        <button
                          type="button"
                          onClick={() => {
                            void markRead(n.id);
                            if (n.relatedCaseId) {
                              navigate(`/cases/${n.relatedCaseId}`);
                            } else {
                              navigate('/notifications');
                            }
                          }}
                          className={cn(
                            'flex w-full flex-col gap-0.5 rounded-control px-2.5 py-2.5 text-left hover:bg-bg-muted',
                            !n.read && 'bg-brand-primary-soft/30'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-text-primary line-clamp-1">
                              {n.title}
                            </span>
                            {!n.read && (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-brand-primary" />
                            )}
                          </div>
                          <span className="text-xs text-text-muted line-clamp-2">{n.message}</span>
                          <span className="text-[11px] text-text-muted">
                            {formatRelativeTime(n.createdAt)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Dropdown>

            {/* User Menu */}
            <Dropdown
              trigger={
                <button
                  type="button"
                  aria-label="Open user menu"
                  className="flex min-h-[44px] items-center gap-2 rounded-control border border-border bg-bg-surface px-2 py-1 hover:bg-bg-muted"
                >
                  <Avatar name={user?.fullName || 'Citizen'} src={user?.avatarUrl} size="sm" />
                  <span className="hidden lg:inline max-w-[120px] truncate text-sm font-medium text-text-primary">
                    {user?.fullName?.split(' ')[0] || 'Account'}
                  </span>
                </button>
              }
            >
              <div className="p-1.5">
                <div className="px-3 py-2 border-b border-border mb-1">
                  <p className="text-sm font-semibold text-text-primary truncate">{user?.fullName}</p>
                  <p className="text-xs text-text-muted truncate">{user?.email}</p>
                </div>
                <Link
                  to="/profile"
                  className="flex min-h-[40px] items-center gap-2 rounded-control px-3 py-2 text-sm text-text-primary hover:bg-bg-muted"
                >
                  <UserIcon className="h-4 w-4 text-text-muted" />
                  <span>My Profile</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogoutRequest}
                  className="flex min-h-[40px] w-full items-center gap-2 rounded-control px-3 py-2 text-left text-sm text-semantic-danger hover:bg-semantic-danger-bg"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Log out</span>
                </button>
              </div>
            </Dropdown>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="main-content"
        className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 pb-24 sm:px-6 sm:pb-10"
      >
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="no-print border-t border-border bg-bg-surface pb-20 sm:pb-6">
        <div className="mx-auto flex max-w-[1200px] flex-col sm:flex-row items-center justify-between gap-4 px-4 py-6 sm:px-6 text-xs text-text-muted">
          <p>
            © {new Date().getFullYear()} HACKSPRINT Citizen Cyber Safety Portal. Emergency Helpline:{' '}
            <strong className="text-text-primary">{APP_CONFIG.emergencyHelpline}</strong>
          </p>
          <nav aria-label="Footer links" className="flex flex-wrap items-center gap-4">
            <Link to="/help" className="hover:text-text-primary hover:underline py-1">
              Help & Safety
            </Link>
            <Link to="/privacy" className="hover:text-text-primary hover:underline py-1">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-text-primary hover:underline py-1">
              Terms
            </Link>
            <Link to="/contact" className="hover:text-text-primary hover:underline py-1">
              Contact
            </Link>
          </nav>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="no-print fixed bottom-0 inset-x-0 z-sticky flex sm:hidden border-t border-border bg-bg-surface/95 backdrop-blur"
      >
        {PRIMARY_TABS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={(e) => handleTabClick(e, to)}
            className={({ isActive }) =>
              cn(
                'flex flex-1 flex-col items-center justify-center gap-1 py-2 min-h-[56px] text-[11px] font-medium transition-colors',
                isActive ? 'text-brand-primary font-semibold' : 'text-text-muted'
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span aria-current={isActive ? 'page' : undefined}>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Unsaved Draft Navigation Guard */}
      <UnsavedChangesModal
        open={Boolean(pendingNavTo)}
        onSaveDraft={() => {
          saveDraftNow();
          const target = pendingNavTo;
          setPendingNavTo(null);
          if (target) navigate(target);
        }}
        onDiscard={() => {
          clearDraft(user);
          const target = pendingNavTo;
          setPendingNavTo(null);
          if (target) navigate(target);
        }}
        onKeepEditing={() => setPendingNavTo(null)}
      />

      {/* Logout Confirmation when Draft is Dirty */}
      <ConfirmDialog
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={() => {
          setLogoutConfirmOpen(false);
          void performLogout();
        }}
        title="Unsaved report draft"
        message="You have unsaved changes in your report. Logging out will clear your local session draft unless you save it first."
        confirmLabel="Log out anyway"
        variant="danger"
        extraAction={
          <Button
            variant="secondary"
            onClick={() => {
              saveDraftNow();
              setLogoutConfirmOpen(false);
            }}
          >
            Save draft & stay
          </Button>
        }
      />

      {/* Session Expired Modal */}
      <Modal
        open={sessionExpiredOpen}
        onClose={closeSessionExpired}
        title="Session expired"
        size="sm"
        footer={
          <Button
            variant="primary"
            onClick={() => {
              closeSessionExpired();
              void performLogout();
            }}
          >
            Sign in again
          </Button>
        }
      >
        <Alert tone="warning">
          For your security, your session has expired. Please sign in again to continue where you left off.
        </Alert>
      </Modal>

      {/* Inactivity Warning Modal */}
      <Modal
        open={inactivityWarningOpen}
        onClose={() => setInactivityWarningOpen(false)}
        title="Are you still there?"
        size="sm"
        footer={
          <Button variant="primary" onClick={() => setInactivityWarningOpen(false)}>
            Stay signed in
          </Button>
        }
      >
        <p className="text-sm text-text-secondary">
          You have been inactive for a while. Click "Stay signed in" to keep your session active.
        </p>
      </Modal>
    </div>
  );
};


import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Briefcase,
  ChevronRight,
  FileText,
  History,
  Inbox,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Search,
  SearchCheck,
  Settings,
} from 'lucide-react';
import { matchRouteMeta } from '@/core/routes';
import { appendAudit, officerCaseService } from '@/services/officer/officerCaseService';
import {
  Avatar,
  Badge,
  BrandLogo,
  Button,
  Drawer,
  Dropdown,
  Modal,
  PasswordInput,
  ThemeToggle,
} from '@/shared/components/ui';
import { APP_CONFIG } from '@/shared/constants/config';
import type { ExtendedCase } from '@/shared/types/officer';
import { formatRelativeTime } from '@/shared/utils/formatters';
import { cn } from '@/shared/utils/cn';
import { useAuthStore } from '@/store/authStore';
import { useOfficerSettingsStore } from '@/store/officerSettingsStore';

const OFFICER_NAV = [
  { to: '/officer/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/officer/queue', label: 'Case Queue', Icon: Inbox },
  { to: '/officer/my-cases', label: 'My Cases', Icon: Briefcase },
  { to: '/officer/content-checks', label: 'Content Checks', Icon: SearchCheck },
  { to: '/officer/reports', label: 'Reports', Icon: FileText },
  { to: '/officer/audit', label: 'Audit Log', Icon: History },
  { to: '/officer/settings', label: 'Settings', Icon: Settings },
] as const;

export const OfficerLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const inactivityMinutes = useOfficerSettingsStore((s) => s.inactivityLockMinutes);

  const [globalSearch, setGlobalSearch] = useState('');
  const [searchResults, setSearchResults] = useState<ExtendedCase[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [moreDrawerOpen, setMoreDrawerOpen] = useState(false);
  const [integrityAlerts, setIntegrityAlerts] = useState<ExtendedCase[]>([]);
  const [notifications, setNotifications] = useState(() =>
    officerCaseService.listOfficerNotifications()
  );

  // Inactivity lock
  const [locked, setLocked] = useState(false);
  const [unlockPw, setUnlockPw] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const routeMeta = matchRouteMeta(location.pathname);

  useEffect(() => {
    document.title = routeMeta?.title
      ? `${routeMeta.title} — ${APP_CONFIG.appName} Investigator`
      : `${APP_CONFIG.appName} Investigator`;
    window.scrollTo(0, 0);
  }, [location.pathname, routeMeta?.title]);

  useEffect(() => {
    if (!user) return;
    officerCaseService.getDashboardMetrics(user).then((m) => {
      setIntegrityAlerts(m.integrityIssues);
    });
    setNotifications(officerCaseService.listOfficerNotifications());
  }, [location.pathname, user]);

  // Debounced global search (300ms)
  useEffect(() => {
    if (!user || !globalSearch.trim()) {
      setSearchResults([]);
      return;
    }
    const t = window.setTimeout(async () => {
      const res = await officerCaseService.listQueue(user, {
        search: globalSearch.trim(),
        pageSize: 5,
      });
      setSearchResults(res.items);
      setSearchOpen(true);
    }, 300);
    return () => window.clearTimeout(t);
  }, [globalSearch, user]);

  // Inactivity lock timer
  useEffect(() => {
    if (locked) return;
    let timer = window.setTimeout(() => setLocked(true), inactivityMinutes * 60 * 1000);
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setLocked(true), inactivityMinutes * 60 * 1000);
    };
    window.addEventListener('mousemove', reset);
    window.addEventListener('keydown', reset);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('mousemove', reset);
      window.removeEventListener('keydown', reset);
    };
  }, [inactivityMinutes, locked]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleLogout = async () => {
    if (user) {
      appendAudit({
        action: 'LOGOUT',
        actor: user,
        summary: `Officer ${user.fullName} signed out`,
      });
    }
    await logout('You have been logged out.');
    navigate('/login', { replace: true });
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const ok = await officerCaseService.verifyOfficerPassword(user.id, unlockPw);
    if (!ok) {
      setUnlockError('Incorrect password. (Demo: Officer@1234)');
      return;
    }
    setUnlockPw('');
    setUnlockError(null);
    setLocked(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-bg-primary text-text-primary">
      <a href="#officer-main" className="skip-link">
        Skip to main content
      </a>

      {/* Global Integrity Alert Banner */}
      {integrityAlerts.length > 0 && (
        <div
          role="alert"
          aria-live="polite"
          className="no-print bg-semantic-danger-bg border-b border-semantic-danger-border px-4 py-2 text-xs font-medium text-text-primary flex flex-wrap items-center justify-center gap-2"
        >
          <AlertTriangle className="h-4 w-4 text-semantic-danger shrink-0" />
          <span>
            Integrity alert on{' '}
            {integrityAlerts.map((c, idx) => (
              <React.Fragment key={c.caseId}>
                {idx > 0 && ', '}
                <Link
                  to={`/officer/cases/${c.caseId}/evidence`}
                  className="font-mono font-bold text-semantic-danger underline"
                >
                  {c.caseId}
                </Link>
              </React.Fragment>
            ))}
            . Verify evidence hashes and custody chain.
          </span>
        </div>
      )}

      {/* Top Header */}
      <header className="no-print sticky top-0 z-sticky border-b border-border bg-bg-surface/95 backdrop-blur">
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/officer/dashboard" className="shrink-0">
              <BrandLogo size="sm" />
            </Link>
            <Badge tone="brand" className="hidden sm:inline-flex">
              Investigator Portal
            </Badge>
            {routeMeta && (
              <nav aria-label="Breadcrumb" className="hidden xl:flex items-center gap-1.5 text-xs text-text-muted">
                <ChevronRight className="h-3.5 w-3.5" />
                <span className="font-medium text-text-secondary">{routeMeta.breadcrumb}</span>
              </nav>
            )}
          </div>

          {/* Global Header Search */}
          <div className="relative hidden md:block w-72 lg:w-96">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
            <input
              type="search"
              aria-label="Search Case ID, phone, UPI, or domain"
              placeholder="Search Case ID, phone, UPI, domain..."
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              onFocus={() => searchResults.length > 0 && setSearchOpen(true)}
              onBlur={() => window.setTimeout(() => setSearchOpen(false), 180)}
              className="min-h-[40px] w-full rounded-control border border-border bg-bg-primary pl-9 pr-3 text-sm text-text-primary placeholder:text-text-muted focus:border-brand-primary focus:outline-none"
            />
            {searchOpen && searchResults.length > 0 && (
              <div className="absolute top-full mt-1.5 w-full rounded-card border border-border bg-bg-elevated p-1.5 shadow-lg z-dropdown">
                {searchResults.map((c) => (
                  <button
                    key={c.caseId}
                    type="button"
                    onMouseDown={() => {
                      setSearchOpen(false);
                      setGlobalSearch('');
                      navigate(`/officer/cases/${c.caseId}/overview`);
                    }}
                    className="flex w-full flex-col rounded-control px-3 py-2 text-left hover:bg-bg-muted"
                  >
                    <span className="font-mono text-xs font-bold text-brand-primary">
                      {c.caseId}
                    </span>
                    <span className="truncate text-xs text-text-primary">{c.title}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />

            {/* Officer Notifications Bell */}
            <Dropdown
              trigger={
                <button
                  type="button"
                  aria-label={`Notifications (${unreadCount} unread)`}
                  className="relative flex h-11 w-11 items-center justify-center rounded-control border border-border bg-bg-surface text-text-secondary hover:bg-bg-muted"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-semantic-danger px-1 text-[11px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>
              }
            >
              <div className="w-72 sm:w-80 p-2">
                <div className="flex items-center justify-between px-2 pb-2 border-b border-border">
                  <span className="text-sm font-semibold">Alerts & Updates</span>
                  <Link
                    to="/officer/notifications"
                    className="text-xs font-semibold text-brand-primary hover:underline"
                  >
                    View all
                  </Link>
                </div>
                <ul className="divide-y divide-border max-h-72 overflow-y-auto">
                  {notifications.slice(0, 5).map((n) => (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => {
                          officerCaseService.markOfficerNotificationRead(n.id);
                          setNotifications(officerCaseService.listOfficerNotifications());
                          if (n.relatedCaseId) {
                            navigate(`/officer/cases/${n.relatedCaseId}/overview`);
                          }
                        }}
                        className={cn(
                          'flex w-full flex-col gap-0.5 rounded-control px-2.5 py-2 text-left hover:bg-bg-muted',
                          !n.read && 'bg-brand-primary-soft/30'
                        )}
                      >
                        <span className="text-xs font-semibold text-text-primary">{n.title}</span>
                        <span className="text-xs text-text-muted line-clamp-2">{n.message}</span>
                        <span className="text-[11px] text-text-muted">
                          {formatRelativeTime(n.createdAt)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </Dropdown>

            {/* Officer User Menu */}
            <Dropdown
              trigger={
                <button
                  type="button"
                  aria-label="Officer account menu"
                  className="flex min-h-[44px] items-center gap-2 rounded-control border border-border bg-bg-surface px-2 py-1 hover:bg-bg-muted"
                >
                  <Avatar name={user?.fullName || 'Officer'} size="sm" />
                  <div className="hidden lg:flex flex-col items-start leading-tight">
                    <span className="text-xs font-semibold text-text-primary">
                      {user?.fullName}
                    </span>
                    <span className="text-[11px] text-text-muted">
                      {user?.badgeId} • {user?.rank}
                    </span>
                  </div>
                </button>
              }
            >
              <div className="p-1.5 w-56">
                <div className="px-3 py-2 border-b border-border mb-1">
                  <p className="text-xs font-semibold text-text-primary">{user?.fullName}</p>
                  <p className="text-[11px] text-text-muted">
                    {user?.rank} ({user?.badgeId})
                  </p>
                  <p className="text-[11px] text-text-muted truncate">{user?.station}</p>
                </div>
                <Link
                  to="/officer/settings"
                  className="flex min-h-[40px] items-center gap-2 rounded-control px-3 py-2 text-sm text-text-primary hover:bg-bg-muted"
                >
                  <Settings className="h-4 w-4 text-text-muted" />
                  <span>Settings</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setLocked(true)}
                  className="flex min-h-[40px] w-full items-center gap-2 rounded-control px-3 py-2 text-left text-sm text-text-primary hover:bg-bg-muted"
                >
                  <Lock className="h-4 w-4 text-text-muted" />
                  <span>Lock workspace</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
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

      <div className="flex flex-1">
        {/* Desktop/Tablet Left Sidebar */}
        <aside className="no-print hidden sm:flex w-16 lg:w-60 shrink-0 flex-col border-r border-border bg-bg-surface p-2 lg:p-3 gap-1">
          <nav aria-label="Officer primary navigation" className="flex flex-col gap-1">
            {OFFICER_NAV.map(({ to, label, Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-[44px] items-center gap-3 rounded-control px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-brand-primary-soft text-brand-primary font-semibold'
                      : 'text-text-secondary hover:bg-bg-muted hover:text-text-primary'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span
                      aria-current={isActive ? 'page' : undefined}
                      className="hidden lg:inline truncate"
                    >
                      {label}
                    </span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </aside>

        {/* Main Workspace Content */}
        <main
          id="officer-main"
          className={cn(
            'flex-1 min-w-0 px-4 py-6 pb-24 sm:px-6 sm:pb-10 mx-auto max-w-[1280px] w-full',
            locked && 'blur-md pointer-events-none select-none'
          )}
        >
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Nav (4 items + More) */}
      <nav
        aria-label="Mobile officer navigation"
        className="no-print fixed bottom-0 inset-x-0 z-sticky flex sm:hidden border-t border-border bg-bg-surface/95 backdrop-blur"
      >
        {OFFICER_NAV.slice(0, 4).map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex flex-1 flex-col items-center justify-center gap-1 py-2 min-h-[56px] text-[11px] font-medium',
                isActive ? 'text-brand-primary font-semibold' : 'text-text-muted'
              )
            }
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            <span className="truncate max-w-[72px]">{label.split(' ')[0]}</span>
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMoreDrawerOpen(true)}
          className="flex flex-1 flex-col items-center justify-center gap-1 py-2 min-h-[56px] text-[11px] font-medium text-text-muted"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile More Drawer */}
      <Drawer
        open={moreDrawerOpen}
        onClose={() => setMoreDrawerOpen(false)}
        title="Investigator Menu"
      >
        <div className="flex flex-col gap-2">
          {OFFICER_NAV.slice(4).map(({ to, label, Icon }) => (
            <Link
              key={to}
              to={to}
              onClick={() => setMoreDrawerOpen(false)}
              className="flex min-h-[44px] items-center gap-3 rounded-control px-3 py-2 text-sm font-medium text-text-primary hover:bg-bg-muted"
            >
              <Icon className="h-5 w-5 text-brand-primary" />
              <span>{label}</span>
            </Link>
          ))}
        </div>
      </Drawer>

      {/* Inactivity Lock Modal */}
      <Modal
        open={locked}
        onClose={() => {}}
        closeOnBackdrop={false}
        title="Workspace Locked"
        description="Your investigator session was locked due to inactivity or manual lock."
        size="sm"
      >
        <form onSubmit={handleUnlock} className="space-y-4">
          {unlockError && <p className="text-sm text-semantic-danger">{unlockError}</p>}
          <PasswordInput
            label="Enter password to unlock"
            required
            value={unlockPw}
            onChange={(e) => setUnlockPw(e.target.value)}
          />
          <div className="flex justify-between gap-2">
            <Button variant="ghost" onClick={handleLogout}>
              Log out
            </Button>
            <Button type="submit" variant="primary">
              Unlock workspace
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

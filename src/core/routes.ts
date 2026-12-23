import type { UserRole } from '@/shared/types/models';

export interface RouteMeta {
  path: string;
  title: string;
  breadcrumb: string;
  parent: string | null;
  auth: 'public' | 'publicOnly' | 'protected';
  roles?: UserRole[];
  isTabRoot?: boolean;
}

export const ROUTE_META: RouteMeta[] = [
  { path: '/login', title: 'Sign In', breadcrumb: 'Sign In', parent: null, auth: 'publicOnly' },
  { path: '/register', title: 'Create Account', breadcrumb: 'Register', parent: '/login', auth: 'publicOnly' },
  { path: '/forgot-password', title: 'Reset Password', breadcrumb: 'Forgot Password', parent: '/login', auth: 'publicOnly' },

  { path: '/home', title: 'Home', breadcrumb: 'Home', parent: null, auth: 'protected', roles: ['citizen'], isTabRoot: true },

  // Tab 1: Report
  { path: '/report', title: 'Report a Cybercrime', breadcrumb: 'Report', parent: '/home', auth: 'protected', roles: ['citizen'], isTabRoot: true },
  { path: '/report/new/:step', title: 'New Cybercrime Report', breadcrumb: 'New Report', parent: '/report', auth: 'protected', roles: ['citizen'] },
  { path: '/report/success/:caseId', title: 'Report Submitted', breadcrumb: 'Submitted', parent: '/cases', auth: 'protected', roles: ['citizen'] },

  // Tab 2: Check Content
  { path: '/check', title: 'Check Content', breadcrumb: 'Check Content', parent: '/home', auth: 'protected', roles: ['citizen'], isTabRoot: true },
  { path: '/check/result/:id', title: 'Analysis Result', breadcrumb: 'Result', parent: '/check', auth: 'protected', roles: ['citizen'] },

  // Tab 3: Case Details
  { path: '/cases', title: 'Case Details', breadcrumb: 'Cases', parent: '/home', auth: 'protected', roles: ['citizen'], isTabRoot: true },
  { path: '/cases/:caseId', title: 'Case Tracker & Details', breadcrumb: 'Case Details', parent: '/cases', auth: 'protected', roles: ['citizen'] },

  // Tab 4: Profile
  { path: '/profile', title: 'My Profile', breadcrumb: 'Profile', parent: '/home', auth: 'protected', roles: ['citizen'], isTabRoot: true },
  { path: '/profile/edit', title: 'Edit Profile', breadcrumb: 'Edit Profile', parent: '/profile', auth: 'protected', roles: ['citizen'] },
  { path: '/profile/settings', title: 'Settings', breadcrumb: 'Settings', parent: '/profile', auth: 'protected', roles: ['citizen'] },

  // Notifications
  { path: '/notifications', title: 'Notifications', breadcrumb: 'Notifications', parent: '/home', auth: 'protected', roles: ['citizen'] },

  // Officer Portal Routes
  { path: '/officer/dashboard', title: 'Investigator Dashboard', breadcrumb: 'Dashboard', parent: null, auth: 'protected', roles: ['officer'], isTabRoot: true },
  { path: '/officer/queue', title: 'Case Queue', breadcrumb: 'Case Queue', parent: '/officer/dashboard', auth: 'protected', roles: ['officer'], isTabRoot: true },
  { path: '/officer/my-cases', title: 'My Cases', breadcrumb: 'My Cases', parent: '/officer/dashboard', auth: 'protected', roles: ['officer'], isTabRoot: true },
  { path: '/officer/content-checks', title: 'Citizen Content Checks', breadcrumb: 'Content Checks', parent: '/officer/dashboard', auth: 'protected', roles: ['officer'], isTabRoot: true },
  { path: '/officer/cases/:caseId', title: 'Case Workspace', breadcrumb: 'Workspace', parent: '/officer/queue', auth: 'protected', roles: ['officer'] },
  { path: '/officer/cases/:caseId/evidence/:evidenceId', title: 'Evidence Detail', breadcrumb: 'Evidence', parent: '/officer/cases/:caseId/evidence', auth: 'protected', roles: ['officer'] },
  { path: '/officer/cases/:caseId/:tab', title: 'Case Workspace', breadcrumb: 'Workspace', parent: '/officer/cases/:caseId/overview', auth: 'protected', roles: ['officer'] },
  { path: '/officer/reports', title: 'Case Reports', breadcrumb: 'Reports', parent: '/officer/dashboard', auth: 'protected', roles: ['officer'], isTabRoot: true },
  { path: '/officer/reports/:reportId', title: 'Report Viewer', breadcrumb: 'Report Detail', parent: '/officer/reports', auth: 'protected', roles: ['officer'] },
  { path: '/officer/audit', title: 'Audit Log', breadcrumb: 'Audit Log', parent: '/officer/dashboard', auth: 'protected', roles: ['officer'], isTabRoot: true },
  { path: '/officer/notifications', title: 'Officer Notifications', breadcrumb: 'Notifications', parent: '/officer/dashboard', auth: 'protected', roles: ['officer'] },
  { path: '/officer/settings', title: 'Officer Settings', breadcrumb: 'Settings', parent: '/officer/dashboard', auth: 'protected', roles: ['officer'], isTabRoot: true },

  // Static public pages
  { path: '/privacy', title: 'Privacy Policy', breadcrumb: 'Privacy Policy', parent: '/home', auth: 'public' },
  { path: '/terms', title: 'Terms of Service', breadcrumb: 'Terms of Service', parent: '/home', auth: 'public' },
  { path: '/help', title: 'Help & Cyber Safety', breadcrumb: 'Help & Safety', parent: '/home', auth: 'public' },
  { path: '/contact', title: 'Contact & Emergency Help', breadcrumb: 'Contact', parent: '/home', auth: 'public' },
  { path: '/dev/components', title: 'UI Components Styleguide', breadcrumb: 'Components', parent: '/home', auth: 'public' },
];

export function matchRouteMeta(pathname: string): RouteMeta | undefined {
  const exact = ROUTE_META.find((r) => r.path === pathname);
  if (exact) return exact;

  for (const route of ROUTE_META) {
    if (!route.path.includes(':')) continue;
    const pattern = new RegExp('^' + route.path.replace(/:[^/]+/g, '[^/]+') + '$');
    if (pattern.test(pathname)) return route;
  }
  return undefined;
}

export function resolveLogicalParent(
  pathname: string,
  isAuthenticated: boolean,
  role?: UserRole
): string {
  const reportMatch = pathname.match(/^\/report\/new\/(\d+)/);
  if (reportMatch) {
    const step = Number(reportMatch[1]);
    if (step > 1) return `/report/new/${step - 1}`;
    return '/report';
  }

  // Officer evidence detail -> evidence tab
  const evMatch = pathname.match(/^\/officer\/cases\/([^/]+)\/evidence\/[^/]+$/);
  if (evMatch) {
    return `/officer/cases/${evMatch[1]}/evidence`;
  }

  // Officer workspace sub-tabs -> overview (or queue if already on overview)
  const wsTabMatch = pathname.match(/^\/officer\/cases\/([^/]+)\/([^/]+)$/);
  if (wsTabMatch) {
    const [, caseId, tab] = wsTabMatch;
    if (tab === 'overview') return '/officer/queue';
    return `/officer/cases/${caseId}/overview`;
  }

  if (pathname.startsWith('/officer/cases/')) {
    return '/officer/queue';
  }

  const meta = matchRouteMeta(pathname);
  if (meta?.parent) {
    if (!isAuthenticated && (meta.parent === '/home' || meta.parent === '/cases' || meta.parent === '/profile')) {
      return '/login';
    }
    return meta.parent;
  }

  if (!isAuthenticated) return '/login';
  return role === 'officer' ? '/officer/dashboard' : '/home';
}

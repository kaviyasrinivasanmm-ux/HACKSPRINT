import React, { Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { ErrorBoundary } from '@/core/ErrorBoundary';
import { ProtectedRoute, PublicOnlyRoute } from '@/core/guards/RouteGuards';
import { CitizenLayout } from '@/core/layouts/CitizenLayout';
import { OfficerLayout } from '@/core/layouts/OfficerLayout';
import { BrandLogo, ToastContainer } from '@/shared/components/ui';
import { APP_CONFIG } from '@/shared/constants/config';
import { useAuthStore } from '@/store/authStore';

// Lazy-loaded feature pages for route-level code splitting
const LoginPage = React.lazy(() =>
  import('@/features/auth/pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = React.lazy(() =>
  import('@/features/auth/pages/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const ForgotPasswordPage = React.lazy(() =>
  import('@/features/auth/pages/ForgotPasswordPage').then((m) => ({
    default: m.ForgotPasswordPage,
  }))
);

// Lazy-loaded Officer Portal pages
const OfficerDashboardPage = React.lazy(() =>
  import('@/features/officer/dashboard/pages/OfficerDashboardPage').then((m) => ({
    default: m.OfficerDashboardPage,
  }))
);
const OfficerQueuePage = React.lazy(() =>
  import('@/features/officer/queue/pages/OfficerQueuePage').then((m) => ({
    default: m.OfficerQueuePage,
  }))
);
const CaseWorkspacePage = React.lazy(() =>
  import('@/features/officer/workspace/pages/CaseWorkspacePage').then((m) => ({
    default: m.CaseWorkspacePage,
  }))
);
const EvidenceDetailPage = React.lazy(() =>
  import('@/features/officer/evidence/pages/EvidenceDetailPage').then((m) => ({
    default: m.EvidenceDetailPage,
  }))
);
const ReportsListPage = React.lazy(() =>
  import('@/features/officer/report/pages/ReportsListPage').then((m) => ({
    default: m.ReportsListPage,
  }))
);
const AuditLogPage = React.lazy(() =>
  import('@/features/officer/audit/pages/AuditLogPage').then((m) => ({
    default: m.AuditLogPage,
  }))
);
const OfficerNotificationsPage = React.lazy(() =>
  import('@/features/officer/settings/pages/OfficerNotificationsPage').then((m) => ({
    default: m.OfficerNotificationsPage,
  }))
);
const OfficerSettingsPage = React.lazy(() =>
  import('@/features/officer/settings/pages/OfficerSettingsPage').then((m) => ({
    default: m.OfficerSettingsPage,
  }))
);

const HomePage = React.lazy(() =>
  import('@/features/home/pages/HomePage').then((m) => ({ default: m.HomePage }))
);

const CheckContentPage = React.lazy(() =>
  import('@/features/check-content/pages/CheckContentPage').then((m) => ({
    default: m.CheckContentPage,
  }))
);
const CheckResultPage = React.lazy(() =>
  import('@/features/check-content/pages/CheckResultPage').then((m) => ({
    default: m.CheckResultPage,
  }))
);

const ReportIntroPage = React.lazy(() =>
  import('@/features/report/pages/ReportIntroPage').then((m) => ({
    default: m.ReportIntroPage,
  }))
);
const ReportWizardPage = React.lazy(() =>
  import('@/features/report/pages/ReportWizardPage').then((m) => ({
    default: m.ReportWizardPage,
  }))
);
const ReportSuccessPage = React.lazy(() =>
  import('@/features/report/pages/ReportSuccessPage').then((m) => ({
    default: m.ReportSuccessPage,
  }))
);

const CasesListPage = React.lazy(() =>
  import('@/features/cases/pages/CasesListPage').then((m) => ({
    default: m.CasesListPage,
  }))
);
const CaseDetailPage = React.lazy(() =>
  import('@/features/cases/pages/CaseDetailPage').then((m) => ({
    default: m.CaseDetailPage,
  }))
);

const NotificationsPage = React.lazy(() =>
  import('@/features/notifications/pages/NotificationsPage').then((m) => ({
    default: m.NotificationsPage,
  }))
);

const ProfilePage = React.lazy(() =>
  import('@/features/profile/pages/ProfilePage').then((m) => ({
    default: m.ProfilePage,
  }))
);
const EditProfilePage = React.lazy(() =>
  import('@/features/profile/pages/EditProfilePage').then((m) => ({
    default: m.EditProfilePage,
  }))
);
const SettingsPage = React.lazy(() =>
  import('@/features/profile/pages/SettingsPage').then((m) => ({
    default: m.SettingsPage,
  }))
);

const PrivacyPage = React.lazy(() =>
  import('@/features/static/pages/StaticPages').then((m) => ({
    default: m.PrivacyPage,
  }))
);
const TermsPage = React.lazy(() =>
  import('@/features/static/pages/StaticPages').then((m) => ({
    default: m.TermsPage,
  }))
);
const HelpPage = React.lazy(() =>
  import('@/features/static/pages/StaticPages').then((m) => ({
    default: m.HelpPage,
  }))
);
const ContactPage = React.lazy(() =>
  import('@/features/static/pages/StaticPages').then((m) => ({
    default: m.ContactPage,
  }))
);
const NotFoundPage = React.lazy(() =>
  import('@/features/static/pages/StaticPages').then((m) => ({
    default: m.NotFoundPage,
  }))
);
const ForbiddenPage = React.lazy(() =>
  import('@/features/static/pages/StaticPages').then((m) => ({
    default: m.ForbiddenPage,
  }))
);
const DevComponentsPage = React.lazy(() =>
  import('@/features/static/pages/DevComponentsPage').then((m) => ({
    default: m.DevComponentsPage,
  }))
);

const RouteLoader: React.FC = () => (
  <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6">
    <BrandLogo size="md" />
    <div className="flex items-center gap-2 text-sm text-text-muted">
      <Loader2 className="h-4 w-4 animate-spin text-brand-primary" aria-hidden="true" />
      <span>Loading portal…</span>
    </div>
  </div>
);

const RootRedirect: React.FC = () => {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated || !user) return <Navigate to="/login" replace />;
  if (user.role === 'officer') return <Navigate to="/officer/dashboard" replace />;
  return <Navigate to="/home" replace />;
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Suspense fallback={<RouteLoader />}>
          <Routes>
            <Route path="/" element={<RootRedirect />} />

            {/* Public-only auth routes */}
            <Route element={<PublicOnlyRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            </Route>

            {/* Officer Portal Routes */}
            <Route element={<ProtectedRoute roles={['officer']} />}>
              <Route path="/officer-coming-soon" element={<Navigate to="/officer/dashboard" replace />} />
              <Route element={<OfficerLayout />}>
                <Route path="/officer" element={<Navigate to="/officer/dashboard" replace />} />
                <Route path="/officer/dashboard" element={<OfficerDashboardPage />} />
                <Route path="/officer/queue" element={<OfficerQueuePage />} />
                <Route
                  path="/officer/my-cases"
                  element={
                    <OfficerQueuePage
                      presetAssigned="me"
                      pageTitle="My Assigned Cases"
                      pageSubtitle="Cases currently assigned to you for active investigation."
                    />
                  }
                />
                <Route
                  path="/officer/content-checks"
                  element={
                    <OfficerQueuePage
                      pageTitle="Citizen Content Checks & Reports"
                      pageSubtitle="Read-only triage view of citizen-submitted reports."
                    />
                  }
                />
                <Route path="/officer/cases/:caseId" element={<Navigate to="overview" replace />} />
                <Route path="/officer/cases/:caseId/:tab" element={<CaseWorkspacePage />} />
                <Route path="/officer/cases/:caseId/evidence/:evidenceId" element={<EvidenceDetailPage />} />
                <Route path="/officer/reports" element={<ReportsListPage />} />
                <Route path="/officer/reports/:reportId" element={<ReportsListPage />} />
                <Route path="/officer/audit" element={<AuditLogPage />} />
                <Route path="/officer/notifications" element={<OfficerNotificationsPage />} />
                <Route path="/officer/settings" element={<OfficerSettingsPage />} />
              </Route>
            </Route>

            {/* Protected Citizen Portal */}
            <Route element={<ProtectedRoute roles={['citizen']} />}>
              <Route element={<CitizenLayout />}>
                <Route path="/home" element={<HomePage />} />

                {/* Tab 1: Report */}
                <Route path="/report" element={<ReportIntroPage />} />
                <Route path="/report/new" element={<Navigate to="/report/new/1" replace />} />
                <Route path="/report/new/:step" element={<ReportWizardPage />} />
                <Route path="/report/success/:caseId" element={<ReportSuccessPage />} />

                {/* Tab 2: Check Content */}
                <Route path="/check" element={<CheckContentPage />} />
                <Route path="/check/result/:id" element={<CheckResultPage />} />

                {/* Tab 3: Case Details */}
                <Route path="/cases" element={<CasesListPage />} />
                <Route path="/cases/:caseId" element={<CaseDetailPage />} />

                {/* Tab 4: Profile */}
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/profile/edit" element={<EditProfilePage />} />
                <Route path="/profile/settings" element={<SettingsPage />} />

                {/* Notifications */}
                <Route path="/notifications" element={<NotificationsPage />} />
              </Route>
            </Route>

            {/* Public static pages (also accessible inside CitizenLayout if authenticated? Handled by PublicWrapper inside StaticPages) */}
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/help" element={<HelpPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/403" element={<ForbiddenPage />} />

            {/* Dev-only styleguide (excluded from production builds) */}
            {import.meta.env.DEV && APP_CONFIG.enableDevTools && (
              <Route path="/dev/components" element={<DevComponentsPage />} />
            )}

            {/* Reserved future AI portal */}
            <Route path="/ai/*" element={<NotFoundPage />} />

            {/* Catch-all 404 */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
        <ToastContainer />
      </BrowserRouter>
    </ErrorBoundary>
  );
};

export default App;


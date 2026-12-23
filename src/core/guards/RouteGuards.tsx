import React, { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { UserRole } from '@/shared/types/models';
import { useAuthStore } from '@/store/authStore';

export interface ProtectedRouteProps {
  roles?: UserRole[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ roles }) => {
  const { isAuthenticated, user, syncFromStorage } = useAuthStore();
  const location = useLocation();

  useEffect(() => {
    const handleHistoryOrShow = () => {
      syncFromStorage();
    };
    window.addEventListener('pageshow', handleHistoryOrShow);
    window.addEventListener('popstate', handleHistoryOrShow);
    return () => {
      window.removeEventListener('pageshow', handleHistoryOrShow);
      window.removeEventListener('popstate', handleHistoryOrShow);
    };
  }, [syncFromStorage]);

  if (!isAuthenticated || !user) {
    const returnTo = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?returnTo=${returnTo}`} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    if (user.role === 'officer') {
      return <Navigate to="/officer/dashboard" replace />;
    }
    return <Navigate to="/403" replace />;
  }

  return <Outlet />;
};

export const PublicOnlyRoute: React.FC = () => {
  const { isAuthenticated, user } = useAuthStore();

  if (isAuthenticated && user) {
    if (user.role === 'officer') {
      return <Navigate to="/officer/dashboard" replace />;
    }
    return <Navigate to="/home" replace />;
  }

  return <Outlet />;
};

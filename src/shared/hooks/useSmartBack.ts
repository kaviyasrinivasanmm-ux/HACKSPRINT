import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { resolveLogicalParent } from '@/core/routes';
import { useAuthStore } from '@/store/authStore';

export interface UseSmartBackOptions {
  fallbackTo?: string;
  onBeforeBack?: () => boolean | Promise<boolean>;
}

/**
 * Smart Back navigation hook:
 * 1. Runs optional onBeforeBack guard (e.g., unsaved changes check).
 * 2. If in-app history exists (location.key !== 'default'), navigates(-1).
 * 3. Otherwise navigates to the logical parent from the route-parent map.
 * 4. Final fallback is /home (citizen), /officer/dashboard (officer), or /login (unauthenticated).
 */
export function useSmartBack(options: UseSmartBackOptions = {}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user } = useAuthStore();

  const goBack = useCallback(async () => {
    if (options.onBeforeBack) {
      const proceed = await options.onBeforeBack();
      if (!proceed) return;
    }

    if (options.fallbackTo) {
      navigate(options.fallbackTo);
      return;
    }

    if (location.key && location.key !== 'default') {
      navigate(-1);
      return;
    }

    const parent = resolveLogicalParent(location.pathname, isAuthenticated, user?.role);
    navigate(parent);
  }, [options, navigate, location.key, location.pathname, isAuthenticated, user?.role]);

  return {
    goBack,
    logicalParent: resolveLogicalParent(location.pathname, isAuthenticated, user?.role),
  };
}

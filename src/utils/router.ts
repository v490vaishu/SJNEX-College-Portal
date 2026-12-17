import { useCallback, useEffect, useState } from 'react';
import {
  ActivePrivilegedRoleType,
  HodRoleType,
  LoginPortalType,
  UserRoleType,
  isActivePrivilegedRole,
  isHodRole,
} from '../types/sjnex';

export type AppRoute =
  | '/'
  | '/student-login'
  | '/student-dashboard'
  | '/civil-hod-login'
  | '/civil-hod-dashboard'
  | '/cai-hod-login'
  | '/cai-hod-dashboard'
  | '/cse-hod-login'
  | '/cse-hod-dashboard'
  | '/ece-hod-login'
  | '/ece-hod-dashboard'
  | '/cse-ds-hod-login'
  | '/cse-ds-hod-dashboard'
  | '/eee-hod-login'
  | '/eee-hod-dashboard'
  | '/mechanical-hod-login'
  | '/mechanical-hod-dashboard'
  | '/others-coordinator-login'
  | '/others-coordinator-dashboard'
  | '/principal-login'
  | '/principal-dashboard'
  | '/management-login'
  | '/management-dashboard';

export const VALID_ROUTES: readonly AppRoute[] = [
  '/',
  '/student-login',
  '/student-dashboard',
  '/civil-hod-login',
  '/civil-hod-dashboard',
  '/cai-hod-login',
  '/cai-hod-dashboard',
  '/cse-hod-login',
  '/cse-hod-dashboard',
  '/ece-hod-login',
  '/ece-hod-dashboard',
  '/cse-ds-hod-login',
  '/cse-ds-hod-dashboard',
  '/eee-hod-login',
  '/eee-hod-dashboard',
  '/mechanical-hod-login',
  '/mechanical-hod-dashboard',
  '/others-coordinator-login',
  '/others-coordinator-dashboard',
  '/principal-login',
  '/principal-dashboard',
  '/management-login',
  '/management-dashboard',
] as const;

const ROUTE_CHANGE_EVENT = 'brightmove:route-change';

const ROLE_LOGIN_ROUTES: Record<LoginPortalType, AppRoute> = {
  student: '/student-login',
  hod_civil: '/civil-hod-login',
  hod_cai: '/cai-hod-login',
  hod_cse: '/cse-hod-login',
  hod_ece: '/ece-hod-login',
  hod_cse_ds: '/cse-ds-hod-login',
  hod_eee: '/eee-hod-login',
  hod_mechanical: '/mechanical-hod-login',
  coordinator_others: '/others-coordinator-login',
  principal: '/principal-login',
  management: '/management-login',
};

const ROLE_DASHBOARD_ROUTES: Record<LoginPortalType, AppRoute> = {
  student: '/student-dashboard',
  hod_civil: '/civil-hod-dashboard',
  hod_cai: '/cai-hod-dashboard',
  hod_cse: '/cse-hod-dashboard',
  hod_ece: '/ece-hod-dashboard',
  hod_cse_ds: '/cse-ds-hod-dashboard',
  hod_eee: '/eee-hod-dashboard',
  hod_mechanical: '/mechanical-hod-dashboard',
  coordinator_others: '/others-coordinator-dashboard',
  principal: '/principal-dashboard',
  management: '/management-dashboard',
};

export function getRoleLoginRoute(role: UserRoleType): AppRoute {
  if (role === 'admin1') return '/others-coordinator-login';
  if (role === 'admin2') return '/principal-login';
  if (role === 'student' || isActivePrivilegedRole(role)) {
    return ROLE_LOGIN_ROUTES[role];
  }
  return '/';
}

export function getRoleDashboardRoute(role: UserRoleType): AppRoute {
  if (role === 'admin1') return '/others-coordinator-dashboard';
  if (role === 'admin2') return '/principal-dashboard';
  if (role === 'student' || isActivePrivilegedRole(role)) {
    return ROLE_DASHBOARD_ROUTES[role];
  }
  return '/';
}

export function getDashboardRequiredRole(route: AppRoute): LoginPortalType | null {
  for (const [role, dashRoute] of Object.entries(ROLE_DASHBOARD_ROUTES) as [
    LoginPortalType,
    AppRoute,
  ][]) {
    if (dashRoute === route) return role;
  }
  return null;
}

export function getLoginRoutePortal(route: AppRoute): LoginPortalType | null {
  for (const [role, loginRoute] of Object.entries(ROLE_LOGIN_ROUTES) as [
    LoginPortalType,
    AppRoute,
  ][]) {
    if (loginRoute === route) return role;
  }
  return null;
}

export function getHodLoginRoute(role: HodRoleType): AppRoute {
  return ROLE_LOGIN_ROUTES[role];
}

export function isPrivilegedLoginPortal(
  portal: LoginPortalType
): portal is ActivePrivilegedRoleType {
  return isActivePrivilegedRole(portal);
}

export function isHodPortal(portal: LoginPortalType): portal is HodRoleType {
  return isHodRole(portal);
}

function normalizeCandidateRoute(rawPath: string): AppRoute {
  const clean = rawPath.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  const lower = clean.toLowerCase();

  for (const valid of VALID_ROUTES) {
    if (lower === valid || lower.endsWith(valid)) {
      return valid;
    }
  }

  // Friendly short aliases -> guarded dashboard routes
  if (lower.endsWith('/civil-hod') || lower.endsWith('/hod-civil')) return '/civil-hod-dashboard';
  if (lower.endsWith('/cai-hod') || lower.endsWith('/hod-cai')) return '/cai-hod-dashboard';
  if (lower.endsWith('/cse-hod') || lower.endsWith('/hod-cse')) return '/cse-hod-dashboard';
  if (lower.endsWith('/ece-hod') || lower.endsWith('/hod-ece')) return '/ece-hod-dashboard';
  if (lower.endsWith('/cse-ds-hod') || lower.endsWith('/hod-cse-ds')) return '/cse-ds-hod-dashboard';
  if (lower.endsWith('/eee-hod') || lower.endsWith('/hod-eee')) return '/eee-hod-dashboard';
  if (lower.endsWith('/mechanical-hod') || lower.endsWith('/hod-mechanical'))
    return '/mechanical-hod-dashboard';
  if (lower.endsWith('/others-coordinator')) return '/others-coordinator-dashboard';
  if (lower.endsWith('/principal') || lower.endsWith('/admin2') || lower.endsWith('/admin2-dashboard'))
    return '/principal-dashboard';
  if (lower.endsWith('/admin2-login')) return '/principal-login';
  if (lower.endsWith('/admin1-login')) return '/others-coordinator-login';
  if (lower.endsWith('/admin1') || lower.endsWith('/admin1-dashboard'))
    return '/others-coordinator-dashboard';
  if (lower.endsWith('/management') || lower.endsWith('/admin')) return '/management-dashboard';
  if (lower.endsWith('/student')) return '/student-dashboard';

  return '/';
}

function detectBasePrefix(): string {
  if (typeof window === 'undefined') return '';
  const pathname = window.location.pathname;
  const knownSuffixes = [
    ...VALID_ROUTES.filter((r) => r !== '/'),
    '/civil-hod',
    '/cai-hod',
    '/cse-hod',
    '/ece-hod',
    '/cse-ds-hod',
    '/eee-hod',
    '/mechanical-hod',
    '/others-coordinator',
    '/principal',
    '/admin1-login',
    '/admin1-dashboard',
    '/admin2-login',
    '/admin2-dashboard',
    '/admin1',
    '/admin2',
    '/management',
    '/student',
    '/index.html',
  ];

  const lower = pathname.toLowerCase();
  for (const suffix of knownSuffixes) {
    if (lower.endsWith(suffix)) {
      return pathname.slice(0, pathname.length - suffix.length).replace(/\/+$/, '');
    }
  }

  const trimmed = pathname.replace(/\/+$/, '');
  if (trimmed && trimmed !== '/' && !VALID_ROUTES.includes(trimmed as AppRoute)) {
    return trimmed;
  }
  return '';
}

const APP_BASE_PREFIX = detectBasePrefix();

export function readCurrentRoute(): AppRoute {
  if (typeof window === 'undefined') return '/';

  const params = new URLSearchParams(window.location.search);
  const redirectedPath = params.get('p');
  if (redirectedPath) {
    const resolved = normalizeCandidateRoute(redirectedPath);
    const fullUrl = buildFullUrl(resolved);
    try {
      window.history.replaceState(null, '', fullUrl);
    } catch {
      // Ignore history errors in sandboxed iframes
    }
    return resolved;
  }

  if (window.location.hash && window.location.hash.startsWith('#/')) {
    return normalizeCandidateRoute(window.location.hash.slice(1));
  }

  const pathname = window.location.pathname;
  const relative =
    APP_BASE_PREFIX && pathname.startsWith(APP_BASE_PREFIX)
      ? pathname.slice(APP_BASE_PREFIX.length) || '/'
      : pathname;

  return normalizeCandidateRoute(relative);
}

export function buildFullUrl(route: AppRoute): string {
  if (route === '/') {
    return APP_BASE_PREFIX ? `${APP_BASE_PREFIX}/` : '/';
  }
  return `${APP_BASE_PREFIX}${route}`;
}

export function navigateToRoute(route: AppRoute, options?: { replace?: boolean }): void {
  if (typeof window === 'undefined') return;
  const targetUrl = buildFullUrl(route);
  try {
    if (options?.replace) {
      window.history.replaceState(null, '', targetUrl);
    } else if (
      window.location.pathname !== targetUrl ||
      window.location.search ||
      window.location.hash
    ) {
      window.history.pushState(null, '', targetUrl);
    }
  } catch {
    window.location.hash = `#${route}`;
  }
  window.dispatchEvent(new CustomEvent(ROUTE_CHANGE_EVENT, { detail: route }));
  window.scrollTo({ top: 0, behavior: 'auto' });
}

export function useAppRoute() {
  const [route, setRoute] = useState<AppRoute>(() => readCurrentRoute());

  useEffect(() => {
    const sync = () => setRoute(readCurrentRoute());
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    window.addEventListener(ROUTE_CHANGE_EVENT, sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
      window.removeEventListener(ROUTE_CHANGE_EVENT, sync);
    };
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    navigateToRoute(next, { replace: false });
  }, []);

  const replaceRoute = useCallback((next: AppRoute) => {
    navigateToRoute(next, { replace: true });
  }, []);

  return { route, navigate, replaceRoute };
}

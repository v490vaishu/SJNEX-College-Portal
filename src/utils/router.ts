import { useCallback, useEffect, useState } from 'react';
import { LoginPortalType, UserRoleType } from '../types/sjnex';

export type AppRoute =
  | '/'
  | '/student-login'
  | '/student-dashboard'
  | '/admin1-login'
  | '/admin1-dashboard'
  | '/admin2-login'
  | '/admin2-dashboard'
  | '/management-login'
  | '/management-dashboard';

export const VALID_ROUTES: readonly AppRoute[] = [
  '/',
  '/student-login',
  '/student-dashboard',
  '/admin1-login',
  '/admin1-dashboard',
  '/admin2-login',
  '/admin2-dashboard',
  '/management-login',
  '/management-dashboard',
] as const;

const ROUTE_CHANGE_EVENT = 'sjnex:route-change';

export function getRoleLoginRoute(role: LoginPortalType): AppRoute {
  switch (role) {
    case 'student':
      return '/student-login';
    case 'admin1':
      return '/admin1-login';
    case 'admin2':
      return '/admin2-login';
    case 'management':
      return '/management-login';
  }
}

export function getRoleDashboardRoute(role: UserRoleType): AppRoute {
  switch (role) {
    case 'student':
      return '/student-dashboard';
    case 'admin1':
      return '/admin1-dashboard';
    case 'admin2':
      return '/admin2-dashboard';
    case 'management':
      return '/management-dashboard';
  }
}

export function getDashboardRequiredRole(route: AppRoute): UserRoleType | null {
  switch (route) {
    case '/student-dashboard':
      return 'student';
    case '/admin1-dashboard':
      return 'admin1';
    case '/admin2-dashboard':
      return 'admin2';
    case '/management-dashboard':
      return 'management';
    default:
      return null;
  }
}

export function getLoginRoutePortal(route: AppRoute): LoginPortalType | null {
  switch (route) {
    case '/student-login':
      return 'student';
    case '/admin1-login':
      return 'admin1';
    case '/admin2-login':
      return 'admin2';
    case '/management-login':
      return 'management';
    default:
      return null;
  }
}

function normalizeCandidateRoute(rawPath: string): AppRoute {
  const clean = rawPath.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  const lower = clean.toLowerCase();

  // Direct canonical matches
  for (const valid of VALID_ROUTES) {
    if (lower === valid || lower.endsWith(valid)) {
      return valid;
    }
  }

  // Legacy / guessed privileged URL aliases -> map safely to guarded dashboard routes
  if (lower.endsWith('/admin1') || lower.endsWith('/admin-1')) return '/admin1-dashboard';
  if (lower.endsWith('/admin2') || lower.endsWith('/admin-2')) return '/admin2-dashboard';
  if (lower.endsWith('/management') || lower.endsWith('/admin')) return '/management-dashboard';
  if (lower.endsWith('/student')) return '/student-dashboard';

  return '/';
}

/**
 * Detects subpath hosting prefix (e.g. "/SJNEX-College-Portal" on GitHub Pages)
 * while remaining "" when served at root "/".
 */
function detectBasePrefix(): string {
  if (typeof window === 'undefined') return '';
  const pathname = window.location.pathname;
  const knownSuffixes = [
    '/student-login',
    '/student-dashboard',
    '/admin1-login',
    '/admin1-dashboard',
    '/admin2-login',
    '/admin2-dashboard',
    '/management-login',
    '/management-dashboard',
    '/admin1',
    '/admin2',
    '/management',
    '/student',
    '/index.html',
  ];

  const lower = pathname.toLowerCase();
  for (const suffix of knownSuffixes) {
    if (lower.endsWith(suffix)) {
      const prefix = pathname.slice(0, pathname.length - suffix.length).replace(/\/+$/, '');
      return prefix;
    }
  }

  // If served on GitHub Pages root like /SJNEX-College-Portal/
  const trimmed = pathname.replace(/\/+$/, '');
  if (trimmed && trimmed !== '/' && !VALID_ROUTES.includes(trimmed as AppRoute)) {
    return trimmed;
  }
  return '';
}

const APP_BASE_PREFIX = detectBasePrefix();

export function readCurrentRoute(): AppRoute {
  if (typeof window === 'undefined') return '/';

  // 1. Check GitHub Pages 404.html redirect query param (?p=/admin1-dashboard)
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

  // 2. Check hash-based route fallback (#/admin1-dashboard)
  if (window.location.hash && window.location.hash.startsWith('#/')) {
    return normalizeCandidateRoute(window.location.hash.slice(1));
  }

  // 3. Standard pathname route
  const pathname = window.location.pathname;
  const relative = APP_BASE_PREFIX && pathname.startsWith(APP_BASE_PREFIX)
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
    } else if (window.location.pathname !== targetUrl || window.location.search || window.location.hash) {
      window.history.pushState(null, '', targetUrl);
    }
  } catch {
    // Fallback to hash routing if history API is restricted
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

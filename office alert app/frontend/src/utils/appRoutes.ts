import { UserRole } from '../constants/accounts';

export type AppRoute =
  | 'dashboard'
  | 'reminders'
  | 'history'
  | 'settings'
  | 'calendar'
  | 'sendMessages'
  | 'assets'
  | 'leave'
  | 'attendance';

export type AppPath = AppRoute | 'login';

const ROUTE_PATHS: Record<AppPath, string> = {
  login: '/login',
  dashboard: '/dashboard',
  reminders: '/reminders',
  history: '/history',
  settings: '/settings',
  calendar: '/calendar',
  sendMessages: '/send-msgs',
  assets: '/assets',
  leave: '/leave',
  attendance: '/attendance',
};

const EMPLOYEE_ROUTES = new Set<AppRoute>([
  'leave',
  'attendance',
  'calendar',
]);

export function getDefaultRouteForRole(role: UserRole): AppRoute {
  return role === 'admin' ? 'dashboard' : 'attendance';
}

export function isRouteAllowedForRole(role: UserRole, route: AppRoute): boolean {
  return role === 'admin' || EMPLOYEE_ROUTES.has(route);
}

const PATH_ROUTES = Object.fromEntries(
  Object.entries(ROUTE_PATHS).map(([route, path]) => [path, route])
) as Record<string, AppPath>;

export function getAppPath(path: AppPath): string {
  return ROUTE_PATHS[path];
}

export function getAppPathFromLocation(pathname: string): AppPath | null {
  return PATH_ROUTES[pathname.replace(/\/+$/, '') || '/'] || null;
}

export function isAppRoute(path: AppPath): path is AppRoute {
  return path !== 'login';
}

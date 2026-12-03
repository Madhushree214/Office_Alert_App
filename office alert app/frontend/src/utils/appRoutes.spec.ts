import { describe, expect, it } from 'vitest';
import {
  getAppPath,
  getAppPathFromLocation,
  getDefaultRouteForRole,
  isAppRoute,
  isRouteAllowedForRole,
} from './appRoutes';

describe('app routes', () => {
  it('maps every app page to a clean URL path', () => {
    expect(getAppPath('login')).toBe('/login');
    expect(getAppPath('dashboard')).toBe('/dashboard');
    expect(getAppPath('sendMessages')).toBe('/send-msgs');
    expect(getAppPath('assets')).toBe('/assets');
    expect(getAppPath('leave')).toBe('/leave');
    expect(getAppPath('attendance')).toBe('/attendance');
  });

  it('resolves known paths, root, and trailing slashes', () => {
    expect(getAppPathFromLocation('/login')).toBe('login');
    expect(getAppPathFromLocation('/reminders/')).toBe('reminders');
    expect(getAppPathFromLocation('/attendance')).toBe('attendance');
    expect(getAppPathFromLocation('/')).toBeNull();
    expect(getAppPathFromLocation('/not-a-page')).toBeNull();
  });

  it('distinguishes login from authenticated app pages', () => {
    expect(isAppRoute('login')).toBe(false);
    expect(isAppRoute('calendar')).toBe(true);
  });

  it('limits employees to attendance, calendar, and leave', () => {
    expect(getDefaultRouteForRole('employee')).toBe('attendance');
    expect(isRouteAllowedForRole('employee', 'assets')).toBe(false);
    expect(isRouteAllowedForRole('employee', 'leave')).toBe(true);
    expect(isRouteAllowedForRole('employee', 'attendance')).toBe(true);
    expect(isRouteAllowedForRole('employee', 'calendar')).toBe(true);
    expect(isRouteAllowedForRole('employee', 'dashboard')).toBe(false);
    expect(getDefaultRouteForRole('admin')).toBe('dashboard');
    expect(isRouteAllowedForRole('admin', 'settings')).toBe(true);
  });
});

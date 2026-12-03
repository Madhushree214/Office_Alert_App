export type UserRole = 'admin' | 'employee';

export const ADMIN_ACCOUNTS = [
  { email: 'gmadhushree57@gmail.com', name: 'Gmadhushree' },
  { email: 'srinivas.m@skandats.com', name: 'Srinivas' },
] as const;

export const EMPLOYEE_ACCOUNTS = [
  { email: 'appu.c@skandata.com', name: 'Appu C', employeeId: '100123' },
  { email: 'lalitha.b@skandats.com', name: 'Lalitha B', employeeId: '100120' },
  { email: 'madhushree.r@skandats.com', name: 'Madhushree', employeeId: '100126' },
  { email: 'manoj@skandats.com', name: 'Manoj', employeeId: '100110' },
  { email: 'manojkumar.s@skandats.com', name: 'Manoj Kumar', employeeId: '100125' },
  { email: 'manoranjan@skandata.com', name: 'Manoranjan', employeeId: '100124' },
  { email: 'puneeth@skandats.com', name: 'Puneeth', employeeId: '100119' },
  { email: 'sushmita.pk@skandats.com', name: 'Sushmita Pk', employeeId: '100121' },
  { email: 'tejas.kr@skandats.com', name: 'Tejas Kr', employeeId: '100108' },
  { email: 'yamini.reddy@skandats.com', name: 'Yamini Reddy', employeeId: '100116' },
] as const;

export function getRoleForEmail(email?: string | null): UserRole | null {
  const normalizedEmail = email?.trim().toLowerCase();
  if (!normalizedEmail) return null;

  if (ADMIN_ACCOUNTS.some((account) => account.email === normalizedEmail)) {
    return 'admin';
  }
  if (EMPLOYEE_ACCOUNTS.some((account) => account.email === normalizedEmail)) {
    return 'employee';
  }
  return null;
}

export function getAccountName(email?: string | null): string {
  const normalizedEmail = email?.trim().toLowerCase();
  const account = [...ADMIN_ACCOUNTS, ...EMPLOYEE_ACCOUNTS].find(
    (item) => item.email === normalizedEmail
  );
  return account?.name || email?.split('@')[0] || 'Employee';
}

import { describe, expect, it } from 'vitest';
import { EMPLOYEE_ACCOUNTS, getRoleForEmail } from './accounts';

describe('account roles', () => {
  it('keeps employee email addresses alphabetically ordered', () => {
    const emails = EMPLOYEE_ACCOUNTS.map((account) => account.email);
    expect(emails).toEqual([...emails].sort());
  });

  it('maps each employee to the supplied attendance ID', () => {
    expect(
      EMPLOYEE_ACCOUNTS.map(({ name, employeeId }) => [name, employeeId])
    ).toEqual([
      ['Appu C', '100123'],
      ['Lalitha B', '100120'],
      ['Madhushree', '100126'],
      ['Manoj', '100110'],
      ['Manoj Kumar', '100125'],
      ['Manoranjan', '100124'],
      ['Puneeth', '100119'],
      ['Sushmita Pk', '100121'],
      ['Tejas Kr', '100108'],
      ['Yamini Reddy', '100116'],
    ]);
  });

  it('recognizes only designated admin and employee emails', () => {
    expect(getRoleForEmail('gmadhushree57@gmail.com')).toBe('admin');
    expect(getRoleForEmail('srinivas.m@skandats.com')).toBe('admin');
    expect(getRoleForEmail('madhushree.r@skandats.com')).toBe('employee');
    expect(getRoleForEmail('manojkumar.s@skandats.com')).toBe('employee');
    expect(getRoleForEmail('manoj@skandats.com')).toBe('employee');
    expect(getRoleForEmail('appu.c@skandata.com')).toBe('employee');
    expect(getRoleForEmail('tejas.kr@skandats.com')).toBe('employee');
    expect(getRoleForEmail('Puneeth@skandats.com')).toBe('employee');
    expect(getRoleForEmail('sushmita.pk@skandats.com')).toBe('employee');
    expect(getRoleForEmail('yamini.reddy@skandats.com')).toBe('employee');
    expect(getRoleForEmail('lalitha.b@skandats.com')).toBe('employee');
    expect(getRoleForEmail('manoranjan@skandata.com')).toBe('employee');
    expect(getRoleForEmail('other@skandats.com')).toBeNull();
  });

  it('normalizes the email before role lookup', () => {
    expect(getRoleForEmail('  MANOJ KUMAR.S@SKANDATS.COM ')).toBeNull();
    expect(getRoleForEmail('  MANOJKUMAR.S@SKANDATS.COM ')).toBe('employee');
  });
});

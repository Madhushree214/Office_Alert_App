import {
  eachDayOfInterval,
  endOfMonth,
  format,
  isAfter,
  isSameDay,
  isSameMonth,
  isWeekend,
  isWithinInterval,
  parseISO,
  startOfMonth,
} from 'date-fns';
import { getGovernmentHolidays } from './governmentHolidays';

export type AttendanceStatus = 'present' | 'absent';
export type ApprovedLeaveType = 'sick' | 'casual';

export interface AttendanceRecord {
  date: string;
  status: AttendanceStatus;
  portion: number;
}

export interface AttendanceLeaveRecord {
  leaveType: ApprovedLeaveType;
  startDate: string;
  endDate: string;
  halfDay: boolean;
  status: string;
}

export interface AttendanceSummary {
  workdays: number;
  presentDays: number;
  absentDays: number;
  sickLeaveDays: number;
  casualLeaveDays: number;
}

export function isAttendanceDateSelectable(
  date: Date,
  visibleMonth: Date,
  today: Date
): boolean {
  return isSameMonth(date, visibleMonth) && isSameDay(date, today);
}

export function getWorkingDaysInMonth(month: Date): Date[] {
  const firstDay = startOfMonth(month);
  const lastDay = endOfMonth(month);
  const holidays = getGovernmentHolidays(month.getFullYear()).map(
    (holiday) => holiday.date
  );

  return eachDayOfInterval({ start: firstDay, end: lastDay }).filter(
    (date) => !isWeekend(date) && !holidays.some((holiday) => isSameDay(holiday, date))
  );
}

export function calculateAttendanceSummary(
  records: AttendanceRecord[],
  leaveRequests: AttendanceLeaveRecord[],
  month: Date
): AttendanceSummary {
  const workdays = getWorkingDaysInMonth(month);
  const workdayKeys = new Set(workdays.map((date) => format(date, 'yyyy-MM-dd')));
  const leaveByDate = new Map<string, { leaveType: ApprovedLeaveType; portion: number }>();

  leaveRequests.forEach((leave) => {
    if (leave.status !== 'Leave Approved') return;

    const start = parseISO(leave.startDate);
    const end = parseISO(leave.endDate);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || isAfter(start, end)) {
      return;
    }

    workdays.forEach((date) => {
      if (!isWithinInterval(date, { start, end })) return;
      const key = format(date, 'yyyy-MM-dd');
      if (!leaveByDate.has(key)) {
        leaveByDate.set(key, {
          leaveType: leave.leaveType,
          portion: leave.halfDay && isSameDay(start, end) ? 0.5 : 1,
        });
      }
    });
  });

  let presentDays = 0;
  let absentDays = 0;
  records.forEach((record) => {
    if (!workdayKeys.has(record.date)) return;
    const leavePortion = leaveByDate.get(record.date)?.portion || 0;
    const portion = Math.min(
      record.portion === 0.5 ? 0.5 : 1,
      1 - leavePortion
    );
    if (record.status === 'present') presentDays += portion;
    if (record.status === 'absent') absentDays += portion;
  });

  let sickLeaveDays = 0;
  let casualLeaveDays = 0;
  leaveByDate.forEach(({ leaveType, portion }) => {
    if (leaveType === 'sick') sickLeaveDays += portion;
    else casualLeaveDays += portion;
  });

  return {
    workdays: workdays.length,
    presentDays: Number(presentDays.toFixed(1)),
    absentDays: Number(absentDays.toFixed(1)),
    sickLeaveDays: Number(sickLeaveDays.toFixed(1)),
    casualLeaveDays: Number(casualLeaveDays.toFixed(1)),
  };
}

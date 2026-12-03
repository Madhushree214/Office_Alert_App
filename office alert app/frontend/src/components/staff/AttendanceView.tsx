import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  onSnapshot,
  query,
  setDoc,
  doc,
  where,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  addMonths,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { db } from '../../services/firebase';
import { AdminAttendanceTracker } from './AdminAttendanceTracker';
import {
  EMPLOYEE_ACCOUNTS,
  getAccountName,
  UserRole,
} from '../../constants/accounts';
import { getCalendarDays } from '../../utils/governmentHolidays';
import {
  AttendanceLeaveRecord,
  AttendanceRecord,
  AttendanceStatus,
  calculateAttendanceSummary,
  isAttendanceDateSelectable,
} from '../../utils/attendance';

interface AttendanceEntry extends AttendanceRecord {
  id: string;
  employeeEmail: string;
  employeeName: string;
  updatedAt: string;
}

interface LeaveEntry extends AttendanceLeaveRecord {
  employeeEmail: string;
}

interface AttendanceViewProps {
  user: User;
  role: UserRole;
}

const today = () => format(new Date(), 'yyyy-MM-dd');

export const AttendanceView: React.FC<AttendanceViewProps> = ({ user, role }) => {
  const [selectedEmployeeEmail, setSelectedEmployeeEmail] = useState<string>(
    EMPLOYEE_ACCOUNTS[0].email
  );
  const [selectedDate, setSelectedDate] = useState(today);
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(new Date()));
  const [portion, setPortion] = useState<'1' | '0.5'>('1');
  const [records, setRecords] = useState<AttendanceEntry[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const employeeEmail = role === 'admin'
    ? selectedEmployeeEmail
    : user.email?.toLowerCase() || '';
  const employeeName = getAccountName(employeeEmail);

  useEffect(() => {
    if (!employeeEmail) {
      setError('The signed-in account does not have an email address.');
      setLoading(false);
      return;
    }

    setLoading(true);
    const attendanceRef = collection(db, 'attendance');
    const leaveRef = collection(db, 'leaveRequests');
    const attendanceQuery = role === 'admin'
      ? attendanceRef
      : query(attendanceRef, where('employeeEmail', '==', employeeEmail));
    const leaveQuery = role === 'admin'
      ? leaveRef
      : query(leaveRef, where('employeeEmail', '==', employeeEmail));

    const stopAttendance = onSnapshot(
      attendanceQuery,
      (snapshot) => {
        setRecords(
          snapshot.docs.map((entry) => ({
            ...entry.data(),
            id: entry.id,
          })) as AttendanceEntry[]
        );
        setLoading(false);
        setError(null);
      },
      (cause) => {
        setError(cause.message || 'Could not load attendance records.');
        setLoading(false);
      }
    );
    const stopLeaveRequests = onSnapshot(
      leaveQuery,
      (snapshot) => {
        setLeaveRequests(snapshot.docs.map((entry) => entry.data() as LeaveEntry));
      },
      (cause) => {
        setError(cause.message || 'Could not load approved leave records.');
      }
    );

    return () => {
      stopAttendance();
      stopLeaveRequests();
    };
  }, [employeeEmail, role]);

  const employeeRecords = useMemo(
    () => records.filter((entry) => entry.employeeEmail === employeeEmail),
    [employeeEmail, records]
  );
  const employeeLeaveRequests = useMemo(
    () => leaveRequests.filter((entry) => entry.employeeEmail === employeeEmail),
    [employeeEmail, leaveRequests]
  );
  const recordsByDate = useMemo(
    () => new Map(employeeRecords.map((record) => [record.date, record])),
    [employeeRecords]
  );
  const calendarDays = useMemo(() => getCalendarDays(visibleMonth), [visibleMonth]);
  const todayValue = today();
  const todayDate = parseISO(todayValue);
  const selectedRecord = employeeRecords.find((entry) => entry.date === selectedDate);
  const canMarkAttendance =
    selectedDate === todayValue &&
    isAttendanceDateSelectable(todayDate, visibleMonth, todayDate);
  const employeeHasPresentAttendance =
    role === 'employee' && selectedRecord?.status === 'present';
  const canChangeAttendance = canMarkAttendance && !employeeHasPresentAttendance;

  useEffect(() => {
    setPortion(selectedRecord?.portion === 0.5 ? '0.5' : '1');
  }, [employeeEmail, selectedDate, selectedRecord]);

  const summary = useMemo(
    () =>
      calculateAttendanceSummary(
        employeeRecords.filter((entry) => entry.date.startsWith(format(visibleMonth, 'yyyy-MM'))),
        employeeLeaveRequests,
        visibleMonth
      ),
    [employeeLeaveRequests, employeeRecords, visibleMonth]
  );
  const presentPercentage = summary.workdays
    ? (summary.presentDays / summary.workdays) * 100
    : 0;
  const absentPercentage = summary.workdays
    ? (summary.absentDays / summary.workdays) * 100
    : 0;
  const sickLeavePercentage = summary.workdays
    ? (summary.sickLeaveDays / summary.workdays) * 100
    : 0;
  const casualLeavePercentage = summary.workdays
    ? (summary.casualLeaveDays / summary.workdays) * 100
    : 0;

  const handleMonthChange = (amount: number) => {
    setVisibleMonth((month) => startOfMonth(addMonths(month, amount)));
  };

  const handleDateSelect = (date: Date) => {
    if (!isAttendanceDateSelectable(date, visibleMonth, todayDate)) return;
    setError(null);
    setSelectedDate(todayValue);
  };

  const handleSetStatus = async (status: AttendanceStatus) => {
    if (
      !employeeEmail ||
      !canMarkAttendance ||
      (role === 'employee' && selectedRecord?.status === 'present')
    ) return;
    setSaving(true);
    setError(null);
    try {
      await setDoc(
        doc(db, 'attendance', `${employeeEmail}_${selectedDate}`),
        {
          employeeEmail,
          employeeName,
          date: selectedDate,
          status,
          portion: Number(portion),
          updatedAt: new Date().toISOString(),
        }
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this attendance status.');
    } finally {
      setSaving(false);
    }
  };

  if (role === 'admin') {
    return (
      <AdminAttendanceTracker
        records={records}
        leaveRequests={leaveRequests}
        visibleMonth={visibleMonth}
        setVisibleMonth={setVisibleMonth}
        selectedEmployeeEmail={selectedEmployeeEmail}
        setSelectedEmployeeEmail={setSelectedEmployeeEmail}
        loading={loading}
        error={error}
      />
    );
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Attendance</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Presence and leave summary for {employeeName}.
          </p>
        </div>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-slate-900 dark:text-white">Daily presence</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {canMarkAttendance
                ? 'Choose a day portion, then mark the employee present or absent.'
                : 'Return to the current month to mark today’s attendance.'}
            </p>
          </div>
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Day portion
            <select
              value={portion}
              onChange={(event) => setPortion(event.target.value as '1' | '0.5')}
              disabled={!canChangeAttendance || saving}
              className="ml-2 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="1">Full day</option>
              <option value="0.5">Half day</option>
            </select>
          </label>
        </div>

        <div className="mx-auto mt-5 flex w-full max-w-xl items-center justify-between gap-2 rounded-full border border-slate-200 bg-slate-100 p-2 dark:border-slate-700 dark:bg-slate-800">
          <button
            type="button"
            aria-pressed={selectedRecord?.status === 'absent'}
            disabled={!canChangeAttendance || saving}
            onClick={() => void handleSetStatus('absent')}
            className={`flex min-w-0 flex-1 items-center justify-center gap-2 rounded-full px-3 py-3 text-xs font-bold transition sm:text-sm ${
              selectedRecord?.status === 'absent'
                ? 'bg-red-600 text-white shadow-md'
                : 'text-red-700 hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-950/50'
            } disabled:opacity-60`}
          >
            <span className="h-3 w-3 rounded-full bg-red-500 ring-2 ring-white/80" />
            Absent
          </button>
          <span className="flex h-12 w-12 flex-shrink-0 flex-col items-center justify-center rounded-full bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white">
            <span className="text-lg font-extrabold leading-none">
              {format(parseISO(selectedDate), 'd')}
            </span>
            <span className="mt-1 text-[8px] font-bold uppercase leading-none tracking-wide text-slate-500 dark:text-slate-400">
              {format(parseISO(selectedDate), 'MMM')}
            </span>
          </span>
          <button
            type="button"
            aria-pressed={selectedRecord?.status === 'present'}
            disabled={!canChangeAttendance || saving}
            onClick={() => void handleSetStatus('present')}
            className={`flex min-w-0 flex-1 items-center justify-center gap-2 rounded-full px-3 py-3 text-xs font-bold transition sm:text-sm ${
              selectedRecord?.status === 'present'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-950/50'
            } disabled:opacity-60`}
          >
            <span className="h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-white/80" />
            Present
          </button>
        </div>
        {selectedRecord && (
          <p className="mt-3 text-center text-xs text-slate-500 dark:text-slate-400">
            Marked {selectedRecord.status} for {selectedRecord.portion === 0.5 ? 'half' : 'full'} day.
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-slate-900 dark:text-white">Monthly attendance</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Only today is enabled for marking attendance. Other dates are view-only.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => handleMonthChange(-1)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-32 text-center text-sm font-bold text-slate-900 dark:text-white">
              {format(visibleMonth, 'MMMM yyyy')}
            </span>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => handleMonthChange(1)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500 dark:text-slate-400 sm:gap-2">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
            <span key={day} className="py-2">{day}</span>
          ))}
          {calendarDays.map((date) => {
            const dateKey = format(date, 'yyyy-MM-dd');
            const inMonth = isSameMonth(date, visibleMonth);
            const isTodayDate = isAttendanceDateSelectable(date, visibleMonth, todayDate);
            const record = recordsByDate.get(dateKey);
            const disabled = !isTodayDate || saving;
            const statusClass = record?.status === 'present'
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
              : record?.status === 'absent'
                ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800';

            return (
              <button
                key={dateKey}
                type="button"
                disabled={disabled}
                aria-current={isTodayDate ? 'date' : undefined}
                aria-pressed={isTodayDate && selectedDate === dateKey}
                aria-label={`${format(date, 'EEEE, MMMM d, yyyy')}${record ? `, marked ${record.status}` : ''}${isTodayDate ? ', today, attendance can be marked' : ', attendance disabled'}`}
                title={record ? `Marked ${record.status}` : undefined}
                onClick={() => handleDateSelect(date)}
                className={`relative mx-auto flex aspect-square w-full max-w-12 items-center justify-center rounded-xl text-sm font-semibold transition ${
                  !inMonth
                    ? 'text-slate-300 dark:text-slate-700'
                    : statusClass
                } ${
                  isTodayDate
                    ? 'ring-2 ring-indigo-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-900'
                    : ''
                } ${
                  disabled
                    ? 'cursor-not-allowed opacity-45'
                    : 'cursor-pointer'
                }`}
              >
                {format(date, 'd')}
                {record && (
                  <span
                    aria-hidden="true"
                    className={`absolute bottom-1 h-1 w-1 rounded-full ${
                      record.status === 'present' ? 'bg-emerald-500' : 'bg-rose-500'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
            Today (markable)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Present
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
            Absent
          </span>
        </div>
      </section>

      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </p>
      )}

      <section>
        <div className="mb-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {format(visibleMonth, 'MMMM yyyy')} summary
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Percentages use {summary.workdays} scheduled workdays (weekends and listed public holidays excluded).
          </p>
        </div>
        {loading ? (
          <p className="text-sm text-slate-500">Loading attendance summary…</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              label="Days present"
              value={summary.presentDays.toFixed(1)}
              detail={`${presentPercentage.toFixed(1)}% of workdays`}
              color="emerald"
            />
            <SummaryCard
              label="Days absent"
              value={summary.absentDays.toFixed(1)}
              detail={`${absentPercentage.toFixed(1)}% of workdays`}
              color="rose"
            />
            <SummaryCard
              label="Sick leave"
              value={`${sickLeavePercentage.toFixed(1)}%`}
              detail={`${summary.sickLeaveDays.toFixed(1)} approved days`}
              color="amber"
            />
            <SummaryCard
              label="Casual leave"
              value={`${casualLeavePercentage.toFixed(1)}%`}
              detail={`${summary.casualLeaveDays.toFixed(1)} approved days`}
              color="indigo"
            />
          </div>
        )}
      </section>
    </div>
  );
};

interface SummaryCardProps {
  label: string;
  value: string;
  detail: string;
  color: 'emerald' | 'rose' | 'amber' | 'indigo';
}

const SUMMARY_COLORS: Record<SummaryCardProps['color'], string> = {
  emerald: 'border-emerald-200 dark:border-emerald-900/70',
  rose: 'border-rose-200 dark:border-rose-900/70',
  amber: 'border-amber-200 dark:border-amber-900/70',
  indigo: 'border-indigo-200 dark:border-indigo-900/70',
};

const SummaryCard: React.FC<SummaryCardProps> = ({ label, value, detail, color }) => (
  <div className={`rounded-2xl border bg-white p-4 shadow-sm dark:bg-slate-900 ${SUMMARY_COLORS[color]}`}>
    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</p>
    <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{value}</p>
    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{detail}</p>
  </div>
);

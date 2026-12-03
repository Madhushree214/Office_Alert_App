import React, { useState } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  isSameMonth,
  isWeekend,
  startOfMonth,
} from 'date-fns';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  Users,
} from 'lucide-react';
import { EMPLOYEE_ACCOUNTS } from '../../constants/accounts';
import type { MonthlyAttendanceReport } from '../../services/attendanceReport';
import { getGovernmentHolidays } from '../../utils/governmentHolidays';
import {
  AttendanceLeaveRecord,
  AttendanceRecord,
  calculateAttendanceSummary,
  getWorkingDaysInMonth,
} from '../../utils/attendance';

interface TrackerAttendanceRecord extends AttendanceRecord {
  id: string;
  employeeEmail: string;
  employeeName: string;
  updatedAt: string;
}

interface TrackerLeaveRecord extends AttendanceLeaveRecord {
  employeeEmail: string;
}

interface AdminAttendanceTrackerProps {
  records: TrackerAttendanceRecord[];
  leaveRequests: TrackerLeaveRecord[];
  visibleMonth: Date;
  setVisibleMonth: React.Dispatch<React.SetStateAction<Date>>;
  selectedEmployeeEmail: string;
  setSelectedEmployeeEmail: (email: string) => void;
  loading: boolean;
  error: string | null;
}

const dateKey = (date: Date) => format(date, 'yyyy-MM-dd');

function getStatusStyle(status: string): string {
  if (status.startsWith('P')) return 'bg-emerald-100 text-emerald-800';
  if (status.startsWith('A')) return 'bg-rose-100 text-rose-800';
  if (status.startsWith('H')) return 'bg-amber-100 text-amber-900';
  if (status.startsWith('W')) return 'bg-slate-100 text-slate-500';
  if (status.startsWith('SL')) return 'bg-sky-100 text-sky-800';
  if (status.startsWith('CL')) return 'bg-violet-100 text-violet-800';
  if (status.includes('SL')) return 'bg-sky-100 text-sky-800';
  if (status.includes('CL')) return 'bg-violet-100 text-violet-800';
  return 'text-slate-300';
}

export const AdminAttendanceTracker: React.FC<AdminAttendanceTrackerProps> = ({
  records,
  leaveRequests,
  visibleMonth,
  setVisibleMonth,
  selectedEmployeeEmail,
  setSelectedEmployeeEmail,
  loading,
  error,
}) => {
  const [reportError, setReportError] = useState<string | null>(null);
  const monthStart = startOfMonth(visibleMonth);
  const monthEnd = endOfMonth(visibleMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const monthKey = format(monthStart, 'yyyy-MM');
  const holidayList = getGovernmentHolidays(visibleMonth.getFullYear()).filter(
    (holiday) => isSameMonth(holiday.date, visibleMonth)
  );
  const holidayByDate = new Map(
    holidayList.map((holiday) => [dateKey(holiday.date), holiday])
  );
  const recordsByEmployeeDate = new Map(
    records.map((record) => [`${record.employeeEmail}_${record.date}`, record])
  );
  const leavesByEmployee = new Map<string, TrackerLeaveRecord[]>();
  leaveRequests.forEach((leave) => {
    const employeeLeaves = leavesByEmployee.get(leave.employeeEmail) || [];
    employeeLeaves.push(leave);
    leavesByEmployee.set(leave.employeeEmail, employeeLeaves);
  });

  const approvedLeaveForDate = (email: string, key: string) =>
    (leavesByEmployee.get(email) || []).find(
      (leave) =>
        leave.status === 'Leave Approved' &&
        leave.startDate <= key &&
        leave.endDate >= key
    );

  const summaries = EMPLOYEE_ACCOUNTS.map((employee) => ({
    employee,
    summary: calculateAttendanceSummary(
      records.filter(
        (record) =>
          record.employeeEmail === employee.email &&
          record.date.startsWith(monthKey)
      ),
      leavesByEmployee.get(employee.email) || [],
      visibleMonth
    ),
  }));
  const selectedSummary =
    summaries.find(({ employee }) => employee.email === selectedEmployeeEmail) ||
    summaries[0];
  const totalWorkdays = summaries.reduce((total, row) => total + row.summary.workdays, 0);
  const totalPresentDays = summaries.reduce(
    (total, row) => total + row.summary.presentDays,
    0
  );
  const attendanceRatio = totalWorkdays
    ? (totalPresentDays / totalWorkdays) * 100
    : 0;

  const workingDayKeys = new Set(getWorkingDaysInMonth(visibleMonth).map(dateKey));
  const dailyPresentTotals = days.map((date) => {
    const key = dateKey(date);
    const count = workingDayKeys.has(key)
      ? EMPLOYEE_ACCOUNTS.reduce((total, employee) => {
          const record = recordsByEmployeeDate.get(`${employee.email}_${key}`);
          if (record?.status !== 'present') return total;

          const leave = approvedLeaveForDate(employee.email, key);
          const availablePortion = leave
            ? leave.halfDay && leave.startDate === leave.endDate
              ? 0.5
              : 0
            : 1;
          return total + Math.min(record.portion === 0.5 ? 0.5 : 1, availablePortion);
        }, 0)
      : 0;
    return { date, count };
  });
  const maxDailyPresent = Math.max(1, ...dailyPresentTotals.map(({ count }) => count));
  const todayKey = dateKey(new Date());
  const presentToday = EMPLOYEE_ACCOUNTS.reduce((total, employee) => {
    const record = recordsByEmployeeDate.get(`${employee.email}_${todayKey}`);
    if (record?.status !== 'present') return total;
    const leave = approvedLeaveForDate(employee.email, todayKey);
    const availablePortion = leave
      ? leave.halfDay && leave.startDate === leave.endDate
        ? 0.5
        : 0
      : 1;
    return total + Math.min(record.portion === 0.5 ? 0.5 : 1, availablePortion);
  }, 0);

  const getCellStatus = (email: string, date: Date) => {
    const key = dateKey(date);
    const holiday = holidayByDate.get(key);
    if (holiday) return { text: 'H', title: holiday.name };
    if (isWeekend(date)) return { text: 'W', title: 'Weekend' };

    const record = recordsByEmployeeDate.get(`${email}_${key}`);
    const leave = approvedLeaveForDate(email, key);
    if (leave) {
      const code = leave.leaveType === 'sick' ? 'SL' : 'CL';
      const isHalfDay = leave.halfDay && leave.startDate === leave.endDate;
      if (isHalfDay && record) {
        const attendanceCode = record.status === 'present' ? 'P' : 'A';
        return {
          text: `${attendanceCode}/${code}`,
          title: `${record.status} for part of day; ${code === 'SL' ? 'sick' : 'casual'} leave for part of day`,
        };
      }
      return {
        text: `${code}${isHalfDay ? '½' : ''}`,
        title: `${code === 'SL' ? 'Sick' : 'Casual'} leave${isHalfDay ? ' (half day)' : ''}`,
      };
    }

    if (!record) return { text: '—', title: 'No attendance recorded' };
    const code = record.status === 'present' ? 'P' : 'A';
    const halfDay = record.portion === 0.5;
    return {
      text: `${code}${halfDay ? '½' : ''}`,
      title: `${record.status === 'present' ? 'Present' : 'Absent'}${halfDay ? ' (half day)' : ''}`,
    };
  };

  const setMonthPart = (year: number, month: number) => {
    setVisibleMonth(new Date(year, month, 1));
  };
  const years = Array.from(
    { length: 11 },
    (_, index) => new Date().getFullYear() - 5 + index
  );
  const monthLabel = format(visibleMonth, 'MMMM yyyy');
  const report: MonthlyAttendanceReport | null = selectedSummary
    ? {
        employeeName: selectedSummary.employee.name,
        employeeId: selectedSummary.employee.employeeId,
        monthLabel,
        generatedAt: format(new Date(), 'dd MMM yyyy, h:mm a'),
        attendanceRatio: selectedSummary.summary.workdays
          ? (selectedSummary.summary.presentDays / selectedSummary.summary.workdays) * 100
          : 0,
        workdays: selectedSummary.summary.workdays,
        presentDays: selectedSummary.summary.presentDays,
        absentDays: selectedSummary.summary.absentDays,
        sickLeaveDays: selectedSummary.summary.sickLeaveDays,
        casualLeaveDays: selectedSummary.summary.casualLeaveDays,
        holidays: holidayList.map((holiday) => ({
          date: format(holiday.date, 'dd MMM yyyy'),
          name: holiday.name,
        })),
        dailyRecords: days.map((date) => {
          const status = getCellStatus(selectedEmployeeEmail, date);
          return {
            date: format(date, 'dd MMM yyyy'),
            day: format(date, 'EEEE'),
            status: status.text,
            details: status.title,
          };
        }),
        leaveRequests: (leavesByEmployee.get(selectedEmployeeEmail) || [])
          .filter(
            (leave) =>
              leave.startDate <= dateKey(monthEnd) &&
              leave.endDate >= dateKey(monthStart)
          )
          .map((leave) => ({
            leaveType: leave.leaveType,
            status: leave.status,
            startDate: leave.startDate,
            endDate: leave.endDate,
            halfDay: leave.halfDay,
          })),
      }
    : null;

  const handlePrintReport = () => {
    if (!report) return;
    window.print();
  };

  const handleDownloadReport = async () => {
    if (!report) return;
    setReportError(null);
    try {
      const { downloadMonthlyAttendancePdf } = await import(
        '../../services/attendanceReport'
      );
      downloadMonthlyAttendancePdf(report);
    } catch (cause) {
      console.error('Could not generate attendance PDF:', cause);
      setReportError(
        cause instanceof Error
          ? `Could not download the PDF: ${cause.message}`
          : 'Could not download the PDF.'
      );
    }
  };

  return (
    <div className="overflow-hidden rounded-3xl border border-sky-100 bg-slate-50 shadow-sm dark:border-slate-800 dark:bg-slate-950">
      <style>{`
        @media screen {
          .attendance-print-sheet { display: none !important; }
        }
        @media print {
          @page { size: A4 portrait; margin: 14mm; }
          body * { visibility: hidden !important; }
          .attendance-print-sheet,
          .attendance-print-sheet * { visibility: visible !important; }
          .attendance-print-sheet {
            display: block !important;
            position: fixed !important;
            inset: 0 !important;
            width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
            background: #fff !important;
            color: #0f172a !important;
            font-family: Arial, sans-serif !important;
          }
          .attendance-print-sheet table { width: 100%; border-collapse: collapse; }
          .attendance-print-sheet th {
            background: #1e40af !important;
            color: #fff !important;
            padding: 5px;
            text-align: left;
          }
          .attendance-print-sheet td {
            border-bottom: 1px solid #e2e8f0;
            padding: 4px 5px;
            color: #0f172a !important;
          }
          .attendance-print-sheet tr { break-inside: avoid; page-break-inside: avoid; }
          .attendance-print-sheet thead { display: table-header-group; }
          .attendance-print-sheet .print-summary {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 8px;
            margin: 14px 0;
          }
          .attendance-print-sheet .print-metric {
            border: 1px solid #cbd5e1;
            border-radius: 6px;
            padding: 8px;
          }
          .attendance-print-sheet h1 { font-size: 22px; margin: 0 0 4px; }
          .attendance-print-sheet h2 {
            border-bottom: 2px solid #1e40af;
            font-size: 13px;
            margin: 16px 0 7px;
            padding-bottom: 4px;
          }
          .attendance-print-sheet p { margin: 3px 0; }
        }
      `}</style>
      <header className="flex flex-wrap items-center gap-3 bg-sky-500 px-5 py-4 text-white sm:px-7">
        <span className="text-2xl font-black text-amber-200" aria-hidden="true">»</span>
        <div>
          <h1 className="text-xl font-extrabold sm:text-2xl">Employee Attendance Tracker</h1>
          <p className="mt-1 text-xs text-sky-50">
            Monthly attendance records for all employees
          </p>
        </div>
      </header>

      <div className="grid gap-5 p-4 lg:grid-cols-[minmax(0,1fr)_290px] sm:p-6">
        <main className="min-w-0 space-y-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <MetricCard
              icon={<Users className="h-5 w-5" />}
              label="Number of employees"
              value={`${EMPLOYEE_ACCOUNTS.length} People`}
              color="sky"
            />
            <MetricCard
              icon={<CalendarDays className="h-5 w-5" />}
              label="Present today"
              value={`${presentToday.toFixed(1)} / ${EMPLOYEE_ACCOUNTS.length}`}
              color="emerald"
            />
            <MetricCard
              icon={<span className="text-lg font-bold">%</span>}
              label="Monthly attendance ratio"
              value={`${attendanceRatio.toFixed(1)}%`}
              color="amber"
            />
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-800 dark:text-white">
                  Daily attendance statistics
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Present employees per workday · {format(visibleMonth, 'MMMM yyyy')}
                </p>
              </div>
              <div
                className="flex h-14 w-14 flex-shrink-0 flex-col items-center justify-center rounded-full text-xs font-bold text-slate-700 dark:text-white"
                style={{
                  background: `conic-gradient(#facc15 ${attendanceRatio}%, #e2e8f0 0)`,
                }}
                aria-label={`Monthly attendance ratio ${attendanceRatio.toFixed(1)} percent`}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white dark:bg-slate-900">
                  {attendanceRatio.toFixed(0)}%
                </span>
              </div>
            </div>
            <div className="flex h-24 items-end gap-1 border-b border-l border-slate-200 px-1 dark:border-slate-700">
              {dailyPresentTotals.map(({ date, count }) => (
                <div
                  key={dateKey(date)}
                  className="group relative flex h-full min-w-0 flex-1 items-end justify-center"
                  title={`${format(date, 'MMM d')}: ${count.toFixed(1)} present`}
                  aria-label={`${format(date, 'MMMM d')}: ${count.toFixed(1)} present`}
                >
                  <span
                    className={`w-full max-w-3 rounded-t-sm ${
                      workingDayKeys.has(dateKey(date)) ? 'bg-sky-300' : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                    style={{
                      height: `${Math.max(3, (count / maxDailyPresent) * 100)}%`,
                    }}
                  />
                </div>
              ))}
            </div>
            <div className="mt-1 flex justify-between text-[9px] text-slate-400">
              <span>1</span>
              <span>{Math.ceil(days.length / 2)}</span>
              <span>{days.length}</span>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <h2 className="text-sm font-bold text-slate-800 dark:text-white">
                Attendance Record
              </h2>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-500 dark:text-slate-400">
                <span><b className="text-emerald-700">P</b> Present</span>
                <span><b className="text-rose-700">A</b> Absent</span>
                <span><b className="text-amber-700">H</b> Holiday</span>
                <span><b className="text-sky-700">SL</b> Sick leave</span>
                <span><b className="text-violet-700">CL</b> Casual leave</span>
                <span><b>W</b> Weekend</span>
              </div>
            </div>
            {error && (
              <p role="alert" className="m-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
                {error}
              </p>
            )}
            {loading ? (
              <p className="p-5 text-sm text-slate-500">Loading attendance records…</p>
            ) : (
              <div className="max-h-[65vh] overflow-auto">
                <table className="min-w-max border-collapse text-center text-[11px]">
                  <thead className="sticky top-0 z-10 bg-sky-500 text-white">
                    <tr>
                      <th rowSpan={2} className="sticky left-0 z-20 min-w-16 border border-sky-400 bg-sky-500 px-2 py-2">No.</th>
                      <th rowSpan={2} className="sticky left-16 z-20 min-w-32 border border-sky-400 bg-sky-500 px-2 py-2 text-left">Name</th>
                      <th rowSpan={2} className="sticky left-48 z-20 min-w-24 border border-sky-400 bg-sky-500 px-2 py-2">ID</th>
                      {days.map((date) => (
                        <th key={dateKey(date)} rowSpan={2} className="min-w-7 border border-sky-400 px-1 py-2">
                          {format(date, 'd')}
                        </th>
                      ))}
                      <th colSpan={5} className="border border-sky-400 px-2 py-1">Totals</th>
                    </tr>
                    <tr>
                      {['P', 'A', 'H', 'SL', 'CL'].map((label) => (
                        <th key={label} className="min-w-8 border border-sky-400 px-1 py-1">{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {summaries.map(({ employee, summary }, index) => (
                      <tr
                        key={employee.email}
                        className={`border-b border-slate-100 dark:border-slate-800 ${
                          selectedEmployeeEmail === employee.email
                            ? 'bg-sky-50 dark:bg-sky-950/30'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <td className="sticky left-0 z-[1] border-r border-slate-100 bg-inherit px-2 py-2 text-slate-500 dark:border-slate-800">
                          C-{String(index + 1).padStart(4, '0')}
                        </td>
                        <td className="sticky left-16 z-[1] border-r border-slate-100 bg-inherit px-2 py-2 text-left font-semibold dark:border-slate-800">
                          <button
                            type="button"
                            onClick={() => setSelectedEmployeeEmail(employee.email)}
                            className="text-sky-700 hover:underline dark:text-sky-300"
                          >
                            {employee.name}
                          </button>
                        </td>
                        <td className="sticky left-48 z-[1] border-r border-slate-100 bg-inherit px-2 py-2 font-medium text-slate-600 dark:border-slate-800 dark:text-slate-300">
                          {employee.employeeId}
                        </td>
                        {days.map((date) => {
                          const status = getCellStatus(employee.email, date);
                          return (
                            <td
                              key={dateKey(date)}
                              title={status.title}
                              aria-label={`${employee.name}, ${format(date, 'MMMM d')}: ${status.title}`}
                              className="border-r border-slate-100 px-0.5 py-1 dark:border-slate-800"
                            >
                              <span className={`inline-flex min-w-5 justify-center rounded px-0.5 py-1 font-semibold ${getStatusStyle(status.text)}`}>
                                {status.text}
                              </span>
                            </td>
                          );
                        })}
                        <td className="border-l border-slate-200 px-1 py-1 font-semibold text-emerald-700 dark:border-slate-700 dark:text-emerald-300">{summary.presentDays.toFixed(1)}</td>
                        <td className="px-1 py-1 font-semibold text-rose-700 dark:text-rose-300">{summary.absentDays.toFixed(1)}</td>
                        <td className="px-1 py-1 text-amber-700 dark:text-amber-300">{holidayList.length}</td>
                        <td className="px-1 py-1 text-sky-700 dark:text-sky-300">{summary.sickLeaveDays.toFixed(1)}</td>
                        <td className="px-1 py-1 text-violet-700 dark:text-violet-300">{summary.casualLeaveDays.toFixed(1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </main>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-sm font-bold text-slate-800 dark:text-white">Calendar period</h2>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Month
                <select
                  value={visibleMonth.getMonth()}
                  onChange={(event) => setMonthPart(visibleMonth.getFullYear(), Number(event.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {Array.from({ length: 12 }, (_, month) => (
                    <option key={month} value={month}>{format(new Date(2020, month, 1), 'MMMM')}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Year
                <select
                  value={visibleMonth.getFullYear()}
                  onChange={(event) => setMonthPart(Number(event.target.value), visibleMonth.getMonth())}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {years.map((year) => <option key={year} value={year}>{year}</option>)}
                </select>
              </label>
            </div>
            <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 p-1 dark:bg-slate-800">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setVisibleMonth((month) => startOfMonth(addMonths(month, -1)))}
                className="rounded-md p-2 text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {format(visibleMonth, 'MMMM yyyy')}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setVisibleMonth((month) => startOfMonth(addMonths(month, 1)))}
                className="rounded-md p-2 text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-bold text-slate-800 dark:text-white">Employee Query</h2>
            <label className="mt-3 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Employee
              <select
                value={selectedEmployeeEmail}
                onChange={(event) => setSelectedEmployeeEmail(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2.5 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {EMPLOYEE_ACCOUNTS.map((employee) => (
                  <option key={employee.email} value={employee.email}>
                    {employee.name} ({employee.employeeId})
                  </option>
                ))}
              </select>
            </label>
            {selectedSummary && (
              <>
                <div className="mt-4 rounded-xl border border-sky-100 bg-sky-50 p-3 dark:border-sky-900 dark:bg-sky-950/30">
                  <p className="font-bold text-slate-800 dark:text-white">{selectedSummary.employee.name}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Employee No. · {selectedSummary.employee.employeeId}
                  </p>
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                    Attendance ratio · {selectedSummary.summary.workdays
                      ? ((selectedSummary.summary.presentDays / selectedSummary.summary.workdays) * 100).toFixed(1)
                      : '0.0'}%
                  </p>
                </div>
                <dl className="mt-3 space-y-2 text-xs">
                  <SummaryLine label="Present" value={selectedSummary.summary.presentDays.toFixed(1)} />
                  <SummaryLine label="Absent" value={selectedSummary.summary.absentDays.toFixed(1)} />
                  <SummaryLine label="Holiday" value={String(holidayList.length)} />
                  <SummaryLine label="Sick leave" value={selectedSummary.summary.sickLeaveDays.toFixed(1)} />
                  <SummaryLine label="Casual leave" value={selectedSummary.summary.casualLeaveDays.toFixed(1)} />
                </dl>
                <div className="mt-4 grid grid-cols-2 gap-2 print:hidden">
                  <button
                    type="button"
                    onClick={handlePrintReport}
                    disabled={!report}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Printer className="h-4 w-4" />
                    Print
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadReport}
                    disabled={!report}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Download className="h-4 w-4" />
                    PDF
                  </button>
                </div>
                {reportError && (
                  <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-2 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                    {reportError}
                  </p>
                )}
              </>
            )}
          </section>
        </aside>
      </div>
      {report && (
        <MonthlyAttendancePrintSheet report={report} />
      )}
    </div>
  );
};

interface MetricCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: 'sky' | 'emerald' | 'amber';
}

const METRIC_COLOR: Record<MetricCardProps['color'], string> = {
  sky: 'text-sky-700 bg-sky-50 dark:text-sky-300 dark:bg-sky-950/40',
  emerald: 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/40',
  amber: 'text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-950/40',
};

const MetricCard: React.FC<MetricCardProps> = ({ icon, label, value, color }) => (
  <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
    <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${METRIC_COLOR[color]}`}>
      {icon}
    </span>
    <div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-0.5 text-sm font-bold text-slate-800 dark:text-white">{value}</p>
    </div>
  </div>
);

const SummaryLine: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex items-center justify-between border-b border-dotted border-slate-200 pb-1 text-slate-600 last:border-0 dark:border-slate-700 dark:text-slate-300">
    <dt>{label}</dt>
    <dd className="font-semibold text-slate-800 dark:text-white">{value}</dd>
  </div>
);

const MonthlyAttendancePrintSheet: React.FC<{
  report: MonthlyAttendanceReport;
}> = ({ report }) => (
  <article className="attendance-print-sheet p-6 text-slate-900">
    <header className="border-b-4 border-blue-800 pb-3">
      <h1>Employee Monthly Attendance Report</h1>
      <p className="text-sm font-semibold">{report.monthLabel}</p>
      <p className="mt-2 text-sm">
        Employee: <strong>{report.employeeName}</strong>
        {'  |  '}Employee ID: <strong>{report.employeeId}</strong>
      </p>
      <p className="text-xs text-slate-500">Generated {report.generatedAt}</p>
    </header>

    <section className="print-summary">
      <PrintMetric label="Present days" value={report.presentDays.toFixed(1)} />
      <PrintMetric label="Absent days" value={report.absentDays.toFixed(1)} />
      <PrintMetric label="Attendance ratio" value={`${report.attendanceRatio.toFixed(1)}%`} />
      <PrintMetric label="Approved sick leave" value={report.sickLeaveDays.toFixed(1)} />
      <PrintMetric label="Approved casual leave" value={report.casualLeaveDays.toFixed(1)} />
      <PrintMetric label="Government holidays" value={String(report.holidays.length)} />
    </section>
    <p className="text-xs">Scheduled workdays: {report.workdays}</p>

    <section>
      <h2>Daily attendance</h2>
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Day</th>
            <th>Status</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          {report.dailyRecords.map((record) => (
            <tr key={record.date}>
              <td>{record.date}</td>
              <td>{record.day}</td>
              <td>{record.status.replace('½', ' half').replace('—', 'No record')}</td>
              <td>{record.details}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>

    <section>
      <h2>Government holidays</h2>
      {report.holidays.length > 0 ? (
        <ul className="list-disc pl-5 text-xs">
          {report.holidays.map((holiday) => (
            <li key={`${holiday.date}-${holiday.name}`}>
              {holiday.date} - {holiday.name}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs">No listed government holidays this month.</p>
      )}
    </section>

    <section>
      <h2>Leave requests during this month</h2>
      {report.leaveRequests.length > 0 ? (
        <table>
          <thead>
            <tr>
              <th>Leave type</th>
              <th>Dates</th>
              <th>Duration</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {report.leaveRequests.map((leave, index) => (
              <tr key={`${leave.startDate}-${leave.endDate}-${index}`}>
                <td>{leave.leaveType === 'sick' ? 'Sick' : 'Casual'}</td>
                <td>{leave.startDate} to {leave.endDate}</td>
                <td>{leave.halfDay ? 'Half day' : 'Full day(s)'}</td>
                <td>{leave.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-xs">No leave requests overlap this month.</p>
      )}
    </section>
  </article>
);

const PrintMetric: React.FC<{ label: string; value: string }> = ({
  label,
  value,
}) => (
  <div className="print-metric">
    <p className="text-[9px] font-semibold uppercase tracking-wide text-slate-500">
      {label}
    </p>
    <p className="mt-1 text-base font-bold">{value}</p>
  </div>
);

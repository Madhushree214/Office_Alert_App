import React, { FormEvent, useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  onSnapshot,
  query,
  updateDoc,
  where,
  doc,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { format, isAfter, parseISO } from 'date-fns';
import { Check, ClipboardList, X } from 'lucide-react';
import { db } from '../../services/firebase';
import { getAccountName, UserRole } from '../../constants/accounts';

type LeaveType = 'sick' | 'casual';
type LeaveStatus = 'pending' | 'Leave Approved' | 'Rejected';

interface LeaveRequest {
  id: string;
  employeeEmail: string;
  employeeName: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  halfDay: boolean;
  status: LeaveStatus;
  submittedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  adminComment?: string;
}

interface LeaveRequestsViewProps {
  user: User;
  role: UserRole;
}

export const LeaveRequestsView: React.FC<LeaveRequestsViewProps> = ({ user, role }) => {
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [leaveType, setLeaveType] = useState<LeaveType>('casual');
  const [startDate, setStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [halfDay, setHalfDay] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user.email) {
      setError('The signed-in account does not have an email address.');
      setLoading(false);
      return;
    }

    const requestsRef = collection(db, 'leaveRequests');
    const requestsQuery = role === 'admin'
      ? requestsRef
      : query(requestsRef, where('employeeEmail', '==', user.email.toLowerCase()));

    return onSnapshot(
      requestsQuery,
      (snapshot) => {
        const items = snapshot.docs.map((request) => ({
          ...request.data(),
          id: request.id,
        })) as LeaveRequest[];
        items.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
        setRequests(items);
        setError(null);
        setLoading(false);
      },
      (cause) => {
        setError(cause.message || 'Could not load leave requests.');
        setLoading(false);
      }
    );
  }, [role, user.email]);

  const handleSubmitRequest = async (event: FormEvent) => {
    event.preventDefault();
    if (!user.email || isAfter(parseISO(startDate), parseISO(endDate))) {
      setError('Choose a valid leave date range.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await addDoc(collection(db, 'leaveRequests'), {
        employeeEmail: user.email.toLowerCase(),
        employeeName: getAccountName(user.email),
        leaveType,
        startDate,
        endDate: halfDay ? startDate : endDate,
        halfDay,
        status: 'pending',
        submittedAt: new Date().toISOString(),
      });
      setStartDate(format(new Date(), 'yyyy-MM-dd'));
      setEndDate(format(new Date(), 'yyyy-MM-dd'));
      setHalfDay(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not submit the leave request.');
    } finally {
      setSaving(false);
    }
  };

  const handleReview = async (request: LeaveRequest, status: 'Leave Approved' | 'Rejected') => {
    if (!user.email || request.status !== 'pending') return;
    setError(null);
    try {
      await updateDoc(doc(db, 'leaveRequests', request.id), {
        status,
        reviewedBy: user.email.toLowerCase(),
        reviewedAt: new Date().toISOString(),
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not review this leave request.');
    }
  };

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          {role === 'admin' ? 'Leave Requests' : 'Apply Leave'}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {role === 'admin'
            ? 'Review employee leave requests and record approval decisions.'
            : 'Submit casual or sick leave and track its approval status.'}
        </p>
      </header>

      {role === 'employee' && (
        <form
          onSubmit={handleSubmitRequest}
          className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:grid-cols-2"
        >
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Leave type *
            <select
              value={leaveType}
              onChange={(event) => setLeaveType(event.target.value as LeaveType)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="casual">Casual leave</option>
              <option value="sick">Sick leave</option>
            </select>
          </label>
          <label className="flex items-center gap-2 self-end rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={halfDay}
              onChange={(event) => {
                setHalfDay(event.target.checked);
                if (event.target.checked) setEndDate(startDate);
              }}
            />
            Half-day leave (0.5 day)
          </label>
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            From *
            <input
              type="date"
              required
              min={format(new Date(), 'yyyy-MM-dd')}
              value={startDate}
              onChange={(event) => {
                setStartDate(event.target.value);
                if (halfDay) setEndDate(event.target.value);
                else if (isAfter(parseISO(event.target.value), parseISO(endDate))) {
                  setEndDate(event.target.value);
                }
              }}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            To *
            <input
              type="date"
              required
              min={startDate}
              value={endDate}
              disabled={halfDay}
              onChange={(event) => setEndDate(event.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60 md:col-span-2 md:justify-self-end"
          >
            {saving ? 'Submitting…' : 'Submit leave request'}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading leave requests…</p>
      ) : requests.length > 0 ? (
        <ul className="space-y-3">
          {requests.map((request) => (
            <li
              key={request.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
                    <ClipboardList className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="font-bold capitalize text-slate-900 dark:text-white">
                      {request.leaveType} leave{request.halfDay ? ' · Half day' : ''}
                    </h2>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      {request.startDate === request.endDate
                        ? format(parseISO(request.startDate), 'EEE, MMM d, yyyy')
                        : `${format(parseISO(request.startDate), 'MMM d, yyyy')} – ${format(parseISO(request.endDate), 'MMM d, yyyy')}`}
                    </p>
                    {role === 'admin' && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {request.employeeName} · {request.employeeEmail}
                      </p>
                    )}
                    {request.reviewedBy && (
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        Reviewed by {request.reviewedBy}
                      </p>
                    )}
                  </div>
                </div>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    request.status === 'Leave Approved'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : request.status === 'Rejected'
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                  }`}
                >
                  {request.status === 'Leave Approved' ? 'Leave Approved' : request.status}
                </span>
              </div>

              {role === 'admin' && request.status === 'pending' && (
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => void handleReview(request, 'Rejected')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/40"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleReview(request, 'Leave Approved')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
          {role === 'admin' ? 'There are no leave requests to review.' : 'You have not submitted any leave requests.'}
        </p>
      )}
    </div>
  );
};

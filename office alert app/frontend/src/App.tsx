/**
 * Office Alert & Reminder Application - Root App Component
 * Cross-Platform Desktop (Tauri v2) & Mobile (Capacitor v6) Responsive Architecture.
 * Featuring Reusable Visual Hero Banners, Category Thumbnails, Avatars, and Split-Screen Auth.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  setDoc,
  updateDoc,
  runTransaction,
} from 'firebase/firestore';
import { auth, db } from './services/firebase';
import { Reminder, TaskLog } from './types/reminder';
import { PublicBirthday } from './types/publicBirthday';
import {
  getRoleForEmail,
} from './constants/accounts';
import { notificationManager } from './services/notificationManager';
import { soundService } from './services/soundService';
import { completeTaskInstance } from './services/recurrenceEngine';
import { migrateDemoRemindersToAdmin } from './services/demoReminderMigration';
import { subscribeToActiveDevices } from './services/devicePresence';
import { getLeadAlertOffsets, getPrimaryLeadAlertOffset } from './utils/leadAlerts';
import { getReminderQueueMetrics } from './utils/reminderQueueMetrics';
import { getReminderDueDate } from './utils/reminderDates';
import { deleteCompletedHistoryRecords } from './services/historyCleanup';
import { ensureMonthlyBillsOnFifth } from './services/monthlyBillSchedule';
import { syncPublicBirthdays } from './services/publicBirthdayCalendar';
import {
  checkAndMarkPasswordReminder,
  recordPasswordChange,
} from './services/passwordReminder';
import {
  AppRoute,
  getAppPath,
  getAppPathFromLocation,
  getDefaultRouteForRole,
  isAppRoute,
  isRouteAllowedForRole,
} from './utils/appRoutes';

import { PageHeroBanner } from './components/common/PageHeroBanner';
import { UserAvatar } from './components/common/UserAvatar';
import { DashboardSummary } from './components/dashboard/DashboardSummary';
import { CalendarDateDetails } from './components/dashboard/CalendarDateDetails';
import { DailyAlertSections } from './components/dashboard/DailyAlertSections';
import {
  GovernmentHolidayCalendar,
  GovernmentHolidayMiniCard,
} from './components/dashboard/GovernmentHolidayCalendar';
import { ReminderListView, TaskTab } from './components/reminders/ReminderListView';
import { ReminderFormModal } from './components/reminders/ReminderFormModal';
import { ActiveAlertOverlay } from './components/reminders/ActiveAlertOverlay';
import { LoginSplitScreen } from './components/auth/LoginSplitScreen';
import { CompletedHistoryView } from './components/history/CompletedHistoryView';
import { SettingsView } from './components/settings/SettingsView';
import { SendMessagesView } from './components/messages/SendMessagesView';
import { ChangePasswordModal } from './components/auth/ChangePasswordModal';
import { AssetsView } from './components/staff/AssetsView';
import { AttendanceView } from './components/staff/AttendanceView';
import { LeaveRequestsView } from './components/staff/LeaveRequestsView';
import { PAGE_BANNERS } from './constants/visualAssets';

import { addDays } from 'date-fns';
import {
  Bell,
  Plus,
  Moon,
  Sun,
  LogOut,
  CheckCircle2,
  ClockAlert,
  Volume2,
  VolumeX,
  LayoutDashboard,
  Settings,
  History,
  Send,
  CalendarDays,
  ClipboardCheck,
  Package,
  Users,
  KeyRound,
  ChevronsLeft,
  ChevronsRight,
  type LucideIcon,
} from 'lucide-react';

export type { AppRoute } from './utils/appRoutes';

const LAST_APP_ROUTE_KEY = 'office_alert_last_app_route';

interface NavigationItem {
  id: AppRoute;
  label: string;
  icon: LucideIcon;
}

const ADMIN_NAV_ITEMS: NavigationItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'reminders', label: 'Reminders & Schedules', icon: Bell },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'attendance', label: 'Attendance', icon: Users },
  { id: 'leave', label: 'Leave Requests', icon: ClipboardCheck },
  { id: 'sendMessages', label: 'Send Msgs', icon: Send },
  { id: 'assets', label: 'Assets', icon: Package },
  { id: 'history', label: 'History and Milestones', icon: History },
  { id: 'settings', label: 'System Settings', icon: Settings },
];

const EMPLOYEE_NAV_ITEMS: NavigationItem[] = [
  { id: 'attendance', label: 'Attendance', icon: Users },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'leave', label: 'Apply Leave', icon: ClipboardCheck },
];

function getSavedAppRoute(): AppRoute {
  const savedPath = sessionStorage.getItem(LAST_APP_ROUTE_KEY);
  const savedRoute = savedPath ? getAppPathFromLocation(savedPath) : null;
  return savedRoute && isAppRoute(savedRoute) ? savedRoute : 'dashboard';
}

function isDirectLoginNavigation(): boolean {
  if (getAppPathFromLocation(window.location.pathname) !== 'login') return false;
  const navigation = performance.getEntriesByType(
    'navigation'
  )[0] as PerformanceNavigationTiming | undefined;
  return !navigation || navigation.type === 'navigate';
}

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const userRole = getRoleForEmail(user?.email);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeDeviceCount, setActiveDeviceCount] = useState<number | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const loginSignOutInProgress = useRef(false);

  // App routing and data state
  const [currentRoute, setCurrentRoute] = useState<AppRoute>(() => {
    const path = getAppPathFromLocation(window.location.pathname);
    return path && isAppRoute(path) ? path : 'dashboard';
  });
  const loginReturnRoute = useRef<AppRoute>(getSavedAppRoute());
  const isInitialManualLogin = useRef(isDirectLoginNavigation());
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [sharedBirthdays, setSharedBirthdays] = useState<PublicBirthday[]>([]);
  const [sharedCalendarError, setSharedCalendarError] = useState<string | null>(null);
  const [taskLogs, setTaskLogs] = useState<TaskLog[]>([]);
  const [activeTab, setActiveTab] = useState<TaskTab>('all');
  const [dashboardTab, setDashboardTab] = useState<TaskTab>('pending');
  const [selectedScheduleDate, setSelectedScheduleDate] = useState<Date | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);
  const [darkMode, setDarkMode] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [seedNotice, setSeedNotice] = useState<string | null>(null);
  const [seedError, setSeedError] = useState<string | null>(null);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [passwordReminderDue, setPasswordReminderDue] = useState(false);
  const [passwordReminderError, setPasswordReminderError] = useState<string | null>(null);
  const navigationItems = userRole === 'employee' ? EMPLOYEE_NAV_ITEMS : ADMIN_NAV_ITEMS;

  const navigateToRoute = (route: AppRoute, dateFilter?: Date) => {
    const allowedRoute = userRole && !isRouteAllowedForRole(userRole, route)
      ? getDefaultRouteForRole(userRole)
      : route;
    setSelectedScheduleDate(dateFilter || null);
    if (dateFilter) {
      setActiveTab('date');
    } else if (activeTab === 'date') {
      setActiveTab('all');
    }
    setCurrentRoute(allowedRoute);
    loginReturnRoute.current = allowedRoute;
    isInitialManualLogin.current = false;
    sessionStorage.setItem(LAST_APP_ROUTE_KEY, getAppPath(allowedRoute));
    const path = getAppPath(allowedRoute);
    if (window.location.pathname !== path) {
      window.history.pushState(null, '', path);
    }
  };

  useEffect(() => {
    const syncRouteFromLocation = () => {
      if (authLoading) return;
      const path = getAppPathFromLocation(window.location.pathname);

      if (path === 'login') {
        if (user) {
          if (isInitialManualLogin.current && !loginSignOutInProgress.current) {
            loginSignOutInProgress.current = true;
            void signOut(auth)
              .catch((error: unknown) => {
                setAuthError(
                  error instanceof Error
                    ? `Could not end the saved session: ${error.message}`
                    : 'Could not end the saved session.'
                );
              })
              .finally(() => {
                loginSignOutInProgress.current = false;
              });
          } else if (!isInitialManualLogin.current) {
            const returnRoute =
              userRole && isRouteAllowedForRole(userRole, loginReturnRoute.current)
                ? loginReturnRoute.current
                : userRole
                  ? getDefaultRouteForRole(userRole)
                  : 'dashboard';
            const returnPath = getAppPath(returnRoute);
            window.history.replaceState(null, '', returnPath);
            setCurrentRoute(returnRoute);
          }
        }
        return;
      }

      loginSignOutInProgress.current = false;
      if (!user) {
        if (path && isAppRoute(path)) {
          loginReturnRoute.current = path;
          sessionStorage.setItem(LAST_APP_ROUTE_KEY, getAppPath(path));
        }
        window.history.replaceState(null, '', getAppPath('login'));
        return;
      }

      if (!userRole || !path || !isRouteAllowedForRole(userRole, path)) {
        const defaultRoute = userRole ? getDefaultRouteForRole(userRole) : 'dashboard';
        loginReturnRoute.current = defaultRoute;
        sessionStorage.setItem(LAST_APP_ROUTE_KEY, getAppPath(defaultRoute));
        window.history.replaceState(null, '', getAppPath(defaultRoute));
        setCurrentRoute(defaultRoute);
      } else {
        loginReturnRoute.current = path;
        sessionStorage.setItem(LAST_APP_ROUTE_KEY, getAppPath(path));
        setCurrentRoute(path);
      }
    };

    syncRouteFromLocation();
    window.addEventListener('popstate', syncRouteFromLocation);
    return () => window.removeEventListener('popstate', syncRouteFromLocation);
  }, [authLoading, user, userRole]);

  // Initialize Dark Mode class on HTML
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // Request notifications permission on boot
  useEffect(() => {
    notificationManager.requestPermissions();
  }, []);

  // Only explicitly allowlisted admin and employee accounts may enter the app.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        localStorage.removeItem('office_alert_demo_user');
        setUser(null);
        setAuthError(null);
        setAuthLoading(false);
        return;
      }

      const currentUserRole = getRoleForEmail(currentUser.email);
      if (!currentUserRole) {
        setUser(null);
        setAuthError('This email is not on the authorized admin or employee account list.');
        try {
          await signOut(auth);
        } catch (error) {
          console.error('Could not sign out an unauthorized account:', error);
        }
        setAuthLoading(false);
        return;
      }

      if (currentUserRole === 'admin') {
        try {
          const migratedCount = await migrateDemoRemindersToAdmin(currentUser.uid);
          if (migratedCount > 0) {
            setSeedNotice(`Synced ${migratedCount} reminders from this device to the Admin account.`);
            setTimeout(() => setSeedNotice(null), 6000);
          }
        } catch (error) {
          setSeedError(
            error instanceof Error
              ? `Could not sync this device’s saved reminders: ${error.message}`
              : 'Could not sync this device’s saved reminders.'
          );
        }
      }
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user || userRole !== 'admin') {
      setActiveDeviceCount(null);
      return;
    }

    return subscribeToActiveDevices(
      user.uid,
      notificationManager.getPlatform(),
      setActiveDeviceCount
    );
  }, [user, userRole]);

  useEffect(() => {
    if (!user) {
      setPasswordReminderDue(false);
      setPasswordReminderError(null);
      return;
    }

    let active = true;
    setPasswordReminderDue(false);
    setPasswordReminderError(null);
    checkAndMarkPasswordReminder(user)
      .then((due) => {
        if (active) setPasswordReminderDue(due);
      })
      .catch((cause: unknown) => {
        console.error('Could not check the password reminder schedule:', cause);
        if (active) {
          setPasswordReminderError(
            cause instanceof Error
              ? `Could not check the password reminder schedule: ${cause.message}`
              : 'Could not check the password reminder schedule. Please contact your administrator.'
          );
        }
      });

    return () => {
      active = false;
    };
  }, [user]);

  // Real-time Firestore Sync & Local Offline Scheduler
  useEffect(() => {
    if (!user || userRole !== 'admin') {
      setReminders([]);
      setTaskLogs([]);
      return;
    }

    // Connect cross-device alert sync listener
    const stopSync = notificationManager.setupRealtimeAlertSync(user.uid);

    // Query active user reminders
    const remindersRef = collection(db, 'users', user.uid, 'reminders');
    const q = query(remindersRef, where('isDeleted', '==', false));
    let billScheduleSyncInProgress = false;
    let birthdaySyncQueue: Promise<void> = Promise.resolve();
    let isActive = true;

    const unsubscribeFirestore = onSnapshot(
      q,
      (snapshot) => {
        const items: Reminder[] = [];
        snapshot.forEach((docSnap) => {
          items.push({ ...docSnap.data(), id: docSnap.id } as Reminder);
        });

        // Sort: scheduled date ascending
        items.sort(
          (a, b) => getReminderDueDate(a).getTime() - getReminderDueDate(b).getTime()
        );

        setReminders(items);
        birthdaySyncQueue = birthdaySyncQueue
          .then(() => syncPublicBirthdays(user.uid, items))
          .then(() => {
            if (isActive) setSharedCalendarError(null);
          })
          .catch((error: unknown) => {
            console.error('Could not sync public birthday events:', error);
            if (isActive) {
              const detail = error instanceof Error ? ` ${error.message}` : '';
              const permissionDenied =
                error instanceof Error &&
                'code' in error &&
                error.code === 'permission-denied';
              setSharedCalendarError(permissionDenied
                ? `Firestore denied birthday sync. Deploy the updated rules with "npm run firebase:deploy:rules", then refresh.${detail}`
                : `Could not sync birthdays to the employee calendar.${detail}`);
            }
          });
        if (!billScheduleSyncInProgress) {
          billScheduleSyncInProgress = true;
          void ensureMonthlyBillsOnFifth(
            user.uid,
            items,
            new Date(),
            notificationManager.getDeviceId()
          )
            .then(({ updatedCount, createdOfficeRent }) => {
              setSeedError(null);
              const notices = [];
              if (updatedCount > 0) {
                notices.push(
                  `Updated ${updatedCount} monthly bill reminder${updatedCount === 1 ? '' : 's'} to the 5th.`
                );
              }
              if (createdOfficeRent) {
                notices.push('Added the missing Office Rent reminder for the 5th.');
              }
              if (notices.length > 0) {
                setSeedNotice(notices.join(' '));
                setTimeout(() => setSeedNotice(null), 6000);
              }
            })
            .catch((error: unknown) => {
              const detail =
                error instanceof Error ? ` ${error.message}` : '';
              setSeedError(
                `Could not update monthly bill reminders to the 5th.${detail}`
              );
            })
            .finally(() => {
              billScheduleSyncInProgress = false;
            });
        }
      },
      (err) => {
        console.warn('Firestore snapshot notice (may be offline / rule sync):', err);
      }
    );
    const completedLogsQuery = query(
      collection(db, 'users', user.uid, 'task_logs'),
      where('action', '==', 'completed')
    );
    const unsubscribeTaskLogs = onSnapshot(
      completedLogsQuery,
      (snapshot) => {
        setTaskLogs(snapshot.docs.map((log) => log.data() as TaskLog));
      },
      (err) => {
        console.warn('Could not load completion history:', err);
      }
    );

    return () => {
      isActive = false;
      stopSync();
      unsubscribeFirestore();
      unsubscribeTaskLogs();
    };
  }, [user, userRole]);

  useEffect(() => {
    if (!user || userRole !== 'employee') {
      setSharedBirthdays([]);
      return;
    }

    setSharedCalendarError(null);
    return onSnapshot(
      collection(db, 'publicBirthdays'),
      (snapshot) => {
        const birthdays = snapshot.docs.flatMap((birthday) => {
          const data = birthday.data();
          if (
            typeof data.title !== 'string' ||
            typeof data.month !== 'number' ||
            typeof data.day !== 'number'
          ) {
            return [];
          }

          return [{
            id: birthday.id,
            title: data.title,
            month: data.month,
            day: data.day,
          }];
        });
        setSharedBirthdays(birthdays);
        setSharedCalendarError(null);
      },
      (error) => {
        console.error('Could not load employee calendar birthdays:', error);
        setSharedCalendarError(
          'Could not load birthdays. Confirm the latest Firestore rules are deployed.'
        );
      }
    );
  }, [user, userRole]);

  const handleSignOut = async () => {
    localStorage.removeItem('office_alert_demo_user');
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Could not sign out:', error);
    }
  };

  const handlePasswordChanged = async () => {
    if (!user) {
      throw new Error('Sign in before saving the password reminder schedule.');
    }
    await recordPasswordChange(user);
    setPasswordReminderDue(false);
    setPasswordReminderError(null);
  };

  // Firebase email/password is the only supported sign-in method.
  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!getRoleForEmail(email)) {
      setAuthError('This email is not on the authorized admin or employee account list.');
      return;
    }

    const apiKey = import.meta.env.VITE_FIREBASE_API_KEY || '';
    if (!apiKey || apiKey.includes('your_api_key') || apiKey.includes('placeholder')) {
      setAuthError('Firebase is not configured. Set valid Firebase credentials to sign in; Demo Mode is disabled.');
      return;
    }

    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        email.trim().toLowerCase(),
        password
      );
      const role = getRoleForEmail(credential.user.email);
      if (!role) {
        await signOut(auth);
        throw new Error('This email is not on the authorized admin or employee account list.');
      }
      navigateToRoute(getDefaultRouteForRole(role));
    } catch (err: unknown) {
      const errorCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String(err.code)
          : '';
      if (
        errorCode === 'auth/invalid-credential' ||
        errorCode === 'auth/wrong-password' ||
        errorCode === 'auth/user-not-found' ||
        errorCode === 'auth/invalid-login-credentials'
      ) {
        setAuthError(
          'Email or password is incorrect, or this account has not been created in Firebase Authentication. Ask your Firebase admin to verify the account and reset its password if needed.'
        );
      } else {
        setAuthError(err instanceof Error ? err.message : 'Firebase sign-in failed.');
      }
    }
  };

  // Save (Create / Update) Reminder
  const handleSaveReminder = async (data: Partial<Reminder>) => {
    const isLoginPath = getAppPathFromLocation(window.location.pathname) === 'login';
    if (!user || userRole !== 'admin' || isLoginPath) {
      throw new Error('Only signed-in admins can create or update reminders.');
    }
    const nowIso = new Date().toISOString();

    if (editingReminder) {
      // Update
      const scheduledAt = data.scheduledAt || editingReminder.scheduledAt;
      const leadAlertOffsets = getLeadAlertOffsets(data);
      const leadAlertMinutes = getPrimaryLeadAlertOffset(data);
      const updateData = {
        ...data,
        scheduledAt,
        leadAlertOffsets,
        leadAlertMinutes,
        nextTriggerAt: new Date(
          new Date(scheduledAt).getTime() - leadAlertMinutes * 60_000
        ).toISOString(),
        snoozedUntil: null,
        updatedAt: nowIso,
        lastUpdatedByDeviceId: notificationManager.getDeviceId(),
        version: (editingReminder.version || 1) + 1,
        ...(editingReminder.status === 'snoozed' ? { status: 'pending' as const } : {}),
      };

      try {
        const ref = doc(db, 'users', user.uid, 'reminders', editingReminder.id);
        await runTransaction(db, async (transaction) => {
          const snapshot = await transaction.get(ref);
          if (!snapshot.exists() || snapshot.data().isDeleted === true) {
            throw new Error('This reminder is no longer available. Refresh the list and try again.');
          }
          const currentVersion = snapshot.data().version;
          transaction.set(
            ref,
            {
              ...updateData,
              userId: user.uid,
              version: Number.isInteger(currentVersion) ? currentVersion + 1 : 1,
            },
            { merge: true }
          );
        });
      } catch (e) {
        console.error('Firestore update failed:', e);
        if (
          typeof e === 'object' &&
          e !== null &&
          'code' in e &&
          e.code === 'permission-denied'
        ) {
          throw new Error(
            'Firebase denied this update. Confirm that the Admin account and Firestore rules are configured correctly.'
          );
        }
        throw e;
      }
    } else {
      // Create
      const newId = `rem_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const scheduledAt = data.scheduledAt || nowIso;
      const leadAlertOffsets = getLeadAlertOffsets(data);
      const leadAlertMinutes = getPrimaryLeadAlertOffset(data);
      const newReminder: Reminder = {
        id: newId,
        userId: user.uid,
        title: data.title || 'Untitled Alert',
        description: data.description || '',
        category: data.category || 'general',
        priority: data.priority || 'medium',
        status: 'pending',
        scheduledAt,
        nextTriggerAt: new Date(
          new Date(scheduledAt).getTime() - leadAlertMinutes * 60_000
        ).toISOString(),
        leadAlertMinutes,
        leadAlertOffsets,
        isRecurring: Boolean(data.isRecurring),
        recurrence: data.recurrence || null,
        notificationConfig: data.notificationConfig || {
          soundEnabled: true,
          vibrate: true,
          sticky: false,
        },
        createdAt: nowIso,
        updatedAt: nowIso,
        createdByDeviceId: notificationManager.getDeviceId(),
        lastUpdatedByDeviceId: notificationManager.getDeviceId(),
        version: 1,
        isDeleted: false,
      };

      try {
        const ref = doc(db, 'users', user.uid, 'reminders', newId);
        await setDoc(ref, newReminder);
        setReminders((prev) => [newReminder, ...prev]);
      } catch (e) {
        console.error('Firestore create failed:', e);
        if (
          typeof e === 'object' &&
          e !== null &&
          'code' in e &&
          e.code === 'permission-denied'
        ) {
          throw new Error(
            'Firebase denied this reminder. Confirm that the Admin account and Firestore rules are configured correctly.'
          );
        }
        throw e;
      }
    }
  };

  // Mark Done
  const handleMarkDone = async (reminder: Reminder) => {
    if (!user) {
      throw new Error('Sign in before completing a reminder.');
    }
    return completeTaskInstance(
      user.uid,
      reminder.id,
      notificationManager.getDeviceId(),
      notificationManager.getPlatform(),
      undefined
    );
  };

  const handleClearHistory = async (
    taskLogIds: string[],
    completedReminderIds: string[]
  ) => {
    if (!user) {
      throw new Error('Sign in before clearing completed history.');
    }

    const selectedTaskLogIds = new Set(taskLogIds);
    const reminderIdsWithRemainingLogs = new Set(
      taskLogs
        .filter((log) => !selectedTaskLogIds.has(log.id))
        .map((log) => log.reminderId)
    );
    const candidateReminderIds = new Set(completedReminderIds);
    taskLogs
      .filter((log) => selectedTaskLogIds.has(log.id))
      .forEach((log) => candidateReminderIds.add(log.reminderId));

    const completedReminderIdsToDelete = reminders
      .filter(
        (reminder) =>
          reminder.status === 'completed' &&
          candidateReminderIds.has(reminder.id) &&
          !reminderIdsWithRemainingLogs.has(reminder.id)
      )
      .map((reminder) => reminder.id);

    await deleteCompletedHistoryRecords(
      user.uid,
      taskLogIds,
      completedReminderIdsToDelete
    );
  };

  // Soft Delete
  const handleDeleteReminder = async (reminderId: string) => {
    if (!user) {
      throw new Error('Sign in before deleting a reminder.');
    }

    const ref = doc(db, 'users', user.uid, 'reminders', reminderId);
    try {
      await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists()) {
          throw new Error('This reminder has already been deleted.');
        }
        if (snapshot.data().isDeleted === true) return;

        const currentVersion = snapshot.data().version;
        transaction.update(ref, {
          isDeleted: true,
          updatedAt: new Date().toISOString(),
          lastUpdatedByDeviceId: notificationManager.getDeviceId(),
          version: Number.isInteger(currentVersion) ? currentVersion + 1 : 1,
        });
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'permission-denied'
      ) {
        throw new Error(
          'You do not have permission to delete this alert. Confirm the Admin account and Firestore rules.'
        );
      }
      throw error;
    }
    setReminders((current) => current.filter((reminder) => reminder.id !== reminderId));
    notificationManager.cancelNotification(reminderId);
  };

  const toggleSound = () => {
    const next = !isMuted;
    soundService.setMuted(next);
    setIsMuted(next);
  };

  const reminderQueueMetrics = getReminderQueueMetrics(reminders);

  // 1. Loading Splash
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-900 text-white">
        <div className="flex flex-col items-center space-y-3">
          <Bell className="w-10 h-10 text-indigo-500 animate-bounce" />
          <span className="text-sm font-semibold tracking-wide text-slate-300">
            Initializing Office Alert Sync Engine...
          </span>
        </div>
      </div>
    );
  }

  // 2. Auth Gate - Split-Screen with Full-Height Workspace Photo
  if (!user || !userRole) {
    return (
      <LoginSplitScreen
        email={email}
        setEmail={setEmail}
        password={password}
        setPassword={setPassword}
        authError={authError}
        onEmailAuth={handleEmailAuth}
      />
    );
  }

  if (!isRouteAllowedForRole(userRole, currentRoute)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm font-semibold text-slate-200">
        Opening your employee workspace…
      </div>
    );
  }

  // 3. Main Application Dashboard
  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Active Non-Missable Alert Modal Overlay */}
      {userRole === 'admin' && (
        <ActiveAlertOverlay userId={user.uid} onComplete={handleMarkDone} />
      )}

      {/* Reminder Create/Edit Modal */}
      {userRole === 'admin' && (
        <ReminderFormModal
          isOpen={isFormOpen}
          onClose={() => {
            setIsFormOpen(false);
            setEditingReminder(null);
          }}
          onSave={handleSaveReminder}
          editingReminder={editingReminder}
        />
      )}
      {isPasswordModalOpen && (
        <ChangePasswordModal
          user={user}
          onPasswordChanged={handlePasswordChanged}
          onClose={() => setIsPasswordModalOpen(false)}
        />
      )}

      {/* DESKTOP FIXED SIDEBAR (md:flex) */}
      <aside className="hidden md:flex flex-col w-64 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 justify-between">
        <div className="space-y-6">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-600/30">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight">Office Alert</h1>
              <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest">
                Enterprise Sync
              </span>
            </div>
          </div>

          {/* Desktop Primary Action (1-Click) */}
          {userRole === 'admin' && (
            <button
              onClick={() => {
                setEditingReminder(null);
                setIsFormOpen(true);
              }}
              className="flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-600/25 transition hover:bg-indigo-500 active:scale-95"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              New Reminder
            </button>
          )}

          {/* Sidebar Navigation Routes */}
          <nav className="space-y-1">
            {navigationItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentRoute === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => navigateToRoute(item.id)}
                  className={`flex items-center w-full px-3 py-2.5 text-xs font-semibold rounded-xl transition ${
                    isActive
                      ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 mr-2.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer Controls */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
            <div className="flex items-center space-x-2 truncate">
              <UserAvatar name={user.email || 'User'} size="xs" status="online" />
              <span className="truncate text-[11px]" title={user.email || ''}>
                {user.email?.split('@')[0]}
              </span>
            </div>

            <button
              onClick={toggleSound}
              className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-rose-500" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-lg bg-slate-100 px-2 py-2 text-[10px] font-semibold text-slate-700 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              title={darkMode ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
            >
              {darkMode ? <Sun className="h-4 w-4 flex-shrink-0 text-amber-400" /> : <Moon className="h-4 w-4 flex-shrink-0 text-slate-500" />}
              <span className="truncate">{darkMode ? 'Light Theme' : 'Dark Theme'}</span>
            </button>
            <button
              onClick={handleSignOut}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-50 px-2 py-2 text-[10px] font-semibold text-rose-600 transition hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4 flex-shrink-0" />
              <span>Sign Out</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsPasswordModalOpen(true)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <KeyRound className="h-4 w-4" />
            Change Password
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Top Header Bar */}
        <header className="flex items-center justify-between px-4 md:px-8 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md">
          <div className="flex items-center space-x-2 md:space-x-3">
            <div className="md:hidden p-2 rounded-xl bg-indigo-600 text-white">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base md:text-lg font-bold capitalize">
                {currentRoute === 'dashboard'
                  ? 'Office Operations Dashboard'
                  : currentRoute === 'reminders'
                  ? 'Reminders & Schedules'
                  : currentRoute === 'history'
                  ? 'History and Milestones'
                  : currentRoute === 'calendar'
                  ? 'Government Holiday Calendar'
                  : currentRoute === 'sendMessages'
                  ? 'Send Msgs'
                  : currentRoute === 'assets'
                  ? 'Assets'
                  : currentRoute === 'leave'
                  ? userRole === 'admin' ? 'Leave Requests' : 'Apply Leave'
                  : currentRoute === 'attendance'
                  ? 'Attendance'
                  : 'System Settings'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Multi-device synchronized alert dispatch
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {userRole === 'admin' && (
              <button
                onClick={() => {
                  setEditingReminder(null);
                  setIsFormOpen(true);
                }}
                className="inline-flex items-center rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-500 active:scale-95"
              >
                <Plus className="mr-1 h-4 w-4" />
                <span className="hidden sm:inline">Add Reminder</span>
                <span className="sm:hidden">Add</span>
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Body View */}
        <div className="flex-1 overflow-y-auto px-4 md:px-8 py-6 space-y-6 pb-20 md:pb-6">
          {seedNotice && (
            <div className="p-3 text-xs font-medium text-emerald-800 bg-emerald-50 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-xl animate-fade-in">
              {seedNotice}
            </div>
          )}
          {seedError && (
            <div className="p-3 text-xs font-medium text-rose-800 bg-rose-50 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-xl animate-fade-in">
              {seedError}
            </div>
          )}
          {passwordReminderDue && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
            >
              <p className="text-sm font-medium">
                Your password is at least 90 days old. Please change it to keep your account secure.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(true)}
                  className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-500"
                >
                  Change password
                </button>
                <button
                  type="button"
                  onClick={() => setPasswordReminderDue(false)}
                  className="rounded-lg px-3 py-2 text-xs font-semibold hover:bg-amber-100 dark:hover:bg-amber-900"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}
          {passwordReminderError && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
            >
              {passwordReminderError}
            </p>
          )}

          {/* 1. Dashboard View */}
          {currentRoute === 'dashboard' && (
            <div className="space-y-6">
              {/* Modern Office Operations Command-Center Hero Banner */}
              <PageHeroBanner
                title={PAGE_BANNERS.dashboard.title}
                subtitle={PAGE_BANNERS.dashboard.subtitle}
                imageUrl={PAGE_BANNERS.dashboard.imageUrl}
                imageAlt={PAGE_BANNERS.dashboard.alt}
                badge={PAGE_BANNERS.dashboard.badge}
                alignContentTop
                stats={[
                  { label: 'Total Alerts', value: reminders.length },
                  {
                    label: 'Active Devices',
                    value: activeDeviceCount === null ? '—' : `${activeDeviceCount} Linked`,
                  },
                  { label: 'Sync Status', value: 'Live', change: 'Online' },
                ]}
                action={
                  <div className="flex flex-col items-end gap-3">
                    <button
                      onClick={() => {
                        navigateToRoute('reminders');
                        setActiveTab('today');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-white/10 hover:bg-white/20 text-white backdrop-blur-md border border-white/20 transition"
                    >
                      <span>View Today’s Tasks</span>
                    </button>
                    <GovernmentHolidayMiniCard
                      reminders={reminders}
                      onOpen={() => navigateToRoute('calendar')}
                      onSelectDate={(date) => navigateToRoute('reminders', date)}
                    />
                  </div>
                }
              />

              {/* Top Metric Cards */}
              <DashboardSummary
                reminders={reminders}
                activeFilter={activeTab}
                onSelectMetric={(tab) => {
                  setActiveTab(tab);
                  navigateToRoute('reminders');
                }}
              />

              <DailyAlertSections
                reminders={reminders}
                onSelectDate={(date) => navigateToRoute('reminders', date)}
              />

              {/* Quick Reminders Preview */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                    Priority Alert Queue
                  </h3>
                  <button
                    onClick={() => navigateToRoute('reminders')}
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    View All Schedules &rarr;
                  </button>
                </div>
                <ReminderListView
                  reminders={reminders}
                  activeTab={dashboardTab}
                  onTabChange={setDashboardTab}
                  onMarkDone={handleMarkDone}
                  onEdit={(reminder) => {
                    setEditingReminder(reminder);
                    setIsFormOpen(true);
                  }}
                  onDelete={handleDeleteReminder}
                  onAddNew={() => {
                    setEditingReminder(null);
                    setIsFormOpen(true);
                  }}
                />
              </div>
            </div>
          )}

          {currentRoute === 'calendar' && (
            <div className="space-y-5">
              {sharedCalendarError && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                  {sharedCalendarError}
                </p>
              )}
              {userRole === 'employee' && selectedScheduleDate && (
                <CalendarDateDetails
                  date={selectedScheduleDate}
                  reminders={reminders}
                  sharedBirthdays={sharedBirthdays}
                />
              )}
              <GovernmentHolidayCalendar
                reminders={userRole === 'admin' ? reminders : []}
                sharedBirthdays={userRole === 'employee' ? sharedBirthdays : []}
                employeeView={userRole === 'employee'}
                onBack={() => navigateToRoute(userRole === 'admin' ? 'dashboard' : 'assets')}
                onSelectDate={(date) => {
                  if (userRole === 'admin') {
                    navigateToRoute('reminders', date);
                  } else {
                    setSelectedScheduleDate(date);
                  }
                }}
              />
            </div>
          )}

          {currentRoute === 'assets' && (
            <AssetsView user={user} role={userRole} />
          )}

          {currentRoute === 'leave' && (
            <LeaveRequestsView user={user} role={userRole} />
          )}

          {currentRoute === 'attendance' && (
            <AttendanceView user={user} role={userRole} />
          )}

          {/* 2. Reminders & Schedules View */}
          {currentRoute === 'reminders' && (
            <div className="space-y-6">
              {/* Calendar, Clock & Workflow Automation Hero Banner */}
              <PageHeroBanner
                title={PAGE_BANNERS.reminders.title}
                subtitle={PAGE_BANNERS.reminders.subtitle}
                imageUrl={PAGE_BANNERS.reminders.imageUrl}
                imageAlt={PAGE_BANNERS.reminders.alt}
                badge={PAGE_BANNERS.reminders.badge}
                accentColor="indigo"
                stats={[
                  {
                    label: 'Recurring Rules',
                    value: reminderQueueMetrics.recurringRuleCount,
                    description: 'Active reminders set to repeat automatically.',
                  },
                  {
                    label: 'Lead Alerts',
                    value: reminderQueueMetrics.remindersWithLeadAlertsCount,
                    description: `${reminderQueueMetrics.remindersWithLeadAlertsCount} of ${reminderQueueMetrics.pendingQueueCount} active reminders alert before their due time.`,
                  },
                  {
                    label: 'Pending Queue',
                    value: reminderQueueMetrics.pendingQueueCount,
                    description: 'Pending and snoozed reminders awaiting completion.',
                  },
                ]}
                action={
                  <button
                    onClick={() => {
                      setEditingReminder(null);
                      setIsFormOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-white/10 hover:bg-white/20 text-white backdrop-blur-md border border-white/20 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Schedule</span>
                  </button>
                }
              />

              {selectedScheduleDate && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 dark:border-indigo-900 dark:bg-indigo-950/40">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Previous day"
                      title="Previous day"
                      onClick={() =>
                        setSelectedScheduleDate(addDays(selectedScheduleDate, -1))
                      }
                      className="rounded-md p-1 text-indigo-700 hover:bg-indigo-100 dark:text-indigo-300 dark:hover:bg-indigo-900"
                    >
                      <ChevronsLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <p className="text-sm font-semibold text-indigo-900 dark:text-indigo-200">
                      Schedule for{' '}
                      {selectedScheduleDate.toLocaleDateString(undefined, {
                        weekday: 'long',
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </p>
                    <button
                      type="button"
                      aria-label="Next day"
                      title="Next day"
                      onClick={() =>
                        setSelectedScheduleDate(addDays(selectedScheduleDate, 1))
                      }
                      className="rounded-md p-1 text-indigo-700 hover:bg-indigo-100 dark:text-indigo-300 dark:hover:bg-indigo-900"
                    >
                      <ChevronsRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedScheduleDate(null);
                      setActiveTab('all');
                    }}
                    className="text-xs font-semibold text-indigo-700 hover:underline dark:text-indigo-300"
                  >
                    Clear date filter
                  </button>
                </div>
              )}

              {selectedScheduleDate && (
                <CalendarDateDetails
                  date={selectedScheduleDate}
                  reminders={reminders}
                />
              )}

              <ReminderListView
                reminders={reminders}
                activeTab={activeTab}
                selectedDate={selectedScheduleDate}
                onTabChange={setActiveTab}
                onMarkDone={handleMarkDone}
                onEdit={(reminder) => {
                  setEditingReminder(reminder);
                  setIsFormOpen(true);
                }}
                onDelete={handleDeleteReminder}
                onAddNew={() => {
                  setEditingReminder(null);
                  setIsFormOpen(true);
                }}
              />
            </div>
          )}

          {/* 4. Completed History View */}
          {currentRoute === 'history' && (
            <CompletedHistoryView
              reminders={reminders}
              taskLogs={taskLogs}
              onClearHistory={handleClearHistory}
            />
          )}

          {/* Employee Email Message View */}
          {currentRoute === 'sendMessages' && (
            <SendMessagesView userId={user.uid} />
          )}

          {/* Settings View */}
          {currentRoute === 'settings' && (
            <SettingsView
              userEmail={user.email || 'user@company.com'}
              darkMode={darkMode}
              onToggleDarkMode={() => setDarkMode(!darkMode)}
              isMuted={isMuted}
              onToggleMute={toggleSound}
              onSignOut={handleSignOut}
              onChangePassword={() => setIsPasswordModalOpen(true)}
              onRetryPasswordReminder={handlePasswordChanged}
            />
          )}
        </div>

        {/* MOBILE THUMB-FRIENDLY BOTTOM NAVIGATION (md:hidden) */}
        <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-start gap-1 overflow-x-auto border-t border-slate-200 bg-white/95 px-2 py-2 shadow-lg backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 md:hidden">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentRoute === item.id;
            return (
              <button
                key={item.id}
                onClick={() => navigateToRoute(item.id)}
                className={`flex min-w-[64px] flex-col items-center rounded-lg px-2 py-1 text-[10px] font-semibold ${
                  isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500'
                }`}
              >
                <Icon className="mb-0.5 h-5 w-5" />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
          {userRole === 'admin' && (
            <button
              onClick={() => {
                setEditingReminder(null);
                setIsFormOpen(true);
              }}
              aria-label="Add new alert"
              className="ml-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg shadow-indigo-600/40 transition active:scale-95"
            >
              <Plus className="h-5 w-5" />
            </button>
          )}
          <div className="flex flex-shrink-0 flex-col gap-1 border-l border-slate-200 pl-2 dark:border-slate-700">
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center justify-center gap-1 rounded-md bg-rose-50 px-2 py-1 text-[9px] font-semibold text-rose-600 dark:bg-rose-950/40 dark:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
            <button
              type="button"
              onClick={() => setIsPasswordModalOpen(true)}
              className="inline-flex items-center justify-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[9px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Change Password
            </button>
          </div>
        </nav>
      </main>
    </div>
  );
};

export default App;

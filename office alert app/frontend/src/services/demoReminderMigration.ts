import { collection, doc, getDocs, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { Reminder } from '../types/reminder';

const DEMO_REMINDERS_KEY = 'office_alert_demo_reminders';
const DEMO_USER_KEY = 'office_alert_demo_user';

function isReminder(value: unknown): value is Reminder {
  if (typeof value !== 'object' || value === null) return false;
  const reminder = value as Record<string, unknown>;
  return (
    typeof reminder.id === 'string' &&
    !reminder.id.includes('/') &&
    typeof reminder.title === 'string' &&
    typeof reminder.scheduledAt === 'string' &&
    typeof reminder.priority === 'string' &&
    typeof reminder.status === 'string' &&
    typeof reminder.category === 'string'
  );
}

export async function migrateDemoRemindersToAdmin(adminUid: string): Promise<number> {
  const storedReminders = localStorage.getItem(DEMO_REMINDERS_KEY);
  if (!storedReminders) {
    localStorage.removeItem(DEMO_USER_KEY);
    return 0;
  }

  let parsedReminders: unknown;
  try {
    parsedReminders = JSON.parse(storedReminders);
  } catch {
    throw new Error('Local Demo reminders could not be read. They have not been removed.');
  }

  if (!Array.isArray(parsedReminders) || !parsedReminders.every(isReminder)) {
    throw new Error('Local Demo reminders have an invalid format. They have not been removed.');
  }

  const existing = await getDocs(collection(db, 'users', adminUid, 'reminders'));
  const existingIds = new Set(existing.docs.map((reminder) => reminder.id));
  const remindersToImport = parsedReminders.filter(
    (reminder) => !reminder.isDeleted && !existingIds.has(reminder.id)
  );

  await Promise.all(
    remindersToImport.map((reminder) =>
      setDoc(doc(db, 'users', adminUid, 'reminders', reminder.id), {
        ...reminder,
        userId: adminUid,
      })
    )
  );

  localStorage.removeItem(DEMO_REMINDERS_KEY);
  localStorage.removeItem(DEMO_USER_KEY);
  return remindersToImport.length;
}

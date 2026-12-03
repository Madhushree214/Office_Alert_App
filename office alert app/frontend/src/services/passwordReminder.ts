import {
  doc,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from './firebase';
import { isPasswordReminderDue } from '../utils/passwordReminder';

function getPasswordPolicyRef(userId: string) {
  return doc(db, 'users', userId, 'passwordPolicy', 'state');
}

export async function recordPasswordChange(user: User): Promise<void> {
  if (!user.email) {
    throw new Error('The signed-in account does not have an email address.');
  }

  await setDoc(
    getPasswordPolicyRef(user.uid),
    {
      email: user.email.toLowerCase(),
      passwordChangedAt: serverTimestamp(),
      passwordChangedEmailPending: true,
      lastPasswordChangedEmailAt: null,
      lastInAppReminderAt: null,
      lastEmailReminderAt: null,
    },
    { merge: true }
  );
}

export async function checkAndMarkPasswordReminder(
  user: User,
  now = new Date()
): Promise<boolean> {
  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(getPasswordPolicyRef(user.uid));
    if (!snapshot.exists()) return false;

    const policy = snapshot.data();
    const changedAt = policy.passwordChangedAt;
    if (!(changedAt instanceof Timestamp)) {
      throw new Error('Password reminder schedule has an invalid change date.');
    }

    const lastReminderAt =
      policy.lastInAppReminderAt instanceof Timestamp
        ? policy.lastInAppReminderAt.toDate()
        : null;
    if (!isPasswordReminderDue(changedAt.toDate(), lastReminderAt, now)) {
      return false;
    }

    transaction.update(getPasswordPolicyRef(user.uid), {
      lastInAppReminderAt: serverTimestamp(),
    });
    return true;
  });
}

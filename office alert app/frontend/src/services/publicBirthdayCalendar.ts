import {
  collection,
  doc,
  DocumentReference,
  getDocs,
  query,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Reminder } from '../types/reminder';
import { PublicBirthdayData } from '../types/publicBirthday';
import { db } from './firebase';
import { getPublicBirthdayData } from '../utils/reminderCalendar';

type BirthdayOperation =
  | {
      kind: 'set';
      reference: DocumentReference;
      data: PublicBirthdayData & { adminUid: string };
    }
  | { kind: 'delete'; reference: DocumentReference };

export async function syncPublicBirthdays(
  adminUid: string,
  reminders: Reminder[]
): Promise<void> {
  const birthdaysRef = collection(db, 'publicBirthdays');
  const existingSnapshot = await getDocs(
    query(birthdaysRef, where('adminUid', '==', adminUid))
  );
  const existingById = new Map(
    existingSnapshot.docs.map((birthday) => [birthday.id, birthday])
  );
  const desired = new Map<string, PublicBirthdayData>();

  reminders.forEach((reminder) => {
    const data = getPublicBirthdayData(reminder);
    if (data) desired.set(`${adminUid}_${reminder.id}`, data);
  });

  const operations: BirthdayOperation[] = [];

  desired.forEach((data, id) => {
    const existing = existingById.get(id)?.data();
    if (
      existing?.title === data.title &&
      existing?.month === data.month &&
      existing?.day === data.day
    ) {
      return;
    }

    operations.push({
      kind: 'set',
      reference: doc(birthdaysRef, id),
      data: { adminUid, ...data },
    });
  });

  existingSnapshot.docs.forEach((birthday) => {
    if (!desired.has(birthday.id)) {
      operations.push({ kind: 'delete', reference: birthday.ref });
    }
  });

  for (let index = 0; index < operations.length; index += 450) {
    const batch = writeBatch(db);
    operations.slice(index, index + 450).forEach((operation) => {
      if (operation.kind === 'set') {
        batch.set(operation.reference, operation.data);
      } else {
        batch.delete(operation.reference);
      }
    });
    await batch.commit();
  }
}

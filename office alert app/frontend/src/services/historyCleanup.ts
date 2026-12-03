import { doc, writeBatch } from 'firebase/firestore';
import { db } from './firebase';

const DELETE_BATCH_SIZE = 450;

export async function deleteCompletedHistoryRecords(
  userId: string,
  taskLogIds: string[],
  completedReminderIds: string[]
): Promise<void> {
  const refs = [
    ...new Set(taskLogIds.filter(Boolean)),
  ].map((id) => doc(db, 'users', userId, 'task_logs', id));

  const reminderRefs = [...new Set(completedReminderIds.filter(Boolean))].map((id) =>
    doc(db, 'users', userId, 'reminders', id)
  );
  refs.push(...reminderRefs);

  for (let index = 0; index < refs.length; index += DELETE_BATCH_SIZE) {
    const batch = writeBatch(db);
    refs.slice(index, index + DELETE_BATCH_SIZE).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

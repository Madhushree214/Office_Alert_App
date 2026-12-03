import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
} from 'firebase/firestore';
import { db } from './firebase';
import { PlatformType } from '../types/reminder';

const HEARTBEAT_INTERVAL_MS = 30_000;
const ACTIVE_WINDOW_MS = 90_000;

interface DevicePresenceRecord {
  deviceId?: unknown;
  lastActiveAt?: unknown;
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
}

function getPersistentDeviceId(): string {
  const key = 'office_alert_device_id';
  const existingId = localStorage.getItem(key);
  if (existingId) return existingId;

  const newId = createId();
  localStorage.setItem(key, newId);
  return newId;
}

export function countRecentlyActiveDevices(
  records: DevicePresenceRecord[],
  nowMs = Date.now(),
  activeWindowMs = ACTIVE_WINDOW_MS
): number {
  const activeDeviceIds = new Set<string>();

  records.forEach((record) => {
    if (typeof record.deviceId !== 'string' || typeof record.lastActiveAt !== 'string') {
      return;
    }

    const lastActiveAt = Date.parse(record.lastActiveAt);
    const ageMs = nowMs - lastActiveAt;
    if (Number.isFinite(lastActiveAt) && ageMs >= 0 && ageMs <= activeWindowMs) {
      activeDeviceIds.add(record.deviceId);
    }
  });

  return activeDeviceIds.size;
}

export function subscribeToActiveDevices(
  userId: string,
  platform: PlatformType,
  onCountChange: (count: number | null) => void
): () => void {
  let deviceId: string;
  try {
    deviceId = getPersistentDeviceId();
  } catch (error) {
    console.warn('Could not persist this device ID:', error);
    deviceId = createId();
  }

  const sessionId = createId();
  const deviceRef = doc(db, 'users', userId, 'devices', `${deviceId}_${sessionId}`);
  const devicesRef = collection(db, 'users', userId, 'devices');
  let records: DevicePresenceRecord[] = [];

  const updateCount = () => {
    onCountChange(countRecentlyActiveDevices(records));
  };
  const writeHeartbeat = () => {
    void setDoc(
      deviceRef,
      {
        deviceId,
        userId,
        platform,
        lastActiveAt: new Date().toISOString(),
      },
      { merge: true }
    ).catch((error: unknown) => {
      console.warn('Could not update device presence:', error);
    });
  };

  const unsubscribe = onSnapshot(
    devicesRef,
    (snapshot) => {
      records = snapshot.docs.map((deviceDoc) => deviceDoc.data());
      updateCount();
    },
    (error) => {
      console.error('Could not listen for active devices:', error);
      onCountChange(null);
    }
  );

  writeHeartbeat();
  const heartbeatTimer = window.setInterval(writeHeartbeat, HEARTBEAT_INTERVAL_MS);
  const countTimer = window.setInterval(updateCount, HEARTBEAT_INTERVAL_MS / 2);

  return () => {
    window.clearInterval(heartbeatTimer);
    window.clearInterval(countTimer);
    unsubscribe();
    void deleteDoc(deviceRef).catch((error: unknown) => {
      console.warn('Could not remove this device presence:', error);
    });
  };
}

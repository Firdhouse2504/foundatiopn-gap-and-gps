import { getFirebaseIdTokenHeader } from './firebase';

export type AutoSaveStatus = 'SAVED' | 'SAVING' | 'OFFLINE_PENDING' | 'SYNC_ERROR';

export interface SaveStatusSnapshot {
  status: AutoSaveStatus;
  pendingCount: number;
  lastSavedAt: string | null;
  isOnline: boolean;
}

export interface QueuedActivityItem {
  id: string;
  studentId: string;
  kind: 'EVENT' | 'ATTEMPT' | 'STUDENT_SYNC';
  occurredAt: string;
  payload: Record<string, any>;
  retries: number;
}

const QUEUE_STORAGE_KEY = 'fg_pending_activity_queue_v1';
const LAST_SAVED_KEY = 'fg_last_autosave_at_v1';
const MAX_QUEUE_SIZE = 200;
const CSRF_HEADER = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'LearningGPS',
};

type Listener = (snapshot: SaveStatusSnapshot) => void;

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

class ActivityQueueService {
  private listeners = new Set<Listener>();
  private activeStudentId: string | null = null;
  private isFlushing = false;
  private inFlightCount = 0;
  private hadSyncError = false;
  private lastSavedAt: string | null = null;
  private flushTimer: number | null = null;
  private initializedListeners = false;

  constructor() {
    try {
      this.lastSavedAt = localStorage.getItem(LAST_SAVED_KEY);
    } catch {
      this.lastSavedAt = null;
    }
    this.setupBrowserListeners();
  }

  private setupBrowserListeners() {
    if (this.initializedListeners || typeof window === 'undefined') return;
    this.initializedListeners = true;

    window.addEventListener('online', () => {
      this.hadSyncError = false;
      this.emit();
      void this.flushQueue();
    });

    window.addEventListener('offline', () => {
      this.emit();
    });
  }

  public setActiveStudent(studentId: string | null) {
    this.activeStudentId = studentId;
    if (studentId) {
      if (this.flushTimer === null && typeof window !== 'undefined') {
        this.flushTimer = window.setInterval(() => {
          if (navigator.onLine && this.getQueueForActiveStudent().length > 0) {
            void this.flushQueue();
          }
        }, 20000);
      }
      void this.flushQueue();
    } else if (this.flushTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    this.emit();
  }

  private readAllQueue(): QueuedActivityItem[] {
    try {
      const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private writeAllQueue(items: QueuedActivityItem[]) {
    try {
      const trimmed = items.slice(-MAX_QUEUE_SIZE);
      localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Storage full or unavailable
    }
  }

  public getQueueForActiveStudent(): QueuedActivityItem[] {
    const all = this.readAllQueue();
    if (!this.activeStudentId) return [];
    return all.filter((item) => item.studentId === this.activeStudentId);
  }

  public getSnapshot(): SaveStatusSnapshot {
    const pendingCount = this.getQueueForActiveStudent().length;
    const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
    let status: AutoSaveStatus = 'SAVED';
    if (this.inFlightCount > 0 || this.isFlushing) {
      status = 'SAVING';
    } else if (!isOnline || pendingCount > 0) {
      status = this.hadSyncError && isOnline ? 'SYNC_ERROR' : 'OFFLINE_PENDING';
    } else if (this.hadSyncError) {
      status = 'SYNC_ERROR';
    }
    return {
      status,
      pendingCount,
      lastSavedAt: this.lastSavedAt,
      isOnline,
    };
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  private markSavedNow() {
    const iso = new Date().toISOString();
    this.lastSavedAt = iso;
    this.hadSyncError = false;
    try {
      localStorage.setItem(LAST_SAVED_KEY, iso);
    } catch {
      // Ignore storage error
    }
  }

  private enqueue(item: QueuedActivityItem) {
    const all = this.readAllQueue();
    // Deduplicate inside queue by ID
    if (all.some((q) => q.id === item.id)) return;
    // Keep only latest pending STUDENT_SYNC per student to avoid stale overwrites
    const next =
      item.kind === 'STUDENT_SYNC'
        ? all.filter((q) => !(q.kind === 'STUDENT_SYNC' && q.studentId === item.studentId))
        : all;
    next.push(item);
    this.writeAllQueue(next);
    this.emit();
  }

  private removeIds(ids: Set<string>) {
    if (ids.size === 0) return;
    const remaining = this.readAllQueue().filter((item) => !ids.has(item.id));
    this.writeAllQueue(remaining);
  }

  public async sendEvent(payload: Record<string, any>): Promise<void> {
    const studentId = this.activeStudentId || String(payload.studentId || '');
    const clientEventId = payload.clientEventId || makeId('evt');
    const occurredAt = payload.occurredAt || new Date().toISOString();
    const enriched = { ...payload, clientEventId, occurredAt };

    const item: QueuedActivityItem = {
      id: clientEventId,
      studentId,
      kind: 'EVENT',
      occurredAt,
      payload: enriched,
      retries: 0,
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      if (studentId) this.enqueue(item);
      return;
    }

    this.inFlightCount += 1;
    this.emit();
    try {
      const fbHeader = await getFirebaseIdTokenHeader();
      const res = await fetch('/api/telemetry/event', {
        method: 'POST',
        credentials: 'include',
        headers: { ...CSRF_HEADER, ...fbHeader },
        body: JSON.stringify(enriched),
      });
      if (res.ok) {
        this.markSavedNow();
      } else if (res.status >= 500 || res.status === 429) {
        this.hadSyncError = true;
        if (studentId) this.enqueue(item);
      }
    } catch {
      this.hadSyncError = false;
      if (studentId) this.enqueue(item);
    } finally {
      this.inFlightCount = Math.max(0, this.inFlightCount - 1);
      this.emit();
    }
  }

  public async sendAttempt(payload: Record<string, any>): Promise<void> {
    const studentId = this.activeStudentId || String(payload.studentId || '');
    const clientAttemptId = payload.clientAttemptId || makeId('att');
    const occurredAt = payload.occurredAt || new Date().toISOString();
    const enriched = { ...payload, clientAttemptId, occurredAt };

    const item: QueuedActivityItem = {
      id: clientAttemptId,
      studentId,
      kind: 'ATTEMPT',
      occurredAt,
      payload: enriched,
      retries: 0,
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      if (studentId) this.enqueue(item);
      return;
    }

    this.inFlightCount += 1;
    this.emit();
    try {
      const fbHeader = await getFirebaseIdTokenHeader();
      const res = await fetch('/api/telemetry/attempt', {
        method: 'POST',
        credentials: 'include',
        headers: { ...CSRF_HEADER, ...fbHeader },
        body: JSON.stringify(enriched),
      });
      if (res.ok) {
        this.markSavedNow();
      } else if (res.status >= 500 || res.status === 429) {
        this.hadSyncError = true;
        if (studentId) this.enqueue(item);
      }
    } catch {
      this.hadSyncError = false;
      if (studentId) this.enqueue(item);
    } finally {
      this.inFlightCount = Math.max(0, this.inFlightCount - 1);
      this.emit();
    }
  }

  public async sendStudentSync(studentPayload: Record<string, any>): Promise<void> {
    const studentId = this.activeStudentId || String(studentPayload.id || '');
    const syncId = makeId('sync');
    const occurredAt = new Date().toISOString();

    const item: QueuedActivityItem = {
      id: syncId,
      studentId,
      kind: 'STUDENT_SYNC',
      occurredAt,
      payload: studentPayload,
      retries: 0,
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      if (studentId) this.enqueue(item);
      return;
    }

    this.inFlightCount += 1;
    this.emit();
    try {
      const fbHeader = await getFirebaseIdTokenHeader();
      const res = await fetch('/api/students/sync', {
        method: 'POST',
        credentials: 'include',
        headers: { ...CSRF_HEADER, ...fbHeader },
        body: JSON.stringify(studentPayload),
      });
      if (res.ok) {
        this.markSavedNow();
      } else if (res.status >= 500 || res.status === 429) {
        this.hadSyncError = true;
        if (studentId) this.enqueue(item);
      }
    } catch {
      if (studentId) this.enqueue(item);
    } finally {
      this.inFlightCount = Math.max(0, this.inFlightCount - 1);
      this.emit();
    }
  }

  public async flushQueue(): Promise<void> {
    if (this.isFlushing || !this.activeStudentId) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    const studentQueue = this.getQueueForActiveStudent();
    if (studentQueue.length === 0) return;

    this.isFlushing = true;
    this.emit();
    try {
      const batchItems = studentQueue.filter((i) => i.kind === 'EVENT' || i.kind === 'ATTEMPT');
      const syncItems = studentQueue.filter((i) => i.kind === 'STUDENT_SYNC');
      const doneIds = new Set<string>();

      const fbHeader = await getFirebaseIdTokenHeader();
      if (batchItems.length > 0) {
        const res = await fetch('/api/telemetry/batch', {
          method: 'POST',
          credentials: 'include',
          headers: { ...CSRF_HEADER, ...fbHeader },
          body: JSON.stringify({ items: batchItems }),
        });
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          for (const id of [...(data.syncedIds || []), ...(data.duplicateIds || [])]) {
            doneIds.add(id);
          }
          this.markSavedNow();
        } else if (res.status >= 500) {
          this.hadSyncError = true;
        }
      }

      if (syncItems.length > 0) {
        const latestSync = syncItems[syncItems.length - 1];
        const res = await fetch('/api/students/sync', {
          method: 'POST',
          credentials: 'include',
          headers: { ...CSRF_HEADER, ...fbHeader },
          body: JSON.stringify(latestSync.payload),
        });
        if (res.ok) {
          for (const s of syncItems) doneIds.add(s.id);
          this.markSavedNow();
        } else if (res.status >= 500) {
          this.hadSyncError = true;
        }
      }

      this.removeIds(doneIds);
    } catch {
      // Remain safely queued for next reconnect/retry
    } finally {
      this.isFlushing = false;
      this.emit();
    }
  }

  public async sendHeartbeat(): Promise<void> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    try {
      const fbHeader = await getFirebaseIdTokenHeader();
      await fetch('/api/student/session/heartbeat', {
        method: 'POST',
        credentials: 'include',
        headers: { ...CSRF_HEADER, ...fbHeader },
      });
    } catch {
      // Ignore offline heartbeat failure
    }
  }

  public sendDisconnectBeacon(): void {
    if (typeof navigator === 'undefined' || !navigator.sendBeacon) return;
    try {
      const blob = new Blob([JSON.stringify({ reason: 'pagehide' })], {
        type: 'application/json',
      });
      navigator.sendBeacon('/api/student/session/disconnect', blob);
    } catch {
      // Ignore beacon failures
    }
  }
}

export const activityQueueService = new ActivityQueueService();

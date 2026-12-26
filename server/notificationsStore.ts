import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { resolveDataDir } from './dataPaths';
import type { AccountRole } from './authStore';

export type ServerNotificationType =
  | 'NEW_REQUEST'
  | 'REQUEST_REPLY'
  | 'REQUEST_RESOLVED'
  | 'TEACHER_UPDATE'
  | 'STUDENT_ALERT'
  | 'SYSTEM_LINK';

export interface ServerNotificationRecord {
  id: string;
  notificationId: string;
  recipientUserId: string;
  recipientUid?: string;
  recipientRole: AccountRole;
  senderUid: string;
  senderName: string;
  senderRole: AccountRole;
  type: ServerNotificationType;
  title: string;
  body: string;
  relatedRequestId?: string;
  relatedLinkRequestId?: string;
  relatedStudentUid?: string;
  relatedStudentName?: string;
  dedupeKey?: string;
  isRead: boolean;
  createdAt: string;
  readAt?: string;
}

interface NotificationsDatabase {
  version: number;
  notifications: ServerNotificationRecord[];
}

const DATA_DIR = resolveDataDir();
const NOTIFICATIONS_FILE = path.join(DATA_DIR, 'notifications.json');
const MAX_NOTIFICATIONS = 2000;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function getMtimeMs(): number {
  try {
    return fs.existsSync(NOTIFICATIONS_FILE) ? fs.statSync(NOTIFICATIONS_FILE).mtimeMs : 0;
  } catch {
    return 0;
  }
}

function atomicWriteJson(filePath: string, data: unknown) {
  ensureDataDir();
  const tmpFile = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmpFile, filePath);
}

function sanitizeText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

class NotificationsStore {
  private db: NotificationsDatabase;
  private lastMtimeMs: number;

  constructor() {
    this.db = this.load();
    this.lastMtimeMs = getMtimeMs();
  }

  private load(): NotificationsDatabase {
    try {
      ensureDataDir();
      if (!fs.existsSync(NOTIFICATIONS_FILE)) {
        return { version: 1, notifications: [] };
      }
      const parsed = JSON.parse(fs.readFileSync(NOTIFICATIONS_FILE, 'utf-8'));
      return {
        version: 1,
        notifications: Array.isArray(parsed?.notifications) ? parsed.notifications : [],
      };
    } catch {
      return { version: 1, notifications: [] };
    }
  }

  private reloadIfChanged() {
    const mtime = getMtimeMs();
    if (mtime !== this.lastMtimeMs) {
      this.db = this.load();
      this.lastMtimeMs = mtime;
    }
  }

  private persist() {
    if (this.db.notifications.length > MAX_NOTIFICATIONS) {
      this.db.notifications = this.db.notifications.slice(0, MAX_NOTIFICATIONS);
    }
    atomicWriteJson(NOTIFICATIONS_FILE, this.db);
    this.lastMtimeMs = getMtimeMs();
  }

  private matchesRecipient(
    n: ServerNotificationRecord,
    caller: { id: string; firebaseUid?: string; role: AccountRole }
  ): boolean {
    if (n.recipientRole !== caller.role) return false;
    if (n.recipientUserId === caller.id) return true;
    if (caller.firebaseUid && n.recipientUid && n.recipientUid === caller.firebaseUid) return true;
    return false;
  }

  public createNotification(params: {
    recipientUserId: string;
    recipientUid?: string;
    recipientRole: AccountRole;
    senderUid: string;
    senderName: string;
    senderRole: AccountRole;
    type: ServerNotificationType;
    title: string;
    body: string;
    relatedRequestId?: string;
    relatedLinkRequestId?: string;
    relatedStudentUid?: string;
    relatedStudentName?: string;
    dedupeKey?: string;
  }): { notification: ServerNotificationRecord; created: boolean } {
    this.reloadIfChanged();

    const cleanDedupeKey = params.dedupeKey ? sanitizeText(params.dedupeKey, 180) : '';
    if (cleanDedupeKey) {
      const existing = this.db.notifications.find((n) => n.dedupeKey === cleanDedupeKey);
      if (existing) {
        return { notification: existing, created: false };
      }
    }

    const id = `srvnotif-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const record: ServerNotificationRecord = {
      id,
      notificationId: id,
      recipientUserId: sanitizeText(params.recipientUserId, 128),
      ...(params.recipientUid ? { recipientUid: sanitizeText(params.recipientUid, 128) } : {}),
      recipientRole: params.recipientRole,
      senderUid: sanitizeText(params.senderUid, 128, 'system'),
      senderName: sanitizeText(params.senderName, 100, 'Foundation Gap'),
      senderRole: params.senderRole,
      type: params.type,
      title: sanitizeText(params.title, 140, 'Notification'),
      body: sanitizeText(params.body, 500, ''),
      ...(params.relatedRequestId ? { relatedRequestId: sanitizeText(params.relatedRequestId, 128) } : {}),
      ...(params.relatedLinkRequestId
        ? { relatedLinkRequestId: sanitizeText(params.relatedLinkRequestId, 128) }
        : {}),
      ...(params.relatedStudentUid ? { relatedStudentUid: sanitizeText(params.relatedStudentUid, 128) } : {}),
      ...(params.relatedStudentName ? { relatedStudentName: sanitizeText(params.relatedStudentName, 100) } : {}),
      ...(cleanDedupeKey ? { dedupeKey: cleanDedupeKey } : {}),
      isRead: false,
      createdAt: new Date().toISOString(),
    };

    this.db.notifications.unshift(record);
    this.persist();
    return { notification: record, created: true };
  }

  public listForRecipient(caller: {
    id: string;
    firebaseUid?: string;
    role: AccountRole;
  }): { notifications: ServerNotificationRecord[]; unreadCount: number } {
    this.reloadIfChanged();
    const list = this.db.notifications
      .filter((n) => this.matchesRecipient(n, caller))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, 60);
    const unreadCount = list.reduce((acc, n) => acc + (n.isRead ? 0 : 1), 0);
    return { notifications: list, unreadCount };
  }

  public markAsRead(
    notificationId: string,
    caller: { id: string; firebaseUid?: string; role: AccountRole }
  ): ServerNotificationRecord | null {
    this.reloadIfChanged();
    const target = this.db.notifications.find(
      (n) => n.id === notificationId && this.matchesRecipient(n, caller)
    );
    if (!target) return null;
    if (!target.isRead) {
      target.isRead = true;
      target.readAt = new Date().toISOString();
      this.persist();
    }
    return target;
  }

  public markAllAsRead(caller: { id: string; firebaseUid?: string; role: AccountRole }): number {
    this.reloadIfChanged();
    const now = new Date().toISOString();
    let updated = 0;
    for (const n of this.db.notifications) {
      if (!n.isRead && this.matchesRecipient(n, caller)) {
        n.isRead = true;
        n.readAt = now;
        updated += 1;
      }
    }
    if (updated > 0) {
      this.persist();
    }
    return updated;
  }
}

export const notificationsStore = new NotificationsStore();

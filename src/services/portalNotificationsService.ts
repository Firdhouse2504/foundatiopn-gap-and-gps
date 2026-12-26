import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  limit,
  serverTimestamp,
  writeBatch,
  updateDoc,
  getDocs,
} from 'firebase/firestore';
import { db, auth } from './firebase';

export type PortalRole = 'TEACHER' | 'PARENT' | 'STUDENT';

export type RequestCategory =
  | 'MESSAGE'
  | 'SUPPORT'
  | 'PROGRESS'
  | 'SCHEDULE'
  | 'HOMEWORK'
  | 'TECHNICAL'
  | 'LINK_REQUEST';

export type RequestStatus = 'OPEN' | 'REPLIED' | 'RESOLVED';

export type NotificationType =
  | 'NEW_REQUEST'
  | 'REQUEST_REPLY'
  | 'REQUEST_RESOLVED'
  | 'TEACHER_UPDATE'
  | 'STUDENT_ALERT'
  | 'SYSTEM_LINK';

export interface PortalRequestRecord {
  id: string;
  requestId: string;
  senderUid: string;
  senderName: string;
  senderRole: 'PARENT' | 'STUDENT';
  recipientTeacherUid: string;
  recipientTeacherName?: string;
  studentUid: string;
  studentName: string;
  parentUid?: string;
  category: RequestCategory;
  subject: string;
  message: string;
  status: RequestStatus;
  teacherReply?: string;
  repliedByUid?: string;
  repliedByName?: string;
  notifyStudent: boolean;
  createdAt?: any;
  updatedAt?: any;
  repliedAt?: any;
}

export interface PortalNotificationRecord {
  id: string;
  notificationId: string;
  recipientUid: string;
  recipientRole: PortalRole;
  senderUid: string;
  senderName: string;
  senderRole: PortalRole;
  type: NotificationType;
  title: string;
  body: string;
  relatedRequestId?: string;
  relatedLinkRequestId?: string;
  relatedStudentUid?: string;
  relatedStudentName?: string;
  source?: 'FIRESTORE' | 'SERVER';
  isRead: boolean;
  createdAt?: any;
  readAt?: any;
}

const VALID_ID = /^[a-zA-Z0-9_-]{1,128}$/;

function makeSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '')
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`.slice(0, 120);
}

function clamp(raw: unknown, maxLen: number, fallback = ''): string {
  const s = String(raw ?? fallback).trim();
  return (s || fallback).slice(0, maxLen);
}

function toMillis(ts: any): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof ts?.toMillis === 'function') return ts.toMillis();
  if (typeof ts?.seconds === 'number') return ts.seconds * 1000;
  return 0;
}

export function mergePortalNotifications(
  firestoreList: PortalNotificationRecord[],
  serverList: PortalNotificationRecord[]
): { notifications: PortalNotificationRecord[]; unreadCount: number } {
  const byId = new Map<string, PortalNotificationRecord>();
  for (const item of firestoreList) {
    byId.set(item.id, { ...item, source: 'FIRESTORE' });
  }
  for (const item of serverList) {
    if (!byId.has(item.id)) {
      byId.set(item.id, { ...item, source: 'SERVER' });
    }
  }
  const notifications = Array.from(byId.values()).sort(
    (a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)
  );
  const unreadCount = notifications.reduce((acc, n) => acc + (n.isRead ? 0 : 1), 0);
  return { notifications, unreadCount };
}

export function formatFirestoreTime(ts: any): string {
  const ms = toMillis(ts);
  if (!ms) return 'Just now';
  const d = new Date(ms);
  const diffMin = Math.floor((Date.now() - ms) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

class PortalNotificationsService {
  private requireVerifiedUid(): string {
    const user = auth.currentUser;
    if (!user || !user.uid || !user.emailVerified) {
      throw new Error('Please sign in with your verified account to send messages or requests.');
    }
    return user.uid;
  }

  private formatWriteError(err: any, fallback: string): Error {
    const code = String(err?.code || '');
    if (code === 'permission-denied' || String(err?.message || '').includes('permission-denied')) {
      return new Error(
        `${fallback} Your teacher assignment or parent–child link may not be synced to Cloud Firestore yet. Please ask your Class Teacher (admin) to open the Teacher Dashboard once to sync assignments, then retry.`
      );
    }
    return err instanceof Error ? err : new Error(fallback);
  }

  /**
   * Real-time personal notification inbox for Teacher, Parent, or Student.
   */
  public subscribeToNotifications(
    recipientUid: string,
    onUpdate: (data: { notifications: PortalNotificationRecord[]; unreadCount: number }) => void,
    onError?: (err: unknown) => void
  ): () => void {
    if (
      !recipientUid ||
      !VALID_ID.test(recipientUid) ||
      !auth.currentUser ||
      auth.currentUser.uid !== recipientUid ||
      !auth.currentUser.emailVerified
    ) {
      return () => {};
    }

    const q = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', recipientUid),
      limit(50)
    );

    return onSnapshot(
      q,
      (snap) => {
        const notifications = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PortalNotificationRecord, 'id'>),
          }))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        const unreadCount = notifications.filter((n) => !n.isRead).length;
        onUpdate({ notifications, unreadCount });
      },
      (err) => onError?.(err)
    );
  }

  public async markNotificationRead(notificationId: string): Promise<void> {
    if (!notificationId || !VALID_ID.test(notificationId)) return;
    if (!auth.currentUser?.emailVerified) return;
    await updateDoc(doc(db, 'notifications', notificationId), {
      isRead: true,
      readAt: serverTimestamp(),
    });
  }

  public async markAllNotificationsRead(unreadIds: string[]): Promise<void> {
    if (!auth.currentUser?.emailVerified || unreadIds.length === 0) return;
    const validIds = unreadIds.filter((id) => VALID_ID.test(id)).slice(0, 50);
    if (validIds.length === 0) return;
    const batch = writeBatch(db);
    validIds.forEach((id) => {
      batch.update(doc(db, 'notifications', id), {
        isRead: true,
        readAt: serverTimestamp(),
      });
    });
    await batch.commit();
  }

  /**
   * Real-time scoped requests subscription for each portal role.
   */
  public subscribeToPortalRequests(
    role: PortalRole,
    uid: string,
    onUpdate: (requests: PortalRequestRecord[]) => void,
    onError?: (err: unknown) => void
  ): () => void {
    if (
      !uid ||
      !VALID_ID.test(uid) ||
      !auth.currentUser ||
      auth.currentUser.uid !== uid ||
      !auth.currentUser.emailVerified
    ) {
      return () => {};
    }

    const field =
      role === 'TEACHER'
        ? 'recipientTeacherUid'
        : role === 'PARENT'
        ? 'parentUid'
        : 'studentUid';

    const q = query(collection(db, 'portalRequests'), where(field, '==', uid), limit(50));

    return onSnapshot(
      q,
      (snap) => {
        const requests = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PortalRequestRecord, 'id'>),
          }))
          .sort((a, b) => toMillis(b.updatedAt || b.createdAt) - toMillis(a.updatedAt || a.createdAt));
        onUpdate(requests);
      },
      (err) => onError?.(err)
    );
  }

  /**
   * Parent sends a request/message to the child's assigned teacher.
   * Atomically creates the request, notifies the assigned teacher, and optionally notifies the student.
   */
  public async createParentRequest(params: {
    parentName: string;
    studentUid: string;
    studentName: string;
    recipientTeacherUid: string;
    recipientTeacherName?: string;
    category: RequestCategory;
    subject: string;
    message: string;
    notifyStudent?: boolean;
  }): Promise<string> {
    const senderUid = this.requireVerifiedUid();
    if (!VALID_ID.test(params.studentUid)) {
      throw new Error('Please select a linked child first.');
    }
    if (!VALID_ID.test(params.recipientTeacherUid)) {
      throw new Error('No assigned Class Teacher is linked to this child yet.');
    }

    const requestId = makeSafeId('req');
    const teacherNotifId = makeSafeId('ntf');
    const safeParentName = clamp(params.parentName, 100, 'Parent');
    const safeStudentName = clamp(params.studentName, 100, 'Student');
    const safeTeacherName = clamp(params.recipientTeacherName, 100, 'Class Teacher');
    const safeSubject = clamp(params.subject, 120, 'Parent Request');
    const safeMessage = clamp(params.message, 1000, '');
    if (!safeMessage) throw new Error('Please enter a message before sending.');

    const batch = writeBatch(db);
    batch.set(doc(db, 'portalRequests', requestId), {
      requestId,
      senderUid,
      senderName: safeParentName,
      senderRole: 'PARENT',
      recipientTeacherUid: params.recipientTeacherUid,
      recipientTeacherName: safeTeacherName,
      studentUid: params.studentUid,
      studentName: safeStudentName,
      parentUid: senderUid,
      category: params.category,
      subject: safeSubject,
      message: safeMessage,
      status: 'OPEN',
      notifyStudent: Boolean(params.notifyStudent),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'notifications', teacherNotifId), {
      notificationId: teacherNotifId,
      recipientUid: params.recipientTeacherUid,
      recipientRole: 'TEACHER',
      senderUid,
      senderName: safeParentName,
      senderRole: 'PARENT',
      type: 'NEW_REQUEST',
      title: clamp(`Parent Request: ${safeSubject}`, 120),
      body: clamp(`${safeParentName} (re: ${safeStudentName}): ${safeMessage}`, 500),
      relatedRequestId: requestId,
      relatedStudentUid: params.studentUid,
      relatedStudentName: safeStudentName,
      isRead: false,
      createdAt: serverTimestamp(),
    });

    if (params.notifyStudent) {
      const studentNotifId = makeSafeId('ntf');
      batch.set(doc(db, 'notifications', studentNotifId), {
        notificationId: studentNotifId,
        recipientUid: params.studentUid,
        recipientRole: 'STUDENT',
        senderUid,
        senderName: safeParentName,
        senderRole: 'PARENT',
        type: 'STUDENT_ALERT',
        title: clamp(`Update from ${safeParentName}`, 120),
        body: clamp(`${safeParentName} sent a message to ${safeTeacherName}: ${safeSubject}`, 500),
        relatedRequestId: requestId,
        relatedStudentUid: params.studentUid,
        relatedStudentName: safeStudentName,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      return requestId;
    } catch (err: any) {
      throw this.formatWriteError(err, 'Could not send request to the Class Teacher.');
    }
  }

  /**
   * Student submits a request/question to their assigned Class Teacher.
   * Atomically creates the request and notifies the teacher.
   */
  public async createStudentRequest(params: {
    studentName: string;
    recipientTeacherUid: string;
    recipientTeacherName?: string;
    category: RequestCategory;
    subject: string;
    message: string;
  }): Promise<string> {
    const senderUid = this.requireVerifiedUid();
    if (!VALID_ID.test(params.recipientTeacherUid)) {
      throw new Error('No assigned Class Teacher is linked to your account yet.');
    }

    const requestId = makeSafeId('req');
    const teacherNotifId = makeSafeId('ntf');
    const safeStudentName = clamp(params.studentName, 100, 'Student');
    const safeTeacherName = clamp(params.recipientTeacherName, 100, 'Class Teacher');
    const safeSubject = clamp(params.subject, 120, 'Question for Teacher');
    const safeMessage = clamp(params.message, 1000, '');
    if (!safeMessage) throw new Error('Please write your question or request before sending.');

    const batch = writeBatch(db);
    batch.set(doc(db, 'portalRequests', requestId), {
      requestId,
      senderUid,
      senderName: safeStudentName,
      senderRole: 'STUDENT',
      recipientTeacherUid: params.recipientTeacherUid,
      recipientTeacherName: safeTeacherName,
      studentUid: senderUid,
      studentName: safeStudentName,
      parentUid: '',
      category: params.category,
      subject: safeSubject,
      message: safeMessage,
      status: 'OPEN',
      notifyStudent: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'notifications', teacherNotifId), {
      notificationId: teacherNotifId,
      recipientUid: params.recipientTeacherUid,
      recipientRole: 'TEACHER',
      senderUid,
      senderName: safeStudentName,
      senderRole: 'STUDENT',
      type: 'NEW_REQUEST',
      title: clamp(`Student Request: ${safeSubject}`, 120),
      body: clamp(`${safeStudentName}: ${safeMessage}`, 500),
      relatedRequestId: requestId,
      relatedStudentUid: senderUid,
      relatedStudentName: safeStudentName,
      isRead: false,
      createdAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      return requestId;
    } catch (err: any) {
      throw this.formatWriteError(err, 'Could not send your question to the Class Teacher.');
    }
  }

  /**
   * Teacher replies to (and optionally resolves) a Parent or Student request.
   * Atomically updates the request, notifies the parent (if parent sent it),
   * and notifies the student when the request is from the student or `notifyStudent` is enabled.
   */
  public async replyToPortalRequest(params: {
    request: PortalRequestRecord;
    teacherName: string;
    reply: string;
    status?: 'REPLIED' | 'RESOLVED';
    notifyStudent: boolean;
  }): Promise<void> {
    const teacherUid = this.requireVerifiedUid();
    const safeReply = clamp(params.reply, 1000, '');
    if (!safeReply) throw new Error('Please write a reply before sending.');
    const safeTeacherName = clamp(params.teacherName, 100, 'Class Teacher');
    const nextStatus = params.status === 'RESOLVED' ? 'RESOLVED' : 'REPLIED';
    const notifType: NotificationType =
      nextStatus === 'RESOLVED' ? 'REQUEST_RESOLVED' : 'REQUEST_REPLY';

    const batch = writeBatch(db);
    batch.update(doc(db, 'portalRequests', params.request.id), {
      status: nextStatus,
      teacherReply: safeReply,
      repliedByUid: teacherUid,
      repliedByName: safeTeacherName,
      notifyStudent: Boolean(params.notifyStudent),
      repliedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (params.request.senderRole === 'PARENT' && VALID_ID.test(params.request.senderUid)) {
      const parentNotifId = makeSafeId('ntf');
      batch.set(doc(db, 'notifications', parentNotifId), {
        notificationId: parentNotifId,
        recipientUid: params.request.senderUid,
        recipientRole: 'PARENT',
        senderUid: teacherUid,
        senderName: safeTeacherName,
        senderRole: 'TEACHER',
        type: notifType,
        title: clamp(
          `${nextStatus === 'RESOLVED' ? 'Resolved' : 'Reply'}: ${params.request.subject}`,
          120
        ),
        body: clamp(`${safeTeacherName} replied (re: ${params.request.studentName}): ${safeReply}`, 500),
        relatedRequestId: params.request.id,
        relatedStudentUid: params.request.studentUid,
        relatedStudentName: clamp(params.request.studentName, 100, 'Student'),
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }

    if (
      (params.request.senderRole === 'STUDENT' || params.notifyStudent) &&
      VALID_ID.test(params.request.studentUid)
    ) {
      const studentNotifId = makeSafeId('ntf');
      batch.set(doc(db, 'notifications', studentNotifId), {
        notificationId: studentNotifId,
        recipientUid: params.request.studentUid,
        recipientRole: 'STUDENT',
        senderUid: teacherUid,
        senderName: safeTeacherName,
        senderRole: 'TEACHER',
        type: params.request.senderRole === 'STUDENT' ? notifType : 'TEACHER_UPDATE',
        title: clamp(`Message from ${safeTeacherName}`, 120),
        body: clamp(`${params.request.subject}: ${safeReply}`, 500),
        relatedRequestId: params.request.id,
        relatedStudentUid: params.request.studentUid,
        relatedStudentName: clamp(params.request.studentName, 100, 'Student'),
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (err: any) {
      throw this.formatWriteError(err, 'Could not send your reply.');
    }
  }

  /**
   * Teacher sends a direct update notification to a student and their linked parent(s).
   */
  public async sendTeacherUpdateNotification(params: {
    teacherName: string;
    studentUid: string;
    studentName: string;
    title: string;
    body: string;
    notifyStudent: boolean;
    notifyParents: boolean;
  }): Promise<number> {
    const teacherUid = this.requireVerifiedUid();
    if (!VALID_ID.test(params.studentUid)) throw new Error('Invalid student identifier.');
    const safeTeacherName = clamp(params.teacherName, 100, 'Class Teacher');
    const safeStudentName = clamp(params.studentName, 100, 'Student');
    const safeTitle = clamp(params.title, 120, `Update from ${safeTeacherName}`);
    const safeBody = clamp(params.body, 500, '');
    if (!safeBody) throw new Error('Please write an update message.');

    const batch = writeBatch(db);
    let count = 0;

    if (params.notifyStudent) {
      const sNotifId = makeSafeId('ntf');
      batch.set(doc(db, 'notifications', sNotifId), {
        notificationId: sNotifId,
        recipientUid: params.studentUid,
        recipientRole: 'STUDENT',
        senderUid: teacherUid,
        senderName: safeTeacherName,
        senderRole: 'TEACHER',
        type: 'TEACHER_UPDATE',
        title: safeTitle,
        body: safeBody,
        relatedStudentUid: params.studentUid,
        relatedStudentName: safeStudentName,
        isRead: false,
        createdAt: serverTimestamp(),
      });
      count += 1;
    }

    if (params.notifyParents) {
      const linksSnap = await getDocs(
        query(
          collection(db, 'parentStudentLinks'),
          where('studentUid', '==', params.studentUid),
          limit(10)
        )
      );
      linksSnap.docs.forEach((d) => {
        const pUid = String(d.data()?.parentUid || '');
        if (!pUid || !VALID_ID.test(pUid)) return;
        const pNotifId = makeSafeId('ntf');
        batch.set(doc(db, 'notifications', pNotifId), {
          notificationId: pNotifId,
          recipientUid: pUid,
          recipientRole: 'PARENT',
          senderUid: teacherUid,
          senderName: safeTeacherName,
          senderRole: 'TEACHER',
          type: 'TEACHER_UPDATE',
          title: safeTitle,
          body: safeBody,
          relatedStudentUid: params.studentUid,
          relatedStudentName: safeStudentName,
          isRead: false,
          createdAt: serverTimestamp(),
        });
        count += 1;
      });
    }

    if (count > 0) {
      await batch.commit();
    }
    return count;
  }

  public async resolveRequestBySender(requestId: string): Promise<void> {
    if (!requestId || !VALID_ID.test(requestId)) return;
    this.requireVerifiedUid();
    await updateDoc(doc(db, 'portalRequests', requestId), {
      status: 'RESOLVED',
      updatedAt: serverTimestamp(),
    });
  }
}

export const portalNotificationsService = new PortalNotificationsService();

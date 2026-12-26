import React, { useEffect, useState } from 'react';
import { Student } from '../types';
import { auth } from '../services/firebase';
import { authService } from '../services/authService';
import {
  PortalNotificationRecord,
  PortalRequestRecord,
  RequestCategory,
  formatFirestoreTime,
  mergePortalNotifications,
  portalNotificationsService,
} from '../services/portalNotificationsService';

interface StudentMessagesPanelProps {
  student: Student;
  teacherUid?: string;
  teacherName?: string;
}

const STUDENT_TOPICS: Array<{ value: RequestCategory; label: string }> = [
  { value: 'MESSAGE', label: 'Question' },
  { value: 'HOMEWORK', label: 'Lesson Help' },
  { value: 'SUPPORT', label: 'Need Support' },
];

export const StudentMessagesPanel: React.FC<StudentMessagesPanelProps> = ({
  student,
  teacherUid,
  teacherName,
}) => {
  const [fbUid, setFbUid] = useState<string>(() =>
    auth.currentUser?.emailVerified ? auth.currentUser.uid : ''
  );
  const [firestoreNotifications, setFirestoreNotifications] = useState<PortalNotificationRecord[]>([]);
  const [serverNotifications, setServerNotifications] = useState<PortalNotificationRecord[]>([]);
  const [requests, setRequests] = useState<PortalRequestRecord[]>([]);
  const [showAskForm, setShowAskForm] = useState(false);
  const [showAllNotifs, setShowAllNotifs] = useState(false);
  const [topic, setTopic] = useState<RequestCategory>('MESSAGE');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { notifications, unreadCount } = mergePortalNotifications(
    firestoreNotifications,
    serverNotifications
  );

  useEffect(() => {
    const unsubAuth = auth.onAuthStateChanged((user) => {
      setFbUid(user?.emailVerified ? user.uid : '');
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    let active = true;
    const loadServerNotifs = async () => {
      try {
        const res = await authService.getMyNotifications();
        if (active) setServerNotifications(res.notifications);
      } catch {
        // Ignore transient network errors
      }
    };
    void loadServerNotifs();
    const onFocus = () => void loadServerNotifs();
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      window.removeEventListener('focus', onFocus);
    };
  }, [student.id]);

  useEffect(() => {
    if (!fbUid) {
      setFirestoreNotifications([]);
      setRequests([]);
      return;
    }

    const unsubNotifs = portalNotificationsService.subscribeToNotifications(
      fbUid,
      (data) => {
        setFirestoreNotifications(data.notifications);
      }
    );
    const unsubReqs = portalNotificationsService.subscribeToPortalRequests(
      'STUDENT',
      fbUid,
      (list) => setRequests(list)
    );

    return () => {
      unsubNotifs();
      unsubReqs();
    };
  }, [fbUid]);

  const handleMarkRead = async (id: string) => {
    const target = notifications.find((n) => n.id === id);
    if (target?.source === 'SERVER') {
      setServerNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      await authService.markServerNotificationRead(id).catch(() => {});
      return;
    }
    await portalNotificationsService.markNotificationRead(id).catch(() => {});
  };

  const handleMarkAllRead = async () => {
    const unreadFsIds = firestoreNotifications.filter((n) => !n.isRead).map((n) => n.id);
    const hasUnreadServer = serverNotifications.some((n) => !n.isRead);
    if (unreadFsIds.length > 0) {
      await portalNotificationsService.markAllNotificationsRead(unreadFsIds).catch(() => {});
    }
    if (hasUnreadServer) {
      setServerNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      await authService.markAllServerNotificationsRead().catch(() => {});
    }
  };

  const handleSendQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbUid) {
      setNotice({ type: 'error', text: 'Please sign in again to send a message to your teacher.' });
      return;
    }
    if (!teacherUid) {
      setNotice({
        type: 'error',
        text: 'Your Class Teacher is still being linked. Ask a grown-up to check back soon!',
      });
      return;
    }
    if (!message.trim()) {
      setNotice({ type: 'error', text: 'Write your question before tapping Send!' });
      return;
    }
    setIsSending(true);
    setNotice(null);
    try {
      await portalNotificationsService.createStudentRequest({
        studentName: student.name,
        recipientTeacherUid: teacherUid,
        recipientTeacherName: teacherName || 'Class Teacher',
        category: topic,
        subject: subject.trim() || `${STUDENT_TOPICS.find((t) => t.value === topic)?.label || 'Question'} from ${student.name}`,
        message: message.trim(),
      });
      setSubject('');
      setMessage('');
      setShowAskForm(false);
      setNotice({
        type: 'success',
        text: `Sent to ${teacherName || 'your teacher'}! Check back here for their reply.`,
      });
    } catch (err: any) {
      setNotice({
        type: 'error',
        text: err?.message || 'Could not send your message right now.',
      });
    } finally {
      setIsSending(false);
    }
  };

  const visibleNotifs = showAllNotifs
    ? notifications.slice(0, 6)
    : notifications.filter((n) => !n.isRead).slice(0, 3);

  return (
    <div className="bg-white rounded-3xl border border-indigo-200/80 shadow-xs p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-2xl">notifications</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-black text-slate-900">Messages &amp; Notifications</h3>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-black">
                  {unreadCount} new
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 font-medium">
              {teacherName
                ? `Connected with ${teacherName}`
                : 'Teacher updates and replies appear here'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {unreadCount > 1 && (
            <button
              type="button"
              onClick={() => void handleMarkAllRead()}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
            >
              Mark all read
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAskForm((prev) => !prev)}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">
              {showAskForm ? 'close' : 'help'}
            </span>
            <span>{showAskForm ? 'Close' : 'Ask My Teacher'}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3 rounded-2xl text-xs font-bold border ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Ask My Teacher Form */}
      {showAskForm && (
        <form
          onSubmit={handleSendQuestion}
          className="bg-indigo-50/60 rounded-2xl border border-indigo-200 p-4 space-y-3"
        >
          {!teacherUid && (
            <p className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
              Your Class Teacher is still being connected to your account.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {STUDENT_TOPICS.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setTopic(t.value)}
                className={`px-3 py-1 rounded-xl text-xs font-bold border cursor-pointer ${
                  topic === t.value
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            maxLength={120}
            placeholder="Short title (for example: Help with fractions)"
            className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold"
          />
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
            rows={2}
            maxLength={1000}
            placeholder="Write your question for your teacher..."
            className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSending || !teacherUid || !fbUid}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {isSending ? 'Sending...' : 'Send to Teacher'}
            </button>
          </div>
        </form>
      )}

      {/* Unread / Recent Notifications */}
      {visibleNotifs.length > 0 ? (
        <div className="space-y-2">
          {visibleNotifs.map((notif) => (
            <div
              key={notif.id}
              className={`p-3.5 rounded-2xl border flex items-start justify-between gap-3 ${
                notif.isRead
                  ? 'bg-slate-50 border-slate-200'
                  : 'bg-indigo-50 border-indigo-200'
              }`}
            >
              <div className="min-w-0">
                <p className="text-xs font-black text-slate-900">{notif.title}</p>
                <p className="text-xs text-slate-700 mt-0.5 break-words">{notif.body}</p>
                <p className="text-[10px] font-semibold text-slate-500 mt-1">
                  From {notif.senderName} • {formatFirestoreTime(notif.createdAt)}
                </p>
              </div>
              {!notif.isRead && (
                <button
                  type="button"
                  onClick={() => void handleMarkRead(notif.id)}
                  className="px-2.5 py-1 rounded-xl bg-white border border-indigo-200 text-indigo-700 text-[11px] font-bold hover:bg-indigo-100 cursor-pointer shrink-0"
                >
                  Got it
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-slate-500 font-medium">
          {notifications.length === 0
            ? 'No teacher messages yet. Tap "Ask My Teacher" whenever you need help!'
            : 'All messages read! Nice job staying up to date.'}
        </p>
      )}

      {notifications.length > 0 && (
        <button
          type="button"
          onClick={() => setShowAllNotifs((prev) => !prev)}
          className="text-xs font-bold text-indigo-700 hover:underline cursor-pointer"
        >
          {showAllNotifs ? 'Show only unread' : `View all messages (${notifications.length})`}
        </button>
      )}

      {/* Recent Sent Questions & Teacher Replies */}
      {requests.length > 0 && (
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            My Questions ({requests.length})
          </p>
          {requests.slice(0, 3).map((req) => (
            <div key={req.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-black text-slate-900 truncate">{req.subject}</p>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                    req.status === 'OPEN'
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {req.status === 'OPEN' ? 'Sent' : 'Replied'}
                </span>
              </div>
              {req.teacherReply && (
                <p className="text-xs text-indigo-900 bg-white p-2 rounded-xl border border-indigo-100 break-words">
                  <strong>{req.repliedByName || 'Teacher'}:</strong> {req.teacherReply}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import {
  PortalRequestRecord,
  RequestStatus,
  formatFirestoreTime,
  portalNotificationsService,
} from '../services/portalNotificationsService';

export interface TeacherRequestStudentOption {
  id: string;
  firebaseUid?: string | null;
  name: string;
  grade: string;
  section?: string;
  parents?: Array<{ id: string; name: string; email: string }>;
}

interface TeacherRequestsPanelProps {
  teacherUid: string;
  teacherName: string;
  requests: PortalRequestRecord[];
  students: TeacherRequestStudentOption[];
  error?: string | null;
}

const STATUS_BADGE: Record<RequestStatus, string> = {
  OPEN: 'bg-amber-100 text-amber-900 border-amber-200',
  REPLIED: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  RESOLVED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
};

const CATEGORY_LABEL: Record<string, string> = {
  MESSAGE: 'Message',
  SUPPORT: 'Support',
  PROGRESS: 'Progress',
  SCHEDULE: 'Schedule',
  HOMEWORK: 'Homework',
  TECHNICAL: 'Technical',
  LINK_REQUEST: 'Link Request',
};

export const TeacherRequestsPanel: React.FC<TeacherRequestsPanelProps> = ({
  teacherUid,
  teacherName,
  requests,
  students,
  error,
}) => {
  const [filterStatus, setFilterStatus] = useState<'ALL' | RequestStatus>('ALL');
  const [draftReplies, setDraftReplies] = useState<Record<string, string>>({});
  const [notifyStudentFlags, setNotifyStudentFlags] = useState<Record<string, boolean>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Direct teacher update form state
  const [showUpdateForm, setShowUpdateForm] = useState(false);
  const [updateStudentUid, setUpdateStudentUid] = useState('');
  const [updateTitle, setUpdateTitle] = useState('');
  const [updateBody, setUpdateBody] = useState('');
  const [sendToStudent, setSendToStudent] = useState(true);
  const [sendToParents, setSendToParents] = useState(true);
  const [isSendingUpdate, setIsSendingUpdate] = useState(false);

  const studentsWithUid = students.filter(
    (s) => typeof s.firebaseUid === 'string' && s.firebaseUid.trim().length > 0
  );

  const openCount = requests.filter((r) => r.status === 'OPEN').length;
  const repliedCount = requests.filter((r) => r.status === 'REPLIED').length;
  const resolvedCount = requests.filter((r) => r.status === 'RESOLVED').length;

  const filteredRequests = requests.filter(
    (r) => filterStatus === 'ALL' || r.status === filterStatus
  );

  const handleReply = async (req: PortalRequestRecord, status: 'REPLIED' | 'RESOLVED') => {
    const text = (draftReplies[req.id] || '').trim();
    if (!text) {
      setNotice({ type: 'error', text: 'Please type a reply before sending.' });
      return;
    }
    const shouldNotifyStudent =
      req.senderRole === 'STUDENT'
        ? true
        : notifyStudentFlags[req.id] !== undefined
        ? notifyStudentFlags[req.id]
        : Boolean(req.notifyStudent);

    setSubmittingId(req.id);
    setNotice(null);
    try {
      await portalNotificationsService.replyToPortalRequest({
        request: req,
        teacherName,
        reply: text,
        status,
        notifyStudent: shouldNotifyStudent,
      });
      setDraftReplies((prev) => ({ ...prev, [req.id]: '' }));
      setNotice({
        type: 'success',
        text:
          status === 'RESOLVED'
            ? `Reply sent and marked resolved. ${
                req.senderRole === 'PARENT' ? 'Parent notified' : 'Student notified'
              }${req.senderRole === 'PARENT' && shouldNotifyStudent ? ' and student notified' : ''}.`
            : `Reply sent live! ${
                req.senderRole === 'PARENT' ? 'Parent notified' : 'Student notified'
              }${req.senderRole === 'PARENT' && shouldNotifyStudent ? ' and student notified' : ''}.`,
      });
    } catch (err: any) {
      setNotice({
        type: 'error',
        text: err?.message || 'Could not send reply. Please ensure this student is assigned in Firestore.',
      });
    } finally {
      setSubmittingId(null);
    }
  };

  const handleSendDirectUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = studentsWithUid.find((s) => s.firebaseUid === updateStudentUid);
    if (!target || !target.firebaseUid) {
      setNotice({ type: 'error', text: 'Please select a student first.' });
      return;
    }
    if (!sendToStudent && !sendToParents) {
      setNotice({ type: 'error', text: 'Select at least one recipient (student or parent).' });
      return;
    }
    setIsSendingUpdate(true);
    setNotice(null);
    try {
      const count = await portalNotificationsService.sendTeacherUpdateNotification({
        teacherName,
        studentUid: target.firebaseUid,
        studentName: target.name,
        title: updateTitle.trim() || `Update from ${teacherName}`,
        body: updateBody.trim(),
        notifyStudent: sendToStudent,
        notifyParents: sendToParents,
      });
      setUpdateTitle('');
      setUpdateBody('');
      setShowUpdateForm(false);
      setNotice({
        type: 'success',
        text:
          count > 0
            ? `Sent ${count} live notification${count === 1 ? '' : 's'} for ${target.name}.`
            : `No linked parent account found yet for ${target.name}. Try enabling "Notify Student".`,
      });
    } catch (err: any) {
      setNotice({
        type: 'error',
        text: err?.message || 'Could not send update notification.',
      });
    } finally {
      setIsSendingUpdate(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Direct Update Action */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-slate-900">
            Parent &amp; Student Requests ({requests.length})
          </h2>
          <p className="text-xs text-slate-500">
            Live messages and requests synced through Cloud Firestore. Replies notify parents and students instantly.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowUpdateForm((prev) => !prev)}
          disabled={!teacherUid}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-base">
            {showUpdateForm ? 'close' : 'campaign'}
          </span>
          <span>{showUpdateForm ? 'Close Form' : 'Send Direct Update'}</span>
        </button>
      </div>

      {!teacherUid && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2">
          <span className="material-symbols-outlined text-base">warning</span>
          <span>
            Please sign in with a verified Firebase Teacher session to receive and reply to live requests.
          </span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
          <span className="material-symbols-outlined text-base">error</span>
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-semibold border flex items-center gap-2 ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <span className="material-symbols-outlined text-base">
            {notice.type === 'success' ? 'check_circle' : 'error'}
          </span>
          <span>{notice.text}</span>
        </div>
      )}

      {/* Direct Update Composer */}
      {showUpdateForm && (
        <form
          onSubmit={handleSendDirectUpdate}
          className="bg-indigo-50/60 border border-indigo-200 rounded-3xl p-5 space-y-3"
        >
          <h3 className="text-sm font-black text-indigo-950">Send a Direct Update Notification</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Student</label>
              <select
                value={updateStudentUid}
                onChange={(e) => setUpdateStudentUid(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold"
              >
                <option value="">Select assigned student...</option>
                {studentsWithUid.map((s) => (
                  <option key={s.firebaseUid || s.id} value={s.firebaseUid || ''}>
                    {s.name} ({s.grade}
                    {s.section ? ` - ${s.section}` : ''})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Title</label>
              <input
                type="text"
                value={updateTitle}
                onChange={(e) => setUpdateTitle(e.target.value)}
                placeholder="e.g., Great progress in Addition!"
                maxLength={120}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Message</label>
            <textarea
              value={updateBody}
              onChange={(e) => setUpdateBody(e.target.value)}
              required
              rows={3}
              maxLength={500}
              placeholder="Write a brief update or reminder..."
              className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4 text-xs font-bold text-slate-700">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendToStudent}
                  onChange={(e) => setSendToStudent(e.target.checked)}
                />
                <span>Notify Student</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendToParents}
                  onChange={(e) => setSendToParents(e.target.checked)}
                />
                <span>Notify Linked Parent(s)</span>
              </label>
            </div>
            <button
              type="submit"
              disabled={isSendingUpdate || studentsWithUid.length === 0}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {isSendingUpdate ? 'Sending...' : 'Send Notification'}
            </button>
          </div>
        </form>
      )}

      {/* Status Filter Pills */}
      <div className="flex items-center gap-2 flex-wrap">
        {(
          [
            { id: 'ALL', label: `All (${requests.length})` },
            { id: 'OPEN', label: `Open (${openCount})` },
            { id: 'REPLIED', label: `Replied (${repliedCount})` },
            { id: 'RESOLVED', label: `Resolved (${resolvedCount})` },
          ] as const
        ).map((pill) => (
          <button
            key={pill.id}
            type="button"
            onClick={() => setFilterStatus(pill.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              filterStatus === pill.id
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Request Cards */}
      {filteredRequests.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-10 text-center space-y-2">
          <span className="material-symbols-outlined text-4xl text-slate-300">inbox</span>
          <h3 className="text-base font-black text-slate-900">No requests here yet</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {requests.length === 0
              ? 'When a parent or student sends a request or question from their portal, it will appear here in real time.'
              : 'No requests match the selected status filter.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRequests.map((req) => {
            const isResolved = req.status === 'RESOLVED';
            const notifyStudent =
              req.senderRole === 'STUDENT'
                ? true
                : notifyStudentFlags[req.id] !== undefined
                ? notifyStudentFlags[req.id]
                : Boolean(req.notifyStudent);
            return (
              <div
                key={req.id}
                className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                          req.senderRole === 'PARENT'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {req.senderRole === 'PARENT' ? 'Parent' : 'Student'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold">
                        {CATEGORY_LABEL[req.category] || req.category}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                          STATUS_BADGE[req.status]
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                    <h3 className="text-base font-black text-slate-900">{req.subject}</h3>
                    <p className="text-xs text-slate-500 font-medium">
                      From <strong className="text-slate-700">{req.senderName}</strong>
                      {req.senderRole === 'PARENT' ? ` • Regarding ${req.studentName}` : ''} •{' '}
                      {formatFirestoreTime(req.createdAt)}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-slate-800 bg-slate-50 rounded-2xl p-3.5 border border-slate-100 whitespace-pre-wrap break-words">
                  {req.message}
                </p>

                {req.teacherReply && (
                  <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-1">
                    <p className="text-[11px] font-bold text-indigo-800">
                      Your Reply ({req.repliedByName || teacherName}) •{' '}
                      {formatFirestoreTime(req.repliedAt || req.updatedAt)}
                    </p>
                    <p className="text-xs text-slate-800 whitespace-pre-wrap break-words">
                      {req.teacherReply}
                    </p>
                  </div>
                )}

                {!isResolved && (
                  <div className="pt-1 space-y-2.5">
                    <textarea
                      value={draftReplies[req.id] || ''}
                      onChange={(e) =>
                        setDraftReplies((prev) => ({ ...prev, [req.id]: e.target.value }))
                      }
                      rows={2}
                      maxLength={1000}
                      placeholder={`Write your reply to ${req.senderName}...`}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={notifyStudent}
                          disabled={req.senderRole === 'STUDENT'}
                          onChange={(e) =>
                            setNotifyStudentFlags((prev) => ({
                              ...prev,
                              [req.id]: e.target.checked,
                            }))
                          }
                        />
                        <span>
                          {req.senderRole === 'STUDENT'
                            ? 'Student will be notified'
                            : `Also notify ${req.studentName}`}
                        </span>
                      </label>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={submittingId === req.id}
                          onClick={() => void handleReply(req, 'REPLIED')}
                          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                        >
                          {submittingId === req.id ? 'Sending...' : 'Send Reply'}
                        </button>
                        <button
                          type="button"
                          disabled={submittingId === req.id}
                          onClick={() => void handleReply(req, 'RESOLVED')}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                        >
                          Reply &amp; Resolve
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

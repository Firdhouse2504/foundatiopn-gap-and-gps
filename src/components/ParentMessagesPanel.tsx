import React, { useState } from 'react';
import {
  PortalRequestRecord,
  RequestCategory,
  RequestStatus,
  formatFirestoreTime,
  portalNotificationsService,
} from '../services/portalNotificationsService';

export interface ParentMessageChildOption {
  id: string;
  firebaseUid?: string | null;
  name: string;
  grade: string;
  section?: string;
  assignedTeacherUid?: string;
  assignedTeacherName?: string;
}

interface ParentMessagesPanelProps {
  parentName: string;
  childrenList: ParentMessageChildOption[];
  selectedChildId: string;
  onSelectChildId: (id: string) => void;
  requests: PortalRequestRecord[];
  error?: string | null;
}

const STATUS_STYLE: Record<RequestStatus, string> = {
  OPEN: 'bg-amber-100 text-amber-900 border-amber-200',
  REPLIED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  RESOLVED: 'bg-slate-100 text-slate-700 border-slate-200',
};

const CATEGORIES: Array<{ value: RequestCategory; label: string }> = [
  { value: 'MESSAGE', label: 'Message' },
  { value: 'PROGRESS', label: 'Progress Question' },
  { value: 'SUPPORT', label: 'Extra Support' },
  { value: 'HOMEWORK', label: 'Homework / Practice' },
  { value: 'SCHEDULE', label: 'Schedule / Meeting' },
  { value: 'TECHNICAL', label: 'Technical Help' },
];

export const ParentMessagesPanel: React.FC<ParentMessagesPanelProps> = ({
  parentName,
  childrenList,
  selectedChildId,
  onSelectChildId,
  requests,
  error,
}) => {
  const [category, setCategory] = useState<RequestCategory>('MESSAGE');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [notifyStudent, setNotifyStudent] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const activeChild =
    childrenList.find((c) => c.id === selectedChildId) || childrenList[0] || null;
  const studentUid = activeChild?.firebaseUid || activeChild?.id || '';
  const teacherUid = activeChild?.assignedTeacherUid || '';
  const teacherName = activeChild?.assignedTeacherName || 'Class Teacher';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChild || !studentUid) {
      setNotice({ type: 'error', text: 'Please select a linked child first.' });
      return;
    }
    if (!teacherUid) {
      setNotice({
        type: 'error',
        text: 'No Class Teacher is assigned to this child in Firestore yet. Please contact the school administrator.',
      });
      return;
    }
    if (!message.trim()) {
      setNotice({ type: 'error', text: 'Please write a message before sending.' });
      return;
    }
    setIsSending(true);
    setNotice(null);
    try {
      await portalNotificationsService.createParentRequest({
        parentName,
        studentUid,
        studentName: activeChild.name,
        recipientTeacherUid: teacherUid,
        recipientTeacherName: teacherName,
        category,
        subject: subject.trim() || `${CATEGORIES.find((c) => c.value === category)?.label || 'Message'} about ${activeChild.name}`,
        message: message.trim(),
        notifyStudent,
      });
      setSubject('');
      setMessage('');
      setNotifyStudent(false);
      setNotice({
        type: 'success',
        text: `Sent to ${teacherName}! They have been notified${
          notifyStudent ? ` and ${activeChild.name} was notified too` : ''
        }.`,
      });
    } catch (err: any) {
      setNotice({
        type: 'error',
        text: err?.message || 'Could not send message. Please try again after refreshing.',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleMarkResolved = async (requestId: string) => {
    setResolvingId(requestId);
    try {
      await portalNotificationsService.resolveRequestBySender(requestId);
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Could not mark request resolved.' });
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Send Request / Message Composer */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl border border-emerald-200/80 p-6 shadow-xs space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-black text-slate-900">Message the Class Teacher</h2>
            <p className="text-xs text-slate-500">
              Send a question, update, or support request directly to{' '}
              <strong className="text-emerald-800">{teacherName}</strong>.
            </p>
          </div>
          {teacherUid ? (
            <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold self-start sm:self-auto">
              Teacher Linked: {teacherName}
            </span>
          ) : (
            <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold self-start sm:self-auto">
              Teacher assignment pending
            </span>
          )}
        </div>

        {notice && (
          <div
            className={`p-3 rounded-2xl text-xs font-semibold border flex items-center gap-2 ${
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

        {error && (
          <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {childrenList.length > 1 && (
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Child</label>
              <select
                value={activeChild?.id || ''}
                onChange={(e) => onSelectChildId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold"
              >
                {childrenList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.grade}
                    {c.section ? ` - ${c.section}` : ''})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={childrenList.length > 1 ? '' : 'sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3'}>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Topic</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as RequestCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={120}
                placeholder="e.g., Extra practice on Multiplication"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold"
              />
            </div>
          </div>

          {childrenList.length > 1 && (
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={120}
                placeholder="e.g., Extra practice on Multiplication"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold"
              />
            </div>
          )}
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">Message</label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
            rows={3}
            maxLength={1000}
            placeholder="Share your question or update with the Class Teacher..."
            className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={notifyStudent}
              onChange={(e) => setNotifyStudent(e.target.checked)}
            />
            <span>Also send a heads-up notification to {activeChild?.name || 'my child'}</span>
          </label>
          <button
            type="submit"
            disabled={isSending || !teacherUid}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">send</span>
            <span>{isSending ? 'Sending...' : 'Send to Teacher'}</span>
          </button>
        </div>
      </form>

      {/* Request History & Teacher Replies */}
      <div className="space-y-3">
        <h3 className="text-sm font-black text-slate-900">Your Requests &amp; Replies ({requests.length})</h3>
        {requests.length === 0 ? (
          <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
            No messages sent yet. Your requests and teacher replies will stay saved here.
          </div>
        ) : (
          requests.map((req) => (
            <div
              key={req.id}
              className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                        STATUS_STYLE[req.status]
                      }`}
                    >
                      {req.status === 'OPEN'
                        ? 'Waiting for Reply'
                        : req.status === 'REPLIED'
                        ? 'Teacher Replied'
                        : 'Resolved'}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      For {req.studentName} • To {req.recipientTeacherName || 'Class Teacher'}
                    </span>
                  </div>
                  <h4 className="text-sm font-black text-slate-900">{req.subject}</h4>
                </div>
                <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
                  {formatFirestoreTime(req.updatedAt || req.createdAt)}
                </span>
              </div>

              <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-2xl border border-slate-100 whitespace-pre-wrap break-words">
                {req.message}
              </p>

              {req.teacherReply && (
                <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1">
                  <p className="text-[11px] font-bold text-emerald-900">
                    {req.repliedByName || req.recipientTeacherName || 'Class Teacher'} replied •{' '}
                    {formatFirestoreTime(req.repliedAt || req.updatedAt)}
                  </p>
                  <p className="text-xs text-slate-800 whitespace-pre-wrap break-words">
                    {req.teacherReply}
                  </p>
                </div>
              )}

              {req.status !== 'RESOLVED' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={resolvingId === req.id}
                    onClick={() => void handleMarkResolved(req.id)}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {resolvingId === req.id ? 'Updating...' : 'Mark Resolved'}
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

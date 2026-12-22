import React, { useState, useEffect, useCallback } from 'react';
import {
  cheersService,
  PREDEFINED_CHEER_OPTIONS,
  TeacherSentCheer,
} from '../services/cheersService';
import { authService } from '../services/authService';
import { soundService } from '../services/soundService';

interface RegisteredStudent {
  id: string;
  name: string;
  grade: string;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const TeacherSendCheersPanel: React.FC = () => {
  const [students, setStudents] = useState<RegisteredStudent[]>([]);
  const [sentCheers, setSentCheers] = useState<TeacherSentCheer[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(PREDEFINED_CHEER_OPTIONS[0].id);
  const [customMessage, setCustomMessage] = useState('');
  const [useCustomMessage, setUseCustomMessage] = useState(false);
  const [filterStudentId, setFilterStudentId] = useState<string>('');

  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [dashboardData, cheers] = await Promise.all([
        authService.getTeacherDashboard(),
        cheersService.getSentCheers(),
      ]);
      const studentList: RegisteredStudent[] = (dashboardData?.students || []).map((s: any) => ({
        id: String(s.id),
        name: String(s.name),
        grade: String(s.grade || 'Class 5'),
      }));
      setStudents(studentList);
      setSentCheers(cheers);
      setSelectedStudentId((prev) => {
        if (prev && studentList.some((s) => s.id === prev)) return prev;
        return studentList[0]?.id || '';
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not load students or sent cheers.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!selectedStudentId) {
      setErrorMsg('Please select a registered student first.');
      return;
    }

    if (useCustomMessage && customMessage.trim().length < 2) {
      setErrorMsg('Please write an appreciation message (at least 2 characters).');
      return;
    }

    setIsSending(true);
    try {
      const sent = await cheersService.sendCheer({
        studentId: selectedStudentId,
        presetId: selectedPresetId,
        customMessage: useCustomMessage ? customMessage.trim() : undefined,
      });
      soundService.playSuccessChime();
      setSuccessMsg(`Cheer sent to ${sent.studentName}: "${sent.message}"`);
      setCustomMessage('');
      setSentCheers((prev) => [sent, ...prev]);
    } catch (err: any) {
      soundService.playTryAgainSound();
      setErrorMsg(err?.message || 'Could not send cheer.');
    } finally {
      setIsSending(false);
    }
  };

  const visibleHistory = filterStudentId
    ? sentCheers.filter((c) => c.studentId === filterStudentId)
    : sentCheers;

  return (
    <div className="space-y-6">
      {/* Feedback banners */}
      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
          <span className="material-symbols-outlined text-base">error</span>
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <span className="material-symbols-outlined text-base">check_circle</span>
          <span>{successMsg}</span>
        </div>
      )}

      {/* Send a Cheer Form */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black text-slate-900">Send Cheers</h2>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Recognize effort and celebrate milestones with a personal appreciation note.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={isLoading}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <span className={`material-symbols-outlined text-base ${isLoading ? 'animate-spin' : ''}`}>
              refresh
            </span>
            <span>Refresh</span>
          </button>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading registered students...</div>
        ) : students.length === 0 ? (
          <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center text-sm text-slate-500">
            No registered students found yet. Add or register students before sending cheers.
          </div>
        ) : (
          <form onSubmit={handleSend} className="space-y-5">
            {/* Step 1: Select student */}
            <div>
              <label
                htmlFor="cheer-student-select"
                className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2"
              >
                1. Select Student
              </label>
              <select
                id="cheer-student-select"
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full sm:max-w-md px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {students.map((stu) => (
                  <option key={stu.id} value={stu.id}>
                    {stu.name} — {stu.grade}
                  </option>
                ))}
              </select>
            </div>

            {/* Step 2: Mode toggle */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  2. Choose Appreciation Message
                </span>
                <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setUseCustomMessage(false)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      !useCustomMessage ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Predefined Cheers
                  </button>
                  <button
                    type="button"
                    onClick={() => setUseCustomMessage(true)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      useCustomMessage ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Custom Message
                  </button>
                </div>
              </div>

              {!useCustomMessage ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {PREDEFINED_CHEER_OPTIONS.map((preset) => {
                    const active = selectedPresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          soundService.playTapSound();
                          setSelectedPresetId(preset.id);
                        }}
                        className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                          active
                            ? 'bg-indigo-50 border-indigo-500 text-indigo-950 shadow-xs ring-2 ring-indigo-500/20'
                            : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className="text-xl shrink-0">{preset.emoji}</span>
                        <span className="text-xs sm:text-sm font-bold leading-snug">
                          {preset.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <textarea
                    value={customMessage}
                    onChange={(e) => setCustomMessage(e.target.value)}
                    maxLength={280}
                    rows={3}
                    placeholder="Write an encouraging note for your student..."
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                  />
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Keep messages warm, clear, and positive.</span>
                    <span className="tabular-nums">{customMessage.length} / 280</span>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end">
              <button
                type="submit"
                disabled={isSending || !selectedStudentId}
                className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-xs transition-all cursor-pointer disabled:opacity-60 flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-lg">celebration</span>
                <span>{isSending ? 'Sending Cheer...' : 'Send Cheer'}</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Previously Sent Cheers History */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-black text-slate-900">
              Previously Sent Cheers ({visibleHistory.length})
            </h3>
            <p className="text-xs text-slate-500">
              Chronological log of cheers you have sent, with delivery date, time, and read status.
            </p>
          </div>

          {students.length > 0 && (
            <select
              value={filterStudentId}
              onChange={(e) => setFilterStudentId(e.target.value)}
              aria-label="Filter sent cheers by student"
              className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Students</option>
              {students.map((stu) => (
                <option key={stu.id} value={stu.id}>
                  {stu.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {visibleHistory.length === 0 ? (
          <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-500">
            No cheers sent yet. Choose a student above to send your first cheer.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase tracking-wider">
                  <th className="py-3 pr-3">Student</th>
                  <th className="py-3 pr-3">Message</th>
                  <th className="py-3 pr-3">Date &amp; Time</th>
                  <th className="py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleHistory.map((cheer) => (
                  <tr key={cheer.id}>
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <p className="font-bold text-slate-900">{cheer.studentName}</p>
                      <p className="text-[11px] text-slate-400">{cheer.studentGrade}</p>
                    </td>
                    <td className="py-3 pr-3 text-slate-800 max-w-sm">
                      <span className="mr-1.5">{cheer.emoji}</span>
                      <span className="font-medium">{cheer.message}</span>
                    </td>
                    <td className="py-3 pr-3 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {formatDateTime(cheer.createdAt)}
                    </td>
                    <td className="py-3 whitespace-nowrap">
                      <span
                        className={`text-xs font-bold ${
                          cheer.read ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {cheer.read ? 'Seen by student' : 'Unread'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

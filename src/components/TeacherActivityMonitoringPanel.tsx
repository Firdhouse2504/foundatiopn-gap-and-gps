import React, { useState, useEffect, useCallback } from 'react';
import { getFirebaseIdTokenHeader } from '../services/firebase';
import { soundService } from '../services/soundService';
import { TeacherLoginActivityPanel } from './TeacherLoginActivityPanel';

type SessionStatus = 'ACTIVE' | 'OFFLINE' | 'INTERRUPTED' | 'ENDED';

interface MonitoredStudent {
  id: string;
  name: string;
  email: string;
  grade: string;
  section?: string;
  assignedTeacherName?: string;
  parents?: Array<{ id: string; name: string; email: string }>;
  classRank?: { rank: number; totalStudentsInClass: number; points: number } | null;
  sessionId: string | null;
  sessionStatus: SessionStatus;
  loginAt: string | null;
  lastActiveAt: string | null;
  lastConfirmedActivityAt: string | null;
  disconnectedAt: string | null;
  logoutAt: string | null;
  durationSeconds: number | null;
  totalLogins: number;
  completedCount: number;
  attemptsCount: number;
  correctCount: number;
  quizAccuracy: number;
  overallProgress: number;
  creditPoints: number;
  eventsCount: number;
  offlineSyncedCount: number;
  inactiveMinutes: number | null;
  isInactiveRecently: boolean;
  progressOverTime: Array<{ index: number; timestamp: string; accuracyPercent: number; skillId: string }>;
}

interface TimelineEntry {
  id: string;
  timestamp: string;
  kind: 'LOGIN' | 'LOGOUT' | 'DISCONNECT' | 'ACTIVITY' | 'QUIZ' | 'ACHIEVEMENT' | 'POINTS';
  title: string;
  detail?: string;
  result?: string;
  completionStatus: string;
  syncState: 'CONFIRMED' | 'SYNCED_AFTER_RECONNECT';
  sessionId?: string;
}

interface StudentDetailResponse {
  student: {
    id: string;
    name: string;
    email: string;
    grade: string;
    section?: string;
    assignedTeacherName?: string;
    parents?: Array<{ id: string; name: string; email: string }>;
    classRank?: { rank: number; totalStudentsInClass: number; points: number } | null;
    cheersSentCount?: number;
    cheersSent?: Array<{ id: string; emoji: string; message: string; createdAt: string }>;
    sessionStatus: SessionStatus;
    lastActiveAt: string | null;
    lastConfirmedActivityAt: string | null;
    logoutAt: string | null;
    disconnectedAt: string | null;
    durationSeconds: number | null;
    overallProgress: number;
    completedCount: number;
    creditPoints: number;
    quizAccuracy: number;
    totalAttempts: number;
    correctCount: number;
  };
  loginHistory: Array<{
    id: string;
    sessionId?: string;
    timestamp: string;
    lastActiveAt?: string;
    lastConfirmedActivityAt?: string;
    disconnectedAt?: string;
    logoutAt?: string;
    sessionStatus?: SessionStatus;
    durationSeconds?: number;
    grade: string;
  }>;
  quizResults: Array<{
    id: string;
    skillId: string;
    questionPrompt?: string;
    isCorrect: boolean;
    creditsAwarded: number;
    syncedFromOffline?: boolean;
    timestamp: string;
  }>;
  progressOverTime: Array<{
    index: number;
    timestamp: string;
    accuracyPercent: number;
    skillId: string;
    isCorrect: boolean;
  }>;
  timeline: TimelineEntry[];
}

const CSRF_HEADER = { 'X-Requested-With': 'LearningGPS' };

async function monitoringFetch(url: string) {
  const fbHeader = await getFirebaseIdTokenHeader();
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...CSRF_HEADER,
      ...fbHeader,
    },
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

function formatLocalDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatLocalTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDuration(seconds?: number | null): string {
  if (typeof seconds !== 'number' || seconds <= 0) return '—';
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}

function statusBadge(status: SessionStatus) {
  switch (status) {
    case 'ACTIVE':
      return {
        label: 'Active Now',
        classes: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        dot: 'bg-emerald-500 animate-pulse',
      };
    case 'INTERRUPTED':
      return {
        label: 'Interrupted',
        classes: 'bg-amber-100 text-amber-900 border-amber-300',
        dot: 'bg-amber-500',
      };
    case 'ENDED':
      return {
        label: 'Logged Out',
        classes: 'bg-slate-100 text-slate-700 border-slate-300',
        dot: 'bg-slate-500',
      };
    default:
      return {
        label: 'Offline',
        classes: 'bg-slate-100 text-slate-600 border-slate-200',
        dot: 'bg-slate-400',
      };
  }
}

function timelineIcon(kind: TimelineEntry['kind']) {
  switch (kind) {
    case 'LOGIN':
      return { icon: 'login', bg: 'bg-emerald-100 text-emerald-700' };
    case 'LOGOUT':
      return { icon: 'logout', bg: 'bg-slate-200 text-slate-700' };
    case 'DISCONNECT':
      return { icon: 'wifi_off', bg: 'bg-amber-100 text-amber-800' };
    case 'QUIZ':
      return { icon: 'quiz', bg: 'bg-blue-100 text-blue-700' };
    case 'ACHIEVEMENT':
      return { icon: 'emoji_events', bg: 'bg-amber-100 text-amber-700' };
    case 'POINTS':
      return { icon: 'star', bg: 'bg-yellow-100 text-yellow-800' };
    default:
      return { icon: 'menu_book', bg: 'bg-indigo-100 text-indigo-700' };
  }
}

export const TeacherActivityMonitoringPanel: React.FC = () => {
  const [subView, setSubView] = useState<'LIVE' | 'LOGINS_SHEETS'>('LIVE');
  const [students, setStudents] = useState<MonitoredStudent[]>([]);
  const [summary, setSummary] = useState({
    totalStudents: 0,
    activeNow: 0,
    interrupted: 0,
    offline: 0,
    inactiveRecently: 0,
    totalActivities: 0,
  });

  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedDetail, setSelectedDetail] = useState<StudentDetailResponse | null>(null);
  const [detailTab, setDetailTab] = useState<'TIMELINE' | 'LOGINS' | 'QUIZZES'>('TIMELINE');
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const loadOverview = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (gradeFilter !== 'ALL') params.set('grade', gradeFilter);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      const res = await monitoringFetch(`/api/teacher/monitoring/overview?${params.toString()}`);
      if (!res.ok) {
        setError(res.data?.error || 'Could not load student activity monitoring data.');
        return;
      }
      setStudents(res.data?.students || []);
      if (res.data?.summary) setSummary(res.data.summary);
    } catch {
      setError('Network error loading student activity monitoring.');
    } finally {
      setIsLoading(false);
    }
  }, [search, gradeFilter, statusFilter]);

  useEffect(() => {
    if (subView !== 'LIVE') return;
    const timer = setTimeout(() => {
      void loadOverview();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadOverview, subView]);

  const handleOpenStudentDetail = async (studentId: string) => {
    soundService.playTapSound();
    setIsLoadingDetail(true);
    setDetailTab('TIMELINE');
    try {
      const res = await monitoringFetch(
        `/api/teacher/monitoring/students/${encodeURIComponent(studentId)}`
      );
      if (res.ok) {
        setSelectedDetail(res.data as StudentDetailResponse);
      } else {
        setError(res.data?.error || 'Could not load activity timeline.');
      }
    } catch {
      setError('Network error loading student timeline.');
    } finally {
      setIsLoadingDetail(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-view Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200 self-start">
          <button
            type="button"
            onClick={() => {
              soundService.playTapSound();
              setSubView('LIVE');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              subView === 'LIVE'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="material-symbols-outlined text-base">monitoring</span>
            <span>Live Monitoring &amp; Timelines</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundService.playTapSound();
              setSubView('LOGINS_SHEETS');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              subView === 'LOGINS_SHEETS'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="material-symbols-outlined text-base">fact_check</span>
            <span>Login History &amp; Google Sheets</span>
          </button>
        </div>

        <p className="text-xs font-semibold text-slate-500">
          Times displayed in your local timezone
        </p>
      </div>

      {subView === 'LOGINS_SHEETS' ? (
        <TeacherLoginActivityPanel />
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-5">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-2xl">monitoring</span>
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  Student Activity Monitoring
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 font-medium">
                  Real-time session status, confirmed learning timelines, and unexpected disconnect tracking.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void loadOverview()}
              disabled={isLoading}
              className="px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
            >
              <span className={`material-symbols-outlined text-base ${isLoading ? 'animate-spin' : ''}`}>
                refresh
              </span>
              <span>Refresh</span>
            </button>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              {error}
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-center">
              <p className="text-2xl font-black text-slate-900">{summary.totalStudents}</p>
              <p className="text-[11px] font-bold text-slate-500 uppercase">Students</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
              <p className="text-2xl font-black text-emerald-700">{summary.activeNow}</p>
              <p className="text-[11px] font-bold text-emerald-700 uppercase">Active Now</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-center">
              <p className="text-2xl font-black text-amber-800">{summary.interrupted}</p>
              <p className="text-[11px] font-bold text-amber-800 uppercase">Interrupted</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-center">
              <p className="text-2xl font-black text-slate-600">{summary.offline}</p>
              <p className="text-[11px] font-bold text-slate-500 uppercase">Offline / Ended</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-center col-span-2 sm:col-span-1">
              <p className="text-2xl font-black text-rose-700">{summary.inactiveRecently}</p>
              <p className="text-[11px] font-bold text-rose-700 uppercase">Inactive 24h+</p>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="relative sm:col-span-2">
              <span className="material-symbols-outlined text-slate-400 text-lg absolute left-3 top-1/2 -translate-y-1/2">
                search
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search students by name or ID..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
              />
            </div>

            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              aria-label="Filter by class"
              className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">All Classes</option>
              <option value="Class 3">Class 3</option>
              <option value="Class 4">Class 4</option>
              <option value="Class 5">Class 5</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by session status"
              className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active Now</option>
              <option value="INTERRUPTED">Interrupted</option>
              <option value="OFFLINE">Offline</option>
              <option value="ENDED">Logged Out</option>
              <option value="INACTIVE">Inactive 24h+</option>
            </select>
          </div>

          {/* Monitored Students Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-2xl">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Session Status</th>
                  <th className="py-3 px-4">Last Active</th>
                  <th className="py-3 px-4">Last Confirmed</th>
                  <th className="py-3 px-4">Progress</th>
                  <th className="py-3 px-4 text-right">Timeline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400 font-medium">
                      {isLoading ? 'Loading student monitoring records...' : 'No students match your filters.'}
                    </td>
                  </tr>
                ) : (
                  students.map((stu) => {
                    const badge = statusBadge(stu.sessionStatus);
                    return (
                      <tr key={stu.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-bold text-slate-900">{stu.name}</p>
                          <p className="text-[11px] text-slate-500 font-mono">{stu.id}</p>
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-700 whitespace-nowrap">
                          {stu.grade}
                          {stu.section ? ` - ${stu.section}` : ''}
                          {stu.classRank && (
                            <span className="block text-[10px] font-bold text-amber-700">
                              Rank #{stu.classRank.rank}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${badge.classes}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                              {badge.label}
                            </span>
                            {stu.isInactiveRecently && (
                              <span className="text-[10px] font-bold text-rose-700">
                                Needs check-in (24h+ inactive)
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                          <p className="font-semibold">{formatLocalDateTime(stu.lastActiveAt)}</p>
                          {stu.durationSeconds !== null && stu.durationSeconds > 0 && (
                            <p className="text-[11px] text-slate-500">
                              Duration: {formatDuration(stu.durationSeconds)}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                          <p className="font-semibold">
                            {formatLocalDateTime(stu.lastConfirmedActivityAt)}
                          </p>
                          {stu.offlineSyncedCount > 0 && (
                            <p className="text-[10px] font-bold text-indigo-700">
                              {stu.offlineSyncedCount} synced after reconnect
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <p className="font-bold text-slate-900">
                            {stu.overallProgress}% • {stu.quizAccuracy}% quiz
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {stu.completedCount} done • {stu.attemptsCount} attempts
                          </p>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => void handleOpenStudentDetail(stu.id)}
                            className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer transition-colors"
                          >
                            View Timeline
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detailed Student Timeline Modal */}
      {(selectedDetail || isLoadingDetail) && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[88vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            {isLoadingDetail && !selectedDetail ? (
              <div className="p-12 text-center space-y-2">
                <span className="material-symbols-outlined text-4xl text-indigo-600 animate-spin">
                  progress_activity
                </span>
                <p className="text-sm font-semibold text-slate-600">Loading activity timeline...</p>
              </div>
            ) : selectedDetail ? (
              <>
                <div className="p-5 sm:p-6 bg-slate-900 text-white flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-xl font-black">{selectedDetail.student.name}</h3>
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/30 border border-indigo-400/40 text-indigo-100 text-xs font-bold">
                        {selectedDetail.student.grade}
                        {selectedDetail.student.section ? ` - ${selectedDetail.student.section}` : ''}
                      </span>
                      {selectedDetail.student.classRank && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-100 text-xs font-bold">
                          Rank #{selectedDetail.student.classRank.rank}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-300 font-mono">{selectedDetail.student.id}</p>
                    {selectedDetail.student.parents && selectedDetail.student.parents.length > 0 && (
                      <p className="text-xs text-emerald-200 font-semibold">
                        Parent(s): {selectedDetail.student.parents.map((p) => p.name).join(', ')}
                      </p>
                    )}
                    <p className="text-xs text-amber-200 font-semibold pt-1">
                      Last confirmed activity:{' '}
                      {formatLocalDateTime(selectedDetail.student.lastConfirmedActivityAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedDetail(null)}
                    className="p-1.5 rounded-xl hover:bg-white/10 text-slate-200 cursor-pointer"
                    aria-label="Close timeline"
                  >
                    <span className="material-symbols-outlined">close</span>
                  </button>
                </div>

                <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
                  {/* Honest Session Summary */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                      <p className="text-[10px] font-bold uppercase text-slate-500">Status</p>
                      <p className="text-sm font-black text-slate-900 mt-0.5">
                        {statusBadge(selectedDetail.student.sessionStatus).label}
                      </p>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                      <p className="text-[10px] font-bold uppercase text-slate-500">Quiz Accuracy</p>
                      <p className="text-sm font-black text-emerald-700 mt-0.5">
                        {selectedDetail.student.totalAttempts > 0
                          ? `${selectedDetail.student.quizAccuracy}% (${selectedDetail.student.correctCount}/${selectedDetail.student.totalAttempts})`
                          : '—'}
                      </p>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                      <p className="text-[10px] font-bold uppercase text-slate-500">Completed</p>
                      <p className="text-sm font-black text-indigo-700 mt-0.5">
                        {selectedDetail.student.completedCount} lessons
                      </p>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                      <p className="text-[10px] font-bold uppercase text-slate-500">Points / Cheers</p>
                      <p className="text-sm font-black text-amber-800 mt-0.5">
                        {selectedDetail.student.creditPoints} pts • {selectedDetail.student.cheersSentCount ?? 0} cheers
                      </p>
                    </div>
                  </div>

                  {/* Learning Progress Over Time */}
                  {selectedDetail.progressOverTime.length > 0 && (
                    <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-100 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-black uppercase tracking-wider text-indigo-900">
                          Learning Progress Over Time (Accuracy %)
                        </h4>
                        <span className="text-[11px] font-semibold text-indigo-700">
                          Last {Math.min(16, selectedDetail.progressOverTime.length)} quiz attempts
                        </span>
                      </div>
                      <div className="flex items-end gap-1.5 h-20 pt-2">
                        {selectedDetail.progressOverTime.slice(-16).map((pt) => (
                          <div
                            key={pt.index}
                            title={`Attempt ${pt.index}: ${pt.accuracyPercent}% (${formatLocalDateTime(pt.timestamp)})`}
                            className="flex-1 flex flex-col items-center justify-end h-full"
                          >
                            <div
                              className={`w-full rounded-t-md transition-all ${
                                pt.isCorrect ? 'bg-indigo-600' : 'bg-amber-400'
                              }`}
                              style={{ height: `${Math.max(10, pt.accuracyPercent)}%` }}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Detail Tabs */}
                  <div className="flex items-center gap-2 border-b border-slate-200 pb-2.5">
                    {(['TIMELINE', 'LOGINS', 'QUIZZES'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setDetailTab(tab)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                          detailTab === tab
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {tab === 'TIMELINE'
                          ? `Timeline (${selectedDetail.timeline.length})`
                          : tab === 'LOGINS'
                          ? `Logins (${selectedDetail.loginHistory.length})`
                          : `Quiz Results (${selectedDetail.quizResults.length})`}
                      </button>
                    ))}
                  </div>

                  {detailTab === 'TIMELINE' && (
                    <div className="space-y-2.5">
                      {selectedDetail.timeline.length === 0 ? (
                        <p className="text-sm text-slate-500 text-center py-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                          No confirmed activities recorded for this student yet.
                        </p>
                      ) : (
                        selectedDetail.timeline.map((entry) => {
                          const iconInfo = timelineIcon(entry.kind);
                          return (
                            <div
                              key={entry.id}
                              className={`p-3.5 rounded-2xl border flex items-start gap-3 ${
                                entry.kind === 'DISCONNECT'
                                  ? 'bg-amber-50/70 border-amber-200'
                                  : 'bg-white border-slate-200'
                              }`}
                            >
                              <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconInfo.bg}`}
                              >
                                <span className="material-symbols-outlined text-lg">
                                  {iconInfo.icon}
                                </span>
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="text-sm font-bold text-slate-900">
                                    {formatLocalTime(entry.timestamp)} – {entry.title}
                                  </p>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                      entry.syncState === 'SYNCED_AFTER_RECONNECT'
                                        ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                        : entry.kind === 'DISCONNECT'
                                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    }`}
                                  >
                                    {entry.syncState === 'SYNCED_AFTER_RECONNECT'
                                      ? 'Synced after reconnect'
                                      : entry.kind === 'DISCONNECT'
                                      ? 'Connection lost'
                                      : 'Confirmed'}
                                  </span>
                                </div>
                                {entry.detail && (
                                  <p className="text-xs text-slate-600 mt-0.5">{entry.detail}</p>
                                )}
                                {entry.result && entry.kind !== 'DISCONNECT' && (
                                  <p className="text-xs font-bold text-indigo-700 mt-0.5">
                                    Result: {entry.result}
                                  </p>
                                )}
                                {entry.kind === 'DISCONNECT' && entry.result && (
                                  <p className="text-xs font-bold text-amber-900 mt-0.5">
                                    Last confirmed activity: {formatLocalDateTime(entry.result)}
                                  </p>
                                )}
                                <p className="text-[10px] text-slate-400 mt-1">
                                  {formatLocalDateTime(entry.timestamp)}
                                </p>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {detailTab === 'LOGINS' && (
                    <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-black">
                            <th className="py-2.5 px-3">Logged In</th>
                            <th className="py-2.5 px-3">Last Active</th>
                            <th className="py-2.5 px-3">Logout / End</th>
                            <th className="py-2.5 px-3">Duration</th>
                            <th className="py-2.5 px-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {selectedDetail.loginHistory.map((log) => {
                            const b = statusBadge(log.sessionStatus || 'OFFLINE');
                            return (
                              <tr key={log.id}>
                                <td className="py-2.5 px-3 font-medium">
                                  {formatLocalDateTime(log.timestamp)}
                                </td>
                                <td className="py-2.5 px-3">
                                  {formatLocalDateTime(log.lastActiveAt)}
                                </td>
                                <td className="py-2.5 px-3">
                                  {log.logoutAt
                                    ? formatLocalDateTime(log.logoutAt)
                                    : log.disconnectedAt
                                    ? 'Disconnected (not logged out)'
                                    : 'Still open / no logout'}
                                </td>
                                <td className="py-2.5 px-3">
                                  {formatDuration(log.durationSeconds)}
                                </td>
                                <td className="py-2.5 px-3">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${b.classes}`}
                                  >
                                    {b.label}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {detailTab === 'QUIZZES' && (
                    <div className="space-y-2">
                      {selectedDetail.quizResults.length === 0 ? (
                        <p className="text-sm text-slate-500 text-center py-6 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                          No quiz attempts recorded yet.
                        </p>
                      ) : (
                        selectedDetail.quizResults.map((q) => (
                          <div
                            key={q.id}
                            className="p-3 rounded-2xl border border-slate-200 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 truncate">
                                {q.questionPrompt || q.skillId}
                              </p>
                              <p className="text-slate-500">
                                {formatLocalDateTime(q.timestamp)}
                                {q.syncedFromOffline ? ' • Synced after reconnect' : ''}
                              </p>
                            </div>
                            <span
                              className={`px-2.5 py-1 rounded-full font-bold shrink-0 ${
                                q.isCorrect
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {q.isCorrect ? `Correct (+${q.creditsAwarded})` : 'Incorrect'}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setSelectedDetail(null)}
                    className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};

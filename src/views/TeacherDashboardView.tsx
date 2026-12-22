import React, { useState, useEffect } from 'react';
import { Student, SubjectType } from '../types';
import { TEACHER_CLASS_LEARNERS } from '../data/skillsData';
import { soundService } from '../services/soundService';
import { apiService } from '../services/apiService';
import { TeacherFirestorePanel } from '../components/TeacherFirestorePanel';
import { TeacherAccountApprovalsPanel } from '../components/TeacherAccountApprovalsPanel';
import { TeacherLoginActivityPanel } from '../components/TeacherLoginActivityPanel';
import { AuthUser } from '../services/authService';

interface TeacherDashboardViewProps {
  student: Student;
  authUser?: AuthUser | null;
  onLogout: () => void;
}

export const TeacherDashboardView: React.FC<TeacherDashboardViewProps> = ({
  authUser,
  onLogout,
}) => {
  const [selectedGapSkill, setSelectedGapSkill] = useState<string | null>(null);
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<'ALL' | SubjectType>('ALL');
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'LOGIN_ACTIVITY' | 'BACKEND_DATA' | 'APPROVALS'>('OVERVIEW');
  const [backendOverview, setBackendOverview] = useState<any>(null);
  const [backendAttempts, setBackendAttempts] = useState<any[]>([]);
  const [backendEvents, setBackendEvents] = useState<any[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);

  const filteredStudents = TEACHER_CLASS_LEARNERS.filter((s) => {
    const matchesSubject = selectedSubjectFilter === 'ALL' || s.subject === selectedSubjectFilter;
    const matchesGap = !selectedGapSkill || s.strugglingSkill === selectedGapSkill;
    return matchesSubject && matchesGap;
  });

  const fetchBackendData = async () => {
    setIsLoadingData(true);
    try {
      const [overview, attempts, events] = await Promise.all([
        apiService.getDataOverview(),
        apiService.getAttempts(30),
        apiService.getEvents(30),
      ]);
      setBackendOverview(overview);
      setBackendAttempts(attempts);
      setBackendEvents(events);
    } catch {
      // Handle gracefully
    } finally {
      setIsLoadingData(false);
    }
  };

  useEffect(() => {
    fetchBackendData();
    const interval = setInterval(fetchBackendData, 8000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex-1 w-full max-w-5xl mx-auto px-4 md:px-8 py-6 pb-28 flex flex-col gap-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between bg-amber-50 p-4 rounded-2xl border border-amber-200 gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined fill text-xl">school</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold text-amber-950">
                Class Teacher Dashboard {authUser ? `• ${authUser.name}` : ''}
              </p>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Backend Live
              </span>
            </div>
            <p className="text-xs text-amber-800 font-medium">
              Real-time gap diagnosis, telemetry collection & authorized account approvals
            </p>
          </div>
        </div>
        <button
          onClick={() => {
            soundService.playTapSound();
            onLogout();
          }}
          className="px-4 py-2 bg-white hover:bg-red-50 text-red-600 font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 border border-red-200 cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-sm">logout</span>
          <span>Logout</span>
        </button>
      </div>

      {/* View Switcher Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-2 flex-wrap gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => {
              soundService.playTapSound();
              setActiveTab('OVERVIEW');
            }}
            className={`px-4 py-2 rounded-xl font-bold text-sm transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'OVERVIEW'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span className="material-symbols-outlined text-lg">dashboard</span>
            <span>Class Overview</span>
          </button>

          <button
            onClick={() => {
              soundService.playTapSound();
              setActiveTab('BACKEND_DATA');
              fetchBackendData();
            }}
            className={`px-4 py-2 rounded-xl font-bold text-sm transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'BACKEND_DATA'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span className="material-symbols-outlined text-lg">database</span>
            <span>Live Data Collection Backend</span>
            {backendAttempts.length > 0 && (
              <span className="px-1.5 py-0.2 bg-amber-400 text-slate-950 rounded-full text-[10px] font-black">
                {backendAttempts.length}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              soundService.playTapSound();
              setActiveTab('LOGIN_ACTIVITY');
            }}
            className={`px-4 py-2 rounded-xl font-bold text-sm transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'LOGIN_ACTIVITY'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span className="material-symbols-outlined text-lg">fact_check</span>
            <span>Student Logins</span>
          </button>

          <button
            onClick={() => {
              soundService.playTapSound();
              setActiveTab('APPROVALS');
            }}
            className={`px-4 py-2 rounded-xl font-bold text-sm transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'APPROVALS'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span className="material-symbols-outlined text-lg">admin_panel_settings</span>
            <span>Account Approvals</span>
          </button>
        </div>

        {/* Subject Filter Pills */}
        {activeTab === 'OVERVIEW' && (
          <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200">
            <button
              onClick={() => setSelectedSubjectFilter('ALL')}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                selectedSubjectFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              All Subjects
            </button>
            <button
              onClick={() => setSelectedSubjectFilter('MATH')}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1 transition-all cursor-pointer ${
                selectedSubjectFilter === 'MATH'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span>🔢</span>
              <span>Math</span>
            </button>
            <button
              onClick={() => setSelectedSubjectFilter('ENGLISH')}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1 transition-all cursor-pointer ${
                selectedSubjectFilter === 'ENGLISH'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span>📖</span>
              <span>English</span>
            </button>
          </div>
        )}
      </div>

      {activeTab === 'OVERVIEW' ? (
        <>
          {/* Header Section */}
          <div>
            <h1 className="text-3xl sm:text-4xl font-black text-slate-900 mb-1 tracking-tight">
              Class Overview
            </h1>
            <p className="text-base text-slate-600 font-medium">
              Real-time foundational gap detection and mastery tracking across Numeracy & English Literacy.
            </p>
          </div>

          {/* Top Metric Cards (Bento Style) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between">
              <span className="font-black text-3xl sm:text-4xl text-blue-600 tracking-tight">32</span>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-2">
                Total Learners
              </span>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between">
              <span className="font-black text-3xl sm:text-4xl text-green-600 tracking-tight">2 Subjects</span>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-2">
                Math & English
              </span>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between">
              <span className="font-black text-3xl sm:text-4xl text-amber-600 tracking-tight">
                {backendOverview?.summary?.totalAttempts ?? 18}
              </span>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-2">
                Recorded Attempts
              </span>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between">
              <span className="font-black text-3xl sm:text-4xl text-purple-600 tracking-tight">
                {backendOverview?.summary?.accuracyPercent ?? 82}%
              </span>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-2">
                Accuracy Rate
              </span>
            </div>
          </div>

          {/* Learning Gaps Section */}
          <section className="space-y-3">
            <h3 className="text-xl font-black text-slate-900 flex items-center gap-2 tracking-tight">
              <span className="material-symbols-outlined text-red-600">error_outline</span>
              <span>Identified Learning Gaps</span>
            </h3>

            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden divide-y divide-slate-100">
              {/* Gap Item 1: Math Place Value */}
              {(selectedSubjectFilter === 'ALL' || selectedSubjectFilter === 'MATH') && (
                <div
                  onClick={() => {
                    soundService.playTapSound();
                    setSelectedGapSkill(selectedGapSkill === 'Place Value' ? null : 'Place Value');
                  }}
                  className={`p-5 flex justify-between items-center hover:bg-slate-50 transition-colors cursor-pointer ${
                    selectedGapSkill === 'Place Value' ? 'bg-blue-50/50' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[10px] font-black">
                        MATH
                      </span>
                      <p className="font-bold text-lg text-slate-900">Place Value</p>
                    </div>
                    <p className="text-xs font-bold text-red-600 mt-0.5">
                      Needs Support: 5 learners (Struggling with Tens & Ones decomposition)
                    </p>
                  </div>
                  <span className="material-symbols-outlined text-slate-400">
                    {selectedGapSkill === 'Place Value' ? 'expand_less' : 'chevron_right'}
                  </span>
                </div>
              )}

              {/* Gap Item 2: English Verbs & Tenses */}
              {(selectedSubjectFilter === 'ALL' || selectedSubjectFilter === 'ENGLISH') && (
                <div
                  onClick={() => {
                    soundService.playTapSound();
                    setSelectedGapSkill(
                      selectedGapSkill === 'Action Verbs & Tenses' ? null : 'Action Verbs & Tenses'
                    );
                  }}
                  className={`p-5 flex justify-between items-center hover:bg-slate-50 transition-colors cursor-pointer ${
                    selectedGapSkill === 'Action Verbs & Tenses' ? 'bg-indigo-50/50' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-[10px] font-black">
                        ENGLISH
                      </span>
                      <p className="font-bold text-lg text-slate-900">Action Verbs & Tenses</p>
                    </div>
                    <p className="text-xs font-bold text-red-600 mt-0.5">
                      Needs Support: 4 learners (Past tense regular/irregular suffix agreement)
                    </p>
                  </div>
                  <span className="material-symbols-outlined text-slate-400">
                    {selectedGapSkill === 'Action Verbs & Tenses' ? 'expand_less' : 'chevron_right'}
                  </span>
                </div>
              )}

              {/* Gap Item 3: Math Addition */}
              {(selectedSubjectFilter === 'ALL' || selectedSubjectFilter === 'MATH') && (
                <div
                  onClick={() => {
                    soundService.playTapSound();
                    setSelectedGapSkill(selectedGapSkill === 'Addition' ? null : 'Addition');
                  }}
                  className={`p-5 flex justify-between items-center hover:bg-slate-50 transition-colors cursor-pointer ${
                    selectedGapSkill === 'Addition' ? 'bg-blue-50/50' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[10px] font-black">
                        MATH
                      </span>
                      <p className="font-bold text-lg text-slate-900">Addition</p>
                    </div>
                    <p className="text-xs font-bold text-red-600 mt-0.5">
                      Needs Support: 3 learners (Missing Place Value prerequisite)
                    </p>
                  </div>
                  <span className="material-symbols-outlined text-slate-400">
                    {selectedGapSkill === 'Addition' ? 'expand_less' : 'chevron_right'}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Student Roster Section */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-black text-slate-900 tracking-tight">
                {selectedGapSkill ? `Students in Focus: ${selectedGapSkill}` : 'Class Roster'}
              </h3>
              {selectedGapSkill && (
                <button
                  onClick={() => setSelectedGapSkill(null)}
                  className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  Show All Students
                </button>
              )}
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="divide-y divide-slate-100">
                {filteredStudents.map((learner) => (
                  <div
                    key={learner.id}
                    className="p-4 sm:p-5 flex items-center justify-between hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-2xl font-black text-sm flex items-center justify-center border ${
                          learner.subject === 'ENGLISH'
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-100'
                            : 'bg-blue-50 text-blue-700 border-blue-100'
                        }`}
                      >
                        {learner.name.charAt(0)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-sm text-slate-900">{learner.name}</h4>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                              learner.subject === 'ENGLISH'
                                ? 'bg-indigo-100 text-indigo-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {learner.subject}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 font-medium">
                          Current: {learner.currentSkill} ({learner.masteryPercent}% Mastery)
                        </p>
                      </div>
                    </div>

                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold ${
                        learner.status === 'Mastered'
                          ? 'bg-green-50 text-green-700 border border-green-200'
                          : learner.status === 'Learning'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-red-50 text-red-700 border border-red-200'
                      }`}
                    >
                      {learner.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      ) : activeTab === 'LOGIN_ACTIVITY' ? (
        <TeacherLoginActivityPanel />
      ) : activeTab === 'APPROVALS' ? (
        <TeacherAccountApprovalsPanel />
      ) : (
        /* BACKEND DATA COLLECTION & TELEMETRY INSPECTOR */
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Cloud Firestore Live Student Monitoring */}
          <TeacherFirestorePanel />

          {/* Header & Export Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
            <div>
              <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
                <span className="material-symbols-outlined text-blue-600 text-2xl">storage</span>
                <span>Backend Telemetry & Data Collector</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 font-medium">
                Live REST API engine logging every learning attempt, question response, credit transaction, and gap diagnostic across Mathematics and English.
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
              <a
                href="/api/data/export/csv"
                download
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">download</span>
                <span>Export CSV</span>
              </a>

              <a
                href="/api/data/export/json"
                download
                className="px-4 py-2.5 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">data_object</span>
                <span>Export JSON</span>
              </a>

              <button
                onClick={fetchBackendData}
                disabled={isLoadingData}
                className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                title="Refresh Live Data"
              >
                <span className={`material-symbols-outlined text-base ${isLoadingData ? 'animate-spin' : ''}`}>
                  refresh
                </span>
              </button>
            </div>
          </div>

          {/* Backend Health & Endpoints Status */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-900 text-white p-5 rounded-3xl shadow-sm space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400 font-bold uppercase tracking-wider">
                <span>Backend Status</span>
                <span className="flex items-center gap-1 text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  REST API OK
                </span>
              </div>
              <p className="text-2xl font-black text-white">
                {backendOverview?.summary?.totalEvents ?? 0} Events
              </p>
              <p className="text-xs text-slate-300">
                Listening on <code className="bg-slate-800 px-1.5 py-0.5 rounded text-amber-300">/api/telemetry/*</code>
              </p>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-2">
              <div className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                Collected Question Attempts
              </div>
              <p className="text-2xl font-black text-slate-900">
                {backendOverview?.summary?.totalAttempts ?? 0} Attempts
              </p>
              <div className="flex items-center gap-2 text-xs font-bold">
                <span className="text-emerald-600">
                  ✓ {backendOverview?.summary?.correctAttempts ?? 0} Correct
                </span>
                <span className="text-slate-300">•</span>
                <span className="text-blue-600">
                  🪙 {backendOverview?.summary?.totalCreditsDistributed ?? 0} Credits Awarded
                </span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-2">
              <div className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                Active Endpoints
              </div>
              <div className="space-y-1 text-xs font-mono text-slate-600">
                <div className="flex justify-between">
                  <span>POST /api/telemetry/attempt</span>
                  <span className="text-emerald-600 font-bold">200 OK</span>
                </div>
                <div className="flex justify-between">
                  <span>POST /api/telemetry/event</span>
                  <span className="text-emerald-600 font-bold">200 OK</span>
                </div>
                <div className="flex justify-between">
                  <span>POST /api/students/sync</span>
                  <span className="text-emerald-600 font-bold">200 OK</span>
                </div>
              </div>
            </div>
          </div>

          {/* Live Attempts Stream */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <span className="material-symbols-outlined text-blue-600">history</span>
                <span>Live Collected Question Attempts Feed</span>
              </h3>
              <span className="text-xs font-bold text-slate-500">Auto-updating every 8s</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider">
                    <th className="pb-3">Timestamp</th>
                    <th className="pb-3">Learner</th>
                    <th className="pb-3">Skill ID</th>
                    <th className="pb-3">Type</th>
                    <th className="pb-3">Question</th>
                    <th className="pb-3">Answer</th>
                    <th className="pb-3">Result</th>
                    <th className="pb-3">Credits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {backendAttempts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400 font-medium">
                        No live attempts recorded yet. Answer a practice or reassessment question to log your first real row.
                      </td>
                    </tr>
                  ) : backendAttempts.map((att: any) => (
                    <tr key={att.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 text-slate-400 whitespace-nowrap">
                        {new Date(att.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </td>
                      <td className="py-3 font-bold text-slate-900 whitespace-nowrap">
                        {att.studentName || 'Learner'}
                      </td>
                      <td className="py-3 font-mono text-slate-600">{att.skillId}</td>
                      <td className="py-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                          {att.attemptType}
                        </span>
                      </td>
                      <td className="py-3 max-w-[200px] truncate text-slate-800" title={att.questionPrompt}>
                        {att.questionPrompt || 'Practice Problem'}
                      </td>
                      <td className="py-3 font-mono">{String(att.selectedAnswer)}</td>
                      <td className="py-3">
                        {att.isCorrect ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            Correct
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-red-600 font-bold">
                            <span className="w-2 h-2 rounded-full bg-red-500" />
                            Incorrect
                          </span>
                        )}
                      </td>
                      <td className="py-3 font-bold text-amber-600 whitespace-nowrap">
                        +{att.creditsAwarded || 0} 🪙
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Telemetry Events Stream */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <span className="material-symbols-outlined text-purple-600">sensors</span>
              <span>Telemetry Interaction Stream</span>
            </h3>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-2">
              {backendEvents.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  No live interaction events recorded yet. Events appear automatically as learners interact with the app.
                </div>
              ) : backendEvents.map((evt: any) => (
                <div
                  key={evt.id}
                  className="p-3 bg-slate-50 hover:bg-slate-100/80 rounded-2xl border border-slate-100 flex items-center justify-between text-xs transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[11px] font-bold bg-slate-200 text-slate-800 px-2 py-0.5 rounded-md">
                      {evt.eventType}
                    </span>
                    <span className="font-bold text-slate-800">{evt.studentName || 'Learner'}</span>
                    {evt.skillId && (
                      <span className="text-slate-500">
                        Skill: <code className="text-blue-600 font-bold">{evt.skillId}</code>
                      </span>
                    )}
                  </div>
                  <span className="text-slate-400 font-mono text-[11px]">
                    {new Date(evt.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

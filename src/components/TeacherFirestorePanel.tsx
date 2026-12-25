import React, { useState, useEffect, useCallback, useRef } from 'react';
import { User } from 'firebase/auth';
import {
  onFirebaseAuthChange,
  signInWithFirebaseGoogleWithFallback,
  consumeFirebaseGoogleRedirectResult,
  getGoogleAuthErrorMessage,
  signOutFirebase,
} from '../services/firebase';
import {
  firestoreService,
  FirestoreStudentRecord,
  FirestoreActivityRecord,
  FirestoreQuizAttemptRecord,
} from '../services/firestoreService';
import { soundService } from '../services/soundService';

interface TeacherFirestorePanelProps {
  isAdmin?: boolean;
}

export const TeacherFirestorePanel: React.FC<TeacherFirestorePanelProps> = ({ isAdmin = false }) => {
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const signInInFlightRef = useRef(false);

  const [students, setStudents] = useState<FirestoreStudentRecord[]>([]);
  const [activities, setActivities] = useState<FirestoreActivityRecord[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<FirestoreQuizAttemptRecord[]>([]);
  const [metrics, setMetrics] = useState({
    totalStudyMinutes: 0,
    totalLessonsCompleted: 0,
    totalQuizAttempts: 0,
    overallQuizAccuracy: 0,
    totalPuzzlesSolved: 0,
    bestClassStreak: 0,
  });

  const loadFirestoreData = useCallback(async (activeUser?: User | null) => {
    const userToUse = activeUser ?? fbUser;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const scopeUid = !isAdmin && userToUse?.uid ? userToUse.uid : undefined;
      const data = await firestoreService.fetchClassroomDashboard(scopeUid);
      setStudents(data.students);
      setActivities(data.activities);
      setQuizAttempts(data.quizAttempts);
      setMetrics({
        totalStudyMinutes: data.totalStudyMinutes,
        totalLessonsCompleted: data.totalLessonsCompleted,
        totalQuizAttempts: data.totalQuizAttempts,
        overallQuizAccuracy: data.overallQuizAccuracy,
        totalPuzzlesSolved: data.totalPuzzlesSolved,
        bestClassStreak: data.bestClassStreak,
      });
    } catch (err: any) {
      let friendly = 'Could not load Cloud Firestore data.';
      try {
        const parsed = JSON.parse(err?.message || '');
        if (String(parsed.error || '').toLowerCase().includes('permission')) {
          friendly =
            'Your Firebase Auth account does not have teacher read permission in Firestore yet. Sign in with the authorized teacher Google account.';
        }
      } catch {
        // Use fallback message
      }
      setErrorMsg(friendly);
    } finally {
      setIsLoading(false);
    }
  }, [fbUser, isAdmin]);

  useEffect(() => {
    return onFirebaseAuthChange((user) => {
      setFbUser(user);
      if (user) {
        void loadFirestoreData(user);
      } else {
        setStudents([]);
        setActivities([]);
        setQuizAttempts([]);
      }
    });
  }, [loadFirestoreData]);

  useEffect(() => {
    let active = true;
    void consumeFirebaseGoogleRedirectResult('teacher-firestore').then((outcome) => {
      if (!active || outcome.status === 'none') return;
      if (outcome.status === 'cancelled') {
        setInfoMsg('Google Sign-In was closed before finishing. You can try again anytime.');
      } else if (outcome.status === 'error') {
        const info = getGoogleAuthErrorMessage(outcome.error);
        if (info.isCancelled) {
          setInfoMsg(info.message);
        } else {
          setErrorMsg(info.message);
        }
      } else if (outcome.status === 'success') {
        soundService.playSuccessChime();
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSignIn = async () => {
    if (signInInFlightRef.current || isSigningIn) return;
    signInInFlightRef.current = true;
    setIsSigningIn(true);
    setErrorMsg(null);
    setInfoMsg(null);
    let keepLoadingForRedirect = false;
    try {
      const outcome = await signInWithFirebaseGoogleWithFallback({
        allowRedirectFallback: true,
        redirectContext: { source: 'teacher-firestore' },
      });
      if (outcome.status === 'redirecting') {
        keepLoadingForRedirect = true;
        setInfoMsg('Redirecting to Google Sign-In...');
        return;
      }
      if (outcome.status === 'cancelled') {
        setInfoMsg('Google Sign-In was closed before finishing. You can try again anytime.');
        return;
      }
      if (outcome.status === 'blocked') {
        setInfoMsg(
          outcome.isEmbedded
            ? 'Your browser blocked the Google Sign-In pop-up. Please allow pop-ups for this site and try again.'
            : 'Your browser blocked the Google Sign-In pop-up. Please try again.'
        );
        return;
      }
      soundService.playSuccessChime();
    } catch (err: any) {
      const info = getGoogleAuthErrorMessage(err);
      if (info.isCancelled) {
        setInfoMsg(info.message);
      } else {
        setErrorMsg(info.message);
      }
    } finally {
      if (!keepLoadingForRedirect) {
        signInInFlightRef.current = false;
        setIsSigningIn(false);
      }
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-indigo-200 shadow-sm p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-2xl">database</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-black text-slate-900">
                Cloud Firestore Student Monitoring
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                  fbUser
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {fbUser ? 'Firestore Live' : 'Sign In Required'}
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              {fbUser
                ? `Connected via Firebase Auth as ${fbUser.email || fbUser.displayName}`
                : 'Connect with your authorized Google teacher account to monitor live Firestore study records.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {fbUser ? (
            <>
              <button
                type="button"
                onClick={() => void loadFirestoreData()}
                disabled={isLoading}
                className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <span className={`material-symbols-outlined text-base ${isLoading ? 'animate-spin' : ''}`}>
                  refresh
                </span>
                <span>Refresh Firestore</span>
              </button>
              <button
                type="button"
                onClick={() => void signOutFirebase()}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Sign Out
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              disabled={isSigningIn}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-900 text-xs font-bold shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <svg viewBox="0 0 48 48" className="w-4 h-4 shrink-0">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              <span>{isSigningIn ? 'Connecting...' : 'Sign in with Google'}</span>
            </button>
          )}
        </div>
      </div>

      {infoMsg && (
        <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-[#005da7] text-xs font-semibold">
          {infoMsg}
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {fbUser && (
        <>
          {/* Live Firestore KPI Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-center">
              <p className="text-2xl font-black text-slate-900">{students.length}</p>
              <p className="text-[11px] font-bold text-slate-500 uppercase">Students</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-center">
              <p className="text-2xl font-black text-blue-700">{metrics.totalStudyMinutes}m</p>
              <p className="text-[11px] font-bold text-blue-700 uppercase">Study Time</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
              <p className="text-2xl font-black text-emerald-700">{metrics.totalLessonsCompleted}</p>
              <p className="text-[11px] font-bold text-emerald-700 uppercase">Lessons Done</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-center">
              <p className="text-2xl font-black text-indigo-700">{metrics.overallQuizAccuracy}%</p>
              <p className="text-[11px] font-bold text-indigo-700 uppercase">Quiz Accuracy</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-purple-50 border border-purple-200 text-center">
              <p className="text-2xl font-black text-purple-700">{metrics.totalPuzzlesSolved}</p>
              <p className="text-[11px] font-bold text-purple-700 uppercase">Puzzles Solved</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-center">
              <p className="text-2xl font-black text-amber-700">{metrics.bestClassStreak}d</p>
              <p className="text-[11px] font-bold text-amber-700 uppercase">Top Streak</p>
            </div>
          </div>

          {/* Student Progress Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-2xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black text-slate-600 uppercase tracking-wider">
                  <th className="py-2.5 px-3">Student</th>
                  <th className="py-2.5 px-3">Class</th>
                  <th className="py-2.5 px-3">Study Time</th>
                  <th className="py-2.5 px-3">Lessons</th>
                  <th className="py-2.5 px-3">Quiz Accuracy</th>
                  <th className="py-2.5 px-3">Daily Streak</th>
                  <th className="py-2.5 px-3">Credits</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400 font-medium">
                      No Firestore student records yet. Records appear automatically as authenticated students study.
                    </td>
                  </tr>
                ) : (
                  students.map((st) => {
                    const acc =
                      st.quizAttemptsCount > 0
                        ? Math.round((st.quizCorrectCount / st.quizAttemptsCount) * 100)
                        : 0;
                    return (
                      <tr key={st.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-bold text-slate-900">{st.name}</td>
                        <td className="py-2.5 px-3 text-slate-600">{st.grade}</td>
                        <td className="py-2.5 px-3 font-semibold text-blue-700">
                          {Math.round((st.studyTimeSeconds || 0) / 60)} min
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{st.completedLessonsCount || 0}</td>
                        <td className="py-2.5 px-3 font-semibold text-emerald-700">
                          {acc}% ({st.quizCorrectCount || 0}/{st.quizAttemptsCount || 0})
                        </td>
                        <td className="py-2.5 px-3 font-bold text-amber-700">
                          {st.currentStreak || 0}d (best {st.bestStreak || 0}d)
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-800">{st.creditPoints || 0}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Recent Study Activities & Quiz Attempts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider">
                Recent Study Activities ({activities.length})
              </h4>
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {activities.length === 0 ? (
                  <p className="text-xs text-slate-400 p-4 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-center">
                    No activities logged yet.
                  </p>
                ) : (
                  activities.slice(0, 15).map((act) => (
                    <div
                      key={act.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-slate-900">{act.studentName}</span>
                        <span className="text-slate-500 ml-1.5 truncate">{act.summary}</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-bold text-slate-600 shrink-0">
                        {act.eventType}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider">
                Recent Quiz Attempts ({quizAttempts.length})
              </h4>
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {quizAttempts.length === 0 ? (
                  <p className="text-xs text-slate-400 p-4 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-center">
                    No quiz attempts logged yet.
                  </p>
                ) : (
                  quizAttempts.slice(0, 15).map((att) => (
                    <div
                      key={att.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-slate-900">{att.studentName}</span>
                        <span className="text-slate-500 ml-1.5">
                          {att.attemptType} • {att.skillId}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                          att.isCorrect
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {att.isCorrect ? 'Correct' : 'Incorrect'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

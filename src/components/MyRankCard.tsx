import React, { useEffect, useState, useCallback } from 'react';
import { Student } from '../types';
import { rankingService, ClassRankInfo } from '../services/rankingService';
import { soundService } from '../services/soundService';

interface MyRankCardProps {
  student: Student;
  onNavigateTab: (tab: 'HOME' | 'LEARN' | 'PRACTICE' | 'PUZZLES' | 'JOURNEY' | 'PROFILE') => void;
}

function getRankTheme(rank: number) {
  if (rank === 1) {
    return {
      medal: '🏆',
      label: 'Class Champion',
      badgeBg: 'bg-amber-400 text-slate-950 border-amber-300',
      gradient: 'from-amber-500 via-orange-500 to-rose-500',
      surface: 'from-amber-50 via-yellow-50/70 to-orange-50',
      ring: 'ring-amber-300/60',
      bar: 'from-amber-400 via-orange-500 to-rose-500',
    };
  }
  if (rank === 2) {
    return {
      medal: '🥈',
      label: 'Rising Star',
      badgeBg: 'bg-slate-200 text-slate-900 border-slate-300',
      gradient: 'from-indigo-600 via-blue-600 to-sky-500',
      surface: 'from-indigo-50 via-blue-50/70 to-sky-50',
      ring: 'ring-blue-300/60',
      bar: 'from-indigo-500 via-blue-500 to-sky-400',
    };
  }
  if (rank === 3) {
    return {
      medal: '🥉',
      label: 'Top 3 Learner',
      badgeBg: 'bg-amber-200 text-amber-950 border-amber-300',
      gradient: 'from-purple-600 via-indigo-600 to-blue-600',
      surface: 'from-purple-50 via-indigo-50/70 to-blue-50',
      ring: 'ring-indigo-300/60',
      bar: 'from-purple-500 via-indigo-500 to-blue-500',
    };
  }
  return {
    medal: '⭐',
    label: 'Keep Climbing',
    badgeBg: 'bg-blue-100 text-blue-900 border-blue-200',
    gradient: 'from-blue-600 via-indigo-600 to-purple-600',
    surface: 'from-blue-50 via-indigo-50/60 to-purple-50/50',
    ring: 'ring-indigo-200/70',
    bar: 'from-blue-500 via-indigo-500 to-purple-500',
  };
}

export const MyRankCard: React.FC<MyRankCardProps> = ({ student, onNavigateTab }) => {
  const [rankInfo, setRankInfo] = useState<ClassRankInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRank = useCallback(async () => {
    setError(null);
    try {
      const data = await rankingService.getMyRank();
      setRankInfo(data);
    } catch (err: any) {
      setError(err?.message || 'Unable to load your rank right now.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Re-fetch rank whenever the student earns points, completes lessons, or changes grade
  useEffect(() => {
    void loadRank();
  }, [loadRank, student.creditPoints, student.completedActivitiesCount, student.grade]);

  const theme = getRankTheme(rankInfo?.rank ?? 4);
  const gradeLabel = (rankInfo?.grade || student.grade || 'Class 5').replace(/^Class\s+/i, '');

  return (
    <section
      aria-label="My Rank"
      className={`rounded-3xl border border-slate-200/90 bg-gradient-to-br ${theme.surface} shadow-sm p-5 sm:p-7 relative overflow-hidden`}
    >
      {/* Decorative soft ambient glows */}
      <div className="absolute -top-12 -right-12 w-56 h-56 rounded-full bg-white/60 blur-2xl pointer-events-none" />
      <div className="absolute -bottom-16 -left-10 w-52 h-52 rounded-full bg-amber-200/25 blur-2xl pointer-events-none" />
      <span
        aria-hidden="true"
        className="absolute top-5 right-6 text-2xl opacity-60 animate-bounce pointer-events-none select-none hidden sm:block"
      >
        ✨
      </span>

      <div className="relative z-10 space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${theme.gradient} text-white flex items-center justify-center text-2xl shadow-md shrink-0`}
            >
              {theme.medal}
            </div>
            <div>
              <h3 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight leading-tight">
                My Rank
              </h3>
              <p className="text-xs sm:text-sm font-semibold text-slate-600">
                Real ranking calculated from your class quiz marks and lessons
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundService.playTapSound();
              setIsLoading(true);
              void loadRank();
            }}
            className="px-3.5 py-2 rounded-xl bg-white/90 hover:bg-white border border-slate-200 text-slate-700 text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <span className={`material-symbols-outlined text-base ${isLoading ? 'animate-spin' : ''}`}>
              refresh
            </span>
            <span>Update Rank</span>
          </button>
        </div>

        {/* Loading / Error / Data States */}
        {isLoading && !rankInfo ? (
          <div className="bg-white/80 rounded-2xl border border-slate-200/80 p-8 text-center flex flex-col items-center gap-2">
            <span className="material-symbols-outlined text-3xl text-indigo-500 animate-spin">
              progress_activity
            </span>
            <p className="text-sm font-semibold text-slate-600">Calculating your class rank...</p>
          </div>
        ) : error && !rankInfo ? (
          <div className="bg-white/90 rounded-2xl border border-amber-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm font-semibold text-slate-700">{error}</p>
            <button
              type="button"
              onClick={() => {
                setIsLoading(true);
                void loadRank();
              }}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer self-start sm:self-auto"
            >
              Try Again
            </button>
          </div>
        ) : rankInfo ? (
          <>
            {/* Hero Rank Banner */}
            <div className="bg-white/95 rounded-3xl border border-white shadow-sm p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="flex items-center gap-4 sm:gap-5">
                <div
                  className={`w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-br ${theme.gradient} text-white flex flex-col items-center justify-center shadow-lg ring-4 ${theme.ring} shrink-0 transition-transform hover:scale-105`}
                >
                  <span className="text-[11px] font-black uppercase tracking-wider text-white/85 leading-none">
                    Rank
                  </span>
                  <span className="text-3xl sm:text-4xl font-black tracking-tight leading-none mt-1">
                    #{rankInfo.rank}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <p className="text-lg sm:text-2xl font-black text-slate-900 leading-snug">
                    {theme.medal} Your Current Rank:{' '}
                    <span className="text-indigo-700">#{rankInfo.rank}</span>
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-black border ${theme.badgeBg}`}>
                      {theme.label}
                    </span>
                    {rankInfo.isTied && (
                      <span className="px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold">
                        Tied with {rankInfo.tiedCount - 1}{' '}
                        {rankInfo.tiedCount - 1 === 1 ? 'classmate' : 'classmates'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* 3 Clear Real Stats */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3 w-full md:w-auto">
                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 px-3.5 py-3 text-center min-w-[82px]">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Class
                  </p>
                  <p className="text-xl font-black text-slate-900 mt-0.5">{gradeLabel}</p>
                </div>

                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 px-3.5 py-3 text-center min-w-[92px]">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Total Students
                  </p>
                  <p className="text-xl font-black text-indigo-700 mt-0.5">
                    {rankInfo.totalStudentsInClass}
                  </p>
                </div>

                <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-3 text-center min-w-[84px]">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                    Points
                  </p>
                  <p className="text-xl font-black text-amber-950 mt-0.5">
                    {rankInfo.points}
                  </p>
                </div>
              </div>
            </div>

            {/* Progress Toward Next Rank */}
            <div className="bg-white/90 rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{rankInfo.isTopRank ? '👑' : '🚀'}</span>
                  <p className="text-sm font-black text-slate-900">
                    {rankInfo.isTopRank
                      ? rankInfo.isTied
                        ? 'You are tied for #1 in your class! Keep going to take the solo lead!'
                        : rankInfo.totalStudentsInClass === 1
                        ? 'You are #1 in your class! Keep practicing to stay ahead!'
                        : 'Awesome work! You hold the #1 rank in your class!'
                      : `Only ${rankInfo.pointsToNextRank} more ${
                          rankInfo.pointsToNextRank === 1 ? 'point' : 'points'
                        } to reach Rank #${rankInfo.nextRank}!`}
                  </p>
                </div>
                <span className="text-xs font-black text-indigo-700 shrink-0">
                  {rankInfo.progressToNextRankPercent}%
                </span>
              </div>

              <div className="w-full h-3.5 bg-slate-200/80 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${theme.bar} transition-all duration-700 ease-out`}
                  style={{ width: `${Math.max(4, rankInfo.progressToNextRankPercent)}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-600">
                <span>
                  {rankInfo.completedLessonsCount} lessons done • {rankInfo.correctAttempts} correct quiz{' '}
                  {rankInfo.correctAttempts === 1 ? 'answer' : 'answers'}
                </span>
                {!rankInfo.isTopRank && rankInfo.nextRankPoints !== null && (
                  <span>
                    Target score: <strong className="text-slate-900">{rankInfo.nextRankPoints} pts</strong>
                  </span>
                )}
              </div>
            </div>

            {/* Helpful Actions (Strictly Learning Actions — Zero Cheer Sending Controls) */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
                <span>🔒</span>
                <span>Only your own rank is shown to protect classmate privacy.</span>
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundService.playTapSound();
                    onNavigateTab('PRACTICE');
                  }}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-black shadow-xs transition-all cursor-pointer"
                >
                  ✏️ Practice Quiz
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundService.playTapSound();
                    onNavigateTab('PUZZLES');
                  }}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white text-xs font-black shadow-xs transition-all cursor-pointer"
                >
                  🧩 Play Puzzles
                </button>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
};

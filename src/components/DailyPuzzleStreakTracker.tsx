import React, { useState } from 'react';
import {
  MathPuzzleStreakData,
  puzzleStreakService,
  STREAK_MILESTONES,
  StreakDayItem,
} from '../services/puzzleStreakService';
import { soundService } from '../services/soundService';

interface DailyPuzzleStreakTrackerProps {
  streakData: MathPuzzleStreakData;
  onExplorePuzzles?: () => void;
  celebrationData?: {
    show: boolean;
    streakCount: number;
    milestoneAchieved: number | null;
    bonusCredits: number;
  } | null;
  onDismissCelebration?: () => void;
}

export const DailyPuzzleStreakTracker: React.FC<DailyPuzzleStreakTrackerProps> = ({
  streakData,
  onExplorePuzzles,
  celebrationData,
  onDismissCelebration,
}) => {
  const [showInfoModal, setShowInfoModal] = useState<boolean>(false);
  const flameTier = puzzleStreakService.getFlameTierInfo(streakData.currentStreak);
  const weekDays: StreakDayItem[] = puzzleStreakService.getLast7DaysTimeline(streakData);

  const isTodaySolved = streakData.todaySolvedCount > 0;

  // Find next milestone
  const nextMilestone = STREAK_MILESTONES.find((m) => m.days > streakData.currentStreak) || {
    days: 30,
    rewardCredits: 300,
    label: 'Grand Legend',
    icon: '👑',
  };

  const currentMilestoneDays = STREAK_MILESTONES.filter((m) => m.days <= streakData.currentStreak).pop()?.days || 0;
  const milestoneProgress = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        ((streakData.currentStreak - currentMilestoneDays) / (nextMilestone.days - currentMilestoneDays)) * 100
      )
    )
  );

  return (
    <div className="w-full flex flex-col gap-3">
      {/* ========================================================================= */}
      {/* MAIN STREAK BENTO CARD */}
      {/* ========================================================================= */}
      <div
        className={`w-full rounded-3xl p-5 sm:p-6 text-white shadow-xl border bg-gradient-to-r ${flameTier.bgColor} ${flameTier.borderColor} relative overflow-hidden transition-all`}
      >
        {/* Ambient Glowing Blobs */}
        <div className="absolute -right-10 -bottom-10 w-48 h-48 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
        <div className="absolute left-1/4 -top-8 w-36 h-36 rounded-full bg-orange-500/10 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-6">
          {/* Left Column: Big Flame Badge, Counter & Title */}
          <div className="flex items-center gap-4 sm:gap-5">
            {/* Animated Flame Icon Container */}
            <div className="relative shrink-0">
              <div
                className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center text-3xl sm:text-4xl shadow-lg border relative transition-transform ${
                  isTodaySolved
                    ? 'bg-gradient-to-tr from-amber-500 to-orange-400 border-amber-300 ring-4 ring-amber-400/30 animate-pulse'
                    : streakData.currentStreak > 0
                    ? 'bg-gradient-to-tr from-orange-600 to-amber-500 border-amber-400/40 ring-2 ring-orange-500/20'
                    : 'bg-slate-800 border-slate-700 text-slate-500'
                }`}
              >
                <span>{flameTier.flameEmoji}</span>

                {/* Floating sparkle dot for active streak */}
                {streakData.currentStreak > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-amber-300 border-2 border-slate-900 flex items-center justify-center text-[9px] font-black text-slate-950">
                    ★
                  </span>
                )}
              </div>
            </div>

            {/* Streak Number & Subtitle */}
            <div className="flex flex-col">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider ${flameTier.badgeStyle}`}>
                  {flameTier.title}
                </span>

                {isTodaySolved ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 text-[11px] font-extrabold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    Today's Puzzle Solved!
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-400/40 text-[11px] font-extrabold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                    Solve 1 Today to Extend
                  </span>
                )}
              </div>

              <div className="flex items-baseline gap-2">
                <span className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight">
                  {streakData.currentStreak}
                </span>
                <span className="text-sm sm:text-base md:text-lg font-black text-amber-300 uppercase tracking-wide">
                  {streakData.currentStreak === 1 ? 'Day Streak' : 'Days Consecutive Streak'}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-300 font-medium mt-0.5">
                {isTodaySolved
                  ? `Streak protected! You solved ${streakData.todaySolvedCount} puzzle${streakData.todaySolvedCount > 1 ? 's' : ''} today.`
                  : flameTier.description}
              </p>
            </div>
          </div>

          {/* Right Column: 7-Day Rolling Calendar Timeline */}
          <div className="flex flex-col gap-2 bg-black/25 backdrop-blur-md p-3.5 sm:p-4 rounded-2xl border border-white/10 shrink-0">
            <div className="flex items-center justify-between text-xs font-bold text-slate-300 pb-1">
              <span className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-sm text-amber-400">calendar_month</span>
                <span>Last 7 Days Activity</span>
              </span>

              <button
                onClick={() => {
                  soundService.playTapSound();
                  setShowInfoModal(true);
                }}
                className="text-[11px] text-amber-300 hover:text-amber-200 hover:underline flex items-center gap-0.5 cursor-pointer"
                title="View Streak rules & rewards"
              >
                <span>How it works</span>
                <span className="material-symbols-outlined text-xs">info</span>
              </button>
            </div>

            {/* 7-Day Bubble Nodes */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {weekDays.map((item, index) => {
                return (
                  <div
                    key={item.dateStr || index}
                    className={`flex flex-col items-center justify-between p-1.5 sm:p-2 rounded-xl transition-all relative ${
                      item.isToday
                        ? item.isSolved
                          ? 'bg-gradient-to-b from-amber-500/40 to-orange-500/40 border-2 border-amber-300 ring-2 ring-amber-400/40 shadow-md scale-105'
                          : 'bg-white/10 border-2 border-dashed border-amber-400/80 ring-2 ring-amber-400/20 scale-105'
                        : item.isSolved
                        ? 'bg-white/15 border border-amber-400/40 shadow-xs'
                        : 'bg-white/5 border border-white/5 opacity-60'
                    }`}
                  >
                    {/* Day Name */}
                    <span className="text-[10px] sm:text-[11px] font-black uppercase text-slate-300">
                      {item.dayShort}
                    </span>

                    {/* Day Number */}
                    <span className="text-[11px] sm:text-xs font-extrabold text-white my-0.5">
                      {item.dayNum}
                    </span>

                    {/* Status Badge Icon */}
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs mt-0.5 transition-all ${
                        item.isSolved
                          ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                          : item.isToday
                          ? 'bg-amber-400/20 text-amber-300 font-bold border border-amber-400 animate-pulse'
                          : 'bg-white/10 text-slate-400'
                      }`}
                    >
                      {item.isSolved ? '🔥' : item.isToday ? '🎯' : '•'}
                    </div>

                    {item.isToday && (
                      <span className="text-[8px] font-black uppercase tracking-tight text-amber-300 mt-1">
                        Today
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Metrics Bar: Best Record, Total Solved & Next Milestone Bar */}
        <div className="mt-5 pt-4 border-t border-white/15 grid grid-cols-2 sm:grid-cols-4 gap-3 text-white">
          {/* Stat 1: Best Streak Record */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-amber-300 text-base">
              🏆
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Personal Best</span>
              <span className="text-xs sm:text-sm font-black text-white">{streakData.bestStreak} Days</span>
            </div>
          </div>

          {/* Stat 2: Total Solved */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-blue-300 text-base">
              🧩
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Total Solved</span>
              <span className="text-xs sm:text-sm font-black text-white">{streakData.totalPuzzlesSolved} Puzzles</span>
            </div>
          </div>

          {/* Stat 3: Today's Solved */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-emerald-300 text-base">
              ✨
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Solved Today</span>
              <span className="text-xs sm:text-sm font-black text-white">{streakData.todaySolvedCount} Solved</span>
            </div>
          </div>

          {/* Stat 4: Next Milestone Target */}
          <div className="flex flex-col justify-center">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-300 mb-1">
              <span>Next: {nextMilestone.days}-Day Goal</span>
              <span className="text-amber-300">+{nextMilestone.rewardCredits} pts</span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden relative">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-orange-400 rounded-full transition-all duration-500"
                style={{ width: `${milestoneProgress}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* CELEBRATION TOAST / MODAL FOR STREAK EXTENSION & MILESTONES */}
      {/* ========================================================================= */}
      {celebrationData && celebrationData.show && (
        <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-red-500 rounded-3xl p-4 sm:p-5 text-white shadow-2xl border-2 border-yellow-200 flex flex-col sm:flex-row items-center justify-between gap-4 animate-in slide-in-from-top-4 relative overflow-hidden">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white text-slate-950 flex items-center justify-center text-2xl shadow-lg shrink-0 animate-bounce">
              🔥
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-black/30 text-amber-200 text-[10px] font-black uppercase tracking-wider">
                  Streak Extended!
                </span>
                {celebrationData.milestoneAchieved && (
                  <span className="px-2.5 py-0.5 rounded-full bg-yellow-300 text-slate-950 text-[10px] font-black uppercase tracking-wider">
                    🎉 Milestone Unlocked!
                  </span>
                )}
              </div>
              <h4 className="text-base sm:text-lg font-black text-white mt-0.5">
                {celebrationData.streakCount} Consecutive Days on Fire!
              </h4>
              <p className="text-xs sm:text-sm text-yellow-100 font-medium">
                {celebrationData.milestoneAchieved
                  ? `Congratulations! You unlocked the ${celebrationData.milestoneAchieved}-Day Streak Milestone and earned +${celebrationData.bonusCredits} bonus credit points!`
                  : `Awesome mathematical perseverance! Solve again tomorrow to keep your flame blazing.`}
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              soundService.playTapSound();
              if (onDismissCelebration) onDismissCelebration();
            }}
            className="px-4 py-2 rounded-xl bg-white hover:bg-yellow-50 text-slate-950 font-black text-xs shadow-md transition-all active:scale-95 shrink-0 cursor-pointer"
          >
            Claim & Continue
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* HOW STREAKS WORK MODAL */}
      {/* ========================================================================= */}
      {showInfoModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-200 flex flex-col gap-4 animate-in zoom-in-95 text-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="text-2xl">🔥</span>
                <h3 className="text-lg font-black text-slate-900">
                  Daily Math Puzzle Streak
                </h3>
              </div>
              <button
                onClick={() => setShowInfoModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
              Consistently solving math puzzles trains mental flexibility, algebraic deduction, and spatial reasoning.
            </p>

            {/* Rules list */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-amber-50 border border-amber-200">
                <span className="text-base shrink-0">🎯</span>
                <div>
                  <h5 className="text-xs font-black text-amber-950">1 Puzzle A Day</h5>
                  <p className="text-xs text-amber-800 font-medium mt-0.5">
                    Solve at least one math brain teaser or logic challenge every calendar day to advance your streak.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-orange-50 border border-orange-200">
                <span className="text-base shrink-0">🔥</span>
                <div>
                  <h5 className="text-xs font-black text-orange-950">Consecutive Days</h5>
                  <p className="text-xs text-orange-800 font-medium mt-0.5">
                    Your streak number counts consecutive days. If a day passes without solving, the streak resets on your next solve.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-purple-50 border border-purple-200">
                <span className="text-base shrink-0">🎁</span>
                <div>
                  <h5 className="text-xs font-black text-purple-950">Milestone Credit Bonuses</h5>
                  <div className="grid grid-cols-2 gap-1.5 mt-1.5 text-xs font-bold text-purple-900">
                    <span className="bg-purple-100 px-2 py-1 rounded-lg">🔥 3 Days: +30 pts</span>
                    <span className="bg-purple-100 px-2 py-1 rounded-lg">⚡ 7 Days: +70 pts</span>
                    <span className="bg-purple-100 px-2 py-1 rounded-lg">🌟 14 Days: +150 pts</span>
                    <span className="bg-purple-100 px-2 py-1 rounded-lg">👑 30 Days: +300 pts</span>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={() => setShowInfoModal(false)}
              className="w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm cursor-pointer shadow-md transition-all active:scale-95 mt-1"
            >
              Ready to Solve!
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

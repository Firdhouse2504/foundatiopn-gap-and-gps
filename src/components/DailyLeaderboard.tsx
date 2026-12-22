import React, { useState, useEffect } from 'react';
import { Student } from '../types';
import { leaderboardService, LeaderboardEntry } from '../services/leaderboardService';
import { soundService } from '../services/soundService';

interface DailyLeaderboardProps {
  student: Student;
  onNavigateTab: (tab: 'HOME' | 'LEARN' | 'PRACTICE' | 'PUZZLES' | 'JOURNEY' | 'PROFILE') => void;
}

export const DailyLeaderboard: React.FC<DailyLeaderboardProps> = ({
  student,
  onNavigateTab,
}) => {
  const [filterMode, setFilterMode] = useState<'TODAY' | 'ALL_TIME'>('TODAY');
  const [cheeredPeerIds, setCheeredPeerIds] = useState<string[]>(() =>
    leaderboardService.getCheeredPeerIds()
  );
  const [cheerToast, setCheerToast] = useState<{ name: string; avatar: string } | null>(null);

  // Get ranked leaderboard data
  const { entries, userRank, userEntry, aheadOfUser } = leaderboardService.getLeaderboard(
    student,
    filterMode
  );

  // Split into Top 3 (Podium) and 4+
  const top1 = entries[0];
  const top2 = entries[1];
  const top3 = entries[2];
  const restEntries = entries.slice(3);

  // Handle high five / cheer
  const handleCheer = (peer: LeaderboardEntry) => {
    soundService.playSuccessChime();
    soundService.playInstrument('magic');
    leaderboardService.cheerPeer(peer.id);
    setCheeredPeerIds(leaderboardService.getCheeredPeerIds());

    setCheerToast({ name: peer.name.replace(' (You)', ''), avatar: peer.avatar });
    setTimeout(() => {
      setCheerToast(null);
    }, 2800);
  };

  const handleTabChange = (mode: 'TODAY' | 'ALL_TIME') => {
    soundService.playTapSound();
    setFilterMode(mode);
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 sm:p-7 relative overflow-hidden">
      {/* Decorative ambient background accents */}
      <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-amber-100/40 via-orange-50/20 to-transparent rounded-full blur-2xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-64 h-64 bg-gradient-to-tr from-blue-100/30 via-indigo-50/15 to-transparent rounded-full blur-2xl pointer-events-none" />

      {/* Floating Cheer Celebration Toast */}
      {cheerToast && (
        <div className="fixed top-20 right-6 z-50 animate-bounce bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-amber-400/40">
          <span className="text-2xl">{cheerToast.avatar}</span>
          <div>
            <p className="text-xs font-bold text-amber-300">High-Five Delivered! 🙌</p>
            <p className="text-xs text-slate-200">
              You cheered for <strong className="text-white">{cheerToast.name}</strong>!
            </p>
          </div>
        </div>
      )}

      {/* Header Section */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white font-black text-[11px] uppercase tracking-wider flex items-center gap-1 shadow-xs">
              <span>🏆</span>
              <span>Classroom Arena</span>
            </span>
            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs font-bold flex items-center gap-1">
              <span>⚡</span> Live Daily Standings
            </span>
          </div>
          <h3 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>Daily Puzzle Leaderboard</span>
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
            Rankings update in real-time as you and your classmates solve math brain teasers!
          </p>
        </div>

        {/* Filter Toggle Buttons */}
        <div className="flex items-center bg-slate-100 p-1.5 rounded-2xl border border-slate-200/80 self-start sm:self-auto shrink-0 shadow-inner">
          <button
            onClick={() => handleTabChange('TODAY')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
              filterMode === 'TODAY'
                ? 'bg-white text-slate-900 shadow-sm scale-[1.02]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>⚡</span>
            <span>Today's Sprint</span>
            {userEntry.todaySolved > 0 && (
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            )}
          </button>
          <button
            onClick={() => handleTabChange('ALL_TIME')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
              filterMode === 'ALL_TIME'
                ? 'bg-white text-slate-900 shadow-sm scale-[1.02]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>🌟</span>
            <span>All-Time Champs</span>
          </button>
        </div>
      </div>

      {/* User Status Callout / Motivation Banner */}
      <div className="relative z-10 my-5 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-indigo-50 via-blue-50 to-amber-50 border border-indigo-100/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center text-2xl font-black shadow-md shrink-0 ring-4 ring-white">
            {userRank === 1 ? '🥇' : userRank === 2 ? '🥈' : userRank === 3 ? '🥉' : `#${userRank}`}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-slate-900 text-base sm:text-lg">
                Your Rank: <strong className="text-indigo-600 font-black">#{userRank}</strong> in Class
              </span>
              <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[11px] font-black uppercase">
                {filterMode === 'TODAY' ? "Today's Rank" : 'All-Time'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              {userRank === 1 ? (
                <span className="text-emerald-700 font-semibold">
                  👑 Outstanding! You are currently leading the classroom leaderboard!
                </span>
              ) : aheadOfUser ? (
                <span>
                  Solve{' '}
                  <strong className="text-slate-900 font-bold">
                    {filterMode === 'TODAY'
                      ? Math.max(1, aheadOfUser.todaySolved - userEntry.todaySolved + 1)
                      : Math.max(1, aheadOfUser.totalSolved - userEntry.totalSolved + 1)}{' '}
                    more puzzle
                  </strong>{' '}
                  to overtake <strong className="text-slate-900">{aheadOfUser.name.replace(' (You)', '')}</strong> and climb to{' '}
                  <span className="text-indigo-600 font-bold">#{userRank - 1}</span>!
                </span>
              ) : (
                <span>Solve math puzzles today to earn credits and boost your daily rank!</span>
              )}
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            soundService.playTapSound();
            onNavigateTab('PUZZLES');
          }}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition-all flex items-center gap-1.5 shrink-0 active:scale-95 cursor-pointer self-stretch sm:self-auto justify-center"
        >
          <span>Solve a Puzzle</span>
          <span className="material-symbols-outlined text-base">arrow_forward</span>
        </button>
      </div>

      {/* Top 3 Podium Cards */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-4 my-6 items-end">
        {/* Rank 2 (Silver) */}
        {top2 && (
          <div
            className={`order-2 md:order-1 rounded-3xl p-5 border flex flex-col items-center text-center transition-all hover:scale-[1.02] shadow-sm relative overflow-hidden ${
              top2.isCurrentUser
                ? 'bg-gradient-to-b from-blue-50 to-indigo-50/50 border-blue-300 ring-2 ring-blue-400/40'
                : 'bg-gradient-to-b from-slate-50 to-white border-slate-200'
            }`}
          >
            <div className="w-full flex justify-between items-center mb-2">
              <span className="px-2.5 py-1 rounded-full bg-slate-200 text-slate-700 font-black text-xs flex items-center gap-1">
                <span>🥈</span> 2nd Place
              </span>
              {top2.isCurrentUser && (
                <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-black tracking-wider uppercase animate-pulse">
                  YOU
                </span>
              )}
            </div>

            <div className="relative my-2">
              <div
                className={`w-18 h-18 rounded-3xl bg-gradient-to-tr ${top2.avatarBg} text-white flex items-center justify-center text-3xl shadow-md border-3 border-slate-200`}
              >
                {top2.avatar}
              </div>
              <div className="absolute -bottom-2 -right-1 w-7 h-7 rounded-full bg-slate-700 text-white text-xs font-black flex items-center justify-center border-2 border-white shadow-xs">
                2
              </div>
            </div>

            <h4 className="text-base sm:text-lg font-black text-slate-900 mt-2 truncate w-full">
              {top2.name}
            </h4>
            <p className="text-xs text-slate-500 font-semibold mb-3">{top2.badgeTitle}</p>

            <div className="w-full bg-white/80 rounded-2xl p-2.5 border border-slate-100 flex items-center justify-around text-center mb-3">
              <div>
                <p className="text-base font-black text-slate-900 leading-none">
                  {filterMode === 'TODAY' ? top2.todaySolved : top2.totalSolved}
                </p>
                <p className="text-[10px] font-bold text-slate-500 uppercase mt-0.5">
                  {filterMode === 'TODAY' ? 'Today' : 'Total'}
                </p>
              </div>
              <div className="h-6 w-[1px] bg-slate-200" />
              <div>
                <p className="text-base font-black text-orange-600 leading-none flex items-center justify-center gap-0.5">
                  <span>🔥</span> {top2.streakDays}d
                </p>
                <p className="text-[10px] font-bold text-slate-500 uppercase mt-0.5">Streak</p>
              </div>
            </div>

            {!top2.isCurrentUser ? (
              <button
                onClick={() => handleCheer(top2)}
                className={`w-full py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  cheeredPeerIds.includes(top2.id)
                    ? 'bg-pink-100 text-pink-700 border border-pink-200'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                }`}
              >
                <span>{cheeredPeerIds.includes(top2.id) ? '❤️' : '🙌'}</span>
                <span>
                  {cheeredPeerIds.includes(top2.id) ? 'Cheered!' : 'High-Five'} ({top2.cheerCount})
                </span>
              </button>
            ) : (
              <div className="w-full py-2 text-center text-xs font-bold text-blue-700 bg-blue-100/80 rounded-xl">
                ⭐ Awesome Standing!
              </div>
            )}
          </div>
        )}

        {/* Rank 1 (Gold - Center & Elevated) */}
        {top1 && (
          <div
            className={`order-1 md:order-2 rounded-3xl p-6 border flex flex-col items-center text-center transition-all hover:scale-[1.02] shadow-md relative overflow-hidden md:-translate-y-2 ${
              top1.isCurrentUser
                ? 'bg-gradient-to-b from-amber-50 via-yellow-50 to-orange-50 border-amber-300 ring-4 ring-amber-400/40'
                : 'bg-gradient-to-b from-amber-50/70 via-yellow-50/40 to-white border-amber-200'
            }`}
          >
            {/* Top crown highlight */}
            <div className="text-3xl mb-1 animate-pulse">👑</div>

            <div className="w-full flex justify-between items-center mb-1">
              <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1 shadow-xs">
                <span>🥇</span> 1st Champion
              </span>
              {top1.isCurrentUser && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black tracking-wider uppercase animate-bounce">
                  YOU ARE #1!
                </span>
              )}
            </div>

            <div className="relative my-2">
              <div
                className={`w-22 h-22 rounded-3xl bg-gradient-to-tr ${top1.avatarBg} text-white flex items-center justify-center text-4xl shadow-lg border-4 border-amber-300`}
              >
                {top1.avatar}
              </div>
              <div className="absolute -bottom-2 -right-1 w-8 h-8 rounded-full bg-amber-400 text-slate-950 text-sm font-black flex items-center justify-center border-2 border-white shadow-md">
                1
              </div>
            </div>

            <h4 className="text-lg sm:text-xl font-black text-slate-900 mt-2 truncate w-full">
              {top1.name}
            </h4>
            <p className="text-xs text-amber-800 font-bold mb-3">{top1.badgeTitle}</p>

            <div className="w-full bg-white/90 rounded-2xl p-3 border border-amber-100 flex items-center justify-around text-center mb-3 shadow-xs">
              <div>
                <p className="text-lg font-black text-slate-900 leading-none">
                  {filterMode === 'TODAY' ? top1.todaySolved : top1.totalSolved}
                </p>
                <p className="text-[10px] font-bold text-slate-500 uppercase mt-0.5">
                  {filterMode === 'TODAY' ? 'Today' : 'Total'}
                </p>
              </div>
              <div className="h-7 w-[1px] bg-slate-200" />
              <div>
                <p className="text-lg font-black text-orange-600 leading-none flex items-center justify-center gap-0.5">
                  <span>🔥</span> {top1.streakDays}d
                </p>
                <p className="text-[10px] font-bold text-slate-500 uppercase mt-0.5">Streak</p>
              </div>
              <div className="h-7 w-[1px] bg-slate-200" />
              <div>
                <p className="text-lg font-black text-amber-600 leading-none flex items-center justify-center gap-0.5">
                  <span>🪙</span> {top1.creditPoints}
                </p>
                <p className="text-[10px] font-bold text-slate-500 uppercase mt-0.5">Credits</p>
              </div>
            </div>

            {!top1.isCurrentUser ? (
              <button
                onClick={() => handleCheer(top1)}
                className={`w-full py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs ${
                  cheeredPeerIds.includes(top1.id)
                    ? 'bg-pink-100 text-pink-700 border border-pink-200'
                    : 'bg-amber-400 hover:bg-amber-300 text-slate-950 border border-amber-500/30'
                }`}
              >
                <span>{cheeredPeerIds.includes(top1.id) ? '❤️' : '🙌'}</span>
                <span>
                  {cheeredPeerIds.includes(top1.id) ? 'Cheered!' : 'High-Five Leader'} ({top1.cheerCount})
                </span>
              </button>
            ) : (
              <div className="w-full py-2 text-center text-xs font-black text-amber-900 bg-amber-200/80 rounded-xl">
                🏆 Leading the Class!
              </div>
            )}
          </div>
        )}

        {/* Rank 3 (Bronze) */}
        {top3 && (
          <div
            className={`order-3 md:order-3 rounded-3xl p-5 border flex flex-col items-center text-center transition-all hover:scale-[1.02] shadow-sm relative overflow-hidden ${
              top3.isCurrentUser
                ? 'bg-gradient-to-b from-blue-50 to-indigo-50/50 border-blue-300 ring-2 ring-blue-400/40'
                : 'bg-gradient-to-b from-slate-50 to-white border-slate-200'
            }`}
          >
            <div className="w-full flex justify-between items-center mb-2">
              <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-black text-xs flex items-center gap-1">
                <span>🥉</span> 3rd Place
              </span>
              {top3.isCurrentUser && (
                <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-black tracking-wider uppercase animate-pulse">
                  YOU
                </span>
              )}
            </div>

            <div className="relative my-2">
              <div
                className={`w-18 h-18 rounded-3xl bg-gradient-to-tr ${top3.avatarBg} text-white flex items-center justify-center text-3xl shadow-md border-3 border-amber-200`}
              >
                {top3.avatar}
              </div>
              <div className="absolute -bottom-2 -right-1 w-7 h-7 rounded-full bg-amber-700 text-white text-xs font-black flex items-center justify-center border-2 border-white shadow-xs">
                3
              </div>
            </div>

            <h4 className="text-base sm:text-lg font-black text-slate-900 mt-2 truncate w-full">
              {top3.name}
            </h4>
            <p className="text-xs text-slate-500 font-semibold mb-3">{top3.badgeTitle}</p>

            <div className="w-full bg-white/80 rounded-2xl p-2.5 border border-slate-100 flex items-center justify-around text-center mb-3">
              <div>
                <p className="text-base font-black text-slate-900 leading-none">
                  {filterMode === 'TODAY' ? top3.todaySolved : top3.totalSolved}
                </p>
                <p className="text-[10px] font-bold text-slate-500 uppercase mt-0.5">
                  {filterMode === 'TODAY' ? 'Today' : 'Total'}
                </p>
              </div>
              <div className="h-6 w-[1px] bg-slate-200" />
              <div>
                <p className="text-base font-black text-orange-600 leading-none flex items-center justify-center gap-0.5">
                  <span>🔥</span> {top3.streakDays}d
                </p>
                <p className="text-[10px] font-bold text-slate-500 uppercase mt-0.5">Streak</p>
              </div>
            </div>

            {!top3.isCurrentUser ? (
              <button
                onClick={() => handleCheer(top3)}
                className={`w-full py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  cheeredPeerIds.includes(top3.id)
                    ? 'bg-pink-100 text-pink-700 border border-pink-200'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                }`}
              >
                <span>{cheeredPeerIds.includes(top3.id) ? '❤️' : '🙌'}</span>
                <span>
                  {cheeredPeerIds.includes(top3.id) ? 'Cheered!' : 'High-Five'} ({top3.cheerCount})
                </span>
              </button>
            ) : (
              <div className="w-full py-2 text-center text-xs font-bold text-blue-700 bg-blue-100/80 rounded-xl">
                ⭐ Awesome Standing!
              </div>
            )}
          </div>
        )}
      </div>

      {/* Ranks 4+ List Table */}
      <div className="relative z-10 mt-6 pt-5 border-t border-slate-100">
        <div className="flex items-center justify-between mb-3 px-1">
          <h4 className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-500">
            Class Ranks (4 - {entries.length})
          </h4>
          <span className="text-xs text-slate-400 font-semibold">
            Tap 🙌 to cheer on any classmate!
          </span>
        </div>

        <div className="flex flex-col gap-2.5">
          {restEntries.map((entry) => (
            <div
              key={entry.id}
              className={`p-3.5 sm:p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                entry.isCurrentUser
                  ? 'bg-blue-50/80 border-blue-300 ring-2 ring-blue-400/40 shadow-xs'
                  : 'bg-slate-50/70 hover:bg-slate-50 border-slate-200/80'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 text-center font-black text-slate-500 text-sm sm:text-base shrink-0">
                  #{entry.rank}
                </span>

                <div
                  className={`w-10 h-10 rounded-xl bg-gradient-to-tr ${entry.avatarBg} text-white flex items-center justify-center text-xl shadow-xs shrink-0`}
                >
                  {entry.avatar}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h5 className="font-bold text-slate-900 text-sm truncate">{entry.name}</h5>
                    {entry.isCurrentUser && (
                      <span className="px-1.5 py-0.5 rounded-md bg-blue-600 text-white text-[9px] font-black uppercase">
                        YOU
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 font-medium truncate">
                    {entry.recentAchievement || entry.badgeTitle}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 sm:gap-6 shrink-0">
                {/* Stats */}
                <div className="flex items-center gap-3 text-right">
                  <div>
                    <span className="text-sm font-black text-slate-900 block leading-tight">
                      {filterMode === 'TODAY' ? entry.todaySolved : entry.totalSolved}
                    </span>
                    <span className="text-[10px] text-slate-500 font-semibold block leading-tight">
                      {filterMode === 'TODAY' ? 'solved today' : 'total solved'}
                    </span>
                  </div>

                  <span className="px-2 py-1 rounded-lg bg-orange-100 text-orange-800 text-xs font-bold flex items-center gap-1">
                    <span>🔥</span>
                    <span>{entry.streakDays}d</span>
                  </span>
                </div>

                {/* Cheer Button */}
                {!entry.isCurrentUser ? (
                  <button
                    onClick={() => handleCheer(entry)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                      cheeredPeerIds.includes(entry.id)
                        ? 'bg-pink-100 text-pink-700 border border-pink-200'
                        : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs'
                    }`}
                  >
                    <span>{cheeredPeerIds.includes(entry.id) ? '❤️' : '🙌'}</span>
                    <span className="hidden sm:inline">
                      {cheeredPeerIds.includes(entry.id) ? 'Cheered' : 'Cheer'}
                    </span>
                    <span className="text-[11px] text-slate-400 font-normal">
                      ({entry.cheerCount})
                    </span>
                  </button>
                ) : (
                  <span className="px-3 py-1.5 rounded-xl bg-blue-100 text-blue-700 text-xs font-black">
                    Your Score
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Encouragement Footer */}
      <div className="relative z-10 mt-6 pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
          <span className="text-base">🤝</span>
          <span>
            Healthy competition makes learning exciting! Every solved puzzle boosts your daily rank.
          </span>
        </div>

        <button
          onClick={() => {
            soundService.playTapSound();
            onNavigateTab('PUZZLES');
          }}
          className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 hover:underline cursor-pointer"
        >
          <span>Jump into Math Puzzles</span>
          <span className="material-symbols-outlined text-sm">arrow_forward</span>
        </button>
      </div>
    </div>
  );
};

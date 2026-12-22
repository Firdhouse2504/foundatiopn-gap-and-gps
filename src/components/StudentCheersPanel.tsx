import React, { useState, useEffect, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { motion, AnimatePresence } from 'motion/react';
import { cheersService, StudentCheer } from '../services/cheersService';
import { soundService } from '../services/soundService';

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function triggerStarCelebration() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try {
    confetti({
      particleCount: 70,
      spread: 75,
      origin: { y: 0.6 },
      colors: ['#FBBF24', '#3B82F6', '#34D399', '#F472B6', '#A78BFA'],
    });
  } catch {
    // Non-fatal if canvas is unavailable
  }
}

export const StudentCheersPanel: React.FC = () => {
  const [cheers, setCheers] = useState<StudentCheer[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [openedCheer, setOpenedCheer] = useState<StudentCheer | null>(null);
  const [sortOrder, setSortOrder] = useState<'NEWEST' | 'OLDEST'>('NEWEST');

  const fetchCheers = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const res = await cheersService.getStudentCheers();
      setCheers(res.cheers);
      setUnreadCount(res.unreadCount);
      setLoadError(null);
    } catch {
      if (!silent) setLoadError('Could not check your cheers right now.');
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCheers(false);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchCheers(true);
      }
    }, 20000);
    return () => window.clearInterval(interval);
  }, [fetchCheers]);

  const handleOpenCheer = async (cheer: StudentCheer) => {
    setOpenedCheer(cheer);
    soundService.playSuccessChime();
    triggerStarCelebration();

    if (!cheer.read) {
      try {
        const updated = await cheersService.markCheerRead(cheer.id);
        setCheers((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        setUnreadCount((prev) => Math.max(0, prev - 1));
        setOpenedCheer(updated);
      } catch {
        // Keep cheer visible even if mark-read fails transiently
      }
    }
  };

  const newestUnread = cheers.find((c) => !c.read) || null;
  const displayedCheers = sortOrder === 'NEWEST' ? cheers : cheers.slice().reverse();

  return (
    <div className="space-y-4">
      {/* In-app New Cheer Notification Banner */}
      <AnimatePresence>
        {newestUnread && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.25 }}
            className="rounded-3xl p-4 sm:p-5 bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-300 border-2 border-amber-500/40 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <span className="w-12 h-12 rounded-2xl bg-white/90 flex items-center justify-center text-2xl shadow-xs shrink-0">
                🎉
              </span>
              <div>
                <p className="text-sm sm:text-base font-black text-slate-900">
                  You have {unreadCount} new cheer{unreadCount === 1 ? '' : 's'}!
                </p>
                <p className="text-xs font-bold text-amber-950/80">
                  From {newestUnread.teacherName} — tap to open your celebration!
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleOpenCheer(newestUnread)}
              className="px-5 py-2.5 rounded-2xl bg-slate-900 hover:bg-black text-white font-black text-xs sm:text-sm shadow-sm cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              Open New Cheer ⭐
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main My Cheers Card */}
      <section className="bg-gradient-to-br from-sky-50 via-white to-amber-50 rounded-3xl border border-amber-200/80 shadow-xs p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-400 text-white flex items-center justify-center text-2xl shadow-xs shrink-0">
              🌟
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-black text-slate-900">My Cheers</h3>
              <p className="text-xs text-slate-600 font-semibold">
                Special appreciation notes from your teacher
              </p>
            </div>
          </div>

          {cheers.length > 1 && (
            <div className="inline-flex items-center p-1 bg-white border border-slate-200 rounded-xl self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setSortOrder('NEWEST')}
                className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  sortOrder === 'NEWEST' ? 'bg-blue-600 text-white' : 'text-slate-600'
                }`}
              >
                Newest
              </button>
              <button
                type="button"
                onClick={() => setSortOrder('OLDEST')}
                className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  sortOrder === 'OLDEST' ? 'bg-blue-600 text-white' : 'text-slate-600'
                }`}
              >
                Oldest
              </button>
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="p-6 text-center text-xs font-semibold text-slate-500">
            Checking for teacher cheers...
          </div>
        ) : loadError ? (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
            {loadError}
          </div>
        ) : cheers.length === 0 ? (
          <div className="p-6 rounded-2xl bg-white/80 border border-dashed border-amber-300 text-center space-y-1">
            <p className="text-2xl">✨</p>
            <p className="text-sm font-black text-slate-800">Your cheer box is ready!</p>
            <p className="text-xs text-slate-500 font-medium">
              Keep learning and practicing — when your teacher sends a cheer, it will sparkle right here!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {displayedCheers.map((cheer) => (
              <button
                key={cheer.id}
                type="button"
                onClick={() => void handleOpenCheer(cheer)}
                className={`text-left p-4 rounded-2xl border transition-all hover:-translate-y-0.5 cursor-pointer flex items-start gap-3 shadow-xs ${
                  !cheer.read
                    ? 'bg-gradient-to-br from-amber-50 to-yellow-100/80 border-amber-400 ring-2 ring-amber-300/40'
                    : 'bg-white border-slate-200 hover:border-blue-300'
                }`}
              >
                <span className="text-3xl leading-none shrink-0 mt-0.5">{cheer.emoji}</span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-blue-700 truncate">
                      From {cheer.teacherName}
                    </p>
                    {!cheer.read && (
                      <span className="text-[10px] font-black text-amber-900 bg-amber-300 px-2 py-0.5 rounded-full shrink-0">
                        New
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-black text-slate-900 leading-snug break-words">
                    {cheer.message}
                  </p>
                  <p className="text-[11px] text-slate-500 font-medium tabular-nums">
                    {formatDateTime(cheer.createdAt)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Celebration Modal when opening a cheer */}
      <AnimatePresence>
        {openedCheer && (
          <div
            className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setOpenedCheer(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.88, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-md w-full rounded-[2rem] bg-gradient-to-br from-amber-100 via-white to-sky-100 border-2 border-amber-300 shadow-2xl p-7 text-center space-y-5 overflow-hidden"
            >
              <div className="flex justify-center gap-3 text-2xl select-none" aria-hidden="true">
                <span>⭐</span>
                <span>✨</span>
                <span>⭐</span>
              </div>

              <div className="w-20 h-20 rounded-3xl bg-white shadow-md flex items-center justify-center text-5xl mx-auto">
                {openedCheer.emoji}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-black uppercase tracking-wider text-amber-800">
                  A Cheer From {openedCheer.teacherName}
                </p>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight break-words">
                  {openedCheer.message}
                </h3>
                <p className="text-xs font-semibold text-slate-500 tabular-nums">
                  {formatDateTime(openedCheer.createdAt)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setOpenedCheer(null)}
                className="w-full py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-base shadow-md cursor-pointer transition-transform active:scale-95"
              >
                Yay, Thank You! 🎉
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

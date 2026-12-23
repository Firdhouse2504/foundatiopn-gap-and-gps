import React, { useState, useEffect } from 'react';
import { Student } from '../types';
import {
  MathPuzzle,
  MathPuzzleLevel,
  MATH_PUZZLES,
} from '../data/mathPuzzlesData';
import { soundService } from '../services/soundService';
import { storageService } from '../services/storageService';
import { CreditRewardToast } from '../components/CreditRewardToast';
import { puzzleStreakService } from '../services/puzzleStreakService';
import { DailyPuzzleStreakTracker } from '../components/DailyPuzzleStreakTracker';
import { MathPuzzleStreakData } from '../types';
import { apiService } from '../services/apiService';
import { firestoreService } from '../services/firestoreService';

interface MathPuzzlesViewProps {
  student: Student;
  onStudentUpdated: (updatedStudent: Student) => void;
  onNavigateTab?: (tab: 'HOME' | 'LEARN' | 'PRACTICE' | 'PUZZLES' | 'JOURNEY' | 'PROFILE') => void;
}

export const MathPuzzlesView: React.FC<MathPuzzlesViewProps> = ({
  student,
  onStudentUpdated,
}) => {
  const [selectedLevel, setSelectedLevel] = useState<MathPuzzleLevel | 'ALL'>('ALL');
  const [activePuzzleId, setActivePuzzleId] = useState<string>(MATH_PUZZLES[0].id);
  const [selectedAnswer, setSelectedAnswer] = useState<string | number | null>(null);
  const [feedbackState, setFeedbackState] = useState<'idle' | 'correct' | 'incorrect'>('idle');
  const [revealedClueCount, setRevealedClueCount] = useState<number>(0);
  const [showSolutionModal, setShowSolutionModal] = useState<boolean>(false);
  const [rewardToast, setRewardToast] = useState<{ show: boolean; points: number }>({ show: false, points: 0 });
  const [solvedPuzzleIds, setSolvedPuzzleIds] = useState<Set<string>>(new Set());
  const [scratchpadOpen, setScratchpadOpen] = useState<boolean>(false);
  const [scratchNotes, setScratchNotes] = useState<string>('');

  // Daily Streak state
  const [streakData, setStreakData] = useState<MathPuzzleStreakData>(() =>
    puzzleStreakService.getStreakData(student.id)
  );
  const [streakCelebration, setStreakCelebration] = useState<{
    show: boolean;
    streakCount: number;
    milestoneAchieved: number | null;
    bonusCredits: number;
  } | null>(null);

  // Sync streak data if student changes
  useEffect(() => {
    setStreakData(puzzleStreakService.getStreakData(student.id));
  }, [student.id]);

  // Filtered puzzle list
  const filteredPuzzles = selectedLevel === 'ALL'
    ? MATH_PUZZLES
    : MATH_PUZZLES.filter((p) => p.level === selectedLevel);

  const activePuzzle = MATH_PUZZLES.find((p) => p.id === activePuzzleId) || MATH_PUZZLES[0];

  // Reset answer/clue states on puzzle switch
  useEffect(() => {
    setSelectedAnswer(null);
    setFeedbackState('idle');
    setRevealedClueCount(0);
    setShowSolutionModal(false);
  }, [activePuzzleId]);

  const handleSelectLevel = (lvl: MathPuzzleLevel | 'ALL') => {
    soundService.playTapSound();
    setSelectedLevel(lvl);
    const firstInLevel = lvl === 'ALL'
      ? MATH_PUZZLES[0]
      : MATH_PUZZLES.find((p) => p.level === lvl);
    if (firstInLevel) {
      setActivePuzzleId(firstInLevel.id);
    }
  };

  const handleSelectPuzzle = (puzzleId: string) => {
    soundService.playTapSound();
    setActivePuzzleId(puzzleId);
  };

  const handleOptionClick = (val: string | number) => {
    soundService.playTapSound();
    setSelectedAnswer(val);
    setFeedbackState('idle');
  };

  const handleCheckAnswer = () => {
    if (selectedAnswer === null) return;

    const isCorrect =
      String(selectedAnswer).trim().toLowerCase() ===
      String(activePuzzle.correctAnswer).trim().toLowerCase();

    if (isCorrect) {
      soundService.playCreditRewardSound();
      setFeedbackState('correct');
      const nextSolved = new Set(solvedPuzzleIds);
      nextSolved.add(activePuzzle.id);
      setSolvedPuzzleIds(nextSolved);

      // Record daily streak progress
      const streakResult = puzzleStreakService.recordPuzzleSolved(activePuzzle.id, student.id);
      setStreakData(streakResult.streakData);

      // Total credits to award: Base puzzle points + any streak milestone bonus
      const totalRewardCredits = activePuzzle.rewardPoints + streakResult.milestoneRewardCredits;
      const updated = storageService.addCreditPoints(student, totalRewardCredits);
      onStudentUpdated(updated);
      setRewardToast({ show: true, points: totalRewardCredits });

      // Log real solved puzzle event & Cloud Firestore records
      void firestoreService.logQuizAttempt({
        student: updated,
        skillId: activePuzzle.id,
        attemptType: 'PUZZLE',
        questionPrompt: activePuzzle.title,
        selectedAnswer: selectedAnswer,
        correctAnswer: activePuzzle.correctAnswer,
        isCorrect: true,
        scoreChange: totalRewardCredits,
        creditsAwarded: totalRewardCredits,
        timeSpentMs: 0,
      });
      void firestoreService.syncStudentProfile(updated, {
        currentStreak: streakResult.streakData.currentStreak,
        bestStreak: streakResult.streakData.bestStreak,
        totalPuzzlesSolved: streakResult.streakData.totalPuzzlesSolved,
      });
      void firestoreService.logStudyActivity({
        student: updated,
        eventType: 'PUZZLE_SOLVED',
        skillId: activePuzzle.id,
        summary: `Solved ${activePuzzle.level} puzzle: ${activePuzzle.title}`,
        isCorrect: true,
        creditsAwarded: totalRewardCredits,
        currentStreak: streakResult.streakData.currentStreak,
      });
      void apiService.logEvent({
        studentId: student.id,
        studentName: student.name,
        eventType: 'MATH_PUZZLE_SOLVED',
        activityName: activePuzzle.title,
        skillId: activePuzzle.id,
        result: `Solved (+${totalRewardCredits} pts)`,
        completionStatus: 'COMPLETED',
        details: {
          title: activePuzzle.title,
          level: activePuzzle.level,
          creditsAwarded: totalRewardCredits,
          streak: streakResult.streakData.currentStreak,
        },
      });

      // If streak was extended or milestone reached, fire fanfare and celebration banner
      if (streakResult.streakIncremented) {
        soundService.playCelebrationFanfare();
        setStreakCelebration({
          show: true,
          streakCount: streakResult.newStreakCount,
          milestoneAchieved: streakResult.milestoneAchieved,
          bonusCredits: streakResult.milestoneRewardCredits,
        });

        const celebrationMessage = streakResult.milestoneAchieved
          ? `Incredible! You unlocked the ${streakResult.milestoneAchieved}-day streak milestone and earned ${streakResult.milestoneRewardCredits} bonus credits!`
          : `Awesome! You solved the puzzle and extended your daily streak to ${streakResult.newStreakCount} days!`;

        soundService.speak({
          text: celebrationMessage,
          lang: 'English',
          voiceProfile: activePuzzle.characterVoice || 'wizard',
        });
      } else {
        // Standard voice praise for same-day repeat solves
        soundService.speak({
          text: `Brilliant! You solved the ${activePuzzle.title}! You earned ${activePuzzle.rewardPoints} credit points!`,
          lang: 'English',
          voiceProfile: activePuzzle.characterVoice || 'wizard',
        });
      }
    } else {
      soundService.playTryAgainSound();
      setFeedbackState('incorrect');
      // Log incorrect puzzle attempt to Cloud Firestore & backend
      void firestoreService.logQuizAttempt({
        student,
        skillId: activePuzzle.id,
        attemptType: 'PUZZLE',
        questionPrompt: activePuzzle.title,
        selectedAnswer: selectedAnswer,
        correctAnswer: activePuzzle.correctAnswer,
        isCorrect: false,
        scoreChange: 0,
        creditsAwarded: 0,
        timeSpentMs: 0,
      });
      void firestoreService.logStudyActivity({
        student,
        eventType: 'PUZZLE_ATTEMPTED',
        skillId: activePuzzle.id,
        summary: `Attempted puzzle: ${activePuzzle.title}`,
        isCorrect: false,
        currentStreak: streakData.currentStreak,
      });
      void apiService.logEvent({
        studentId: student.id,
        studentName: student.name,
        eventType: 'MATH_PUZZLE_ATTEMPTED',
        activityName: activePuzzle.title,
        skillId: activePuzzle.id,
        result: 'Attempted',
        completionStatus: 'ATTEMPTED',
        details: {
          title: activePuzzle.title,
          level: activePuzzle.level,
          submittedAnswer: selectedAnswer,
          isCorrect: false,
          streak: streakData.currentStreak,
        },
      });
      // Automatically reveal first clue if none revealed yet
      if (revealedClueCount === 0) {
        setRevealedClueCount(1);
      }
      soundService.speak({
        text: `Good try! Take a look at the clue and try again.`,
        lang: 'English',
        voiceProfile: activePuzzle.characterVoice || 'robot',
      });
    }
  };

  const handleReadAloud = () => {
    soundService.playTapSound();
    soundService.speak({
      text: `${activePuzzle.title}. ${activePuzzle.prompt} ${activePuzzle.subPrompt}`,
      lang: 'English',
      voiceProfile: activePuzzle.characterVoice || 'wizard',
    });
  };

  const handleRevealNextClue = () => {
    soundService.playTapSound();
    if (revealedClueCount < activePuzzle.clues.length) {
      const nextCount = revealedClueCount + 1;
      setRevealedClueCount(nextCount);
      soundService.speak({
        text: `Clue: ${activePuzzle.clues[nextCount - 1]}`,
        lang: 'English',
        voiceProfile: 'detective',
      });
    }
  };

  const handleNextPuzzle = () => {
    soundService.playTapSound();
    const currentIndex = filteredPuzzles.findIndex((p) => p.id === activePuzzle.id);
    if (currentIndex < filteredPuzzles.length - 1) {
      setActivePuzzleId(filteredPuzzles[currentIndex + 1].id);
    } else {
      // Loop back to start
      setActivePuzzleId(filteredPuzzles[0].id);
    }
  };

  const handleRandomPuzzle = () => {
    soundService.playTapSound();
    const randomPuz = MATH_PUZZLES[Math.floor(Math.random() * MATH_PUZZLES.length)];
    setActivePuzzleId(randomPuz.id);
    setSelectedLevel('ALL');
  };

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 md:px-8 py-6 pb-28 flex flex-col gap-6">
      
      {/* Toast Notification for Points Reward */}
      {rewardToast.show && (
        <CreditRewardToast
          points={rewardToast.points}
          onClose={() => setRewardToast({ show: false, points: 0 })}
        />
      )}

      {/* View Header & Title Banner */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-800 rounded-3xl p-5 sm:p-7 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-5 relative overflow-hidden">
        {/* Ambient Decorative Background Elements */}
        <div className="absolute -right-8 -top-8 w-44 h-44 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="absolute left-1/3 -bottom-10 w-36 h-36 rounded-full bg-amber-400/20 blur-xl pointer-events-none" />
        
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider shadow-sm flex items-center gap-1">
              <span>🧩</span> Math Puzzle Arcade
            </span>
            <span className="px-2.5 py-0.5 rounded-lg bg-white/15 text-white text-xs font-semibold backdrop-blur-md">
              Basic to Advance Progression
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight">
            Math Logic & Brain Teaser Puzzles
          </h1>
          <p className="text-blue-100 text-xs sm:text-sm md:text-base font-medium max-w-2xl mt-1">
            Build deep mathematical intuition through interactive scales, magic grids, number pyramids, 
            ciphers, and Olympiad challenges!
          </p>
        </div>

        {/* Action Controls in Header: Scratchpad & Random */}
        <div className="relative z-10 flex items-center gap-2.5 self-start md:self-auto">
          <button
            onClick={() => setScratchpadOpen(!scratchpadOpen)}
            className={`px-3.5 py-2 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all shadow-md cursor-pointer ${
              scratchpadOpen
                ? 'bg-amber-400 text-slate-950 ring-2 ring-white'
                : 'bg-white/15 hover:bg-white/25 text-white backdrop-blur-md border border-white/20'
            }`}
            title="Open digital scratchpad for rough work"
          >
            <span className="material-symbols-outlined text-base">edit_note</span>
            <span>{scratchpadOpen ? 'Hide Scratchpad' : 'Scratchpad'}</span>
          </button>

          <button
            onClick={handleRandomPuzzle}
            className="px-3.5 py-2 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-black flex items-center gap-1.5 shadow-lg transition-all active:scale-95 cursor-pointer"
            title="Play a random surprise puzzle"
          >
            <span>🎲</span>
            <span>Surprise Puzzle</span>
          </button>
        </div>
      </div>

      {/* Scratchpad Collapsible Drawer */}
      {scratchpadOpen && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-3xl p-4 shadow-lg flex flex-col gap-2 animate-in slide-in-from-top-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-amber-900">
              <span className="material-symbols-outlined text-lg">edit_note</span>
              <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider">
                Digital Math Scratchpad (Rough Notes)
              </h3>
            </div>
            <button
              onClick={() => setScratchNotes('')}
              className="text-xs font-bold text-amber-800 hover:text-amber-950 px-2 py-0.5 rounded bg-amber-200/70 hover:bg-amber-200 cursor-pointer"
            >
              Clear Notes
            </button>
          </div>
          <textarea
            value={scratchNotes}
            onChange={(e) => setScratchNotes(e.target.value)}
            placeholder="Type your calculations, step-by-step numbers, and equations here..."
            className="w-full h-24 p-3 bg-white/90 rounded-2xl border border-amber-200 text-slate-800 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 resize-y"
          />
        </div>
      )}

      {/* ========================================================================= */}
      {/* DAILY PUZZLE STREAK TRACKER (Consecutive Days, Flame Aura, 7-Day Calendar) */}
      {/* ========================================================================= */}
      <DailyPuzzleStreakTracker
        streakData={streakData}
        celebrationData={streakCelebration}
        onDismissCelebration={() => setStreakCelebration(null)}
      />

      {/* ========================================================================= */}
      {/* TIER LEVEL SELECTOR BAR (Basic -> Intermediate -> Advance -> Master) */}
      {/* ========================================================================= */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        <button
          onClick={() => handleSelectLevel('ALL')}
          className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-black whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
            selectedLevel === 'ALL'
              ? 'bg-slate-900 text-white shadow-md scale-[1.02]'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <span>🌟</span>
          <span>All Levels ({MATH_PUZZLES.length})</span>
        </button>

        <button
          onClick={() => handleSelectLevel('BASIC')}
          className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-black whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
            selectedLevel === 'BASIC'
              ? 'bg-emerald-600 text-white shadow-md scale-[1.02] ring-2 ring-emerald-300'
              : 'bg-white text-emerald-800 hover:bg-emerald-50 border border-emerald-200'
          }`}
        >
          <span>🟢</span>
          <span>Level 1: Basic Foundations (4)</span>
        </button>

        <button
          onClick={() => handleSelectLevel('INTERMEDIATE')}
          className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-black whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
            selectedLevel === 'INTERMEDIATE'
              ? 'bg-blue-600 text-white shadow-md scale-[1.02] ring-2 ring-blue-300'
              : 'bg-white text-blue-800 hover:bg-blue-50 border border-blue-200'
          }`}
        >
          <span>🟡</span>
          <span>Level 2: Intermediate (4)</span>
        </button>

        <button
          onClick={() => handleSelectLevel('ADVANCE')}
          className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-black whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
            selectedLevel === 'ADVANCE'
              ? 'bg-purple-600 text-white shadow-md scale-[1.02] ring-2 ring-purple-300'
              : 'bg-white text-purple-800 hover:bg-purple-50 border border-purple-200'
          }`}
        >
          <span>🟣</span>
          <span>Level 3: Advance Math (4)</span>
        </button>

        <button
          onClick={() => handleSelectLevel('MASTER')}
          className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-black whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
            selectedLevel === 'MASTER'
              ? 'bg-rose-600 text-white shadow-md scale-[1.02] ring-2 ring-rose-300'
              : 'bg-white text-rose-800 hover:bg-rose-50 border border-rose-200'
          }`}
        >
          <span>🔴</span>
          <span>Level 4: Master Genius (4)</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* HORIZONTAL PUZZLE CAROUSEL SELECTOR */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {filteredPuzzles.map((puz, idx) => {
          const isActive = puz.id === activePuzzle.id;
          const isSolved = solvedPuzzleIds.has(puz.id);

          return (
            <div
              key={puz.id}
              onClick={() => handleSelectPuzzle(puz.id)}
              className={`p-3 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between relative overflow-hidden ${
                isActive
                  ? 'bg-white border-blue-600 shadow-lg ring-2 ring-blue-500/30 scale-[1.02]'
                  : 'bg-white/80 border-slate-200 hover:border-slate-300 hover:bg-white shadow-xs'
              }`}
            >
              {isSolved && (
                <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center text-xs shadow-xs">
                  ✓
                </div>
              )}

              <div>
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="text-xs font-black text-slate-400">#{idx + 1}</span>
                  <span
                    className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md ${
                      puz.level === 'BASIC'
                        ? 'bg-emerald-100 text-emerald-800'
                        : puz.level === 'INTERMEDIATE'
                        ? 'bg-blue-100 text-blue-800'
                        : puz.level === 'ADVANCE'
                        ? 'bg-purple-100 text-purple-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {puz.level}
                  </span>
                </div>
                <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 leading-snug line-clamp-2">
                  {puz.title}
                </h4>
              </div>

              <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-bold">
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-xs">{puz.categoryIcon}</span>
                  <span className="truncate max-w-[80px] sm:max-w-none">{puz.category}</span>
                </span>
                <span className="text-amber-600 font-black">+{puz.rewardPoints} pts</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* ========================================================================= */}
      {/* MAIN ACTIVE PUZZLE WORKBENCH STAGE */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-xl overflow-hidden flex flex-col">
        
        {/* Top Puzzle Action & Category Bar */}
        <div className="bg-slate-900 text-white px-4 sm:px-6 py-3.5 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className={`px-3 py-1 rounded-xl text-xs font-black uppercase tracking-wider ${
                activePuzzle.level === 'BASIC'
                  ? 'bg-emerald-500 text-white'
                  : activePuzzle.level === 'INTERMEDIATE'
                  ? 'bg-blue-500 text-white'
                  : activePuzzle.level === 'ADVANCE'
                  ? 'bg-purple-500 text-white'
                  : 'bg-rose-500 text-white'
              }`}
            >
              {activePuzzle.levelBadge}
            </span>
            <span className="text-xs font-bold text-slate-300 flex items-center gap-1">
              <span className="material-symbols-outlined text-sm">{activePuzzle.categoryIcon}</span>
              <span>{activePuzzle.category}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleReadAloud}
              className="px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all border border-slate-700 active:scale-95"
              title="Listen to problem narration"
            >
              <span className="material-symbols-outlined text-sm">volume_up</span>
              <span>Listen</span>
            </button>

            <span className="px-2.5 py-1 rounded-xl bg-amber-400/20 text-amber-300 font-black text-xs border border-amber-400/30 flex items-center gap-1">
              <span>🪙</span>
              <span>+{activePuzzle.rewardPoints} Credits</span>
            </span>
          </div>
        </div>

        {/* Puzzle Body & Interactive Canvas */}
        <div className="p-4 sm:p-7 flex flex-col gap-6">
          
          {/* Prompt & Instructions */}
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {activePuzzle.title}
            </h2>
            <p className="text-sm sm:text-base font-semibold text-slate-700 mt-1">
              {activePuzzle.prompt}
            </p>
            {activePuzzle.subPrompt && (
              <p className="text-xs sm:text-sm font-medium text-slate-500 mt-0.5">
                {activePuzzle.subPrompt}
              </p>
            )}
          </div>

          {/* ========================================================================= */}
          {/* INTERACTIVE CUSTOM PUZZLE CANVASES BY PUZZLE TYPE */}
          {/* ========================================================================= */}
          
          {/* 1. SEQUENCE BRIDGE CANVAS */}
          {activePuzzle.puzzleType === 'SEQUENCE_BRIDGE' && activePuzzle.puzzleData.sequence && (
            <div className="bg-gradient-to-b from-teal-950 to-slate-950 p-6 rounded-3xl border border-teal-500/30 shadow-inner flex flex-col items-center gap-4 text-white">
              <div className="flex items-center gap-2 text-teal-300 text-xs font-bold uppercase tracking-wider">
                <span className="material-symbols-outlined text-base">directions_walk</span>
                <span>Stepping Stone Path ({activePuzzle.puzzleData.stepRule})</span>
              </div>
              <div className="flex items-center justify-center gap-2 sm:gap-4 flex-wrap">
                {activePuzzle.puzzleData.sequence.map((val, idx) => (
                  <div
                    key={idx}
                    className={`w-12 h-12 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center text-base sm:text-xl font-black shadow-lg transition-transform ${
                      val === null
                        ? 'bg-amber-400 text-slate-950 border-2 border-white animate-pulse ring-4 ring-amber-400/40'
                        : 'bg-teal-700/80 text-white border border-teal-400/50 hover:scale-105'
                    }`}
                  >
                    {val !== null ? val : selectedAnswer !== null ? selectedAnswer : '?'}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. BALANCE SCALE CANVAS */}
          {activePuzzle.puzzleType === 'BALANCE_SCALE' && (
            <div className="bg-gradient-to-b from-slate-900 to-slate-950 p-6 rounded-3xl border border-slate-700 shadow-inner flex flex-col items-center gap-4 text-white">
              <div className="text-amber-300 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <span className="material-symbols-outlined text-base">balance</span>
                <span>Equal Lever Scale (Target: {activePuzzle.puzzleData.targetBalanceWeight} kg on each side)</span>
              </div>

              {/* Visual Scale Apparatus */}
              <div className="w-full max-w-lg flex items-center justify-between gap-4 relative py-4">
                {/* Left Pan */}
                <div className="flex-1 bg-blue-900/60 border-2 border-blue-400/60 rounded-2xl p-3 flex flex-col items-center gap-1 shadow-lg">
                  <span className="text-[10px] uppercase font-bold text-blue-300">Left Pan</span>
                  <div className="flex items-center gap-1.5 flex-wrap justify-center">
                    {activePuzzle.puzzleData.leftSideWeights?.map((w, i) => (
                      <div key={i} className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-black text-xs">
                        {w.weight} kg
                      </div>
                    ))}
                  </div>
                  <span className="text-xs font-black text-blue-200 mt-1">Total: 20 kg</span>
                </div>

                {/* Center Pivot */}
                <div className="flex flex-col items-center shrink-0">
                  <div className="w-2 h-14 bg-amber-400 rounded-full shadow-md" />
                  <div className="w-8 h-4 bg-amber-600 rounded-b-xl shadow-lg" />
                  <span className="text-[10px] font-mono text-slate-400 mt-1">⚖️ EQUAL</span>
                </div>

                {/* Right Pan */}
                <div className="flex-1 bg-amber-900/60 border-2 border-amber-400/60 rounded-2xl p-3 flex flex-col items-center gap-1 shadow-lg">
                  <span className="text-[10px] uppercase font-bold text-amber-300">Right Pan</span>
                  <div className="flex items-center gap-1.5 flex-wrap justify-center">
                    <div className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-black text-xs">
                      14 kg
                    </div>
                    <div className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-black text-xs border border-white animate-pulse">
                      + {selectedAnswer ? `${selectedAnswer} kg` : '? kg'}
                    </div>
                  </div>
                  <span className="text-xs font-black text-amber-200 mt-1">
                    Total: {selectedAnswer ? 14 + Number(selectedAnswer) : 14} kg
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 3. MAGIC SQUARE 3X3 CANVAS */}
          {activePuzzle.puzzleType === 'MAGIC_SQUARE' && activePuzzle.puzzleData.grid3x3 && (
            <div className="bg-gradient-to-b from-indigo-950 to-slate-950 p-6 rounded-3xl border border-indigo-500/30 shadow-inner flex flex-col items-center gap-3 text-white">
              <div className="text-indigo-300 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <span className="material-symbols-outlined text-base">grid_3x3</span>
                <span>Magic Sum Target = {activePuzzle.puzzleData.targetMagicSum} (Rows, Cols & Diagonals)</span>
              </div>
              <div className="grid grid-cols-3 gap-2.5 p-3 bg-black/40 rounded-2xl border border-white/10">
                {activePuzzle.puzzleData.grid3x3.map((row, rIdx) =>
                  row.map((val, cIdx) => (
                    <div
                      key={`${rIdx}-${cIdx}`}
                      className={`w-14 h-14 sm:w-16 sm:h-16 rounded-xl flex items-center justify-center text-lg sm:text-2xl font-black shadow-md ${
                        val === null
                          ? 'bg-amber-400 text-slate-950 border-2 border-white animate-pulse'
                          : 'bg-indigo-900/80 text-white border border-indigo-400/40'
                      }`}
                    >
                      {val !== null ? val : selectedAnswer !== null ? selectedAnswer : '?'}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 4. ALGEBRAIC FRUIT / SYMBOL CIPHER CANVAS */}
          {activePuzzle.puzzleType === 'ALGEBRA_CIPHER' && activePuzzle.puzzleData.equations && (
            <div className="bg-gradient-to-b from-purple-950 to-slate-950 p-6 rounded-3xl border border-purple-500/30 shadow-inner flex flex-col items-center gap-3 text-white">
              <div className="text-purple-300 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <span className="material-symbols-outlined text-base">functions</span>
                <span>Symbol Equations & Order of Operations (PEMDAS)</span>
              </div>
              <div className="w-full max-w-md flex flex-col gap-2">
                {activePuzzle.puzzleData.equations.map((eq, i) => (
                  <div
                    key={i}
                    className="p-3 bg-white/10 rounded-xl border border-white/15 flex items-center justify-between text-base sm:text-lg font-black tracking-wide"
                  >
                    <span className="flex items-center gap-1.5">{eq.line}</span>
                    <span className="text-xs font-bold text-amber-300 px-2 py-0.5 rounded bg-black/40">
                      {eq.explanation}
                    </span>
                  </div>
                ))}
                {/* Target final equation */}
                <div className="p-3.5 bg-amber-400 text-slate-950 rounded-2xl font-black text-center text-lg sm:text-xl shadow-lg border-2 border-white">
                  Target: {activePuzzle.puzzleData.targetQuestion}
                </div>
              </div>
            </div>
          )}

          {/* 5. NUMBER PYRAMID CANVAS */}
          {activePuzzle.puzzleType === 'NUMBER_PYRAMID' && activePuzzle.puzzleData.pyramid && (
            <div className="bg-gradient-to-b from-amber-950/60 via-slate-900 to-slate-950 p-6 rounded-3xl border border-amber-500/30 shadow-inner flex flex-col items-center gap-3 text-white">
              <div className="text-amber-300 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <span className="material-symbols-outlined text-base">change_history</span>
                <span>Step Addition Logic Pyramid (Each brick = Sum of 2 bricks below)</span>
              </div>
              <div className="flex flex-col-reverse items-center gap-2">
                {activePuzzle.puzzleData.pyramid.map((row, rIdx) => (
                  <div key={rIdx} className="flex items-center justify-center gap-2">
                    {row.map((val, cIdx) => (
                      <div
                        key={cIdx}
                        className={`w-12 h-10 sm:w-16 sm:h-12 rounded-xl flex items-center justify-center text-sm sm:text-lg font-black shadow-md ${
                          val === null
                            ? 'bg-amber-400 text-slate-950 border-2 border-white animate-pulse'
                            : rIdx === 0
                            ? 'bg-amber-800 text-white border border-amber-500/40'
                            : 'bg-amber-600 text-white border border-amber-400/50'
                        }`}
                      >
                        {val !== null ? val : selectedAnswer !== null ? selectedAnswer : '?'}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. MATH 4X4 SUDOKU CANVAS */}
          {activePuzzle.puzzleType === 'MATH_SUDOKU' && activePuzzle.puzzleData.sudokuGrid && (
            <div className="bg-gradient-to-b from-slate-900 to-slate-950 p-6 rounded-3xl border border-slate-700 shadow-inner flex flex-col items-center gap-3 text-white">
              <div className="text-cyan-300 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <span className="material-symbols-outlined text-base">grid_4x4</span>
                <span>4x4 Sudoku (Numbers 1, 2, 3, 4 without repetition)</span>
              </div>
              <div className="grid grid-cols-4 gap-2 p-3 bg-black/40 rounded-2xl border border-white/10">
                {activePuzzle.puzzleData.sudokuGrid.map((row, rIdx) =>
                  row.map((val, cIdx) => (
                    <div
                      key={`${rIdx}-${cIdx}`}
                      className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl flex items-center justify-center text-base sm:text-xl font-black shadow-md ${
                        val === null
                          ? 'bg-amber-400 text-slate-950 border-2 border-white animate-pulse'
                          : 'bg-slate-800 text-white border border-slate-600'
                      }`}
                    >
                      {val !== null ? val : selectedAnswer !== null ? selectedAnswer : '?'}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 7. GENERAL / ODD-EVEN / BAKERY / CRYPTARITHM CANVAS */}
          {['ODD_EVEN_MAZE', 'ARRAY_BAKERY', 'SUBTRACTION_BRIDGE', 'FAIR_SHARE_SLICER', 'TIME_CLOCK_WARP', 'CRYPTARITHM', 'TRIPLE_SCALE_BALANCE', 'PRIME_SAFE', 'TURBO_SPEED_CHALLENGE', 'TEN_FRAME_LOCK'].includes(
            activePuzzle.puzzleType
          ) && (
            <div className="bg-gradient-to-b from-slate-900 to-slate-950 p-6 rounded-3xl border border-slate-700 shadow-inner flex flex-col items-center gap-3 text-white text-center">
              <div className="text-amber-300 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <span className="material-symbols-outlined text-base">{activePuzzle.categoryIcon}</span>
                <span>Interactive {activePuzzle.category} Visual Stage</span>
              </div>

              {/* Custom Mini Visuals */}
              {activePuzzle.puzzleType === 'ARRAY_BAKERY' && (
                <div className="flex flex-col items-center gap-2 my-2">
                  <div className="grid grid-cols-6 gap-2 p-3 bg-white/10 rounded-2xl">
                    {Array.from({ length: 24 }).map((_, i) => (
                      <span key={i} className="text-xl">🧁</span>
                    ))}
                  </div>
                  <span className="text-xs font-bold text-slate-300">
                    4 Rows × ? Columns = 24 Cupcakes
                  </span>
                </div>
              )}

              {activePuzzle.puzzleType === 'CRYPTARITHM' && (
                <div className="p-4 bg-black/60 rounded-2xl border border-amber-400/40 text-center font-mono my-2">
                  <span className="text-2xl sm:text-3xl font-black text-amber-300">
                    {activePuzzle.puzzleData.cryptarithmEquation || 'AA + BB = 143'}
                  </span>
                  <p className="text-xs text-slate-300 mt-1">
                    (Each letter is a unique single digit 0-9)
                  </p>
                </div>
              )}

              {activePuzzle.puzzleType === 'TIME_CLOCK_WARP' && (
                <div className="flex items-center gap-4 my-2">
                  <div className="p-3 bg-slate-800 rounded-xl border border-slate-600 text-center">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Start Time</span>
                    <span className="text-lg font-black text-white font-mono">08:45 AM</span>
                  </div>
                  <span className="text-xl text-amber-400 font-black">+ 1h 35m ➔</span>
                  <div className="p-3 bg-amber-400 text-slate-950 rounded-xl border-2 border-white text-center font-mono">
                    <span className="text-[10px] text-slate-800 uppercase font-bold block">Arrival Time</span>
                    <span className="text-lg font-black">{selectedAnswer || '??:?? AM'}</span>
                  </div>
                </div>
              )}

              {activePuzzle.puzzleType === 'TEN_FRAME_LOCK' && (
                <div className="flex flex-col sm:flex-row items-center gap-3 my-2">
                  <div className="p-3 bg-blue-950 border border-blue-400/40 rounded-xl text-center">
                    <span className="text-xs font-bold text-blue-300 block">3 Full Tens Towers</span>
                    <span className="text-base font-black text-white">3 × 10 = 30</span>
                  </div>
                  <span className="text-lg text-white font-black">+</span>
                  <div className="p-3 bg-amber-950 border border-amber-400/40 rounded-xl text-center">
                    <span className="text-xs font-bold text-amber-300 block">7 Single Units</span>
                    <span className="text-base font-black text-white">7 × 1 = 7</span>
                  </div>
                  <span className="text-lg text-white font-black">=</span>
                  <div className="p-3 bg-emerald-500 text-slate-950 font-black rounded-xl text-center">
                    Target: 37
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* MULTIPLE CHOICE / VALUE SELECTION GRID */}
          {/* ========================================================================= */}
          <div className="flex flex-col gap-3">
            <h3 className="text-xs sm:text-sm font-black text-slate-700 uppercase tracking-wider">
              Select Your Answer:
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activePuzzle.options.map((opt) => {
                const isSelected = selectedAnswer === opt.value;

                return (
                  <button
                    key={opt.id}
                    onClick={() => handleOptionClick(opt.value)}
                    className={`p-4 rounded-2xl border-2 transition-all flex items-center justify-between text-left cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50 border-blue-600 shadow-md ring-2 ring-blue-500/20'
                        : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center text-base font-bold shadow-xs ${
                          isSelected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        <span className="material-symbols-outlined text-base">
                          {opt.icon || 'star'}
                        </span>
                      </div>
                      <div>
                        <span className="block text-sm sm:text-base font-black text-slate-900">
                          {opt.label}
                        </span>
                        {opt.hint && isSelected && (
                          <span className="block text-[11px] font-bold text-blue-600">
                            💡 {opt.hint}
                          </span>
                        )}
                      </div>
                    </div>

                    <div
                      className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                        isSelected ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300'
                      }`}
                    >
                      {isSelected && <span className="text-xs font-bold">✓</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ========================================================================= */}
          {/* FEEDBACK STATE / SUCCESS / ERROR BANNER */}
          {/* ========================================================================= */}
          {feedbackState === 'correct' && (
            <div className="bg-emerald-50 border-2 border-emerald-400 p-4 rounded-2xl flex items-center justify-between flex-wrap gap-3 animate-in fade-in">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center text-xl shadow-md">
                  🌟
                </div>
                <div>
                  <h4 className="text-sm sm:text-base font-black text-emerald-950">
                    Puzzle Solved Perfectly! (+{activePuzzle.rewardPoints} Points)
                  </h4>
                  <p className="text-xs sm:text-sm font-medium text-emerald-800">
                    {activePuzzle.solutionExplanation.conceptTakeaway}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setShowSolutionModal(true)}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition-all shadow-xs"
              >
                View Step-by-Step Logic
              </button>
            </div>
          )}

          {feedbackState === 'incorrect' && (
            <div className="bg-rose-50 border-2 border-rose-300 p-4 rounded-2xl flex items-center justify-between flex-wrap gap-3 animate-in fade-in">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center text-xl shadow-md">
                  💡
                </div>
                <div>
                  <h4 className="text-sm font-black text-rose-950">
                    Not quite yet! Check the revealed clue below.
                  </h4>
                  <p className="text-xs font-medium text-rose-800">
                    Review the numbers carefully and test again!
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* STEP-BY-STEP CLUES DRAWER */}
          {/* ========================================================================= */}
          <div className="bg-amber-50/60 border border-amber-200/80 rounded-2xl p-4 flex flex-col gap-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-amber-900">
                <span className="material-symbols-outlined text-lg text-amber-600">lightbulb</span>
                <h4 className="text-xs sm:text-sm font-black uppercase tracking-wider">
                  Need a Clue? ({revealedClueCount}/{activePuzzle.clues.length} revealed)
                </h4>
              </div>

              {revealedClueCount < activePuzzle.clues.length ? (
                <button
                  onClick={handleRevealNextClue}
                  className="px-3 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95 flex items-center gap-1"
                >
                  <span>💡</span>
                  <span>Reveal Clue #{revealedClueCount + 1}</span>
                </button>
              ) : (
                <span className="text-[11px] font-bold text-amber-700">All clues revealed!</span>
              )}
            </div>

            {revealedClueCount > 0 && (
              <div className="flex flex-col gap-1.5 mt-1">
                {activePuzzle.clues.slice(0, revealedClueCount).map((clue, i) => (
                  <div
                    key={i}
                    className="p-2.5 bg-white/90 rounded-xl border border-amber-200 text-xs sm:text-sm font-medium text-slate-800 flex items-start gap-2 animate-in fade-in"
                  >
                    <span className="font-bold text-amber-600 shrink-0">Clue {i + 1}:</span>
                    <span>{clue}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ========================================================================= */}
          {/* BOTTOM CONTROLS (Check Answer, Next Puzzle) */}
          {/* ========================================================================= */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-200 flex-wrap gap-3">
            <button
              onClick={() => setShowSolutionModal(true)}
              className="text-xs sm:text-sm font-bold text-slate-500 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">help</span>
              <span>Show Solution Breakdown</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={handleCheckAnswer}
                disabled={selectedAnswer === null}
                className={`px-5 py-2.5 rounded-2xl font-black text-xs sm:text-sm flex items-center gap-2 transition-all shadow-md cursor-pointer ${
                  selectedAnswer === null
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-blue-600 hover:bg-blue-500 text-white active:scale-95'
                }`}
              >
                <span className="material-symbols-outlined text-base">check_circle</span>
                <span>Check My Answer</span>
              </button>

              <button
                onClick={handleNextPuzzle}
                className="px-4 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs sm:text-sm flex items-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer"
              >
                <span>Next Puzzle</span>
                <span className="material-symbols-outlined text-base">arrow_forward</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SOLUTION BREAKDOWN MODAL */}
      {/* ========================================================================= */}
      {showSolutionModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl p-6 shadow-2xl border-2 border-slate-200 flex flex-col gap-4 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm">
                  📐
                </span>
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  Mathematical Solution Logic
                </h3>
              </div>
              <button
                onClick={() => setShowSolutionModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 block">
                Rule / Theorem Applied:
              </span>
              <p className="text-sm font-black text-slate-800 mt-0.5">
                {activePuzzle.solutionExplanation.rule}
              </p>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex flex-col gap-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Step-by-Step Proof:
              </span>
              <ul className="flex flex-col gap-1.5">
                {activePuzzle.solutionExplanation.stepByStep.map((step, idx) => (
                  <li key={idx} className="text-xs sm:text-sm font-medium text-slate-700 flex items-start gap-2">
                    <span className="text-blue-600 font-bold">•</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-amber-50 p-3.5 rounded-2xl border border-amber-200">
              <span className="text-xs font-bold text-amber-900 uppercase tracking-wider block">
                💡 Key Concept Takeaway:
              </span>
              <p className="text-xs sm:text-sm font-semibold text-amber-950 mt-0.5">
                {activePuzzle.solutionExplanation.conceptTakeaway}
              </p>
            </div>

            <button
              onClick={() => setShowSolutionModal(false)}
              className="w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm cursor-pointer shadow-md transition-all"
            >
              Got It! Back to Puzzle
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

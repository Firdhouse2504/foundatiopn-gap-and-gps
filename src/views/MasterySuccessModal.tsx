import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { soundService } from '../services/soundService';

interface MasterySuccessModalProps {
  skillName: string;
  nextSkillName: string;
  onContinueLearning: () => void;
  onViewJourney: () => void;
}

export const MasterySuccessModal: React.FC<MasterySuccessModalProps> = ({
  skillName,
  nextSkillName,
  onContinueLearning,
  onViewJourney,
}) => {
  useEffect(() => {
    soundService.playCelebrationFanfare();

    // Trigger celebratory confetti burst
    try {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#2563eb', '#3b82f6', '#f59e0b', '#10b981', '#6366f1'],
      });
    } catch {
      // Ignore
    }
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-300">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-10 border border-slate-200 shadow-2xl text-center relative my-8 animate-in zoom-in-95 duration-200">
        {/* Celebration Trophy Icon */}
        <div className="w-20 h-20 rounded-3xl bg-green-50 text-green-600 border border-green-200 flex items-center justify-center mx-auto mb-6 shadow-sm animate-bounce">
          <span className="material-symbols-outlined fill text-4xl">emoji_events</span>
        </div>

        {/* Title */}
        <h2 className="font-bold text-base uppercase tracking-wider text-green-600 mb-1">
          You Did It!
        </h2>
        <h3 className="font-black text-2xl sm:text-3xl text-slate-900 mb-3 tracking-tight">
          {skillName} Mastered!
        </h3>

        {/* Credit Points Reward Banner */}
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-100 to-yellow-100 border border-amber-300 rounded-2xl text-amber-950 text-sm font-black mb-5 shadow-xs">
          <span className="text-xl leading-none animate-bounce">🪙</span>
          <span>+100 Mastery Credit Points Bonus Added!</span>
        </div>

        {/* Status Progression Bar */}
        <div className="bg-slate-50 rounded-2xl p-4 sm:p-5 border border-slate-200 mb-6">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-2">
            <span className="text-red-600">Needs Support</span>
            <span className="text-blue-600">Learning</span>
            <span className="text-green-600">Mastered ✓</span>
          </div>
          <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
            <div className="h-full bg-green-500 w-full rounded-full transition-all duration-1000" />
          </div>
        </div>

        {/* Next Unlocked Skill Card */}
        <div className="p-4 sm:p-5 bg-blue-50/60 rounded-2xl border border-blue-200 mb-8 text-left flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold text-xl shrink-0 shadow-sm">
            <span className="material-symbols-outlined fill">lock_open</span>
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 block">
              Next Skill Unlocked
            </span>
            <h4 className="font-black text-lg text-slate-900">
              {nextSkillName}
            </h4>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3">
          <button
            onClick={() => {
              soundService.playSuccessChime();
              onContinueLearning();
            }}
            className="w-full py-4 bg-blue-600 text-white font-bold text-base rounded-2xl shadow-sm hover:bg-blue-700 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Continue Learning ({nextSkillName})</span>
            <span className="material-symbols-outlined text-xl">arrow_forward</span>
          </button>

          <button
            onClick={() => {
              soundService.playTapSound();
              onViewJourney();
            }}
            className="w-full py-3.5 bg-white text-slate-700 font-bold text-sm rounded-2xl border border-slate-200 hover:bg-slate-50 active:scale-98 transition-all cursor-pointer"
          >
            View My Learning Journey
          </button>
        </div>
      </div>
    </div>
  );
};


import React, { useState } from 'react';
import { soundService } from '../../services/soundService';

export const MiniBlocksDemo: React.FC<{ onStartLearning: () => void }> = ({ onStartLearning }) => {
  const TARGET = 34;
  const [tens, setTens] = useState(1);
  const [ones, setOnes] = useState(2);

  const total = tens * 10 + ones;
  const solved = total === TARGET;

  const adjustTens = (delta: number) => {
    const next = Math.max(0, Math.min(5, tens + delta));
    if (next === tens) return;
    setTens(next);
    if (next * 10 + ones === TARGET) {
      soundService.playSuccessChime();
    } else {
      soundService.playTapSound();
    }
  };

  const adjustOnes = (delta: number) => {
    const next = Math.max(0, Math.min(9, ones + delta));
    if (next === ones) return;
    setOnes(next);
    if (tens * 10 + next === TARGET) {
      soundService.playSuccessChime();
    } else {
      soundService.playTapSound();
    }
  };

  const reset = () => {
    soundService.playTapSound();
    setTens(1);
    setOnes(2);
  };

  return (
    <div className="bg-white/92 backdrop-blur-sm rounded-[2rem] border border-slate-200/80 p-6 sm:p-7 journey-card-surface flex flex-col gap-5 h-full">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#0B5CAD]">Try a 10-second preview</p>
          <h3 className="font-display text-2xl font-bold text-[#0F2744] mt-0.5">
            Build the number <span className="tabular-nums text-[#F06449]">{TARGET}</span>
          </h3>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[11px] font-medium text-slate-500">Current total</p>
          <p
            className={`font-display text-3xl font-extrabold tabular-nums transition-colors ${
              solved ? 'text-[#139F73]' : 'text-[#0F2744]'
            }`}
          >
            {total}
          </p>
        </div>
      </div>

      {/* Visual Towers of 10 & Single Blocks */}
      <div className="min-h-[152px] rounded-2xl bg-[#F4F8FF] border border-[#D8E7FA] p-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-end gap-2 min-h-[112px]">
          {tens === 0 ? (
            <span className="text-xs text-slate-400 self-center">Add a Ten tower</span>
          ) : (
            Array.from({ length: tens }).map((_, idx) => (
              <div
                key={`t-${idx}`}
                aria-label="Ten tower"
                className="w-7 h-24 rounded-lg bg-gradient-to-b from-[#4C9BFF] to-[#0B5CAD] shadow-[0_6px_12px_rgba(11,92,173,0.22),inset_0_-3px_0_rgba(0,0,0,0.18)] flex flex-col justify-between p-1"
              >
                {Array.from({ length: 5 }).map((__, seg) => (
                  <span key={seg} className="w-full h-[2px] rounded bg-white/30" />
                ))}
              </div>
            ))
          )}
        </div>

        <div className="grid grid-cols-3 gap-1.5 items-end max-w-[100px]">
          {ones === 0 ? (
            <span className="text-xs text-slate-400 col-span-3">0 ones</span>
          ) : (
            Array.from({ length: ones }).map((_, idx) => (
              <div
                key={`o-${idx}`}
                aria-label="One block"
                className="w-6 h-6 rounded-md bg-gradient-to-br from-[#FFD666] to-[#F59E0B] shadow-[0_4px_8px_rgba(245,158,11,0.26),inset_0_-2px_0_rgba(0,0,0,0.16)]"
              />
            ))
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#EDF5FF] px-3 py-2">
          <span className="text-xs font-bold text-[#0B5CAD] tabular-nums">{tens} Tens</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => adjustTens(-1)}
              aria-label="Remove one ten tower"
              className="w-8 h-8 rounded-lg bg-white text-[#0B5CAD] font-bold hover:bg-blue-100 transition-colors cursor-pointer"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => adjustTens(1)}
              aria-label="Add one ten tower"
              className="w-8 h-8 rounded-lg bg-[#0B5CAD] text-white font-bold hover:bg-[#094A8D] transition-colors cursor-pointer"
            >
              +10
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#FFF6E0] px-3 py-2">
          <span className="text-xs font-bold text-[#B45309] tabular-nums">{ones} Ones</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => adjustOnes(-1)}
              aria-label="Remove one block"
              className="w-8 h-8 rounded-lg bg-white text-[#B45309] font-bold hover:bg-amber-100 transition-colors cursor-pointer"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => adjustOnes(1)}
              aria-label="Add one block"
              className="w-8 h-8 rounded-lg bg-[#F59E0B] text-white font-bold hover:bg-[#D97706] transition-colors cursor-pointer"
            >
              +1
            </button>
          </div>
        </div>
      </div>

      {/* Feedback row */}
      <div className="mt-auto flex items-center justify-between gap-3 pt-1">
        {solved ? (
          <div className="flex items-center justify-between w-full gap-3">
            <span className="text-sm font-bold text-[#139F73]">
              Spot on! 3 Tens + 4 Ones = 34
            </span>
            <button
              type="button"
              onClick={onStartLearning}
              className="px-4 py-2 rounded-xl bg-[#139F73] hover:bg-[#0F8560] text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Try more
            </button>
          </div>
        ) : (
          <>
            <p className="text-xs text-slate-600 font-medium">
              {total < TARGET
                ? `Add ${TARGET - total} more to reach ${TARGET}.`
                : `Take away ${total - TARGET} to reach ${TARGET}.`}
            </p>
            <button
              type="button"
              onClick={reset}
              className="text-xs font-bold text-slate-500 hover:text-[#0B5CAD] cursor-pointer whitespace-nowrap shrink-0"
            >
              Reset
            </button>
          </>
        )}
      </div>
    </div>
  );
};

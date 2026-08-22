import React from 'react';
import { soundService } from '../services/soundService';

interface TensOnesVisualProps {
  tens: number;
  ones: number;
  showLabels?: boolean;
  interactive?: boolean;
  onTensChange?: (newTens: number) => void;
  onOnesChange?: (newOnes: number) => void;
}

export const TensOnesVisual: React.FC<TensOnesVisualProps> = ({
  tens,
  ones,
  showLabels = true,
  interactive = false,
  onTensChange,
  onOnesChange,
}) => {
  return (
    <div className="w-full bg-white rounded-3xl ambient-shadow p-5 md:p-8 flex flex-col items-center justify-center border border-[#e5eeff]">
      {/* Blocks Container */}
      <div className="flex items-end justify-center gap-6 md:gap-10 min-h-[220px] py-2 w-full">
        {/* Tens Group */}
        <div className="flex flex-col items-center">
          <div className="flex items-end gap-2 md:gap-3">
            {tens === 0 ? (
              <div className="h-40 w-12 border-2 border-dashed border-[#c1c7d3] rounded-xl flex items-center justify-center text-xs text-[#717783] text-center p-1">
                0 Tens
              </div>
            ) : (
              Array.from({ length: Math.min(tens, 9) }).map((_, colIdx) => (
                <div
                  key={`ten-${colIdx}`}
                  className="w-7 md:w-9 flex flex-col gap-[2px] bg-[#d1e4ff] p-1 rounded-md shadow-sm animate-in fade-in zoom-in-95 duration-200"
                  title={`Tower of 10 (#${colIdx + 1})`}
                >
                  {Array.from({ length: 10 }).map((_, unitIdx) => (
                    <div
                      key={`unit-${unitIdx}`}
                      className="block-unit bg-[#005da7] rounded-[2px]"
                    />
                  ))}
                </div>
              ))
            )}
          </div>
          {showLabels && (
            <div className="mt-3 text-center">
              <span className="inline-block px-3 py-1 bg-[#d1e4ff] text-[#004883] text-xs font-bold rounded-full">
                {tens} Ten{tens !== 1 ? 's' : ''} ({tens * 10})
              </span>
            </div>
          )}
        </div>

        {/* Separator / Plus sign */}
        <div className="flex items-center justify-center pb-8 text-[#005da7] font-bold text-2xl">
          +
        </div>

        {/* Ones Group */}
        <div className="flex flex-col items-center">
          <div className="flex items-end gap-2 md:gap-3">
            {ones === 0 ? (
              <div className="h-14 w-12 border-2 border-dashed border-[#c1c7d3] rounded-xl flex items-center justify-center text-xs text-[#717783] text-center p-1">
                0 Ones
              </div>
            ) : (
              Array.from({ length: Math.min(ones, 9) }).map((_, idx) => (
                <div
                  key={`one-${idx}`}
                  className="w-7 md:w-9 flex flex-col gap-[2px] bg-[#ffe173] p-1 rounded-md shadow-sm animate-in fade-in zoom-in-95 duration-200"
                  title={`1 One (#${idx + 1})`}
                >
                  <div className="block-unit bg-[#fdd73b] rounded-[2px]" />
                </div>
              ))
            )}
          </div>
          {showLabels && (
            <div className="mt-3 text-center">
              <span className="inline-block px-3 py-1 bg-[#ffe173] text-[#705d00] text-xs font-bold rounded-full">
                {ones} One{ones !== 1 ? 's' : ''} ({ones})
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Interactive Controls (For Exploration & Sandbox) */}
      {interactive && (
        <div className="mt-6 w-full pt-4 border-t border-[#f0f4fc] flex flex-wrap items-center justify-center gap-3">
          <div className="flex items-center gap-2 bg-[#eef4ff] p-1.5 rounded-full">
            <button
              onClick={() => {
                soundService.playTapSound();
                if (onTensChange && tens > 0) onTensChange(tens - 1);
              }}
              disabled={tens <= 0}
              className="w-9 h-9 rounded-full bg-white text-[#005da7] font-bold flex items-center justify-center ambient-shadow hover:bg-[#d1e4ff] disabled:opacity-40"
              aria-label="Remove a ten"
            >
              -10
            </button>
            <span className="font-bold text-sm text-[#005da7] px-2">{tens} Tens</span>
            <button
              onClick={() => {
                soundService.playTapSound();
                if (onTensChange && tens < 9) onTensChange(tens + 1);
              }}
              disabled={tens >= 9}
              className="w-9 h-9 rounded-full bg-[#005da7] text-white font-bold flex items-center justify-center shadow hover:bg-[#004883] disabled:opacity-40"
              aria-label="Add a ten"
            >
              +10
            </button>
          </div>

          <div className="flex items-center gap-2 bg-[#fff9db] p-1.5 rounded-full">
            <button
              onClick={() => {
                soundService.playTapSound();
                if (onOnesChange && ones > 0) onOnesChange(ones - 1);
              }}
              disabled={ones <= 0}
              className="w-9 h-9 rounded-full bg-white text-[#705d00] font-bold flex items-center justify-center ambient-shadow hover:bg-[#ffe173] disabled:opacity-40"
              aria-label="Remove a one"
            >
              -1
            </button>
            <span className="font-bold text-sm text-[#705d00] px-2">{ones} Ones</span>
            <button
              onClick={() => {
                soundService.playTapSound();
                if (onOnesChange && ones < 9) onOnesChange(ones + 1);
              }}
              disabled={ones >= 9}
              className="w-9 h-9 rounded-full bg-[#fdd73b] text-[#705d00] font-bold flex items-center justify-center shadow hover:bg-[#e8c426] disabled:opacity-40"
              aria-label="Add a one"
            >
              +1
            </button>
          </div>

          <div className="w-full text-center mt-2">
            <p className="text-sm font-bold text-[#061d32]">
              Total = <span className="text-xl text-[#005da7]">{tens * 10 + ones}</span>
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

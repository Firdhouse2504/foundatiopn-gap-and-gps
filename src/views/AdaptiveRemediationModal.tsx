import React from 'react';
import { Question } from '../types';
import { TensOnesVisual } from '../components/TensOnesVisual';
import { soundService } from '../services/soundService';

interface AdaptiveRemediationModalProps {
  question: Question;
  language: 'English' | 'Hindi';
  onCloseAndRetry: () => void;
}

export const AdaptiveRemediationModal: React.FC<AdaptiveRemediationModalProps> = ({
  question,
  language,
  onCloseAndRetry,
}) => {
  const explanation = question.remediationExplanation;
  const isEnglish = question.subjectType === 'ENGLISH';

  const handleListenRemediation = () => {
    const textToSpeak = `${explanation.title}. ${explanation.breakdown}. Step by step: ${explanation.stepByStep.join('. ')}. Simpler example: ${explanation.simplerExample}`;
    soundService.speak(textToSpeak, language);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 border border-slate-200 shadow-2xl relative my-8">
        {/* Header Badge */}
        <div className="flex items-center justify-between mb-4">
          <div
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider ${
              isEnglish
                ? 'bg-indigo-50 border border-indigo-200 text-indigo-700'
                : 'bg-blue-50 border border-blue-200 text-blue-700'
            }`}
          >
            <span className="material-symbols-outlined fill text-base">psychology_alt</span>
            <span>Adaptive GPS Helper ({isEnglish ? 'English' : 'Math'})</span>
          </div>

          <button
            onClick={handleListenRemediation}
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shadow-xs transition-all cursor-pointer ${
              isEnglish ? 'bg-indigo-100 text-indigo-900 hover:bg-indigo-200' : 'bg-amber-400 text-amber-950 hover:bg-amber-300'
            }`}
            aria-label="Listen to explanation"
          >
            <span className="material-symbols-outlined fill text-xl">volume_up</span>
          </button>
        </div>

        {/* Title */}
        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mb-2 leading-tight tracking-tight">
          Let's Try It Another Way! 💡
        </h2>
        <p className="text-sm text-slate-600 mb-5 font-medium leading-relaxed">
          {explanation.breakdown}
        </p>

        {/* Visual Graphic Representation */}
        {isEnglish ? (
          <div className="p-4 bg-indigo-50/80 rounded-2xl border border-indigo-100 mb-5 flex flex-col items-center justify-center text-center gap-2">
            <span className="text-xs font-bold text-indigo-800 uppercase tracking-wider">
              Time Machine Rule:
            </span>
            <div className="flex items-center gap-2 font-black text-lg text-slate-900 flex-wrap justify-center">
              <span className="px-3 py-1 bg-white rounded-xl shadow-xs border border-indigo-200 text-indigo-700">
                Action Word (walk)
              </span>
              <span className="text-indigo-400 font-bold">+</span>
              <span className="px-2.5 py-1 bg-amber-400 text-amber-950 rounded-xl shadow-xs">
                -ed
              </span>
              <span className="text-indigo-400 font-bold">=</span>
              <span className="px-3 py-1 bg-emerald-500 text-white rounded-xl shadow-xs">
                Past Action (walked)
              </span>
            </div>
            <p className="text-xs text-indigo-900 font-medium italic mt-1">
              Example: "{explanation.simplerExample}"
            </p>
          </div>
        ) : (
          question.tensCount !== undefined && question.onesCount !== undefined && (
            <div className="mb-6">
              <TensOnesVisual
                tens={question.tensCount}
                ones={question.onesCount}
                showLabels={true}
              />
            </div>
          )
        )}

        {/* Step-by-Step Breakdown */}
        <div className="bg-slate-50 rounded-2xl p-4 sm:p-5 border border-slate-200 mb-6 space-y-2.5">
          <h4
            className={`font-bold text-xs uppercase tracking-wider ${
              isEnglish ? 'text-indigo-600' : 'text-blue-600'
            }`}
          >
            Step-by-Step Guide:
          </h4>
          {explanation.stepByStep.map((step, idx) => (
            <div key={idx} className="flex items-start gap-2.5 text-sm text-slate-800 font-medium">
              <span
                className={`w-5 h-5 rounded-md text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                  isEnglish ? 'bg-indigo-600' : 'bg-blue-600'
                }`}
              >
                {idx + 1}
              </span>
              <span>{step}</span>
            </div>
          ))}
        </div>

        {/* Action Button */}
        <button
          onClick={() => {
            soundService.playSuccessChime();
            onCloseAndRetry();
          }}
          className={`w-full py-4 text-white font-bold text-base rounded-2xl shadow-sm active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer ${
            isEnglish ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          <span>I Understand! Try Practice Again</span>
          <span className="material-symbols-outlined text-xl">refresh</span>
        </button>
      </div>
    </div>
  );
};

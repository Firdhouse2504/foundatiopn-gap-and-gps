import React, { useState } from 'react';
import { MATH_DIAGNOSTIC_QUESTIONS, ENGLISH_DIAGNOSTIC_QUESTIONS } from '../data/skillsData';
import { TensOnesVisual } from '../components/TensOnesVisual';
import { SubjectType } from '../types';
import { soundService } from '../services/soundService';

interface SkillCheckViewProps {
  onComplete: (answers: Record<string, boolean>) => void;
  onExit: () => void;
  language: 'English' | 'Hindi';
  subjectType?: SubjectType;
}

export const SkillCheckView: React.FC<SkillCheckViewProps> = ({
  onComplete,
  onExit,
  language,
  subjectType = 'MATH',
}) => {
  const [showIntro, setShowIntro] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const questions =
    subjectType === 'ENGLISH' ? ENGLISH_DIAGNOSTIC_QUESTIONS : MATH_DIAGNOSTIC_QUESTIONS;
  const totalQuestions = questions.length;
  const currentQuestion = questions[currentIndex] || questions[0];

  const handleHearInstructions = () => {
    setIsSpeaking(true);
    soundService.speak(
      showIntro
        ? "Let's find your starting point! We will play some quick games to see what you already know."
        : `${currentQuestion.prompt}. ${currentQuestion.subPrompt || ''}`,
      language,
      () => setIsSpeaking(false)
    );
  };

  const handleSelectOption = (option: { id: string; value: string | number }) => {
    soundService.playTapSound();
    setSelectedOptionId(option.id);

    const isCorrect = String(option.value) === String(currentQuestion.correctAnswer);
    if (isCorrect) {
      soundService.playSuccessChime();
    } else {
      soundService.playTryAgainSound();
    }

    const nextAnswers = { ...answers, [currentQuestion.id]: isCorrect };
    setAnswers(nextAnswers);

    setTimeout(() => {
      setSelectedOptionId(null);
      if (currentIndex + 1 < totalQuestions) {
        setCurrentIndex(currentIndex + 1);
      } else {
        onComplete(nextAnswers);
      }
    }, 600);
  };

  // STEP 0: Mascot Welcome Intro Screen (Stitch Image 3)
  if (showIntro) {
    return (
      <div className="min-h-[85vh] flex flex-col items-center justify-center text-center px-4 py-8 max-w-xl mx-auto relative">
        {/* Audio Button */}
        <button
          onClick={handleHearInstructions}
          className={`mb-8 flex items-center justify-center gap-2 bg-[#d1e4ff] text-[#005da7] rounded-full px-6 py-3 shadow-sm hover:bg-[#a4c9ff] transition-all ${
            isSpeaking ? 'ring-4 ring-[#2976c7]/40 animate-pulse' : ''
          }`}
          aria-label="Hear instructions"
        >
          <span className="material-symbols-outlined fill text-2xl">volume_up</span>
          <span className="font-heading font-bold text-sm">Hear Instructions</span>
        </button>

        {/* Mascot 3D Illustration */}
        <div className="relative w-56 h-56 sm:w-72 sm:h-72 mb-6 animate-[bounce_4s_ease-in-out_infinite]">
          <img
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuC_r8CpXamwb7i2T4SUIhg8Qz-LZVbX5P5yDHS2ooJ-eJW45VKhGx8avo3UuKdM47QaMit1H7TPhZAyZxMbd0fLrMEG2Scbu9REGv1IKtHK9uyWgBG46qQFB9eG8P76IwoKCP4fPWvVmYjEXGH5hiYBTTdFa2nl74ZmxpwllH_e6gchVL9axjh5mkGw1J6IfGDEAJtrz6yUf07BFB4n-b3rXFkDndVTDYODJWz_mxsZT2eUd2cYRo6_"
            alt="Friendly Robot Mascot"
            className="w-full h-full object-contain drop-shadow-xl"
          />
          <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-28 h-3 bg-[#414751]/10 rounded-full blur-md" />
        </div>

        {/* Typography */}
        <h1 className="font-heading font-bold text-3xl sm:text-4xl text-[#005da7] mb-3 leading-tight">
          Let's Find Your<br />Starting Point
        </h1>
        <p className="text-base sm:text-lg text-[#414751] max-w-sm mx-auto mb-8">
          We'll play some games to see what you already know!
        </p>

        {/* Primary CTA (Pill with 3D bottom border) */}
        <button
          onClick={() => {
            soundService.playSuccessChime();
            setShowIntro(false);
          }}
          className="relative bg-[#005da7] text-white font-heading font-bold text-xl px-12 py-4 rounded-full shadow-[0_8px_0_0_#003460] active:shadow-[0_0px_0_0_#003460] active:translate-y-2 transition-all duration-150 flex items-center justify-center gap-3 overflow-hidden group"
        >
          <span>Let's Go!</span>
          <span className="material-symbols-outlined fill text-2xl group-hover:translate-x-1 transition-transform">
            arrow_forward
          </span>
        </button>
      </div>
    );
  }

  // STEP 1..N: Diagnostic Questions (Stitch Image 5)
  const progressPercent = ((currentIndex + 1) / totalQuestions) * 100;

  return (
    <div className="min-h-[90vh] flex flex-col justify-between max-w-2xl mx-auto px-4 py-4 relative">
      {/* Top Header & Progress */}
      <div>
        <div className="w-full h-2.5 bg-[#dbe9ff] rounded-full overflow-hidden mb-4 shadow-inner">
          <div
            className="h-full bg-[#005da7] rounded-full transition-all duration-500 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="flex items-center justify-between py-2">
          <button
            onClick={() => {
              soundService.playTapSound();
              if (currentIndex > 0) {
                setCurrentIndex(currentIndex - 1);
              } else {
                onExit();
              }
            }}
            className="w-12 h-12 rounded-full bg-white ambient-shadow flex items-center justify-center text-[#414751] hover:bg-[#eef4ff] transition-colors"
            aria-label="Back"
          >
            <span className="material-symbols-outlined text-2xl">arrow_back</span>
          </button>

          <span className="font-heading font-bold text-xs uppercase tracking-wider text-[#005da7] bg-[#dbe9ff] px-3 py-1 rounded-full">
            Question {currentIndex + 1} of {totalQuestions}
          </span>

          <button
            onClick={handleHearInstructions}
            className={`w-12 h-12 rounded-full bg-[#fdd73b] text-[#705d00] ambient-shadow flex items-center justify-center hover:bg-[#ffe173] transition-all ${
              isSpeaking ? 'ring-4 ring-[#705d00]/30 animate-pulse' : ''
            }`}
            aria-label="Listen to question"
          >
            <span className="material-symbols-outlined fill text-2xl">volume_up</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="my-auto py-4 flex flex-col items-center text-center">
        <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#061d32] mb-2 leading-snug">
          {currentQuestion.prompt}
        </h2>
        {currentQuestion.subPrompt && (
          <p className="text-sm text-[#414751] mb-5">{currentQuestion.subPrompt}</p>
        )}

        {/* Visual Blocks if tensCount is present */}
        {currentQuestion.tensCount !== undefined && currentQuestion.onesCount !== undefined && (
          <div className="w-full mb-6">
            <TensOnesVisual
              tens={currentQuestion.tensCount}
              ones={currentQuestion.onesCount}
              showLabels={false}
            />
          </div>
        )}

        {/* Options Grid */}
        <div className="w-full grid grid-cols-2 gap-4 mt-2">
          {currentQuestion.options.map((opt) => {
            const isSelected = selectedOptionId === opt.id;
            return (
              <button
                key={opt.id}
                onClick={() => handleSelectOption(opt)}
                className={`min-h-[90px] sm:min-h-[105px] rounded-3xl bg-white p-4 flex items-center justify-center tactile-option ambient-shadow font-heading font-bold text-2xl sm:text-3xl transition-all ${
                  isSelected
                    ? 'selected bg-[#dbe9ff] text-[#005da7]'
                    : 'text-[#061d32] hover:text-[#005da7]'
                }`}
              >
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom helper tip */}
      <div className="py-2 text-center text-xs text-[#717783]">
        Tap the option that matches what you see!
      </div>
    </div>
  );
};

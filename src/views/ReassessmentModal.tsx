import React, { useState } from 'react';
import { Student } from '../types';
import { getReassessmentQuestionForSubject, FOUNDATIONAL_SKILLS } from '../data/skillsData';
import { soundService } from '../services/soundService';
import { storageService } from '../services/storageService';

interface ReassessmentModalProps {
  student: Student;
  onStudentUpdated: (student: Student) => void;
  onPassed: () => void;
  onClose: () => void;
}

export const ReassessmentModal: React.FC<ReassessmentModalProps> = ({
  student,
  onStudentUpdated,
  onPassed,
  onClose,
}) => {
  const currentSubject = student.activeSubject || 'MATH';
  const question = getReassessmentQuestionForSubject(currentSubject);

  const [selectedOption, setSelectedOption] = useState<string | number | null>(null);
  const [isCorrectFeedback, setIsCorrectFeedback] = useState<boolean | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const isEnglishSubject = currentSubject === 'ENGLISH' || question.subjectType === 'ENGLISH';
  const skill = FOUNDATIONAL_SKILLS.find((s) => s.id === question.skillId) || FOUNDATIONAL_SKILLS[3];

  const handleListen = () => {
    setIsSpeaking(true);
    soundService.speak(
      `Quick Challenge: ${question.prompt}. ${question.subPrompt || ''}`,
      student.language,
      () => setIsSpeaking(false)
    );
  };

  const handleSelect = (val: string | number) => {
    soundService.playTapSound();
    setSelectedOption(val);
    setIsCorrectFeedback(null);
  };

  const handleSubmit = () => {
    if (selectedOption === null) return;

    const isCorrect = String(selectedOption).toLowerCase() === String(question.correctAnswer).toLowerCase();

    if (isCorrect) {
      soundService.playCreditRewardSound();
      setIsCorrectFeedback(true);

      const { updatedStudent } = storageService.recordPracticeAttempt(
        student,
        question.skillId,
        true,
        'REASSESSMENT',
        {
          questionId: question.id,
          questionPrompt: question.prompt,
          selectedAnswer: selectedOption ?? '',
          correctAnswer: question.correctAnswer,
        }
      );
      onStudentUpdated(updatedStudent);

      setTimeout(() => {
        onPassed();
      }, 1200);
    } else {
      soundService.playTryAgainSound();
      setIsCorrectFeedback(false);

      const { updatedStudent } = storageService.recordPracticeAttempt(
        student,
        question.skillId,
        false,
        'REASSESSMENT',
        {
          questionId: question.id,
          questionPrompt: question.prompt,
          selectedAnswer: selectedOption ?? '',
          correctAnswer: question.correctAnswer,
        }
      );
      onStudentUpdated(updatedStudent);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 border border-slate-200 shadow-2xl relative my-8">
        {/* Header Badge */}
        <div className="flex items-center justify-between mb-4">
          <div
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider ${
              isEnglishSubject
                ? 'bg-indigo-50 border border-indigo-200 text-indigo-900'
                : 'bg-amber-50 border border-amber-200 text-amber-900'
            }`}
          >
            <span className="material-symbols-outlined fill text-base">verified</span>
            <span>Mastery Challenge: {skill.name}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleListen}
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shadow-xs transition-all cursor-pointer ${
                isEnglishSubject
                  ? 'bg-indigo-100 text-indigo-900 hover:bg-indigo-200'
                  : 'bg-amber-400 text-amber-950 hover:bg-amber-300'
              } ${isSpeaking ? 'ring-4 ring-indigo-400/50 animate-pulse' : ''}`}
              aria-label="Listen to question"
            >
              <span className="material-symbols-outlined fill text-xl">volume_up</span>
            </button>
            <button
              onClick={onClose}
              className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-slate-200 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
          </div>
        </div>

        {/* Title */}
        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mb-1 tracking-tight">
          Quick Challenge!
        </h2>
        <p className="text-sm text-slate-600 mb-6 font-medium">
          Let's see what you understood. Answer this fresh question to prove your mastery!
        </p>

        {/* Question Card */}
        <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200 mb-6 text-center">
          <h3
            className={`font-bold text-xl sm:text-2xl mb-1 ${
              isEnglishSubject ? 'text-indigo-700' : 'text-blue-700'
            }`}
          >
            {question.prompt}
          </h3>
          {question.subPrompt && (
            <p className="text-xs text-slate-500 font-medium">{question.subPrompt}</p>
          )}
        </div>

        {/* Options Grid */}
        <div
          className={`grid gap-3.5 mb-6 ${
            question.options.some((o) => o.label.length > 8) ? 'grid-cols-1' : 'grid-cols-2'
          }`}
        >
          {question.options.map((opt) => {
            const isSelected = selectedOption === opt.value;
            return (
              <button
                key={opt.id}
                onClick={() => handleSelect(opt.value)}
                className={`py-3.5 px-4 rounded-2xl font-black text-base sm:text-lg transition-all border-2 cursor-pointer text-left sm:text-center ${
                  isSelected
                    ? isEnglishSubject
                      ? 'bg-indigo-50 border-indigo-600 text-indigo-700 shadow-sm ring-2 ring-indigo-600/20'
                      : 'bg-blue-50 border-blue-600 text-blue-700 shadow-sm ring-2 ring-blue-600/20'
                    : 'bg-white border-slate-200 text-slate-800 hover:border-slate-300'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Feedback message */}
        {isCorrectFeedback === true && (
          <div className="mb-4 p-3.5 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-2xl text-green-800 font-bold text-sm text-center flex flex-col items-center justify-center gap-1.5 animate-in zoom-in-95">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined fill text-green-600">check_circle</span>
              <span>Brilliant! You answered correctly!</span>
            </div>
            <div className="px-3 py-1 bg-amber-100 border border-amber-300 text-amber-950 rounded-full text-xs font-black">
              🪙 +50 Challenge Credit Points Earned!
            </div>
          </div>
        )}

        {isCorrectFeedback === false && (
          <div className="mb-4 p-3.5 bg-red-50 border border-red-200 rounded-2xl text-red-700 font-bold text-sm text-center">
            {question.hint || 'Check carefully and try again!'}
          </div>
        )}

        {/* Submit Button */}
        <button
          onClick={handleSubmit}
          disabled={selectedOption === null || isCorrectFeedback === true}
          className={`w-full py-4 font-bold text-base rounded-2xl shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
            selectedOption !== null && isCorrectFeedback !== true
              ? isEnglishSubject
                ? 'bg-indigo-600 text-white hover:bg-indigo-700 active:scale-98'
                : 'bg-blue-600 text-white hover:bg-blue-700 active:scale-98'
              : 'bg-slate-200 text-slate-400 cursor-not-allowed'
          }`}
        >
          <span>Submit Challenge</span>
          <span className="material-symbols-outlined text-xl">arrow_forward</span>
        </button>
      </div>
    </div>
  );
};

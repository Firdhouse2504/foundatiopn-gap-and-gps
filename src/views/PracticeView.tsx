import React, { useState } from 'react';
import { Student, Question } from '../types';
import { getPracticeQuestionsForSubject, FOUNDATIONAL_SKILLS } from '../data/skillsData';
import { TensOnesVisual } from '../components/TensOnesVisual';
import { CreditRewardToast } from '../components/CreditRewardToast';
import { soundService } from '../services/soundService';
import { storageService } from '../services/storageService';

interface PracticeViewProps {
  student: Student;
  onStudentUpdated: (updatedStudent: Student) => void;
  onTriggerAdaptiveRemediation: (question: Question) => void;
  onTriggerReassessment: () => void;
  onBackToLearn: () => void;
}

export const PracticeView: React.FC<PracticeViewProps> = ({
  student,
  onStudentUpdated,
  onTriggerAdaptiveRemediation,
  onTriggerReassessment,
  onBackToLearn,
}) => {
  const currentSubject = student.activeSubject || 'MATH';
  const practiceQuestions = getPracticeQuestionsForSubject(currentSubject);

  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | number | null>(null);
  const [feedbackState, setFeedbackState] = useState<'idle' | 'correct' | 'incorrect'>('idle');
  const [showHint, setShowHint] = useState(false);
  const [consecutiveErrors, setConsecutiveErrors] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [rewardPoints, setRewardPoints] = useState<number | null>(null);

  const currentQuestion = practiceQuestions[questionIndex] || practiceQuestions[0];
  const totalPracticeQuestions = practiceQuestions.length;

  const currentSkill =
    FOUNDATIONAL_SKILLS.find((s) => s.id === currentQuestion.skillId) ||
    FOUNDATIONAL_SKILLS[3];

  const isEnglishSubject = currentSubject === 'ENGLISH' || currentQuestion.subjectType === 'ENGLISH';

  const handleListenQuestion = () => {
    setIsSpeaking(true);
    soundService.speak(
      `${currentQuestion.prompt}. ${currentQuestion.subPrompt || ''}`,
      student.language,
      () => setIsSpeaking(false)
    );
  };

  const handleSelectOption = (value: string | number) => {
    soundService.playTapSound();
    setSelectedAnswer(value);
    setFeedbackState('idle');
  };

  const handleCheckAnswer = () => {
    if (selectedAnswer === null) return;

    const isCorrect = String(selectedAnswer).toLowerCase() === String(currentQuestion.correctAnswer).toLowerCase();

    if (isCorrect) {
      soundService.playCreditRewardSound();
      setFeedbackState('correct');
      setConsecutiveErrors(0);
      setRewardPoints(10);

      // Record successful attempt in student model and award credit points
      const { updatedStudent } = storageService.recordPracticeAttempt(
        student,
        currentQuestion.skillId,
        true,
        'PRACTICE',
        {
          questionId: currentQuestion.id,
          questionPrompt: currentQuestion.prompt,
          selectedAnswer: selectedAnswer ?? '',
          correctAnswer: currentQuestion.correctAnswer,
        }
      );
      onStudentUpdated(updatedStudent);

      // Transition to next question or Reassessment challenge
      setTimeout(() => {
        setFeedbackState('idle');
        setSelectedAnswer(null);
        setShowHint(false);
        setRewardPoints(null);

        if (questionIndex + 1 < totalPracticeQuestions) {
          setQuestionIndex(questionIndex + 1);
        } else {
          // Reassessment time!
          onTriggerReassessment();
        }
      }, 1500);
    } else {
      soundService.playTryAgainSound();
      setFeedbackState('incorrect');
      const newErrorCount = consecutiveErrors + 1;
      setConsecutiveErrors(newErrorCount);

      // Record incorrect attempt in student model
      const { updatedStudent } = storageService.recordPracticeAttempt(
        student,
        currentQuestion.skillId,
        false,
        'PRACTICE',
        {
          questionId: currentQuestion.id,
          questionPrompt: currentQuestion.prompt,
          selectedAnswer: selectedAnswer ?? '',
          correctAnswer: currentQuestion.correctAnswer,
        }
      );
      onStudentUpdated(updatedStudent);

      if (newErrorCount >= 2) {
        // Trigger GPS Adaptive Remediation "Let's Try It Another Way"
        setTimeout(() => {
          onTriggerAdaptiveRemediation(currentQuestion);
        }, 1000);
      } else {
        // Auto open gentle hint
        setShowHint(true);
      }
    }
  };

  return (
    <div className="flex-1 w-full max-w-3xl mx-auto px-4 md:px-8 py-6 pb-28 flex flex-col justify-between gap-6 relative">
      {rewardPoints && (
        <CreditRewardToast
          points={rewardPoints}
          message="Awesome! You earned Credit Points for the correct answer!"
          onDismiss={() => setRewardPoints(null)}
        />
      )}

      {/* Top Header */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={() => {
              soundService.playTapSound();
              onBackToLearn();
            }}
            className="w-11 h-11 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-center text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            aria-label="Back to learn"
          >
            <span className="material-symbols-outlined text-2xl">arrow_back</span>
          </button>

          <div className="flex items-center gap-2">
            <span
              className={`px-3.5 py-1 text-xs font-bold uppercase tracking-wider rounded-full border ${
                isEnglishSubject
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-100'
                  : 'bg-blue-50 text-blue-700 border-blue-100'
              }`}
            >
              Practice: {currentSkill.name}
            </span>
            <span className="text-xs font-bold text-slate-600 bg-white px-3 py-1 rounded-full border border-slate-200 shadow-xs">
              {questionIndex + 1} / {totalPracticeQuestions}
            </span>
            <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-50 border border-amber-200 rounded-full text-xs font-black text-amber-900 shadow-xs">
              <span className="text-sm leading-none">🪙</span>
              <span>{student.creditPoints ?? 120}</span>
            </div>
          </div>

          <button
            onClick={handleListenQuestion}
            className={`w-11 h-11 rounded-2xl bg-amber-100 text-amber-800 border border-amber-200 shadow-sm flex items-center justify-center hover:bg-amber-200 transition-all cursor-pointer ${
              isSpeaking ? 'ring-4 ring-amber-400/50 animate-pulse' : ''
            }`}
            aria-label="Listen to question"
          >
            <span className="material-symbols-outlined fill text-xl">volume_up</span>
          </button>
        </div>

        {/* Progress bar */}
        <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isEnglishSubject ? 'bg-indigo-600' : 'bg-blue-600'
            }`}
            style={{ width: `${((questionIndex + 1) / totalPracticeQuestions) * 100}%` }}
          />
        </div>
      </div>

      {/* Question Canvas Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm flex flex-col items-center text-center">
        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mb-1 tracking-tight">
          {currentQuestion.prompt}
        </h2>
        {currentQuestion.subPrompt && (
          <p className="text-sm sm:text-base text-slate-600 mb-6 font-medium">{currentQuestion.subPrompt}</p>
        )}

        {/* Visual Blocks representation if applicable (Math Place Value) */}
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
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
          {currentQuestion.options.map((opt) => {
            const isSelected = selectedAnswer === opt.value;
            return (
              <button
                key={opt.id}
                onClick={() => handleSelectOption(opt.value)}
                className={`min-h-[75px] sm:min-h-[85px] rounded-2xl p-4 flex items-center justify-center font-black text-lg sm:text-xl transition-all border-2 cursor-pointer ${
                  isSelected
                    ? isEnglishSubject
                      ? 'bg-indigo-50 border-indigo-600 text-indigo-700 shadow-md shadow-indigo-100 scale-[1.02]'
                      : 'bg-blue-50 border-blue-600 text-blue-700 shadow-md shadow-blue-100 scale-[1.02]'
                    : isEnglishSubject
                    ? 'bg-slate-50 border-slate-200 text-slate-900 hover:border-indigo-400 hover:bg-indigo-50/40'
                    : 'bg-slate-50 border-slate-200 text-slate-900 hover:border-blue-400 hover:bg-blue-50/40'
                }`}
              >
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        {/* Hint Box */}
        {showHint && (
          <div className="mt-6 w-full p-4.5 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3 text-left animate-in fade-in">
            <span className="material-symbols-outlined fill text-amber-700 text-2xl shrink-0 mt-0.5">
              lightbulb
            </span>
            <div className="flex-1">
              <h4 className="font-bold text-xs uppercase tracking-wider text-amber-800">
                Helpful Hint
              </h4>
              <p className="text-sm text-amber-900 mt-0.5 font-medium">{currentQuestion.hint}</p>
            </div>
            <button
              onClick={() => soundService.speak(currentQuestion.hint, student.language)}
              className="text-amber-800 hover:scale-110 transition-transform p-1 cursor-pointer"
              aria-label="Read hint"
            >
              <span className="material-symbols-outlined text-lg">volume_up</span>
            </button>
          </div>
        )}

        {/* Feedback Messages */}
        {feedbackState === 'correct' && (
          <div className="mt-5 p-4 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-2xl text-green-800 font-bold text-base flex flex-col sm:flex-row items-center justify-center gap-2.5 animate-in zoom-in-95 w-full">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined fill text-2xl text-green-600">check_circle</span>
              <span>Great job! Correct Answer!</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-100/90 border border-amber-300 text-amber-950 rounded-full text-xs font-black shadow-xs">
              <span>🪙 +10 Credit Points Earned!</span>
            </div>
          </div>
        )}

        {feedbackState === 'incorrect' && (
          <div className="mt-5 p-4 bg-red-50 border border-red-200 rounded-2xl text-red-700 font-bold text-sm flex items-center justify-center gap-2 animate-in shake w-full">
            <span className="material-symbols-outlined text-2xl">info</span>
            <span>Almost! Let's try again. Check the hint above.</span>
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="flex items-center gap-4">
        {/* Hint Toggle */}
        <button
          onClick={() => {
            soundService.playTapSound();
            setShowHint(!showHint);
          }}
          className="px-5 py-4 bg-white text-amber-800 font-bold text-base rounded-2xl border border-amber-200 shadow-sm hover:bg-amber-50 flex items-center gap-2 cursor-pointer"
        >
          <span className="material-symbols-outlined fill text-xl">lightbulb</span>
          <span className="hidden sm:inline">Hint</span>
        </button>

        {/* Check Answer CTA */}
        <button
          onClick={handleCheckAnswer}
          disabled={selectedAnswer === null || feedbackState === 'correct'}
          className={`flex-1 py-4 font-bold text-lg rounded-2xl shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer ${
            selectedAnswer !== null && feedbackState !== 'correct'
              ? isEnglishSubject
                ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-200 active:scale-95'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-200 active:scale-95'
              : 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
          }`}
        >
          <span>Check Answer</span>
          <span className="material-symbols-outlined text-2xl">arrow_forward</span>
        </button>
      </div>
    </div>
  );
};

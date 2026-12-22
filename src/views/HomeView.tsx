import React from 'react';
import { Student, StudentSkill, SubjectType } from '../types';
import { getSkillsForSubject, FOUNDATIONAL_SKILLS } from '../data/skillsData';
import { soundService } from '../services/soundService';
import { puzzleStreakService } from '../services/puzzleStreakService';
import { DailyLeaderboard } from '../components/DailyLeaderboard';

interface HomeViewProps {
  student: Student;
  onNavigateTab: (tab: 'HOME' | 'LEARN' | 'PRACTICE' | 'PUZZLES' | 'JOURNEY' | 'PROFILE') => void;
  onStartSkillLesson: (skillId: string) => void;
  onStartQuickPractice: () => void;
  onSwitchSubject?: (subject: SubjectType) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  student,
  onNavigateTab,
  onStartSkillLesson,
  onStartQuickPractice,
  onSwitchSubject,
}) => {
  const currentSubject = student.activeSubject || 'MATH';
  const subjectSkills = getSkillsForSubject(currentSubject);

  const activeSkill =
    subjectSkills.find((s) => s.id === student.activeSkillId) ||
    subjectSkills.find((s) => student.skills[s.id]?.status === 'LEARNING') ||
    subjectSkills[3] ||
    subjectSkills[0];

  // Calculate subject-specific counts
  const subjectSkillIds = subjectSkills.map((s) => s.id);
  const subjectSkillsList: StudentSkill[] = (Object.values(student.skills) as StudentSkill[]).filter((s) =>
    subjectSkillIds.includes(s.skillId)
  );

  const masteredCount = subjectSkillsList.filter((s) => s.status === 'MASTERED').length;
  const learningCount = subjectSkillsList.filter(
    (s) => s.status === 'LEARNING' || s.status === 'NEEDS_SUPPORT'
  ).length;

  const handleToggleSubject = (subject: SubjectType) => {
    soundService.playTapSound();
    if (onSwitchSubject) {
      onSwitchSubject(subject);
    }
  };

  const puzzleStreak = puzzleStreakService.getStreakData(student.id);

  return (
    <div className="flex-1 w-full max-w-5xl mx-auto px-4 md:px-8 py-6 pb-28 flex flex-col gap-6">
      {/* Greeting & Subject Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
            Hi, {student.name}! 👋
          </h1>
          <p className="text-slate-500 font-medium text-base sm:text-lg mt-1">
            Ready for your next learning adventure in{' '}
            <strong className={currentSubject === 'ENGLISH' ? 'text-indigo-600' : 'text-blue-600'}>
              {currentSubject === 'ENGLISH' ? 'English Grammar' : 'Foundational Numeracy'}
            </strong>
            ?
          </p>
        </div>

        {/* Subject Pill Toggle and Credits Badge */}
        <div className="flex items-center gap-3 self-start sm:self-auto">
          {/* Subject Switcher */}
          <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200 shadow-inner">
            <button
              onClick={() => handleToggleSubject('MATH')}
              className={`px-3.5 py-1.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer ${
                currentSubject === 'MATH'
                  ? 'bg-blue-600 text-white shadow-xs scale-[1.02]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>🔢</span>
              <span>Math</span>
            </button>
            <button
              onClick={() => handleToggleSubject('ENGLISH')}
              className={`px-3.5 py-1.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer ${
                currentSubject === 'ENGLISH'
                  ? 'bg-indigo-600 text-white shadow-xs scale-[1.02]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>📖</span>
              <span>English Grammar</span>
            </button>
          </div>

          {/* Credit Points Balance Badge */}
          <div
            onClick={() => onNavigateTab('PROFILE')}
            className="flex items-center gap-2.5 px-3.5 py-2 bg-gradient-to-r from-amber-50 to-yellow-50 hover:from-amber-100 hover:to-yellow-100 border border-amber-200 rounded-2xl shadow-xs cursor-pointer transition-all hover:scale-105"
            title="Total Credit Points Earned"
          >
            <div className="w-7 h-7 rounded-xl bg-amber-400/30 flex items-center justify-center text-lg shadow-xs">
              🪙
            </div>
            <div className="text-right">
              <p className="text-base font-black text-slate-900 leading-none">
                {student.creditPoints ?? 120}
              </p>
              <p className="text-[9px] font-bold text-amber-800 uppercase tracking-widest leading-none mt-0.5">
                Credits
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Bento Grid Container */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        {/* Bento Hero Card: "Your Next Step" (Col 8 on Desktop) */}
        <div
          className={`lg:col-span-8 bg-white rounded-3xl border shadow-sm p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden min-h-[320px] ${
            currentSubject === 'ENGLISH'
              ? 'border-indigo-100 ring-1 ring-indigo-100/50'
              : 'border-blue-100 ring-1 ring-blue-100/50'
          }`}
        >
          <div className="relative z-10">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-block px-3.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                  currentSubject === 'ENGLISH'
                    ? 'bg-indigo-100 text-indigo-800'
                    : 'bg-orange-100 text-orange-700'
                }`}
              >
                {currentSubject === 'ENGLISH' ? 'English Next Step' : 'Math Next Step'}
              </span>
              <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-800 border border-amber-200 px-3 py-1 rounded-full text-xs font-black">
                <span>🪙</span> +10 Credits per correct answer
              </span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 mt-4 mb-2 tracking-tight">
              {activeSkill.name}
            </h2>
            <p className="text-base sm:text-lg text-slate-600 max-w-md font-medium leading-relaxed">
              {activeSkill.shortDescription ||
                (currentSubject === 'ENGLISH'
                  ? 'Master how action verbs change in past and present time!'
                  : 'Mastering tens and ones helps you understand bigger numbers!')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 z-10 mt-6 pt-4">
            <button
              onClick={() => {
                soundService.playSuccessChime();
                onStartSkillLesson(activeSkill.id);
              }}
              className={`text-white px-8 py-4 rounded-2xl font-bold text-base sm:text-lg shadow-lg hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-2 cursor-pointer ${
                currentSubject === 'ENGLISH'
                  ? 'bg-indigo-600 shadow-indigo-200 hover:bg-indigo-700'
                  : 'bg-blue-600 shadow-blue-200 hover:bg-blue-700'
              }`}
            >
              <span>Continue Learning</span>
              <span className="material-symbols-outlined text-xl">play_arrow</span>
            </button>

            <div className="flex items-center text-slate-500 font-semibold text-sm">
              <span className="mr-2 text-base">⏱️</span> {activeSkill.estimatedMinutes || 5} min lesson
            </div>

            <button
              onClick={() => {
                soundService.playTapSound();
                onStartQuickPractice();
              }}
              className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all ml-auto cursor-pointer"
            >
              <span className="material-symbols-outlined text-base text-amber-500">flash_on</span>
              <span>Quick Practice (+10 Credits)</span>
            </button>
          </div>

          {/* Watermark Illustration in Bento Hero */}
          <div className="absolute right-[-20px] bottom-[-20px] opacity-10 pointer-events-none select-none">
            <div className="text-[180px] sm:text-[220px] font-black text-slate-900 leading-none">
              {currentSubject === 'ENGLISH' ? 'ABC' : '10'}
            </div>
          </div>
        </div>

        {/* Side Bento Column: 3 Status Metric Tiles (Col 4 on Desktop) */}
        <div className="lg:col-span-4 flex flex-col gap-3.5 sm:gap-4 justify-between">
          {/* Credit Points Tile */}
          <div className="bg-gradient-to-br from-amber-50 to-yellow-50 rounded-3xl border border-amber-200 p-5 sm:p-6 flex items-center space-x-4 shadow-sm hover:shadow-md transition-shadow">
            <div className="bg-amber-400 w-12 h-12 rounded-2xl flex items-center justify-center text-slate-950 text-2xl font-black shadow-xs shrink-0">
              🪙
            </div>
            <div className="flex-1">
              <p className="text-xs font-bold text-amber-800 uppercase tracking-widest leading-none mb-1">
                Credit Points
              </p>
              <h3 className="text-xl font-black text-slate-900">
                {student.creditPoints ?? 120} Credits
              </h3>
            </div>
          </div>

          {/* Mastered Tile */}
          <div className="bg-green-50 rounded-3xl border border-green-100 p-5 sm:p-6 flex items-center space-x-4 shadow-sm hover:shadow-md transition-shadow">
            <div className="bg-green-500 w-12 h-12 rounded-2xl flex items-center justify-center text-white text-2xl font-bold shadow-sm shrink-0">
              {masteredCount}
            </div>
            <div className="flex-1">
              <p className="text-xs font-bold text-green-700 uppercase tracking-widest leading-none mb-1">
                {currentSubject === 'ENGLISH' ? 'English Mastered' : 'Math Mastered'}
              </p>
              <h3 className="text-lg font-bold text-slate-800">
                {masteredCount} of {subjectSkills.length} Skills
              </h3>
            </div>
          </div>

          {/* Current In Progress Tile */}
          <div
            className={`rounded-3xl border p-5 sm:p-6 flex items-center space-x-4 shadow-sm hover:shadow-md transition-shadow ${
              currentSubject === 'ENGLISH'
                ? 'bg-indigo-50 border-indigo-100'
                : 'bg-orange-50 border-orange-100'
            }`}
          >
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white text-2xl font-bold shadow-sm shrink-0 ${
                currentSubject === 'ENGLISH' ? 'bg-indigo-500' : 'bg-orange-500'
              }`}
            >
              {learningCount || 1}
            </div>
            <div className="flex-1">
              <p
                className={`text-xs font-bold uppercase tracking-widest leading-none mb-1 ${
                  currentSubject === 'ENGLISH' ? 'text-indigo-700' : 'text-orange-700'
                }`}
              >
                In Progress
              </p>
              <h3 className="text-lg font-bold text-slate-800 truncate">
                {activeSkill.name}
              </h3>
            </div>
          </div>
        </div>

        {/* Bento Full-Width Math Puzzle Quest Banner (Col 12) */}
        <div
          onClick={() => {
            soundService.playTapSound();
            onNavigateTab('PUZZLES');
          }}
          className="lg:col-span-12 bg-gradient-to-r from-blue-900 via-indigo-900 to-purple-950 rounded-3xl p-6 sm:p-7 text-white shadow-lg border border-blue-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 cursor-pointer hover:scale-[1.01] transition-all relative overflow-hidden group"
        >
          <div className="absolute -right-8 -bottom-8 w-40 h-40 rounded-full bg-blue-500/10 blur-xl pointer-events-none" />
          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[11px] uppercase tracking-wider">
                🧩 Math Puzzles
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-orange-500/30 text-amber-300 border border-orange-400/40 text-[11px] font-black flex items-center gap-1">
                <span>🔥</span>
                <span>{puzzleStreak.currentStreak} Day Streak</span>
              </span>
              <span className="px-2 py-0.5 rounded-md bg-white/20 text-white text-xs font-semibold">
                Basic ➔ Intermediate ➔ Advance ➔ Master
              </span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2">
              <span>Math Brain Teasers & Logic Puzzles</span>
              <span className="text-amber-400 group-hover:translate-x-1 transition-transform">→</span>
            </h3>
            <p className="text-blue-200 text-xs sm:text-sm font-medium mt-0.5 max-w-2xl">
              Solve interactive scale balances, 3x3 magic squares, fruit ciphers, number pyramids, and cryptarithm vaults!
            </p>
          </div>

          <div className="relative z-10 flex items-center gap-2 shrink-0">
            <button
              onClick={(e) => {
                e.stopPropagation();
                soundService.playTapSound();
                onNavigateTab('PUZZLES');
              }}
              className="px-5 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm shadow-md transition-all active:scale-95 flex items-center gap-1.5"
            >
              <span>Play Puzzles</span>
              <span className="material-symbols-outlined text-base">extension</span>
            </button>
          </div>
        </div>

        {/* Social Classroom Daily Leaderboard (Col 12) */}
        <div className="lg:col-span-12">
          <DailyLeaderboard student={student} onNavigateTab={onNavigateTab} />
        </div>

        {/* Bento Full-Width Learning Path Node Bar (Col 12) */}
        <div className="lg:col-span-12 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg">
                  {currentSubject === 'ENGLISH' ? '📖' : '🔢'}
                </span>
                <h3 className="text-lg sm:text-xl font-bold text-slate-900">
                  {currentSubject === 'ENGLISH' ? 'English Grammar Path' : 'Foundational Numeracy Path'}
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Targeted progression based on your diagnostic check
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('JOURNEY')}
              className={`text-xs sm:text-sm font-bold flex items-center gap-1 hover:underline cursor-pointer ${
                currentSubject === 'ENGLISH' ? 'text-indigo-600 hover:text-indigo-700' : 'text-blue-600 hover:text-blue-700'
              }`}
            >
              <span>View Full GPS</span>
              <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </button>
          </div>

          {/* Node Route */}
          <div className="flex items-center justify-between px-2 sm:px-6 overflow-x-auto py-2">
            {subjectSkills.slice(0, 5).map((skill, idx) => {
              const skillState = student.skills[skill.id];
              const isMastered = skillState?.status === 'MASTERED';
              const isCurrent = skill.id === student.activeSkillId;
              const isUpcoming = !isMastered && !isCurrent;

              return (
                <React.Fragment key={skill.id}>
                  {/* Node Item */}
                  <div
                    onClick={() => {
                      if (!isUpcoming) {
                        soundService.playTapSound();
                        onStartSkillLesson(skill.id);
                      }
                    }}
                    className={`flex flex-col items-center space-y-2 min-w-[72px] sm:min-w-[90px] text-center ${
                      !isUpcoming ? 'cursor-pointer group' : 'cursor-not-allowed opacity-70'
                    }`}
                  >
                    {isMastered ? (
                      <div className="w-12 h-12 rounded-full bg-green-500 flex items-center justify-center text-white shadow-md font-bold text-lg group-hover:scale-110 transition-transform">
                        ✓
                      </div>
                    ) : isCurrent ? (
                      <div
                        className={`w-12 h-12 rounded-full border-4 flex items-center justify-center text-white shadow-md font-black text-xl animate-pulse group-hover:scale-110 transition-transform ${
                          currentSubject === 'ENGLISH'
                            ? 'bg-indigo-600 border-indigo-100'
                            : 'bg-orange-500 border-orange-100'
                        }`}
                      >
                        !
                      </div>
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-slate-200 border-2 border-slate-300 flex items-center justify-center text-slate-500 text-sm">
                        🔒
                      </div>
                    )}

                    <span
                      className={`text-xs font-bold truncate max-w-[85px] sm:max-w-[100px] ${
                        isCurrent
                          ? 'font-black text-slate-900'
                          : isUpcoming
                          ? 'text-slate-400'
                          : 'text-slate-600'
                      }`}
                    >
                      {skill.name}
                    </span>
                  </div>

                  {/* Connecting Line */}
                  {idx < 4 && (
                    <div
                      className={`h-[2px] flex-1 mx-2 min-w-[16px] ${
                        isMastered
                          ? 'bg-green-500'
                          : isCurrent
                          ? currentSubject === 'ENGLISH'
                            ? 'bg-indigo-200'
                            : 'bg-orange-200'
                          : 'bg-slate-200'
                      }`}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

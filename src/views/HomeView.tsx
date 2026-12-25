import React, { useEffect, useState } from 'react';
import { Student, StudentSkill, SubjectType } from '../types';
import { getSkillsForSubject } from '../data/skillsData';
import { soundService } from '../services/soundService';
import { puzzleStreakService } from '../services/puzzleStreakService';
import { authService, AuthUser } from '../services/authService';
import { MyRankCard } from '../components/MyRankCard';
import { StudentCheersPanel } from '../components/StudentCheersPanel';
import { StudentMessagesPanel } from '../components/StudentMessagesPanel';
import { firestoreService } from '../services/firestoreService';

interface HomeViewProps {
  student: Student;
  authUser?: AuthUser | null;
  onNavigateTab: (tab: 'HOME' | 'LEARN' | 'PRACTICE' | 'PUZZLES' | 'JOURNEY' | 'PROFILE') => void;
  onStartSkillLesson: (skillId: string) => void;
  onStartQuickPractice: () => void;
  onSwitchSubject?: (subject: SubjectType) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  student,
  authUser,
  onNavigateTab,
  onStartSkillLesson,
  onStartQuickPractice,
}) => {
  const [teacherInfo, setTeacherInfo] = useState<{
    uid?: string;
    name: string;
    section?: string;
  } | null>(() =>
    authUser?.assignedTeacherName || authUser?.assignedTeacherUid
      ? {
          uid: authUser.assignedTeacherUid || undefined,
          name: authUser.assignedTeacherName || 'Class Teacher',
          section: authUser.section,
        }
      : null
  );

  useEffect(() => {
    let cancelled = false;
    authService
      .getStudentMyTeacher()
      .then((res) => {
        if (cancelled) return;
        if (res.teacherUid) {
          firestoreService.setActiveTeacherUid(res.teacherUid, authUser?.firebaseUid || undefined);
        }
        if (res.teacherName || res.teacherUid) {
          setTeacherInfo({
            uid: res.teacherUid || undefined,
            name: res.teacherName || 'Class Teacher',
            section: res.section || undefined,
          });
        } else if (res.section) {
          setTeacherInfo((prev) => (prev ? { ...prev, section: res.section || undefined } : null));
        }
      })
      .catch(() => {
        // Keep initial authUser value if available
      });
    return () => {
      cancelled = true;
    };
  }, [authUser?.id, authUser?.firebaseUid, authUser?.assignedTeacherUid, authUser?.assignedTeacherName, authUser?.section]);
  const currentSubject = student.activeSubject || 'MATH';
  const subjectSkills = getSkillsForSubject(currentSubject);

  const activeSkill =
    subjectSkills.find((s) => s.id === student.activeSkillId) ||
    subjectSkills.find((s) => student.skills[s.id]?.status === 'LEARNING') ||
    subjectSkills[0];

  const subjectSkillIds = subjectSkills.map((s) => s.id);
  const subjectSkillsList: StudentSkill[] = (Object.values(student.skills) as StudentSkill[]).filter(
    (s) => subjectSkillIds.includes(s.skillId)
  );

  const masteredCount = subjectSkillsList.filter((s) => s.status === 'MASTERED').length;
  const totalSkillsCount = subjectSkills.length;
  const progressPercent =
    totalSkillsCount > 0 ? Math.round((masteredCount / totalSkillsCount) * 100) : 0;

  const puzzleStreak = puzzleStreakService.getStreakData(student.id);
  const encouragement =
    masteredCount >= 4
      ? 'Amazing work! You are a superstar learner!'
      : masteredCount >= 1
      ? 'Great job! Keep going one step at a time!'
      : 'Welcome! Tap Start Lesson to begin your adventure!';

  return (
    <div className="flex-1 w-full max-w-5xl mx-auto px-4 md:px-8 py-6 pb-28 flex flex-col gap-5 sm:gap-6">
      {/* Friendly Greeting */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Hi, {student.name}! 👋
          </h1>
          <p className="text-slate-600 font-semibold text-base mt-1">{encouragement}</p>
          <p className="inline-flex items-center gap-1.5 mt-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold">
            <span className="material-symbols-outlined text-sm">school</span>
            <span>
              {teacherInfo?.name
                ? `Class Teacher: ${teacherInfo.name}${teacherInfo.section ? ` • Section ${teacherInfo.section}` : ''}`
                : 'Teacher assignment pending'}
            </span>
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-amber-50 border border-amber-200 self-start sm:self-auto shadow-xs">
          <span className="text-xl">🔥</span>
          <div>
            <p className="text-sm font-black text-amber-900 leading-none">
              {puzzleStreak.currentStreak} Day Streak
            </p>
            <p className="text-[10px] font-bold text-amber-700 mt-0.5">Maths Puzzles</p>
          </div>
        </div>
      </div>

      {/* My Cheers (Read-Only Teacher Appreciation & New Cheer Notification) */}
      <StudentCheersPanel />

      {/* Live Teacher Messages, Notifications & Ask My Teacher */}
      <StudentMessagesPanel
        student={student}
        teacherUid={teacherInfo?.uid || authUser?.assignedTeacherUid || ''}
        teacherName={teacherInfo?.name || authUser?.assignedTeacherName || ''}
      />

      {/* Main "What to do next" Hero Card */}
      <div
        className={`rounded-3xl p-6 sm:p-8 text-white shadow-lg relative overflow-hidden ${
          currentSubject === 'ENGLISH'
            ? 'bg-gradient-to-br from-indigo-600 to-purple-700'
            : 'bg-gradient-to-br from-blue-600 to-sky-500'
        }`}
      >
        <div className="absolute -right-6 -bottom-10 text-[150px] sm:text-[190px] font-black opacity-10 pointer-events-none select-none leading-none">
          {currentSubject === 'ENGLISH' ? 'ABC' : '123'}
        </div>

        <div className="relative z-10 max-w-xl space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-white/20 text-xs font-bold">
              {currentSubject === 'ENGLISH' ? '📖 English Lesson' : '🔢 Maths Lesson'}
            </span>
            <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black">
              ⭐ +10 points each correct answer
            </span>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white/80">
              Your Next Lesson
            </p>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight mt-0.5">
              {activeSkill.name}
            </h2>
            <p className="text-sm sm:text-base text-white/90 font-medium mt-1.5 leading-relaxed">
              {activeSkill.shortDescription ||
                (currentSubject === 'ENGLISH'
                  ? 'Learn English step by step with fun examples!'
                  : 'Learn numbers step by step with fun pictures!')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => {
                soundService.playSuccessChime();
                onStartSkillLesson(activeSkill.id);
              }}
              className="px-7 py-3.5 rounded-2xl bg-white text-slate-900 font-black text-base shadow-md hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
            >
              <span>Start Lesson</span>
              <span className="material-symbols-outlined text-xl">play_arrow</span>
            </button>

            <button
              onClick={() => {
                soundService.playTapSound();
                onStartQuickPractice();
              }}
              className="px-5 py-3.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/30 text-white font-bold text-sm transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <span>✏️</span>
              <span>Practice Quiz</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3 Friendly Progress Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-amber-50 rounded-3xl border border-amber-200 p-5 flex items-center gap-4 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 flex items-center justify-center text-2xl shadow-xs shrink-0">
            ⭐
          </div>
          <div>
            <p className="text-xs font-bold text-amber-800 uppercase">Points Earned</p>
            <p className="text-2xl font-black text-slate-900">{student.creditPoints ?? 0}</p>
          </div>
        </div>

        <div className="bg-emerald-50 rounded-3xl border border-emerald-200 p-5 flex items-center gap-4 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center text-2xl shadow-xs shrink-0">
            ✅
          </div>
          <div>
            <p className="text-xs font-bold text-emerald-800 uppercase">Lessons Done</p>
            <p className="text-2xl font-black text-slate-900">
              {student.completedActivitiesCount ?? 0}
            </p>
          </div>
        </div>

        <div className="bg-blue-50 rounded-3xl border border-blue-200 p-5 flex items-center gap-4 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center text-2xl font-black shadow-xs shrink-0">
            {progressPercent}%
          </div>
          <div>
            <p className="text-xs font-bold text-blue-800 uppercase">
              {currentSubject === 'ENGLISH' ? 'English Done' : 'Maths Done'}
            </p>
            <p className="text-base font-black text-slate-900">
              {masteredCount} of {totalSkillsCount} Skills
            </p>
          </div>
        </div>
      </div>

      {/* Maths Puzzles Card */}
      <button
        type="button"
        onClick={() => {
          soundService.playTapSound();
          onNavigateTab('PUZZLES');
        }}
        className="w-full text-left bg-gradient-to-r from-purple-700 to-indigo-700 hover:from-purple-800 hover:to-indigo-800 rounded-3xl p-5 sm:p-6 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all cursor-pointer"
      >
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center text-3xl shrink-0">
            🧩
          </div>
          <div>
            <h3 className="text-xl font-black">Play Maths Puzzles</h3>
            <p className="text-sm text-purple-100 font-medium">
              Fun number games to keep your brain sharp every day!
            </p>
          </div>
        </div>
        <span className="px-5 py-2.5 rounded-2xl bg-amber-400 text-slate-950 font-black text-sm shrink-0 self-start sm:self-auto">
          Play Now →
        </span>
      </button>

      {/* Simple Learning Path Preview */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-black text-slate-900">
              {currentSubject === 'ENGLISH' ? 'My English Path' : 'My Maths Path'}
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              Tap a glowing step to keep learning!
            </p>
          </div>
          <button
            onClick={() => onNavigateTab('JOURNEY')}
            className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
          >
            See All Steps →
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 overflow-x-auto py-2">
          {subjectSkills.slice(0, 5).map((skill, idx) => {
            const skillState = student.skills[skill.id];
            const isMastered = skillState?.status === 'MASTERED';
            const isCurrent = skill.id === activeSkill.id;
            const isUpcoming = !isMastered && !isCurrent;

            return (
              <React.Fragment key={skill.id}>
                <button
                  type="button"
                  disabled={isUpcoming}
                  onClick={() => {
                    soundService.playTapSound();
                    onStartSkillLesson(skill.id);
                  }}
                  className={`flex flex-col items-center gap-1.5 min-w-[72px] text-center ${
                    isUpcoming ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer group'
                  }`}
                >
                  <div
                    className={`w-12 h-12 rounded-full flex items-center justify-center font-black text-lg shadow-sm transition-transform ${
                      isMastered
                        ? 'bg-emerald-500 text-white group-hover:scale-105'
                        : isCurrent
                        ? 'bg-amber-400 text-slate-950 ring-4 ring-amber-100 group-hover:scale-105'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {isMastered ? '✓' : isCurrent ? '▶' : '🔒'}
                  </div>
                  <span className="text-xs font-bold text-slate-700 max-w-[90px] truncate">
                    {skill.name}
                  </span>
                </button>
                {idx < 4 && (
                  <div
                    className={`h-1 flex-1 min-w-[14px] rounded-full ${
                      isMastered ? 'bg-emerald-400' : 'bg-slate-200'
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* My Real Class Rank (Privacy-Safe, Zero Peer Cheer Controls) */}
      <MyRankCard student={student} onNavigateTab={onNavigateTab} />
    </div>
  );
};

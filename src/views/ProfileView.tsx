import React, { useEffect, useState } from 'react';
import { Student, StudentSkill } from '../types';
import { soundService } from '../services/soundService';
import { FirestoreSyncCard } from '../components/FirestoreSyncCard';
import { puzzleStreakService } from '../services/puzzleStreakService';
import { authService, AuthUser } from '../services/authService';

interface ProfileViewProps {
  student: Student;
  authUser?: AuthUser | null;
  onResetDemo: () => void;
  onLogout: () => void;
  onToggleLanguage: (lang: 'English' | 'Hindi') => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  student,
  authUser,
  onLogout,
  onToggleLanguage,
}) => {
  const [teacherName, setTeacherName] = useState<string>(authUser?.assignedTeacherName || '');
  const [section, setSection] = useState<string>(authUser?.section || '');

  useEffect(() => {
    let cancelled = false;
    authService
      .getStudentMyTeacher()
      .then((res) => {
        if (cancelled) return;
        if (res.teacherName) setTeacherName(res.teacherName);
        if (res.section) setSection(res.section);
      })
      .catch(() => {
        // Keep initial authUser values
      });
    return () => {
      cancelled = true;
    };
  }, [authUser?.id, authUser?.assignedTeacherName, authUser?.section]);
  const masteredCount = (Object.values(student.skills || {}) as StudentSkill[]).filter(
    (s) => s.status === 'MASTERED'
  ).length;
  const streak = puzzleStreakService.getStreakData(student.id);

  const badges = [
    {
      icon: '🚀',
      title: 'First Steps',
      unlocked: (student.completedActivitiesCount ?? 0) >= 1,
      hint: 'Finish 1 lesson',
    },
    {
      icon: '⭐',
      title: 'Point Collector',
      unlocked: (student.creditPoints ?? 0) >= 100,
      hint: 'Earn 100 points',
    },
    {
      icon: '🧩',
      title: 'Puzzle Starter',
      unlocked: streak.totalPuzzlesSolved >= 1,
      hint: 'Solve 1 puzzle',
    },
    {
      icon: '🏆',
      title: 'Skill Star',
      unlocked: masteredCount >= 3,
      hint: 'Master 3 skills',
    },
  ];

  return (
    <div className="flex-1 w-full max-w-2xl mx-auto px-4 md:px-8 py-6 pb-28 flex flex-col gap-5">
      {/* Friendly Student Card */}
      <div className="bg-gradient-to-br from-blue-50 to-sky-50 rounded-3xl p-6 sm:p-7 border border-blue-200 shadow-xs flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
        <div className="w-20 h-20 rounded-3xl bg-white border-2 border-blue-200 shadow-sm flex items-center justify-center text-4xl shrink-0">
          👦
        </div>

        <div className="flex-1 space-y-1">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <h1 className="font-black text-2xl sm:text-3xl text-slate-900 tracking-tight">
              {student.name}
            </h1>
            <span className="px-3 py-0.5 bg-blue-600 text-white text-xs font-bold rounded-full">
              {student.grade}
              {section ? ` - ${section}` : ''}
            </span>
          </div>
          <p className="text-sm text-slate-600 font-semibold">
            {student.creditPoints ?? 0} Points • {student.completedActivitiesCount ?? 0} Lessons Done • {masteredCount} Skills Mastered
          </p>
          <p className="inline-flex items-center gap-1.5 mt-1.5 px-3 py-1 rounded-full bg-white border border-indigo-200 text-indigo-800 text-xs font-bold">
            <span className="material-symbols-outlined text-sm">school</span>
            <span>
              {teacherName ? `Class Teacher: ${teacherName}` : 'Teacher assignment pending'}
            </span>
          </p>
        </div>
      </div>

      {/* Achievements / Badges */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
        <h2 className="font-black text-lg text-slate-900 flex items-center gap-2">
          <span>🏅</span>
          <span>My Badges</span>
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {badges.map((badge) => (
            <div
              key={badge.title}
              className={`p-3.5 rounded-2xl border text-center transition-all ${
                badge.unlocked
                  ? 'bg-amber-50 border-amber-200 shadow-xs'
                  : 'bg-slate-50 border-slate-200 opacity-65'
              }`}
            >
              <div className="text-3xl mb-1">{badge.unlocked ? badge.icon : '🔒'}</div>
              <p className="text-xs font-black text-slate-900">{badge.title}</p>
              <p className="text-[10px] font-semibold text-slate-500 mt-0.5">
                {badge.unlocked ? 'Unlocked!' : badge.hint}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Simple Preferences */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
        <h2 className="font-black text-lg text-slate-900">My Settings</h2>

        <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-200 gap-3">
          <div>
            <p className="text-sm font-bold text-slate-900">Language</p>
            <p className="text-xs text-slate-500">Pick how you like to learn</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => onToggleLanguage('English')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-xl cursor-pointer ${
                student.language === 'English'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              English
            </button>
            <button
              onClick={() => onToggleLanguage('Hindi')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-xl cursor-pointer ${
                student.language === 'Hindi'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              हिंदी
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-200 gap-3">
          <div>
            <p className="text-sm font-bold text-slate-900">Read-Aloud Voice</p>
            <p className="text-xs text-slate-500">Tap to hear a friendly hello</p>
          </div>
          <button
            onClick={() =>
              soundService.speak(
                `Hi ${student.name}! You are doing a great job learning today!`,
                student.language
              )
            }
            className="px-4 py-2 bg-white border border-slate-200 hover:bg-blue-50 text-blue-600 text-xs font-bold rounded-xl flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">volume_up</span>
            <span>Listen</span>
          </button>
        </div>
      </div>

      {/* Friendly Cloud Progress Backup (keeps Firestore sync working) */}
      <FirestoreSyncCard student={student} />

      {/* Simple Logout */}
      <button
        onClick={() => {
          soundService.playTapSound();
          onLogout();
        }}
        className="w-full py-3.5 px-5 bg-white hover:bg-red-50 text-red-600 font-bold text-sm rounded-2xl border border-red-200 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs"
      >
        <span className="material-symbols-outlined text-lg">logout</span>
        <span>Log Out</span>
      </button>
    </div>
  );
};

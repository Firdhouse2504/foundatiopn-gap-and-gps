import React from 'react';
import { Student } from '../types';
import { soundService } from '../services/soundService';

interface ProfileViewProps {
  student: Student;
  onResetDemo: () => void;
  onLogout: () => void;
  onSwitchToParent: () => void;
  onSwitchToTeacher: () => void;
  onToggleLanguage: (lang: 'English' | 'Hindi') => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  student,
  onResetDemo,
  onLogout,
  onSwitchToParent,
  onSwitchToTeacher,
  onToggleLanguage,
}) => {
  return (
    <div className="flex-1 w-full max-w-2xl mx-auto px-4 md:px-8 py-6 pb-28 flex flex-col gap-6">
      {/* Profile Header */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border-2 border-slate-200 shadow-sm bg-slate-50 shrink-0">
          <img
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuCj2gs-xW8q2JYmng-y1SzZ00ja_dc50GIBdKd5qxMfd5JVmQe4udZ9k-J1fJ_C0xjSe2UYF6ZN-ZziKUh1mg8gkZIIulAQt3gY2dVqEEjXVSy5zDNqkF8jOw_-L21uSUDWZaaDJ372smMA5H2crLq4XDZxDPd4X2rDEJ538t_OT8nz8NZTD_6_3ZUbFbnHQCMyc_ChMwRgP2RiVpw3qietSx8bikRKBgfiEfCjuYuZqv_Ju7NNHHKn"
            alt="Student Avatar"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex-1">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-1">
            <h1 className="font-black text-2xl sm:text-3xl text-slate-900 tracking-tight">
              {student.name}
            </h1>
            <span className="px-3 py-0.5 bg-blue-50 text-blue-700 text-xs font-bold rounded-full border border-blue-100">
              {student.grade}
            </span>
          </div>
          <p className="text-sm text-slate-600 mb-4 font-medium">
            Language: <span className="font-bold text-blue-600">{student.language}</span>
          </p>

          <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
            <button
              onClick={onSwitchToParent}
              className="px-4 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-bold rounded-xl border border-blue-200 transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <span className="material-symbols-outlined text-[16px]">family_restroom</span>
              <span>Open Parent View</span>
            </button>
            <button
              onClick={onSwitchToTeacher}
              className="px-4 py-2 bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <span className="material-symbols-outlined text-[16px]">school</span>
              <span>Teacher View</span>
            </button>
          </div>
        </div>
      </div>

      {/* Credit Points & Rewards Card */}
      <div className="bg-gradient-to-br from-amber-500/10 via-yellow-500/5 to-amber-500/10 rounded-3xl p-6 sm:p-7 border-2 border-amber-200 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-400 to-yellow-300 text-slate-950 flex items-center justify-center text-2xl font-black shadow-sm">
              🪙
            </div>
            <div>
              <h3 className="font-black text-xl text-slate-900 leading-tight">
                Credit Points Bank
              </h3>
              <p className="text-xs font-bold text-amber-800 uppercase tracking-wider">
                Learning Rewards & Gamification
              </p>
            </div>
          </div>
          <div className="text-right">
            <span className="text-3xl font-black text-slate-900 leading-none">
              {student.creditPoints ?? 120}
            </span>
            <p className="text-[11px] font-bold text-amber-800 uppercase tracking-wider mt-0.5">
              Total Credits
            </p>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-slate-700 font-medium mb-4">
          You earn Credit Points every time you solve a math problem correctly! Use your credits to unlock new learning avatars and achievement trophies.
        </p>

        {/* Earning Rules Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 bg-white rounded-2xl border border-amber-200 text-center shadow-xs">
            <p className="font-black text-lg text-amber-600">+10</p>
            <p className="text-[11px] font-bold text-slate-600">Correct Practice</p>
          </div>
          <div className="p-3 bg-white rounded-2xl border border-amber-200 text-center shadow-xs">
            <p className="font-black text-lg text-amber-600">+15</p>
            <p className="text-[11px] font-bold text-slate-600">Diagnostic Check</p>
          </div>
          <div className="p-3 bg-white rounded-2xl border border-amber-200 text-center shadow-xs">
            <p className="font-black text-lg text-amber-600">+50</p>
            <p className="text-[11px] font-bold text-slate-600">Challenge Pass</p>
          </div>
          <div className="p-3 bg-white rounded-2xl border border-amber-200 text-center shadow-xs">
            <p className="font-black text-lg text-amber-600">+100</p>
            <p className="text-[11px] font-bold text-slate-600">Skill Mastered</p>
          </div>
        </div>
      </div>

      {/* Settings Section */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-bold text-lg text-slate-900 mb-2">
          Settings & Preferences
        </h3>

        {/* Language Switch */}
        <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <span className="material-symbols-outlined text-xl">translate</span>
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Learning Language</p>
              <p className="text-xs text-slate-500 font-medium">Current: {student.language}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => onToggleLanguage('English')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                student.language === 'English'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              English
            </button>
            <button
              onClick={() => onToggleLanguage('Hindi')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                student.language === 'Hindi'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              हिंदी
            </button>
          </div>
        </div>

        {/* Audio Narration Test */}
        <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
              <span className="material-symbols-outlined text-xl">volume_up</span>
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Voice Narration & Audio</p>
              <p className="text-xs text-slate-500 font-medium">Child-friendly text-to-speech</p>
            </div>
          </div>
          <button
            onClick={() =>
              soundService.speak(
                'Personal Learning GPS is ready to guide your learning!',
                student.language
              )
            }
            className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-blue-600 text-xs font-bold rounded-xl transition-colors flex items-center gap-1 cursor-pointer shadow-xs"
          >
            <span className="material-symbols-outlined text-sm">play_arrow</span>
            <span>Test Voice</span>
          </button>
        </div>
      </div>

      {/* Demo Controls & Account Action */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200 shadow-sm space-y-3">
        <h3 className="font-bold text-lg text-slate-900 mb-2">
          App Management
        </h3>

        {/* Reset Demo Data */}
        <button
          onClick={() => {
            soundService.playSuccessChime();
            onResetDemo();
          }}
          className="w-full py-3.5 px-4 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-sm rounded-2xl border border-blue-200 transition-colors flex items-center justify-between cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-xl">restart_alt</span>
            <span>Reset Demo State (Rahul - Class 5)</span>
          </div>
          <span className="text-xs bg-white px-2.5 py-0.5 rounded-md font-bold text-blue-800 border border-blue-100">Demo</span>
        </button>

        {/* Logout / Switch Account */}
        <button
          onClick={() => {
            soundService.playTapSound();
            onLogout();
          }}
          className="w-full py-3.5 px-4 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-sm rounded-2xl border border-red-200 transition-colors flex items-center justify-between cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-xl">logout</span>
            <span>Logout / Change Student</span>
          </div>
          <span className="material-symbols-outlined text-sm">chevron_right</span>
        </button>
      </div>
    </div>
  );
};


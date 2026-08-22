import React, { useState } from 'react';
import { Student, UserRole, SubjectType } from '../types';
import { soundService } from '../services/soundService';

interface HeaderProps {
  student?: Student;
  userRole?: UserRole;
  onRoleChange?: (role: UserRole) => void;
  onUpdateRole?: (role: UserRole) => void;
  language?: 'English' | 'Hindi';
  onToggleLanguage: (lang: 'English' | 'Hindi') => void;
  onNavigateHome?: () => void;
  activeSubject?: SubjectType;
  onSwitchSubject?: (subject: SubjectType) => void;
}

export const Header: React.FC<HeaderProps> = ({
  student,
  userRole = 'CHILD',
  onRoleChange,
  onUpdateRole,
  language = 'English',
  onToggleLanguage,
  onNavigateHome,
  activeSubject = 'MATH',
  onSwitchSubject,
}) => {
  const [showRoleMenu, setShowRoleMenu] = useState(false);
  const [showLangMenu, setShowLangMenu] = useState(false);

  const currentRole = userRole || student?.viewMode || 'CHILD';
  const currentLang = language || student?.language || 'English';
  const currentSubject = activeSubject || student?.activeSubject || 'MATH';

  const handleSelectRole = (role: UserRole) => {
    soundService.playTapSound();
    if (onRoleChange) onRoleChange(role);
    if (onUpdateRole) onUpdateRole(role);
    setShowRoleMenu(false);
  };

  const handleToggleSubject = (subject: SubjectType) => {
    soundService.playTapSound();
    if (onSwitchSubject) {
      onSwitchSubject(subject);
    }
  };

  return (
    <header className="bg-white border-b border-slate-200 px-3 sm:px-6 md:px-8 py-3 flex justify-between items-center shadow-sm sticky top-0 z-40">
      {/* Brand */}
      <div 
        onClick={() => {
          if (onNavigateHome) {
            soundService.playTapSound();
            onNavigateHome();
          }
        }}
        className="flex items-center space-x-2.5 sm:space-x-3 cursor-pointer group shrink-0"
      >
        <div className="bg-blue-600 w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shadow-sm shadow-blue-200 group-hover:bg-blue-700 transition-colors">
          <div className="text-white font-black text-lg sm:text-xl tracking-tighter">G</div>
        </div>
        <div>
          <span className="text-base sm:text-xl font-bold text-slate-800 tracking-tight block leading-tight">
            Learning <span className="text-blue-600 font-extrabold">GPS</span>
          </span>
          <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
            {currentRole === 'CHILD'
              ? 'Learner'
              : currentRole === 'PARENT'
              ? 'Parent'
              : 'Teacher'}
          </span>
        </div>
      </div>

      {/* Subject Switcher Segmented Control */}
      {onSwitchSubject && (
        <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200 shadow-inner">
          <button
            onClick={() => handleToggleSubject('MATH')}
            className={`px-3 sm:px-4 py-1.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer ${
              currentSubject === 'MATH'
                ? 'bg-blue-600 text-white shadow-xs scale-[1.02]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>🔢</span>
            <span className="hidden sm:inline">Math</span>
          </button>

          <button
            onClick={() => handleToggleSubject('ENGLISH')}
            className={`px-3 sm:px-4 py-1.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer ${
              currentSubject === 'ENGLISH'
                ? 'bg-indigo-600 text-white shadow-xs scale-[1.02]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>📖</span>
            <span className="hidden sm:inline">English Grammar</span>
            <span className="sm:hidden">Grammar</span>
          </button>
        </div>
      )}

      {/* Right Controls */}
      <div className="flex items-center space-x-2 sm:space-x-3">
        {/* Credit Points Badge for Learner */}
        {currentRole === 'CHILD' && (
          <div
            id="header-credit-points"
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-gradient-to-r from-amber-50 to-yellow-50 hover:from-amber-100 hover:to-yellow-100 border border-amber-200/80 rounded-xl text-xs font-black text-amber-900 shadow-xs transition-all cursor-default"
            title="Credit Points: Earn points each time you get a correct answer!"
          >
            <span className="text-sm sm:text-base leading-none">🪙</span>
            <span className="font-black text-slate-900">{student?.creditPoints ?? 120}</span>
            <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wide hidden md:inline">Credits</span>
          </div>
        )}

        {/* Language Switcher Button */}
        <div className="relative">
          <button
            onClick={() => {
              soundService.playTapSound();
              setShowLangMenu(!showLangMenu);
              setShowRoleMenu(false);
            }}
            className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 transition-all cursor-pointer"
            aria-label="Language options"
          >
            <span className="material-symbols-outlined text-[16px] text-slate-500">language</span>
            <span className="hidden sm:inline">{currentLang}</span>
            <span className="material-symbols-outlined text-[14px] text-slate-400">expand_more</span>
          </button>

          {showLangMenu && (
            <div className="absolute right-0 mt-2 w-36 bg-white rounded-2xl border border-slate-200 shadow-lg py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
              <button
                onClick={() => {
                  onToggleLanguage('English');
                  setShowLangMenu(false);
                }}
                className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-50 transition-colors ${
                  currentLang === 'English' ? 'text-blue-600 font-bold bg-blue-50/50' : 'text-slate-700'
                }`}
              >
                <span>English</span>
                {currentLang === 'English' && <span className="material-symbols-outlined text-sm text-blue-600">check</span>}
              </button>
              <button
                onClick={() => {
                  onToggleLanguage('Hindi');
                  setShowLangMenu(false);
                }}
                className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-50 transition-colors ${
                  currentLang === 'Hindi' ? 'text-blue-600 font-bold bg-blue-50/50' : 'text-slate-700'
                }`}
              >
                <span>हिंदी (Hindi)</span>
                {currentLang === 'Hindi' && <span className="material-symbols-outlined text-sm text-blue-600">check</span>}
              </button>
            </div>
          )}
        </div>

        {/* User Info & Role Switcher */}
        <div className="relative">
          <button
            onClick={() => {
              soundService.playTapSound();
              setShowRoleMenu(!showRoleMenu);
              setShowLangMenu(false);
            }}
            className="flex items-center space-x-2 sm:space-x-3 p-1 hover:bg-slate-50 rounded-2xl border border-transparent hover:border-slate-200 transition-all text-left cursor-pointer"
            aria-label="User role switcher"
          >
            <div className="text-right hidden sm:block">
              <p className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
                {currentRole === 'CHILD' ? (student?.name || 'Rahul') : currentRole === 'PARENT' ? 'Parent' : 'Teacher'}
              </p>
              <p className="text-[10px] text-slate-500">
                {student?.grade || 'Class 5'}
              </p>
            </div>

            <div className="w-9 h-9 sm:w-10 sm:h-10 bg-orange-100 rounded-2xl border-2 border-orange-400 flex items-center justify-center overflow-hidden shadow-sm shrink-0">
              <span className="text-lg sm:text-xl">👦</span>
            </div>
          </button>

          {showRoleMenu && (
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-3xl border border-slate-200 shadow-xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
              <div className="px-3 py-2 border-b border-slate-100">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Switch View Mode</p>
              </div>

              <div className="space-y-1 mt-1">
                <button
                  onClick={() => handleSelectRole('CHILD')}
                  className={`w-full text-left px-3 py-2.5 rounded-2xl text-xs flex items-center gap-3 transition-colors ${
                    currentRole === 'CHILD' ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-lg">👦</span>
                  <div>
                    <p className="font-bold">Child Learner</p>
                    <p className="text-[10px] text-slate-400 font-normal">Interactive GPS path</p>
                  </div>
                </button>

                <button
                  onClick={() => handleSelectRole('PARENT')}
                  className={`w-full text-left px-3 py-2.5 rounded-2xl text-xs flex items-center gap-3 transition-colors ${
                    currentRole === 'PARENT' ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-lg">👨‍👩‍👧</span>
                  <div>
                    <p className="font-bold">Parent Dashboard</p>
                    <p className="text-[10px] text-slate-400 font-normal">Weekly progress & home activity</p>
                  </div>
                </button>

                <button
                  onClick={() => handleSelectRole('TEACHER')}
                  className={`w-full text-left px-3 py-2.5 rounded-2xl text-xs flex items-center gap-3 transition-colors ${
                    currentRole === 'TEACHER' ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-lg">👩‍🏫</span>
                  <div>
                    <p className="font-bold">Teacher Class View</p>
                    <p className="text-[10px] text-slate-400 font-normal">Foundational gaps & analytics</p>
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

import React, { useState } from 'react';
import { Student, UserRole, SubjectType } from '../types';
import { soundService } from '../services/soundService';
import { AutoSaveIndicator } from './AutoSaveIndicator';

interface HeaderProps {
  student?: Student;
  userRole?: UserRole;
  language?: 'English' | 'Hindi';
  onToggleLanguage: (lang: 'English' | 'Hindi') => void;
  onNavigateHome?: () => void;
  onOpenProfile?: () => void;
  onLogout?: () => void;
  activeSubject?: SubjectType;
  onSwitchSubject?: (subject: SubjectType) => void;
}

export const Header: React.FC<HeaderProps> = ({
  student,
  userRole = 'CHILD',
  language = 'English',
  onToggleLanguage,
  onNavigateHome,
  onOpenProfile,
  onLogout,
  activeSubject = 'MATH',
  onSwitchSubject,
}) => {
  const [showLangMenu, setShowLangMenu] = useState(false);

  const currentRole = userRole || student?.viewMode || 'CHILD';
  const currentLang = language || student?.language || 'English';
  const currentSubject = activeSubject || student?.activeSubject || 'MATH';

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
            <span className="hidden sm:inline">Maths</span>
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
            <span className="hidden sm:inline">English</span>
            <span className="sm:hidden">English</span>
          </button>
        </div>
      )}

      {/* Right Controls */}
      <div className="flex items-center space-x-2 sm:space-x-3">
        {/* Automatic Save Status & Credit Points Badge for Learner */}
        {currentRole === 'CHILD' && (
          <>
            <AutoSaveIndicator />
            <div
              id="header-credit-points"
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-gradient-to-r from-amber-50 to-yellow-50 hover:from-amber-100 hover:to-yellow-100 border border-amber-200/80 rounded-xl text-xs font-black text-amber-900 shadow-xs transition-all cursor-default"
              title="Your learning points!"
            >
              <span className="text-sm sm:text-base leading-none">⭐</span>
              <span className="font-black text-slate-900">{student?.creditPoints ?? 0}</span>
              <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wide hidden md:inline">Points</span>
            </div>
          </>
        )}

        {/* Language Switcher Button */}
        <div className="relative">
          <button
            onClick={() => {
              soundService.playTapSound();
              setShowLangMenu(!showLangMenu);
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

        {/* Clickable Profile Button & Logout */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => {
              soundService.playTapSound();
              onOpenProfile?.();
            }}
            className="flex items-center space-x-2 sm:space-x-2.5 p-1 pr-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-indigo-50/70 hover:border-indigo-300 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            title={`Open ${
              currentRole === 'CHILD'
                ? 'Student'
                : currentRole === 'PARENT'
                ? 'Parent'
                : 'Class Teacher'
            } profile`}
            aria-label="Open profile"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 bg-orange-100 rounded-xl border-2 border-orange-300 flex items-center justify-center shrink-0">
              <span className="text-base sm:text-lg">
                {currentRole === 'TEACHER' ? '👩‍🏫' : currentRole === 'PARENT' ? '👨‍👩‍👧' : '👦'}
              </span>
            </div>
            <div className="text-left hidden sm:block">
              <p className="text-xs font-bold text-slate-900 leading-tight truncate max-w-[120px]">
                {student?.name || 'User'}
              </p>
              <p
                className={`text-[10px] font-black uppercase tracking-wider leading-tight ${
                  currentRole === 'TEACHER'
                    ? 'text-amber-700'
                    : currentRole === 'PARENT'
                    ? 'text-emerald-700'
                    : 'text-blue-700'
                }`}
              >
                {currentRole === 'CHILD'
                  ? 'Student'
                  : currentRole === 'PARENT'
                  ? 'Parent'
                  : 'Class Teacher'}
              </p>
            </div>
            <span className="material-symbols-outlined text-[16px] text-slate-400 hidden sm:inline">
              chevron_right
            </span>
          </button>

          {onLogout && (
            <button
              onClick={() => {
                soundService.playTapSound();
                onLogout();
              }}
              className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-white hover:bg-red-50 border border-slate-200 hover:border-red-200 text-slate-600 hover:text-red-600 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer shrink-0"
              title="Log out"
              aria-label="Log out"
            >
              <span className="material-symbols-outlined text-[16px]">logout</span>
              <span className="hidden md:inline">Logout</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

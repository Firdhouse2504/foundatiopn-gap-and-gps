import React, { useEffect, useState } from 'react';
import { Student, UserRole, SubjectType } from '../types';
import { soundService } from '../services/soundService';
import { AutoSaveIndicator } from './AutoSaveIndicator';

interface HeaderProps {
  student?: Student;
  userRole?: UserRole;
  photoURL?: string;
  language?: 'English' | 'Hindi';
  onToggleLanguage: (lang: 'English' | 'Hindi') => void;
  onNavigateHome?: () => void;
  onOpenProfile?: () => void;
  isProfileOpen?: boolean;
  onLogout?: () => void;
  activeSubject?: SubjectType;
  onSwitchSubject?: (subject: SubjectType) => void;
}

export const Header: React.FC<HeaderProps> = ({
  student,
  userRole = 'CHILD',
  photoURL,
  language = 'English',
  onToggleLanguage,
  onNavigateHome,
  onOpenProfile,
  isProfileOpen = false,
  onLogout,
  activeSubject = 'MATH',
  onSwitchSubject,
}) => {
  const [showLangMenu, setShowLangMenu] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const safePhotoURL =
    typeof photoURL === 'string' && photoURL.trim().startsWith('https://') && photoURL.trim().length <= 512
      ? photoURL.trim()
      : null;

  useEffect(() => {
    setAvatarFailed(false);
  }, [safePhotoURL]);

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
    <header className="bg-white border-b border-slate-200 px-2.5 sm:px-5 md:px-8 py-2.5 sm:py-3 flex justify-between items-center gap-2 shadow-sm sticky top-0 z-40">
      {/* Brand */}
      <button
        type="button"
        onClick={() => {
          if (onNavigateHome) {
            soundService.playTapSound();
            onNavigateHome();
          }
        }}
        className="flex items-center space-x-2 sm:space-x-3 cursor-pointer group shrink-0 text-left"
        aria-label="Go to Dashboard"
      >
        <div className="bg-blue-600 w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shadow-sm shadow-blue-200 group-hover:bg-blue-700 transition-colors shrink-0">
          <div className="text-white font-black text-lg sm:text-xl tracking-tighter">G</div>
        </div>
        <div className="hidden sm:block">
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
      </button>

      {/* Subject Switcher Segmented Control */}
      {onSwitchSubject && (
        <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200 shadow-inner shrink-0">
          <button
            type="button"
            onClick={() => handleToggleSubject('MATH')}
            className={`px-2 sm:px-3.5 py-1.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1 transition-all cursor-pointer ${
              currentSubject === 'MATH'
                ? 'bg-blue-600 text-white shadow-xs scale-[1.02]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
            aria-label="Maths"
          >
            <span>🔢</span>
            <span className="hidden md:inline">Maths</span>
          </button>

          <button
            type="button"
            onClick={() => handleToggleSubject('ENGLISH')}
            className={`px-2 sm:px-3.5 py-1.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1 transition-all cursor-pointer ${
              currentSubject === 'ENGLISH'
                ? 'bg-indigo-600 text-white shadow-xs scale-[1.02]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
            aria-label="English"
          >
            <span>📖</span>
            <span className="hidden md:inline">English</span>
          </button>
        </div>
      )}

      {/* Right Controls */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {/* Automatic Save Status (lg+) & Credit Points Badge for Learner */}
        {currentRole === 'CHILD' && (
          <>
            <div className="hidden lg:inline-flex">
              <AutoSaveIndicator />
            </div>
            <div
              id="header-credit-points"
              className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 bg-gradient-to-r from-amber-50 to-yellow-50 border border-amber-200/80 rounded-xl text-xs font-black text-amber-900 shadow-xs cursor-default shrink-0"
              title="Your learning points!"
            >
              <span className="text-sm leading-none">⭐</span>
              <span className="font-black text-slate-900">{student?.creditPoints ?? 0}</span>
              <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wide hidden xl:inline">
                Points
              </span>
            </div>
          </>
        )}

        {/* Language Switcher Button */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              soundService.playTapSound();
              setShowLangMenu(!showLangMenu);
            }}
            className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 transition-all cursor-pointer"
            aria-label="Language options"
          >
            <span className="material-symbols-outlined text-[16px] text-slate-500">language</span>
            <span className="hidden lg:inline">{currentLang}</span>
            <span className="material-symbols-outlined text-[14px] text-slate-400 hidden sm:inline">
              expand_more
            </span>
          </button>

          {showLangMenu && (
            <div className="absolute right-0 mt-2 w-36 bg-white rounded-2xl border border-slate-200 shadow-lg py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
              <button
                type="button"
                onClick={() => {
                  onToggleLanguage('English');
                  setShowLangMenu(false);
                }}
                className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-50 transition-colors cursor-pointer ${
                  currentLang === 'English' ? 'text-blue-600 font-bold bg-blue-50/50' : 'text-slate-700'
                }`}
              >
                <span>English</span>
                {currentLang === 'English' && (
                  <span className="material-symbols-outlined text-sm text-blue-600">check</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleLanguage('Hindi');
                  setShowLangMenu(false);
                }}
                className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-50 transition-colors cursor-pointer ${
                  currentLang === 'Hindi' ? 'text-blue-600 font-bold bg-blue-50/50' : 'text-slate-700'
                }`}
              >
                <span>हिंदी (Hindi)</span>
                {currentLang === 'Hindi' && (
                  <span className="material-symbols-outlined text-sm text-blue-600">check</span>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Clickable Profile Button (Visible on Desktop & Mobile for ALL roles) */}
        <button
          id="header-profile-button"
          type="button"
          onClick={() => {
            soundService.playTapSound();
            onOpenProfile?.();
          }}
          aria-label="Open Profile"
          aria-current={isProfileOpen ? 'page' : undefined}
          title={`Open ${
            currentRole === 'CHILD'
              ? 'Student'
              : currentRole === 'PARENT'
              ? 'Parent'
              : 'Class Teacher'
          } Profile`}
          className={`flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-2xl border transition-all cursor-pointer shrink-0 focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
            isProfileOpen
              ? 'bg-blue-600 border-blue-700 text-white shadow-sm'
              : 'border-blue-200 bg-blue-50/70 hover:bg-blue-100 hover:border-blue-300 text-slate-900'
          }`}
        >
          <span
            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl border flex items-center justify-center shrink-0 text-sm sm:text-base overflow-hidden ${
              isProfileOpen
                ? 'bg-white/20 border-white/40 text-white'
                : 'bg-white border-blue-200 text-blue-700'
            }`}
          >
            {safePhotoURL && !avatarFailed ? (
              <img
                src={safePhotoURL}
                alt="Profile"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
              />
            ) : currentRole === 'TEACHER' ? (
              '👩‍🏫'
            ) : currentRole === 'PARENT' ? (
              '👨‍👩‍👧'
            ) : (
              '👦'
            )}
          </span>
          <span className="text-left leading-tight">
            <span
              className={`block text-[11px] sm:text-xs font-black whitespace-nowrap ${
                isProfileOpen ? 'text-white' : 'text-slate-900'
              }`}
            >
              Profile
            </span>
            <span
              className={`hidden md:block text-[10px] font-bold truncate max-w-[110px] ${
                isProfileOpen ? 'text-blue-100' : 'text-blue-700'
              }`}
            >
              {student?.name ||
                (currentRole === 'CHILD'
                  ? 'Student'
                  : currentRole === 'PARENT'
                  ? 'Parent'
                  : 'Class Teacher')}
            </span>
          </span>
        </button>

        {onLogout && (
          <button
            type="button"
            onClick={() => {
              soundService.playTapSound();
              onLogout();
            }}
            className="px-2 sm:px-3 py-1.5 rounded-xl bg-white hover:bg-red-50 border border-slate-200 hover:border-red-200 text-slate-600 hover:text-red-600 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer shrink-0"
            title="Log out"
            aria-label="Log out"
          >
            <span className="material-symbols-outlined text-[16px]">logout</span>
            <span className="hidden xl:inline">Logout</span>
          </button>
        )}
      </div>
    </header>
  );
};


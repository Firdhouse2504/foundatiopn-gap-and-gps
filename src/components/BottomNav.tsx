import React from 'react';
import { NavigationTab } from '../types';
import { soundService } from '../services/soundService';

interface BottomNavProps {
  activeTab?: NavigationTab;
  currentTab?: NavigationTab;
  onTabChange?: (tab: NavigationTab) => void;
  onSelectTab?: (tab: NavigationTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  currentTab,
  onTabChange,
  onSelectTab,
}) => {
  const selectedTab = currentTab || activeTab || 'HOME';

  const handleTabClick = (tab: NavigationTab) => {
    soundService.playTapSound();
    if (onTabChange) onTabChange(tab);
    if (onSelectTab) onSelectTab(tab);
  };

  const tabs: { id: NavigationTab; label: string; shortLabel: string; emoji: string }[] = [
    { id: 'HOME', label: 'Home', shortLabel: 'Home', emoji: '🏠' },
    { id: 'LEARN', label: 'Learn', shortLabel: 'Learn', emoji: '📖' },
    { id: 'PRACTICE', label: 'Practice', shortLabel: 'Practice', emoji: '✏️' },
    { id: 'PUZZLES', label: 'Maths Puzzles', shortLabel: 'Puzzles', emoji: '🧩' },
    { id: 'JOURNEY', label: 'My Progress', shortLabel: 'Progress', emoji: '⭐' },
    { id: 'PROFILE', label: 'My Profile', shortLabel: 'Profile', emoji: '😊' },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-blue-100 px-2 sm:px-6 py-2 shadow-lg max-w-4xl mx-auto md:rounded-t-3xl pb-safe">
      <div className="flex justify-between items-center max-w-3xl mx-auto gap-1">
        {tabs.map((tab) => {
          const isActive = selectedTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleTabClick(tab.id)}
              className={`flex-1 flex flex-col items-center space-y-0.5 py-1.5 px-1 sm:px-2 rounded-2xl transition-all duration-150 cursor-pointer ${
                isActive
                  ? 'text-blue-700 bg-blue-100/80 font-black scale-[1.03]'
                  : 'text-slate-500 hover:text-blue-600 hover:bg-slate-50 font-bold'
              }`}
              aria-label={tab.label}
            >
              <span className="text-xl sm:text-2xl leading-none">{tab.emoji}</span>
              <span className="text-[10px] sm:text-[11px] font-bold tracking-tight whitespace-nowrap sm:hidden">
                {tab.shortLabel}
              </span>
              <span className="text-[11px] font-bold tracking-tight whitespace-nowrap hidden sm:inline">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};


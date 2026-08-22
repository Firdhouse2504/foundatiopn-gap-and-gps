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

  const tabs: { id: NavigationTab; label: string; emoji: string; icon: string }[] = [
    { id: 'HOME', label: 'Home', emoji: '🏠', icon: 'home' },
    { id: 'LEARN', label: 'Learn', emoji: '📖', icon: 'school' },
    { id: 'PRACTICE', label: 'Practice', emoji: '✏️', icon: 'psychology' },
    { id: 'PUZZLES', label: 'Puzzles', emoji: '🧩', icon: 'extension' },
    { id: 'JOURNEY', label: 'Journey', emoji: '🗺️', icon: 'map' },
    { id: 'PROFILE', label: 'Profile', emoji: '👤', icon: 'person' },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 sm:px-12 py-2.5 shadow-sm max-w-4xl mx-auto md:rounded-t-3xl pb-safe">
      <div className="flex justify-between items-center max-w-2xl mx-auto">
        {tabs.map((tab) => {
          const isActive = selectedTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleTabClick(tab.id)}
              className={`flex flex-col items-center space-y-0.5 py-1 px-3 rounded-2xl transition-all duration-150 ${
                isActive
                  ? 'text-blue-600 bg-blue-50/80 font-black scale-105'
                  : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50 font-bold'
              }`}
              aria-label={tab.label}
            >
              <span className="text-xl sm:text-2xl leading-none">{tab.emoji}</span>
              <span className="text-[10px] font-black uppercase tracking-widest">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};


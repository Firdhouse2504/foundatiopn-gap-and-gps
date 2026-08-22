import React from 'react';
import { Student, StudentSkill, SubjectType } from '../types';
import { getSkillsForSubject } from '../data/skillsData';
import { soundService } from '../services/soundService';

interface JourneyViewProps {
  student: Student;
  onSelectSkill: (skillId: string) => void;
  onSwitchSubject?: (subject: SubjectType) => void;
}

export const JourneyView: React.FC<JourneyViewProps> = ({
  student,
  onSelectSkill,
  onSwitchSubject,
}) => {
  const currentSubject = student.activeSubject || 'MATH';
  const subjectSkills = getSkillsForSubject(currentSubject);
  const reversedSkills = [...subjectSkills].reverse();

  const subjectSkillIds = subjectSkills.map((s) => s.id);
  const subjectSkillsList: StudentSkill[] = (Object.values(student.skills) as StudentSkill[]).filter((s) =>
    subjectSkillIds.includes(s.skillId)
  );

  const masteredCount = subjectSkillsList.filter((s) => s.status === 'MASTERED').length;
  const activeSkill =
    subjectSkills.find((s) => s.id === student.activeSkillId) ||
    subjectSkills.find((s) => student.skills[s.id]?.status === 'LEARNING') ||
    subjectSkills[0];

  const handleToggleSubject = (subject: SubjectType) => {
    soundService.playTapSound();
    if (onSwitchSubject) {
      onSwitchSubject(subject);
    }
  };

  return (
    <div className="flex-1 w-full max-w-3xl mx-auto px-4 md:px-8 py-6 pb-28 flex flex-col items-center">
      {/* Title & Subtitle */}
      <div className="text-center mb-6 w-full flex flex-col items-center">
        <h2 className="text-3xl sm:text-4xl font-black text-slate-900 mb-1 tracking-tight">
          Learning GPS Map 🗺️
        </h2>
        <p className="text-base text-slate-600 font-medium">
          {currentSubject === 'ENGLISH'
            ? 'English Grammar Progression: Basic ➔ Intermediate ➔ Advance'
            : 'Foundational Math Step-by-Step Mastery Path'}
        </p>

        {/* Subject Switcher Pill on Journey */}
        <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200 shadow-inner mt-4">
          <button
            onClick={() => handleToggleSubject('MATH')}
            className={`px-4 py-2 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer ${
              currentSubject === 'MATH'
                ? 'bg-blue-600 text-white shadow-xs scale-[1.02]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>🔢</span>
            <span>Math Roadmap</span>
          </button>
          <button
            onClick={() => handleToggleSubject('ENGLISH')}
            className={`px-4 py-2 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer ${
              currentSubject === 'ENGLISH'
                ? 'bg-indigo-600 text-white shadow-xs scale-[1.02]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>📖</span>
            <span>English Grammar (Basic-to-Advance)</span>
          </button>
        </div>

        {/* Level Progression Indicator Pills */}
        {currentSubject === 'ENGLISH' && (
          <div className="flex items-center gap-2 mt-4 flex-wrap justify-center">
            <span className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-bold flex items-center gap-1">
              <span>🌱</span> Level 1: Basic
            </span>
            <span className="text-slate-300">➔</span>
            <span className="px-3 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-full text-xs font-bold flex items-center gap-1">
              <span>🚀</span> Level 2: Intermediate
            </span>
            <span className="text-slate-300">➔</span>
            <span className="px-3 py-1 bg-purple-50 text-purple-700 border border-purple-200 rounded-full text-xs font-bold flex items-center gap-1">
              <span>👑</span> Level 3: Advance
            </span>
          </div>
        )}

        {/* Summary Badges */}
        <div className="mt-4 inline-flex items-center gap-3 bg-white px-5 py-2.5 rounded-2xl border border-slate-200 shadow-sm">
          <span className="text-xs font-bold text-green-700 flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-green-500 inline-block"></span>
            <span>
              {masteredCount} of {subjectSkills.length} Mastered
            </span>
          </span>
          <span className="text-slate-300">•</span>
          <span
            className={`text-xs font-bold flex items-center gap-1.5 ${
              currentSubject === 'ENGLISH' ? 'text-indigo-600' : 'text-blue-600'
            }`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full inline-block animate-pulse ${
                currentSubject === 'ENGLISH' ? 'bg-indigo-600' : 'bg-blue-600'
              }`}
            ></span>
            <span>Current: {activeSkill.name}</span>
          </span>
        </div>
      </div>

      {/* The Journey Map Vertical Roadmap */}
      <div className="relative py-8 flex flex-col items-center space-y-16 sm:space-y-20 w-full max-w-md">
        {/* Background Path Line */}
        <div
          className={`absolute top-4 bottom-4 w-1.5 left-1/2 -translate-x-1/2 z-0 rounded-full ${
            currentSubject === 'ENGLISH' ? 'bg-indigo-100' : 'bg-slate-200'
          }`}
        />

        {reversedSkills.map((skill, index) => {
          const studentSkill = student.skills[skill.id];
          const isMastered = studentSkill?.status === 'MASTERED';
          const isCurrent = skill.id === student.activeSkillId && !isMastered;
          const isLocked = studentSkill?.status === 'LOCKED' && !isMastered;

          // Alternate left / right offset like Stitch design
          const offsetClass =
            index % 2 === 0
              ? 'transform sm:-translate-x-12 -translate-x-6'
              : 'transform sm:translate-x-12 translate-x-6';

          return (
            <div
              key={skill.id}
              className={`relative z-10 flex flex-col items-center group w-full ${
                isLocked ? 'opacity-60' : ''
              } ${isCurrent || isMastered ? offsetClass : ''}`}
            >
              {/* Node Icon Circle */}
              {isMastered ? (
                <button
                  onClick={() => {
                    soundService.playSuccessChime();
                    onSelectSkill(skill.id);
                  }}
                  className="w-16 h-16 sm:w-20 sm:h-20 bg-green-500 text-white rounded-full border-4 border-white flex items-center justify-center shadow-lg shadow-green-200 mb-2 hover:scale-105 active:scale-95 transition-all cursor-pointer"
                  aria-label={`${skill.name} Mastered`}
                >
                  <span className="text-2xl sm:text-3xl font-black">✓</span>
                </button>
              ) : isCurrent ? (
                <button
                  onClick={() => {
                    soundService.playSuccessChime();
                    onSelectSkill(skill.id);
                  }}
                  className={`w-20 h-20 sm:w-24 sm:h-24 text-white rounded-full border-4 border-white flex items-center justify-center shadow-xl mb-2 hover:scale-105 active:scale-95 transition-all animate-pulse cursor-pointer ${
                    currentSubject === 'ENGLISH'
                      ? 'bg-indigo-600 shadow-indigo-200 ring-8 ring-indigo-100'
                      : 'bg-orange-500 shadow-orange-200 ring-8 ring-orange-100'
                  }`}
                  aria-label={`${skill.name} Learning Now`}
                >
                  <span className="material-symbols-outlined fill text-3xl sm:text-4xl">
                    {skill.icon}
                  </span>
                </button>
              ) : (
                <div className="w-16 h-16 sm:w-20 sm:h-20 bg-slate-200 text-slate-500 rounded-full border-4 border-white flex items-center justify-center shadow-sm mb-2">
                  <span className="text-xl sm:text-2xl">🔒</span>
                </div>
              )}

              {/* Node Label Pill with Level Badge */}
              <div
                className={`bg-white rounded-2xl px-4 py-2.5 shadow-sm text-center border max-w-[220px] ${
                  isCurrent
                    ? currentSubject === 'ENGLISH'
                      ? 'border-2 border-indigo-600 shadow-md ring-2 ring-indigo-100'
                      : 'border-2 border-orange-500 shadow-md ring-2 ring-orange-100'
                    : isMastered
                    ? 'border-green-200'
                    : 'border-slate-200'
                }`}
              >
                {skill.level && (
                  <span
                    className={`inline-block px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider mb-1 ${
                      skill.level === 'Basic'
                        ? 'bg-emerald-50 text-emerald-700'
                        : skill.level === 'Intermediate'
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-purple-50 text-purple-700'
                    }`}
                  >
                    {skill.level} Level
                  </span>
                )}
                <h3 className="font-bold text-xs sm:text-sm text-slate-900 leading-snug">
                  {skill.name}
                </h3>
                <span
                  className={`text-[9px] font-black uppercase tracking-wider block mt-0.5 ${
                    isMastered
                      ? 'text-green-600'
                      : isCurrent
                      ? currentSubject === 'ENGLISH'
                        ? 'text-indigo-600'
                        : 'text-orange-600'
                      : 'text-slate-400'
                  }`}
                >
                  {isMastered ? 'Mastered' : isCurrent ? 'Learning Now' : 'Locked'}
                </span>
              </div>
            </div>
          );
        })}

        {/* Start Point Flag */}
        <div className="relative z-10 pt-4">
          <div
            className={`w-12 h-12 rounded-full border-4 border-white flex items-center justify-center shadow-sm ${
              currentSubject === 'ENGLISH' ? 'bg-indigo-100 text-indigo-600' : 'bg-blue-100 text-blue-600'
            }`}
          >
            <span className="material-symbols-outlined">flag</span>
          </div>
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block text-center mt-1">
            Foundation Start
          </span>
        </div>
      </div>
    </div>
  );
};

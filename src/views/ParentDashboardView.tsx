import React, { useState } from 'react';
import { Student, StudentSkill } from '../types';
import { FOUNDATIONAL_SKILLS } from '../data/skillsData';
import { soundService } from '../services/soundService';

interface ParentDashboardViewProps {
  student: Student;
  onSwitchToChild: () => void;
}

export const ParentDashboardView: React.FC<ParentDashboardViewProps> = ({
  student,
  onSwitchToChild,
}) => {
  const [showHomeActivityModal, setShowHomeActivityModal] = useState(false);

  // Derive current learning, recently mastered, and needs support from real student state
  const activeSkill = FOUNDATIONAL_SKILLS.find((s) => s.id === student.activeSkillId) || FOUNDATIONAL_SKILLS[3];
  const activeSkillState = student.skills[activeSkill.id];

  const skillsList: StudentSkill[] = Object.values(student.skills);
  const masteredSkills = skillsList
    .filter((s) => s.status === 'MASTERED')
    .map((s) => FOUNDATIONAL_SKILLS.find((f) => f.id === s.skillId)?.name || s.skillId);

  const recentlyMasteredName = masteredSkills.length > 0 ? masteredSkills[masteredSkills.length - 1] : 'Place Value';

  return (
    <div className="flex-1 w-full max-w-5xl mx-auto px-4 md:px-8 py-6 pb-28 flex flex-col gap-6">
      {/* Top Banner / Switch Back to Child */}
      <div className="flex items-center justify-between bg-blue-50 p-4 rounded-2xl border border-blue-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center">
            <span className="material-symbols-outlined fill text-xl">family_restroom</span>
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Parent Supervision Mode</p>
            <p className="text-xs text-slate-600 font-medium">Viewing real-time learning GPS metrics for {student.name}</p>
          </div>
        </div>
        <button
          onClick={() => {
            soundService.playTapSound();
            onSwitchToChild();
          }}
          className="px-4 py-2 bg-white hover:bg-slate-50 text-blue-600 font-bold text-xs rounded-xl border border-blue-200 shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <span>Return to Learner View</span>
          <span className="material-symbols-outlined text-sm">arrow_forward</span>
        </button>
      </div>

      {/* Page Header */}
      <div>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 mb-1 tracking-tight">
          {student.name}'s Learning
        </h1>
        <p className="text-base text-slate-600 font-medium">
          Here is a summary of {student.name}'s progress and activity this week.
        </p>
      </div>

      {/* Main Grid: Status (8 col) + Activity (4 col) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Left Column (8 cols): Status Cards */}
        <section className="md:col-span-8 flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Currently Learning Card */}
            <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
              <div className="flex items-start justify-between mb-6">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Currently Learning
                  </h3>
                  <p className="text-2xl font-black text-slate-900 tracking-tight">
                    {activeSkill.name}
                  </p>
                </div>
                {/* Status Chip (Blue) */}
                <div className="bg-blue-50 border border-blue-100 px-3 py-1 rounded-full flex items-center gap-1">
                  <span className="material-symbols-outlined text-blue-600 text-[16px]">trending_up</span>
                  <span className="text-xs font-bold text-blue-700">In Progress</span>
                </div>
              </div>

              {/* Progress Bar */}
              <div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full transition-all duration-500"
                    style={{ width: `${activeSkillState?.masteryScore || 60}%` }}
                  />
                </div>
                <p className="text-xs font-bold text-slate-600 mt-2 text-right">
                  {activeSkillState?.masteryScore || 60}% Mastery
                </p>
              </div>
            </div>

            {/* Recently Mastered Card */}
            <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
              <div className="flex items-start justify-between mb-6">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Recently Mastered
                  </h3>
                  <p className="text-2xl font-black text-slate-900 tracking-tight">
                    {recentlyMasteredName}
                  </p>
                </div>
                {/* Status Chip (Green) */}
                <div className="bg-green-50 border border-green-200 px-3 py-1 rounded-full flex items-center gap-1">
                  <span className="text-xs font-black text-green-700">✓ Mastered</span>
                </div>
              </div>

              <div className="flex items-center gap-2 mt-auto text-slate-600 text-xs font-semibold">
                <span className="material-symbols-outlined text-green-600 text-base">stars</span>
                <span>Completed foundational checkpoints</span>
              </div>
            </div>

            {/* Needs Support Card */}
            <div className="sm:col-span-2 bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0 text-amber-800">
                  <span className="material-symbols-outlined">help_center</span>
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-0.5">
                    Needs Support / Focus Area
                  </h3>
                  <p className="text-xl font-bold text-slate-900">
                    {activeSkill.name === 'Addition' ? 'Regrouping & Carrying' : 'Place Value Decomposition'}
                  </p>
                </div>
              </div>
              {/* Status Chip */}
              <div className="bg-amber-100 text-amber-900 px-3.5 py-1.5 rounded-full border border-amber-200 shrink-0">
                <span className="text-xs font-bold">Guided by GPS</span>
              </div>
            </div>
          </div>
        </section>

        {/* Right Column (4 cols): Activity Gauge Card */}
        <section className="md:col-span-4">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm h-full flex flex-col justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-4">
              Activity This Week
            </h3>

            <div className="flex-grow flex flex-col items-center justify-center text-center my-4">
              {/* Circular Gauge */}
              <div className="relative w-36 h-36 mb-4">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-slate-100"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.5"
                  />
                  <path
                    className="text-blue-600"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    fill="none"
                    stroke="currentColor"
                    strokeDasharray="75, 100"
                    strokeWidth="3.5"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center flex-col">
                  <span className="font-black text-3xl text-blue-600">
                    {student.learningSessionsCount}
                  </span>
                </div>
              </div>

              <p className="font-black text-lg text-slate-900">Learning Sessions</p>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed font-medium">
                Consistent engagement helps build long-term retention.
              </p>
            </div>

            <div className="pt-3 text-center text-xs font-semibold text-slate-500 border-t border-slate-100">
              Target: 5 sessions / week
            </div>
          </div>
        </section>

        {/* Section 3: "What You Can Do" Suggested Home Activity */}
        <section className="md:col-span-12">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-md border border-blue-500">
            <div className="flex items-start gap-4">
              <div className="bg-white text-blue-600 p-3.5 rounded-2xl flex-shrink-0 shadow-sm">
                <span className="material-symbols-outlined fill text-2xl">lightbulb</span>
              </div>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-blue-200 mb-1">
                  What You Can Do (Suggested Home Activity)
                </h3>
                <p className="font-black text-lg sm:text-xl text-white">
                  Group household objects into tens and ones for 5 minutes.
                </p>
                <p className="text-sm text-blue-100 mt-1 font-medium">
                  This practical exercise reinforces the '{recentlyMasteredName}' concepts {student.name} recently practiced.
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                soundService.playTapSound();
                setShowHomeActivityModal(true);
              }}
              className="bg-white text-blue-700 hover:bg-blue-50 font-bold text-sm px-6 py-3.5 rounded-2xl shadow-sm transition-all whitespace-nowrap active:scale-95 shrink-0 cursor-pointer"
            >
              View Instructions
            </button>
          </div>
        </section>
      </div>

      {/* Home Activity Modal */}
      {showHomeActivityModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 border border-slate-200 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-blue-600 font-bold">
                <span className="material-symbols-outlined fill">home</span>
                <span>5-Minute Home Learning Routine</span>
              </div>
              <button
                onClick={() => setShowHomeActivityModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-200 cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            <h3 className="font-black text-xl text-slate-900 mb-3 tracking-tight">
              Hands-On Place Value at Home
            </h3>

            <div className="space-y-3 text-sm text-slate-700 mb-6 font-medium">
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                <strong className="text-blue-700">1. Gather 30-40 small items:</strong> buttons, beans, spoons, or coins.
              </div>
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                <strong className="text-blue-700">2. Make Cups of 10:</strong> Have {student.name} place 10 beans into small paper cups.
              </div>
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                <strong className="text-blue-700">3. Ask & Count:</strong> Say, "If we have 3 cups and 4 loose beans, what number is that?" (34!)
              </div>
            </div>

            <button
              onClick={() => setShowHomeActivityModal(false)}
              className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl shadow-sm cursor-pointer"
            >
              Close Instructions
            </button>
          </div>
        </div>
      )}
    </div>
  );
};


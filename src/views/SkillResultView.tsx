import React from 'react';
import { Student } from '../types';
import { FOUNDATIONAL_SKILLS } from '../data/skillsData';
import { soundService } from '../services/soundService';

interface SkillResultViewProps {
  student: Student;
  onStartLearning: () => void;
}

export const SkillResultView: React.FC<SkillResultViewProps> = ({ student, onStartLearning }) => {
  return (
    <div className="min-h-[85vh] flex flex-col justify-center max-w-2xl mx-auto px-4 py-8">
      {/* Title Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 bg-[#96f89f]/40 px-4 py-1.5 rounded-full mb-3 text-[#006b28] font-bold text-xs uppercase tracking-wider">
          <span className="material-symbols-outlined fill text-base">verified</span>
          <span>Skill Profile Created</span>
        </div>
        <h1 className="font-heading font-bold text-3xl sm:text-4xl text-[#005da7] mb-2">
          We Found Your Starting Point!
        </h1>
        <p className="text-base text-[#414751] mb-4">
          Here is what {student.name} knows and where the learning GPS will guide next.
        </p>

        {/* Credit Points Welcome Reward Pill */}
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-100 to-yellow-100 border border-amber-300 rounded-2xl text-amber-950 text-sm font-black shadow-xs">
          <span className="text-xl leading-none animate-bounce">🪙</span>
          <span>+{student.creditPoints ?? 120} Starting Credit Points Earned!</span>
        </div>
      </div>

      {/* Hero "Your Next Step" Highlight Card */}
      <div className="bg-gradient-to-br from-[#005da7] to-[#2976c7] text-white rounded-3xl p-6 sm:p-8 ambient-shadow-lg mb-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -mr-10 -mt-10 pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <span className="inline-block px-3 py-1 bg-white/20 text-white text-xs font-bold rounded-full mb-2 uppercase tracking-wider">
              Your Next Step
            </span>
            <h2 className="font-heading font-bold text-2xl sm:text-3xl mb-1">
              Place Value
            </h2>
            <p className="text-sm sm:text-base text-white/90">
              Let's strengthen tens and ones with visual blocks!
            </p>
          </div>

          <button
            onClick={() => {
              soundService.playSuccessChime();
              onStartLearning();
            }}
            className="w-full sm:w-auto px-8 py-3.5 bg-[#fdd73b] text-[#705d00] font-heading font-bold text-base rounded-full shadow-md hover:bg-[#ffe173] active:scale-95 transition-all flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <span>Start Learning</span>
            <span className="material-symbols-outlined text-xl">play_arrow</span>
          </button>
        </div>
      </div>

      {/* Skill Diagnostic List */}
      <div className="bg-white rounded-3xl p-6 ambient-shadow border border-[#e5eeff] mb-8">
        <h3 className="font-heading font-bold text-lg text-[#061d32] mb-4">
          Skill Mastery Overview
        </h3>
        <div className="space-y-3">
          {FOUNDATIONAL_SKILLS.map((skill) => {
            const studentSkill = student.skills[skill.id];
            const status = studentSkill?.status || 'LOCKED';

            let statusBadge = (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#f0f4fc] text-[#717783] flex items-center gap-1">
                <span className="material-symbols-outlined text-sm">lock</span>
                <span>Locked</span>
              </span>
            );

            if (status === 'MASTERED') {
              statusBadge = (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#96f89f]/40 text-[#006b28] flex items-center gap-1">
                  <span className="material-symbols-outlined fill text-sm">check_circle</span>
                  <span>Mastered</span>
                </span>
              );
            } else if (status === 'LEARNING' || skill.id === 'place-val') {
              statusBadge = (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#d1e4ff] text-[#005da7] flex items-center gap-1">
                  <span className="material-symbols-outlined fill text-sm">trending_up</span>
                  <span>Needs Support / Learning</span>
                </span>
              );
            }

            return (
              <div
                key={skill.id}
                className="flex items-center justify-between p-3 rounded-2xl bg-[#f8f9ff] border border-[#e5eeff]"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold ${
                      status === 'MASTERED'
                        ? 'bg-[#21863b] text-white'
                        : status === 'LEARNING' || skill.id === 'place-val'
                        ? 'bg-[#005da7] text-white'
                        : 'bg-[#dbe9ff] text-[#717783]'
                    }`}
                  >
                    {skill.order}
                  </div>
                  <div>
                    <h4 className="font-heading font-bold text-sm text-[#061d32]">
                      {skill.name}
                    </h4>
                    <p className="text-xs text-[#414751]">{skill.shortDescription}</p>
                  </div>
                </div>
                <div>{statusBadge}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Continue Action */}
      <div className="text-center">
        <button
          onClick={() => {
            soundService.playSuccessChime();
            onStartLearning();
          }}
          className="w-full py-4 bg-[#005da7] text-white font-heading font-bold text-lg rounded-full shadow-md hover:bg-[#004883] active:scale-95 transition-all"
        >
          Go to Home Dashboard
        </button>
      </div>
    </div>
  );
};

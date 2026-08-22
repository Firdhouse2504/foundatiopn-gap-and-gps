import React, { useState } from 'react';
import { soundService } from '../services/soundService';

interface ProfileSetupViewProps {
  onComplete: (name: string, grade: 'Class 3' | 'Class 4' | 'Class 5', language: 'English' | 'Hindi') => void;
  onBack: () => void;
}

export const ProfileSetupView: React.FC<ProfileSetupViewProps> = ({ onComplete, onBack }) => {
  const [name, setName] = useState('Rahul');
  const [grade, setGrade] = useState<'Class 3' | 'Class 4' | 'Class 5'>('Class 5');
  const [language, setLanguage] = useState<'English' | 'Hindi'>('English');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    soundService.playSuccessChime();
    onComplete(name, grade, language);
  };

  return (
    <div className="min-h-[85vh] flex flex-col items-center justify-center px-4 py-8 max-w-xl mx-auto">
      {/* Top Back Button */}
      <div className="w-full flex items-center mb-6">
        <button
          onClick={() => {
            soundService.playTapSound();
            onBack();
          }}
          className="w-12 h-12 rounded-full bg-white ambient-shadow flex items-center justify-center text-[#414751] hover:bg-[#eef4ff] transition-colors"
          aria-label="Back to welcome"
        >
          <span className="material-symbols-outlined text-2xl">arrow_back</span>
        </button>
      </div>

      <div className="w-full bg-white rounded-3xl p-6 sm:p-10 ambient-shadow-lg border border-[#e5eeff]">
        {/* Title */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-full bg-[#dbe9ff] text-[#005da7] flex items-center justify-center mx-auto mb-4 shadow-sm">
            <span className="material-symbols-outlined fill text-3xl">child_care</span>
          </div>
          <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#005da7] mb-2">
            Create Your Profile
          </h2>
          <p className="text-sm sm:text-base text-[#414751]">
            Tell us a little about yourself so your learning GPS can guide you!
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Name Field */}
          <div>
            <label className="block text-sm font-bold text-[#061d32] mb-2">
              What's your name?
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name (e.g. Rahul)"
                className="w-full px-5 py-3.5 bg-[#f8f9ff] border-2 border-[#dbe9ff] rounded-full text-base font-semibold text-[#061d32] focus:outline-none focus:border-[#005da7] transition-colors"
              />
              <span className="absolute right-4 top-3.5 material-symbols-outlined text-[#717783]">
                badge
              </span>
            </div>
          </div>

          {/* Class / Grade Selection */}
          <div>
            <label className="block text-sm font-bold text-[#061d32] mb-2">
              What class are you in?
            </label>
            <div className="grid grid-cols-3 gap-3">
              {(['Class 3', 'Class 4', 'Class 5'] as const).map((g) => (
                <button
                  type="button"
                  key={g}
                  onClick={() => {
                    soundService.playTapSound();
                    setGrade(g);
                  }}
                  className={`py-3 px-2 rounded-2xl font-heading font-bold text-sm transition-all border-2 ${
                    grade === g
                      ? 'bg-[#005da7] text-white border-[#005da7] shadow-md scale-[1.02]'
                      : 'bg-[#f8f9ff] text-[#414751] border-[#dbe9ff] hover:border-[#2976c7]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {/* Language Selection */}
          <div>
            <label className="block text-sm font-bold text-[#061d32] mb-2">
              Choose your learning language
            </label>
            <div className="grid grid-cols-2 gap-3">
              {(['English', 'Hindi'] as const).map((l) => (
                <button
                  type="button"
                  key={l}
                  onClick={() => {
                    soundService.playTapSound();
                    setLanguage(l);
                  }}
                  className={`py-3 px-3 rounded-2xl font-heading font-bold text-sm flex items-center justify-center gap-2 transition-all border-2 ${
                    language === l
                      ? 'bg-[#005da7] text-white border-[#005da7] shadow-md scale-[1.02]'
                      : 'bg-[#f8f9ff] text-[#414751] border-[#dbe9ff] hover:border-[#2976c7]'
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {l === 'English' ? 'translate' : 'language'}
                  </span>
                  <span>{l === 'English' ? 'English' : 'हिंदी (Hindi)'}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Submit CTA */}
          <div className="pt-4">
            <button
              type="submit"
              className="w-full py-4 bg-[#005da7] text-white font-heading font-bold text-lg rounded-full shadow-[0_10px_25px_rgba(0,93,167,0.25)] hover:bg-[#004883] active:scale-95 transition-all duration-150 border-b-4 border-[#003460] flex items-center justify-center gap-2"
            >
              <span>Start My Journey</span>
              <span className="material-symbols-outlined text-2xl">arrow_forward</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

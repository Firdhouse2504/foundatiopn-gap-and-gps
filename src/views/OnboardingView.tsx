import React from 'react';
import { soundService } from '../services/soundService';

interface OnboardingViewProps {
  onStartJourney: () => void;
  onTryDemo: () => void;
  onParentLogin: () => void;
  onTeacherLogin: () => void;
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  onStartJourney,
  onTryDemo,
  onParentLogin,
  onTeacherLogin,
}) => {
  return (
    <div className="relative min-h-[90vh] flex flex-col items-center justify-center px-4 md:px-8 py-8 overflow-hidden">
      {/* Decorative Pastel Background Blobs */}
      <div className="absolute -top-24 -left-24 w-96 h-96 bg-[#d4e3ff] rounded-full mix-blend-multiply filter blur-3xl opacity-50 pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-[#96f89f] rounded-full mix-blend-multiply filter blur-3xl opacity-30 pointer-events-none" />
      <div className="absolute top-1/3 right-10 w-64 h-64 bg-[#ffe173] rounded-full mix-blend-multiply filter blur-3xl opacity-35 pointer-events-none" />

      {/* Main Container */}
      <div className="relative z-10 w-full max-w-5xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-10 md:gap-16">
        {/* Left Column: Text & CTAs */}
        <div className="w-full lg:w-1/2 flex flex-col items-center lg:items-start text-center lg:text-left">
          {/* Subtitle Badge */}
          <div className="inline-flex items-center gap-2 bg-[#dbe9ff] px-4 py-2 rounded-full mb-6 ambient-shadow">
            <span className="material-symbols-outlined fill text-[#005da7] text-lg">explore</span>
            <span className="text-xs font-bold uppercase tracking-wider text-[#005da7]">New Journey Awaits</span>
          </div>

          {/* Main Title */}
          <h1 className="font-heading font-bold text-4xl sm:text-5xl lg:text-6xl text-[#005da7] tracking-tight mb-4 leading-tight">
            Personal Learning GPS
          </h1>

          {/* Value Prop */}
          <p className="text-base sm:text-lg text-[#414751] mb-8 max-w-lg leading-relaxed">
            Your Learning. Your Path. Discover a tailored educational journey that diagnoses foundational gaps and adapts to your unique learning pace.
          </p>

          {/* Primary Action Buttons */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full sm:w-auto">
            {/* Start Your Journey */}
            <button
              onClick={() => {
                soundService.playTapSound();
                onStartJourney();
              }}
              className="w-full sm:w-auto px-8 py-4 bg-[#005da7] text-white font-heading font-bold text-lg rounded-full shadow-[0_12px_32px_rgba(0,93,167,0.25)] hover:bg-[#004883] hover:scale-[1.02] active:scale-95 transition-all duration-200 border-b-4 border-[#003460] flex items-center justify-center gap-3"
            >
              <span>Start Your Journey</span>
              <span className="material-symbols-outlined text-2xl">arrow_forward</span>
            </button>

            {/* Student Sign In Button */}
            <button
              onClick={() => {
                soundService.playTapSound();
                onTryDemo();
              }}
              className="w-full sm:w-auto px-6 py-4 bg-white text-[#005da7] font-heading font-bold text-base rounded-full ambient-shadow hover:bg-[#eef4ff] transition-all border-2 border-[#005da7] flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined fill text-[#005da7]">login</span>
              <span>Student Sign In</span>
            </button>
          </div>

          {/* Secondary Portals (Protected Role Logins) */}
          <div className="mt-8 flex flex-wrap items-center justify-center lg:justify-start gap-4 text-sm text-[#414751]">
            <span className="w-6 h-[1px] bg-[#c1c7d3] hidden sm:inline-block" />
            <button
              onClick={() => {
                soundService.playTapSound();
                onParentLogin();
              }}
              className="font-semibold text-[#414751] hover:text-[#005da7] transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">family_restroom</span>
              <span>Parent Login</span>
            </button>
            <span className="text-[#c1c7d3]">•</span>
            <button
              onClick={() => {
                soundService.playTapSound();
                onTeacherLogin();
              }}
              className="font-semibold text-[#414751] hover:text-[#005da7] transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">school</span>
              <span>Class Teacher Login</span>
            </button>
            <span className="w-6 h-[1px] bg-[#c1c7d3] hidden sm:inline-block" />
          </div>
        </div>

        {/* Right Column: 3D Pathway Visual with Floating Badges */}
        <div className="w-full lg:w-1/2 relative flex justify-center items-center">
          <div className="relative w-full max-w-[460px] aspect-square">
            {/* Glass Card Container with Floating Illustration */}
            <div className="absolute inset-0 glass-card rounded-3xl overflow-hidden float-animation flex items-center justify-center p-6">
              <img
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuCyTAk16TPKcoAteVzadebPb4nFaYDNondf8PKTyaev2fN6hLyVaAxajjS0aTcA9RIGVN8NNHOlSOFgutCi6JT1mNSAO3TCelWieqheCnVraAvTnO_-UajH-La2aPfl7dZ_QfR7pt_l7sBAt9tqsn4Zq0swv_j2CYrDc1mTuoue_NkTkMrGk8LqmbitRjdi661fvnZHF-fc4lAKf-NMfPDUd4z6PwuezOsxIctPKr3hy9_BeV1uLEbY"
                alt="Winding Learning Pathway towards glowing star"
                className="w-full h-full object-contain rounded-2xl"
              />
            </div>

            {/* Floating Achievement Badges */}
            <div className="absolute -top-3 right-4 w-14 h-14 bg-white rounded-full ambient-shadow-lg flex items-center justify-center animate-[float_4s_ease-in-out_infinite_reverse] border border-[#e5eeff]">
              <span className="material-symbols-outlined fill text-[#705d00] text-3xl">star</span>
            </div>

            <div className="absolute bottom-6 -left-3 w-14 h-14 bg-white rounded-full ambient-shadow-lg flex items-center justify-center animate-[float_5s_ease-in-out_infinite_0.5s] border border-[#e5eeff]">
              <span className="material-symbols-outlined fill text-[#21863b] text-2xl">school</span>
            </div>

            <div className="absolute top-1/2 -right-4 w-14 h-14 bg-white rounded-full ambient-shadow-lg flex items-center justify-center animate-[float_6s_ease-in-out_infinite_1s] border border-[#e5eeff]">
              <span className="material-symbols-outlined fill text-[#005da7] text-2xl">emoji_events</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import {
  authService,
  AccountRole,
  AuthUser,
  SetupStatus,
  ROLE_DISPLAY_LABEL,
} from '../services/authService';
import { soundService } from '../services/soundService';

interface AuthViewProps {
  initialMode: 'LOGIN' | 'REGISTER';
  initialRole: AccountRole;
  accessDeniedNotice?: string | null;
  onAuthSuccess: (user: AuthUser, redirectTo: string) => void;
  onBackToWelcome: () => void;
}

const ROLE_META: Record<
  AccountRole,
  { icon: string; badge: string; accent: string; ring: string; description: string }
> = {
  STUDENT: {
    icon: '👦',
    badge: 'bg-blue-100 text-blue-800 border-blue-200',
    accent: 'bg-[#005da7] hover:bg-[#004883] border-[#003460]',
    ring: 'focus:border-[#005da7]',
    description: 'Open your fun learning path, practice quizzes, and Maths puzzles.',
  },
  PARENT: {
    icon: '👨‍👩‍👧',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    accent: 'bg-emerald-600 hover:bg-emerald-700 border-emerald-800',
    ring: 'focus:border-emerald-600',
    description: 'Check your child’s progress, activity, and simple home support tips.',
  },
  TEACHER: {
    icon: '👩‍🏫',
    badge: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    accent: 'bg-indigo-600 hover:bg-indigo-700 border-indigo-900',
    ring: 'focus:border-indigo-600',
    description: 'Manage your class, learning gaps, login logs, and approvals.',
  },
};

export const AuthView: React.FC<AuthViewProps> = ({
  initialMode,
  initialRole,
  accessDeniedNotice,
  onAuthSuccess,
  onBackToWelcome,
}) => {
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER' | 'BOOTSTRAP'>(initialMode);
  const [selectedRole, setSelectedRole] = useState<AccountRole>(initialRole);
  const [setupStatus, setSetupStatus] = useState<SetupStatus | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [grade, setGrade] = useState<'Class 3' | 'Class 4' | 'Class 5'>('Class 5');
  const [language, setLanguage] = useState<'English' | 'Hindi'>('English');
  const [inviteCode, setInviteCode] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [setupCode, setSetupCode] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setSelectedRole(initialRole);
  }, [initialMode, initialRole]);

  useEffect(() => {
    authService.getSetupStatus().then((status) => {
      setSetupStatus(status);
    });
  }, []);

  const meta = ROLE_META[selectedRole];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setIsSubmitting(true);

    try {
      if (mode === 'BOOTSTRAP') {
        const res = await authService.bootstrapTeacher({
          name,
          email,
          password,
          language,
          setupCode: setupCode.trim() || undefined,
        });
        soundService.playSuccessChime();
        onAuthSuccess(res.user, res.redirectTo);
        return;
      }

      if (mode === 'LOGIN') {
        const res = await authService.login({
          email,
          password,
          expectedRole: selectedRole,
        });
        soundService.playSuccessChime();
        onAuthSuccess(res.user, res.redirectTo);
        return;
      }

      // REGISTER
      const res = await authService.register({
        name,
        email,
        password,
        role: selectedRole,
        grade: selectedRole === 'STUDENT' ? grade : undefined,
        language,
        inviteCode: inviteCode.trim() || undefined,
        studentEmail: selectedRole === 'PARENT' ? studentEmail.trim() || undefined : undefined,
      });

      if (res.pendingApproval) {
        soundService.playTapSound();
        setInfoMsg(
          res.message ||
            'Your account request has been submitted and is awaiting approval from an authorized Class Teacher.'
        );
        setPassword('');
        setInviteCode('');
        return;
      }

      if (res.user && res.redirectTo) {
        soundService.playSuccessChime();
        onAuthSuccess(res.user, res.redirectTo);
      }
    } catch (err: any) {
      soundService.playTryAgainSound();
      setErrorMsg(err?.message || 'Authentication failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[90vh] flex flex-col items-center justify-center px-4 py-8 relative overflow-hidden">
      {/* Subtle Pastel Background matching OnboardingView */}
      <div className="absolute -top-24 -left-24 w-96 h-96 bg-[#d4e3ff] rounded-full mix-blend-multiply filter blur-3xl opacity-45 pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-[#96f89f] rounded-full mix-blend-multiply filter blur-3xl opacity-25 pointer-events-none" />

      <div className="w-full max-w-lg relative z-10 space-y-4">
        {/* Top Back Button */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              soundService.playTapSound();
              onBackToWelcome();
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-slate-200 shadow-xs text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <span className="material-symbols-outlined text-lg">arrow_back</span>
            <span>Back</span>
          </button>

          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Personal Learning GPS
          </span>
        </div>

        {/* Access Denied Redirect Banner */}
        {accessDeniedNotice && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs sm:text-sm font-semibold flex items-start gap-2.5 shadow-xs">
            <span className="material-symbols-outlined text-amber-600 text-lg shrink-0">shield</span>
            <span>{accessDeniedNotice}</span>
          </div>
        )}

        {/* Main Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#e5eeff] shadow-xl space-y-6">
          {/* Header */}
          <div className="text-center space-y-1.5">
            <div className="w-14 h-14 rounded-2xl bg-[#dbe9ff] flex items-center justify-center text-3xl mx-auto shadow-xs">
              {mode === 'BOOTSTRAP' ? '🔑' : meta.icon}
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#005da7] tracking-tight">
              {mode === 'BOOTSTRAP'
                ? 'First-Time Class Teacher Setup'
                : mode === 'LOGIN'
                ? `${ROLE_DISPLAY_LABEL[selectedRole]} Sign In`
                : `Create ${ROLE_DISPLAY_LABEL[selectedRole]} Account`}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 font-medium">
              {mode === 'BOOTSTRAP'
                ? 'No Class Teacher exists yet. Claim the first authorized Class Teacher account to approve future Parent and Teacher requests.'
                : meta.description}
            </p>
          </div>

          {/* Role Selector Tabs */}
          {mode !== 'BOOTSTRAP' && (
            <div className="grid grid-cols-3 gap-2 bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
              {(['STUDENT', 'PARENT', 'TEACHER'] as AccountRole[]).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => {
                    soundService.playTapSound();
                    setSelectedRole(role);
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className={`py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex flex-col items-center gap-0.5 ${
                    selectedRole === role
                      ? 'bg-white text-slate-900 shadow-sm scale-[1.01]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="text-base leading-none">{ROLE_META[role].icon}</span>
                  <span>{role === 'TEACHER' ? 'Teacher' : ROLE_DISPLAY_LABEL[role]}</span>
                </button>
              ))}
            </div>
          )}

          {/* Mode Switcher */}
          {mode !== 'BOOTSTRAP' && (
            <div className="flex border-b border-slate-200 text-xs sm:text-sm font-bold">
              <button
                type="button"
                onClick={() => {
                  soundService.playTapSound();
                  setMode('LOGIN');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`flex-1 pb-2.5 border-b-2 transition-colors cursor-pointer ${
                  mode === 'LOGIN'
                    ? 'border-[#005da7] text-[#005da7]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  soundService.playTapSound();
                  setMode('REGISTER');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`flex-1 pb-2.5 border-b-2 transition-colors cursor-pointer ${
                  mode === 'REGISTER'
                    ? 'border-[#005da7] text-[#005da7]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {selectedRole === 'STUDENT' ? 'Register Student' : 'Request Account'}
              </button>
            </div>
          )}

          {/* Alerts */}
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm font-semibold flex items-start gap-2">
              <span className="material-symbols-outlined text-lg shrink-0">error</span>
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-semibold flex items-start gap-2">
              <span className="material-symbols-outlined text-lg shrink-0">check_circle</span>
              <span>{infoMsg}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {(mode === 'REGISTER' || mode === 'BOOTSTRAP') && (
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter full name"
                  className={`w-full px-4 py-3 bg-[#f8f9ff] border-2 border-[#dbe9ff] rounded-2xl text-sm font-semibold text-slate-900 focus:outline-none ${meta.ring}`}
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={`w-full px-4 py-3 bg-[#f8f9ff] border-2 border-[#dbe9ff] rounded-2xl text-sm font-semibold text-slate-900 focus:outline-none ${meta.ring}`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Password {mode !== 'LOGIN' && <span className="text-slate-400 normal-case">(min 8 chars)</span>}
              </label>
              <input
                type="password"
                required
                minLength={mode === 'LOGIN' ? 1 : 8}
                autoComplete={mode === 'LOGIN' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className={`w-full px-4 py-3 bg-[#f8f9ff] border-2 border-[#dbe9ff] rounded-2xl text-sm font-semibold text-slate-900 focus:outline-none ${meta.ring}`}
              />
            </div>

            {/* Student Registration Fields */}
            {mode === 'REGISTER' && selectedRole === 'STUDENT' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Class
                  </label>
                  <select
                    value={grade}
                    onChange={(e) => setGrade(e.target.value as 'Class 3' | 'Class 4' | 'Class 5')}
                    className="w-full px-3.5 py-3 bg-[#f8f9ff] border-2 border-[#dbe9ff] rounded-2xl text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#005da7]"
                  >
                    <option value="Class 3">Class 3</option>
                    <option value="Class 4">Class 4</option>
                    <option value="Class 5">Class 5</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Language
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as 'English' | 'Hindi')}
                    className="w-full px-3.5 py-3 bg-[#f8f9ff] border-2 border-[#dbe9ff] rounded-2xl text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#005da7]"
                  >
                    <option value="English">English</option>
                    <option value="Hindi">हिंदी (Hindi)</option>
                  </select>
                </div>
              </div>
            )}

            {/* Parent Registration Fields */}
            {mode === 'REGISTER' && selectedRole === 'PARENT' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Child's Student Email or ID <span className="text-slate-400 normal-case">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={studentEmail}
                    onChange={(e) => setStudentEmail(e.target.value)}
                    placeholder="student@example.com"
                    className="w-full px-4 py-2.5 bg-[#f8f9ff] border-2 border-[#dbe9ff] rounded-2xl text-sm font-medium text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Submits a link request for Class Teacher verification and approval before child data is shared.
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Parent Invite Code <span className="text-slate-400 normal-case">(optional — otherwise requires Teacher approval)</span>
                  </label>
                  <input
                    type="text"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    placeholder="Enter invite code if provided"
                    className="w-full px-4 py-2.5 bg-[#f8f9ff] border-2 border-[#dbe9ff] rounded-2xl text-sm font-medium text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>
            )}

            {/* Teacher Registration Fields */}
            {mode === 'REGISTER' && selectedRole === 'TEACHER' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Teacher Invite Code <span className="text-slate-400 normal-case">(optional — otherwise requires Teacher approval)</span>
                </label>
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="Enter invite code if provided"
                  className="w-full px-4 py-2.5 bg-[#f8f9ff] border-2 border-[#dbe9ff] rounded-2xl text-sm font-medium text-slate-900 focus:outline-none focus:border-amber-600"
                />
              </div>
            )}

            {/* One-time bootstrap optional setup code */}
            {mode === 'BOOTSTRAP' && setupStatus?.requiresSetupCode && (
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Admin Setup Code
                </label>
                <input
                  type="password"
                  required
                  value={setupCode}
                  onChange={(e) => setSetupCode(e.target.value)}
                  placeholder="Enter configured setup code"
                  className="w-full px-4 py-3 bg-[#f8f9ff] border-2 border-amber-200 rounded-2xl text-sm font-semibold text-slate-900 focus:outline-none focus:border-amber-600"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className={`w-full py-3.5 text-white font-bold text-base rounded-2xl shadow-md border-b-4 transition-all cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2 ${
                mode === 'BOOTSTRAP'
                  ? 'bg-amber-600 hover:bg-amber-700 border-amber-900'
                  : meta.accent
              }`}
            >
              <span>
                {isSubmitting
                  ? 'Verifying...'
                  : mode === 'BOOTSTRAP'
                  ? 'Create First Class Teacher Account'
                  : mode === 'LOGIN'
                  ? `Sign In as ${ROLE_DISPLAY_LABEL[selectedRole]}`
                  : selectedRole === 'STUDENT'
                  ? 'Create Student Account'
                  : `Submit ${ROLE_DISPLAY_LABEL[selectedRole]} Request`}
              </span>
              <span className="material-symbols-outlined text-xl">arrow_forward</span>
            </button>
          </form>

          {/* First-run Class Teacher Setup Banner (only shown when zero active teachers exist) */}
          {setupStatus?.needsTeacherBootstrap && mode !== 'BOOTSTRAP' && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs text-amber-950">
                <p className="font-bold">Setting up for the first time?</p>
                <p className="text-amber-800">No Class Teacher account exists yet.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMode('BOOTSTRAP');
                  setSelectedRole('TEACHER');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                First-Time Teacher Setup
              </button>
            </div>
          )}

          {mode === 'BOOTSTRAP' && (
            <button
              type="button"
              onClick={() => {
                setMode('LOGIN');
                setSelectedRole('TEACHER');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className="w-full text-center text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              ← Back to Sign In
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

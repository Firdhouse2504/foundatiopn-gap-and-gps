import React, { useEffect, useState } from 'react';
import { AccountRole } from '../../services/authService';
import { soundService } from '../../services/soundService';

export const NOT_PROVIDED = 'Not provided';

export function formatTextOrNotProvided(value?: string | null): string {
  if (typeof value !== 'string') return NOT_PROVIDED;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : NOT_PROVIDED;
}

export function formatDateOrNotProvided(value: any): string {
  if (!value) return NOT_PROVIDED;
  let d: Date | null = null;
  if (typeof value?.toDate === 'function') {
    d = value.toDate();
  } else if (typeof value?.seconds === 'number') {
    d = new Date(value.seconds * 1000);
  } else if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) d = parsed;
  }
  if (!d || Number.isNaN(d.getTime())) return NOT_PROVIDED;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatAuthProvider(provider?: string | null): string {
  if (!provider) return NOT_PROVIDED;
  if (provider === 'google.com') return 'Google Sign-In';
  if (provider === 'password') return 'Email & Password';
  return provider;
}

export function isSafeHttpsPhoto(url?: string | null): string | null {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed.startsWith('https://') || trimmed.length > 512) return null;
  return trimmed;
}

export function getRoleEmoji(role: AccountRole): string {
  if (role === 'TEACHER') return '👩‍🏫';
  if (role === 'PARENT') return '👨‍👩‍👧';
  return '👦';
}

export function getRoleDisplayName(role: AccountRole): string {
  if (role === 'TEACHER') return 'Class Teacher';
  if (role === 'PARENT') return 'Parent';
  return 'Student';
}

interface ProfileAvatarProps {
  photoURL?: string | null;
  name?: string | null;
  role: AccountRole;
  size?: 'sm' | 'lg';
}

export const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  photoURL,
  name,
  role,
  size = 'lg',
}) => {
  const [failed, setFailed] = useState(false);
  const safePhoto = isSafeHttpsPhoto(photoURL);

  useEffect(() => {
    setFailed(false);
  }, [safePhoto]);

  const sizeClass =
    size === 'lg'
      ? 'w-16 h-16 sm:w-20 sm:h-20 rounded-2xl text-3xl sm:text-4xl'
      : 'w-8 h-8 rounded-xl text-base';

  if (safePhoto && !failed) {
    return (
      <img
        src={safePhoto}
        alt={name ? `${name} profile photo` : `${getRoleDisplayName(role)} profile photo`}
        className={`${sizeClass} object-cover border-2 border-white shadow-sm shrink-0 bg-blue-50`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} bg-white/95 border-2 border-white/80 shadow-sm flex items-center justify-center shrink-0`}
      aria-label={`${getRoleDisplayName(role)} avatar`}
    >
      <span className="leading-none">{getRoleEmoji(role)}</span>
    </div>
  );
};

export const ProfileStatusBadge: React.FC<{ status?: string | null }> = ({ status }) => {
  const normalized = String(status || '').toUpperCase();
  if (!normalized) {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
        {NOT_PROVIDED}
      </span>
    );
  }
  const colorMap: Record<string, string> = {
    ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
    PENDING_VERIFICATION: 'bg-amber-50 text-amber-800 border-amber-200',
    REJECTED: 'bg-red-50 text-red-700 border-red-200',
    REVOKED: 'bg-red-50 text-red-700 border-red-200',
  };
  const label = normalized
    .split('_')
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(' ');
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
        colorMap[normalized] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {label}
    </span>
  );
};

interface ProfileHeroCardProps {
  role: AccountRole;
  name?: string | null;
  email?: string | null;
  photoURL?: string | null;
  accountStatus?: string | null;
  emailVerified?: boolean;
  isEditing: boolean;
  onToggleEdit: () => void;
  onBackToDashboard: () => void;
  embedded?: boolean;
  syncLabel?: string | null;
}

export const ProfileHeroCard: React.FC<ProfileHeroCardProps> = ({
  role,
  name,
  email,
  photoURL,
  accountStatus,
  emailVerified,
  isEditing,
  onToggleEdit,
  onBackToDashboard,
  embedded = false,
  syncLabel,
}) => {
  const accentMap: Record<AccountRole, string> = {
    STUDENT: 'from-blue-600 to-sky-600',
    PARENT: 'from-emerald-600 to-teal-600',
    TEACHER: 'from-indigo-600 to-blue-700',
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
      <div className={`bg-gradient-to-r ${accentMap[role]} px-5 sm:px-6 py-5 text-white`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <button
            type="button"
            onClick={() => {
              soundService.playTapSound();
              onBackToDashboard();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">arrow_back</span>
            <span>Back to Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundService.playTapSound();
              onToggleEdit();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white text-slate-900 hover:bg-blue-50 text-xs font-black shadow-xs transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">
              {isEditing ? 'close' : 'edit'}
            </span>
            <span>{isEditing ? 'Cancel Edit' : 'Edit Profile'}</span>
          </button>
        </div>

        <div className="flex items-center gap-4">
          <ProfileAvatar photoURL={photoURL} name={name} role={role} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 border border-white/30 text-[10px] font-black uppercase tracking-wider text-white">
                {getRoleDisplayName(role)} Profile
              </span>
              {emailVerified && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-400/25 border border-emerald-200/40 text-[10px] font-bold text-white">
                  <span className="material-symbols-outlined text-[13px]">verified</span>
                  Verified
                </span>
              )}
            </div>
            <h1 className={`${embedded ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'} font-black tracking-tight truncate`}>
              {formatTextOrNotProvided(name)}
            </h1>
            <p className="text-xs sm:text-sm text-white/85 truncate mt-0.5">
              {formatTextOrNotProvided(email)}
            </p>
          </div>
        </div>
      </div>

      <div className="px-5 sm:px-6 py-3 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-500">Account Status:</span>
          <ProfileStatusBadge status={accountStatus} />
        </div>
        {syncLabel && (
          <span className="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px] text-emerald-600">cloud_done</span>
            {syncLabel}
          </span>
        )}
      </div>
    </div>
  );
};

interface ProfileSectionCardProps {
  title: string;
  icon: string;
  subtitle?: string;
  children: React.ReactNode;
}

export const ProfileSectionCard: React.FC<ProfileSectionCardProps> = ({
  title,
  icon,
  subtitle,
  children,
}) => (
  <section className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 sm:p-6">
    <div className="flex items-start gap-3 mb-4">
      <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0 text-blue-700">
        <span className="material-symbols-outlined text-[20px]">{icon}</span>
      </div>
      <div>
        <h2 className="text-base sm:text-lg font-black text-slate-900 leading-tight">{title}</h2>
        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{children}</div>
  </section>
);

interface DetailRowProps {
  label: string;
  value?: string | number | null;
  mono?: boolean;
  fullWidth?: boolean;
  children?: React.ReactNode;
}

export const DetailRow: React.FC<DetailRowProps> = ({
  label,
  value,
  mono = false,
  fullWidth = false,
  children,
}) => {
  const display =
    children !== undefined
      ? null
      : typeof value === 'number'
      ? String(value)
      : formatTextOrNotProvided(value);
  const isMissing = display === NOT_PROVIDED;

  return (
    <div
      className={`rounded-2xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 ${
        fullWidth ? 'sm:col-span-2' : ''
      }`}
    >
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">
        {label}
      </p>
      {children !== undefined ? (
        <div className="text-sm font-bold text-slate-900 break-words">{children}</div>
      ) : (
        <p
          className={`text-sm break-words ${
            isMissing
              ? 'italic font-medium text-slate-400'
              : mono
              ? 'font-mono font-semibold text-slate-800 text-xs sm:text-sm'
              : 'font-bold text-slate-900'
          }`}
        >
          {display}
        </p>
      )}
    </div>
  );
};

interface ProfileEditFormProps {
  initialName: string;
  initialPhone: string;
  initialLanguage: 'English' | 'Hindi';
  email: string;
  role: AccountRole;
  isSaving: boolean;
  onSave: (values: { name: string; phone: string; language: 'English' | 'Hindi' }) => Promise<void>;
  onCancel: () => void;
}

export const ProfileEditForm: React.FC<ProfileEditFormProps> = ({
  initialName,
  initialPhone,
  initialLanguage,
  email,
  role,
  isSaving,
  onSave,
  onCancel,
}) => {
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [language, setLanguage] = useState<'English' | 'Hindi'>(initialLanguage);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setName(initialName);
    setPhone(initialPhone);
    setLanguage(initialLanguage);
  }, [initialName, initialPhone, initialLanguage]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setLocalError('Full name must be at least 2 characters.');
      return;
    }
    const cleanPhone = phone.trim();
    if (cleanPhone && !/^[0-9+()\s-]{5,30}$/.test(cleanPhone)) {
      setLocalError('Enter a valid phone number (digits, +, spaces, hyphens, or parentheses).');
      return;
    }
    setLocalError(null);
    await onSave({
      name: trimmedName,
      phone: cleanPhone,
      language,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-3xl border-2 border-blue-200 shadow-sm p-5 sm:p-6 space-y-4"
    >
      <div>
        <h2 className="text-base sm:text-lg font-black text-slate-900">Edit Permitted Profile Details</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Your role, verified email address, and linked school relationships are protected and cannot be changed here.
        </p>
      </div>

      {localError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
          {localError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="profile-edit-name">
            Full Name
          </label>
          <input
            id="profile-edit-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            required
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Enter your full name"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="profile-edit-phone">
            Phone Number (optional)
          </label>
          <input
            id="profile-edit-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            maxLength={30}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="e.g. +91 98765 43210"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="profile-edit-language">
            Preferred Language
          </label>
          <select
            id="profile-edit-language"
            value={language}
            onChange={(e) => setLanguage(e.target.value === 'Hindi' ? 'Hindi' : 'English')}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="English">English</option>
            <option value="Hindi">हिंदी (Hindi)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-500 mb-1">
            Email & Role (read-only)
          </label>
          <div className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-xs font-semibold text-slate-600 truncate">
            {email} • {getRoleDisplayName(role)}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSaving}
          className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-xs cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
        >
          <span className="material-symbols-outlined text-base">
            {isSaving ? 'sync' : 'save'}
          </span>
          <span>{isSaving ? 'Saving to Firestore…' : 'Save Changes'}</span>
        </button>
      </div>
    </form>
  );
};

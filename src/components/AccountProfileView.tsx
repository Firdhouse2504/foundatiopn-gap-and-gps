import React, { useEffect, useMemo, useState } from 'react';
import { authService, AuthUser, ROLE_DISPLAY_LABEL } from '../services/authService';
import { auth } from '../services/firebase';
import {
  firestoreService,
  FirestoreParentLinkRecord,
  FirestoreStudentRecord,
  LiveParentChildBundle,
} from '../services/firestoreService';
import { soundService } from '../services/soundService';

interface AccountProfileViewProps {
  authUser: AuthUser;
  onBackToDashboard: () => void;
  onUserUpdated: (user: AuthUser) => void;
  embedded?: boolean;
}

interface FirestoreOwnProfile {
  uid: string;
  name?: string;
  email?: string;
  phone?: string;
  role?: 'STUDENT' | 'PARENT' | 'TEACHER';
  accountStatus?: 'ACTIVE' | 'PENDING' | 'REJECTED';
  registrationStatus?: string;
  emailVerified?: boolean;
  authProvider?: string;
  assignedTeacherUid?: string;
  assignedTeacherName?: string;
  section?: string;
  createdAt?: any;
  lastLoginAt?: any;
  updatedAt?: any;
}

interface StudentDetailsPayload {
  studentId: string;
  firebaseUid: string | null;
  username: string | null;
  grade: 'Class 3' | 'Class 4' | 'Class 5';
  section: string | null;
  assignedTeacher: { id: string | null; uid: string | null; name: string } | null;
  linkedParents: Array<{ id: string; name: string; email: string; status: string }>;
}

interface TeacherStudentRow {
  id: string;
  name: string;
  email: string;
  grade: string;
  section?: string;
  parents?: Array<{ id: string; name: string; email: string }>;
}

interface ParentChildRow {
  id: string;
  name: string;
  email?: string;
  grade?: string;
  section?: string;
  assignedTeacherName?: string;
  status?: string;
}

function formatDateValue(value: any): string {
  if (!value) return '—';
  let d: Date | null = null;
  if (typeof value?.toDate === 'function') {
    d = value.toDate();
  } else if (typeof value?.seconds === 'number') {
    d = new Date(value.seconds * 1000);
  } else if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) d = parsed;
  }
  if (!d || Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatAuthProvider(provider?: string): string {
  if (provider === 'google.com') return 'Google Sign-In';
  if (provider === 'password') return 'Email & Password';
  return '—';
}

function DetailRow({ label, value, mono = false }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-0.5">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <div className={`text-sm font-bold text-slate-900 break-words ${mono ? 'font-mono text-xs' : ''}`}>
        {value}
      </div>
    </div>
  );
}

export const AccountProfileView: React.FC<AccountProfileViewProps> = ({
  authUser,
  onBackToDashboard,
  onUserUpdated,
  embedded = false,
}) => {
  const [fsProfile, setFsProfile] = useState<FirestoreOwnProfile | null>(null);
  const [fsStudent, setFsStudent] = useState<FirestoreStudentRecord | null>(null);
  const [fsStudentParentLinks, setFsStudentParentLinks] = useState<FirestoreParentLinkRecord[]>([]);
  const [studentDetails, setStudentDetails] = useState<StudentDetailsPayload | null>(null);
  const [teacherStudents, setTeacherStudents] = useState<TeacherStudentRow[]>([]);
  const [serverParentChildren, setServerParentChildren] = useState<ParentChildRow[]>([]);
  const [liveParentBundles, setLiveParentBundles] = useState<LiveParentChildBundle[]>([]);
  const [isLoadingDetails, setIsLoadingDetails] = useState(true);
  const [fbAuthUid, setFbAuthUid] = useState<string>(() =>
    auth.currentUser?.emailVerified ? auth.currentUser.uid : ''
  );

  // Edit state (permitted personal details only: name, phone, language)
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(authUser.name || '');
  const [draftPhone, setDraftPhone] = useState(authUser.phone || '');
  const [draftLanguage, setDraftLanguage] = useState<'English' | 'Hindi'>(
    authUser.language === 'Hindi' ? 'Hindi' : 'English'
  );
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Track Firebase Auth hydration so refreshing directly on Profile always loads Firestore docs
  useEffect(() => {
    const unsub = auth.onAuthStateChanged((user) => {
      setFbAuthUid(user?.emailVerified ? user.uid : '');
    });
    return () => unsub();
  }, []);

  const activeFbUid = fbAuthUid || authUser.firebaseUid || '';

  useEffect(() => {
    let cancelled = false;
    setIsLoadingDetails(true);

    const tasks: Array<Promise<any>> = [];

    if (fbAuthUid && auth.currentUser?.uid === fbAuthUid) {
      tasks.push(
        firestoreService.getOwnUserProfile(fbAuthUid).then((prof) => {
          if (cancelled || !prof) return;
          setFsProfile(prof);
          if (!isEditing) {
            if (prof.name) setDraftName(prof.name);
            if (typeof prof.phone === 'string') setDraftPhone(prof.phone);
          }
        })
      );
    }

    if (authUser.role === 'STUDENT') {
      if (fbAuthUid && auth.currentUser?.uid === fbAuthUid) {
        tasks.push(
          firestoreService.getOwnStudentProfile(fbAuthUid).then((stuDoc) => {
            if (cancelled || !stuDoc) return;
            setFsStudent(stuDoc);
            if (!isEditing) {
              if (stuDoc.name) setDraftName(stuDoc.name);
              if (stuDoc.language) {
                setDraftLanguage(stuDoc.language === 'Hindi' ? 'Hindi' : 'English');
              }
            }
          })
        );
        tasks.push(
          firestoreService.getOwnStudentParentLinks(fbAuthUid).then((links) => {
            if (!cancelled) setFsStudentParentLinks(links);
          })
        );
      }
      tasks.push(
        authService
          .getStudentMyProfileDetails()
          .then((details) => {
            if (!cancelled) setStudentDetails(details);
          })
          .catch(() => {})
      );
    } else if (authUser.role === 'TEACHER') {
      tasks.push(
        authService
          .getTeacherDashboard()
          .then((dash) => {
            if (!cancelled && Array.isArray(dash?.students)) {
              setTeacherStudents(dash.students);
            }
          })
          .catch(() => {})
      );
    } else if (authUser.role === 'PARENT') {
      tasks.push(
        authService
          .getParentChildren()
          .then((children) => {
            if (!cancelled && Array.isArray(children)) {
              setServerParentChildren(
                children.map((c: any) => ({
                  id: c.id || c.studentId || '',
                  name: c.name || 'Student',
                  email: c.email || undefined,
                  grade: c.grade || undefined,
                  section: c.section || undefined,
                  assignedTeacherName: c.assignedTeacherName || c.teacherName || undefined,
                  status: c.accountStatus || c.status || undefined,
                }))
              );
            }
          })
          .catch(() => {})
      );
    }

    Promise.allSettled(tasks).finally(() => {
      if (!cancelled) setIsLoadingDetails(false);
    });

    return () => {
      cancelled = true;
    };
  }, [authUser.id, authUser.role, fbAuthUid]);

  // Real-time parent-child links so newly approved links show immediately on Parent Profile
  useEffect(() => {
    if (authUser.role !== 'PARENT' || !activeFbUid || auth.currentUser?.uid !== activeFbUid) {
      setLiveParentBundles([]);
      return;
    }
    const unsub = firestoreService.subscribeToParentChildrenFirestore(activeFbUid, (bundles) => {
      setLiveParentBundles(bundles);
    });
    return () => unsub();
  }, [authUser.role, activeFbUid]);

  // Sync draft defaults when switching users or canceling edit
  useEffect(() => {
    if (!isEditing) {
      setDraftName(
        (authUser.role === 'STUDENT' ? fsStudent?.name : '') || fsProfile?.name || authUser.name || ''
      );
      setDraftPhone(
        typeof fsProfile?.phone === 'string'
          ? fsProfile.phone
          : typeof authUser.phone === 'string'
          ? authUser.phone
          : ''
      );
      const savedLang =
        authUser.language || (authUser.role === 'STUDENT' ? fsStudent?.language : undefined);
      setDraftLanguage(savedLang === 'Hindi' ? 'Hindi' : 'English');
    }
  }, [
    authUser.name,
    authUser.phone,
    authUser.language,
    authUser.role,
    fsProfile?.name,
    fsProfile?.phone,
    fsStudent?.name,
    fsStudent?.language,
    isEditing,
  ]);

  const mergedStudentParents = useMemo(() => {
    const map = new Map<string, { id: string; name: string; email: string; status?: string }>();
    (studentDetails?.linkedParents || []).forEach((p) => {
      const key = (p.email || p.id || p.name).toLowerCase();
      map.set(key, p);
    });
    fsStudentParentLinks.forEach((l) => {
      const key = (l.parentEmail || l.parentUid || l.parentName).toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          id: l.parentUid,
          name: l.parentName || 'Parent',
          email: l.parentEmail || '',
          status: 'LINKED',
        });
      }
    });
    return Array.from(map.values());
  }, [studentDetails?.linkedParents, fsStudentParentLinks]);

  const mergedParentChildren = useMemo<ParentChildRow[]>(() => {
    const map = new Map<string, ParentChildRow>();
    serverParentChildren.forEach((c) => {
      if (!c.id && !c.name) return;
      map.set(c.name.toLowerCase(), c);
    });
    liveParentBundles.forEach((b) => {
      const key = (b.link.studentName || '').toLowerCase();
      const existing = map.get(key);
      map.set(key, {
        id: existing?.id || b.link.studentUid,
        name: b.profile?.name || b.link.studentName || existing?.name || 'Student',
        email: existing?.email,
        grade: b.profile?.grade || b.link.grade || existing?.grade,
        section: b.profile?.section || b.link.section || existing?.section,
        assignedTeacherName:
          b.profile?.teacherName || b.link.teacherName || existing?.assignedTeacherName,
        status: existing?.status || 'ACTIVE',
      });
    });
    return Array.from(map.values());
  }, [serverParentChildren, liveParentBundles]);

  const teacherClasses = useMemo(() => {
    const set = new Set<string>();
    teacherStudents.forEach((s) => {
      if (s.grade) {
        set.add(s.section ? `${s.grade} - ${s.section}` : s.grade);
      }
    });
    return Array.from(set).sort();
  }, [teacherStudents]);

  const displayName =
    (authUser.role === 'STUDENT' ? fsStudent?.name : '') || fsProfile?.name || authUser.name;
  const displayEmail = fsProfile?.email || authUser.email;
  const displayPhone = (fsProfile?.phone ?? authUser.phone ?? '').trim();
  const displayStatus = fsProfile?.accountStatus || authUser.status || 'ACTIVE';
  const displayRegStatus = fsProfile?.registrationStatus || authUser.registrationStatus || displayStatus;
  const displayVerified =
    fsProfile?.emailVerified !== undefined ? fsProfile.emailVerified : Boolean(authUser.emailVerified);
  const displayProvider = fsProfile?.authProvider || authUser.authProvider;
  const displayCreatedAt = fsProfile?.createdAt || fsStudent?.createdAt || authUser.createdAt;
  const displayLastLoginAt = fsProfile?.lastLoginAt || authUser.lastLoginAt;
  const displayLanguage =
    authUser.language || (authUser.role === 'STUDENT' ? fsStudent?.language : undefined) || 'English';
  const displayStudentId = fsStudent?.studentId || studentDetails?.studentId || authUser.id;
  const displayStudentGrade = fsStudent?.grade || studentDetails?.grade || authUser.grade || '—';
  const displayStudentSection =
    fsStudent?.section || studentDetails?.section || fsProfile?.section || authUser.section || '';
  const displayStudentTeacher =
    studentDetails?.assignedTeacher?.name ||
    fsStudent?.teacherName ||
    fsProfile?.assignedTeacherName ||
    authUser.assignedTeacherName ||
    '';

  const roleEmoji =
    authUser.role === 'TEACHER' ? '👩‍🏫' : authUser.role === 'PARENT' ? '👨‍👩‍👧' : '👦';
  const roleBadgeClass =
    authUser.role === 'TEACHER'
      ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
      : authUser.role === 'PARENT'
      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
      : 'bg-blue-100 text-blue-800 border-blue-200';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = draftName.trim();
    const cleanedPhone = draftPhone.trim().replace(/[^0-9+()\s-]/g, '').slice(0, 30);

    if (cleanedName.length < 2) {
      setSaveMessage({ type: 'error', text: 'Full name must be at least 2 characters.' });
      return;
    }

    setIsSaving(true);
    setSaveMessage(null);
    try {
      const updatedServerUser = await authService.updatePreferences({
        name: cleanedName,
        phone: cleanedPhone,
        language: draftLanguage,
      });

      let firestoreSaved = false;
      let studentDocSaved = false;
      let firestoreError: string | undefined;
      if (auth.currentUser?.emailVerified && auth.currentUser.uid) {
        const uid = auth.currentUser.uid;
        const fsResult = await firestoreService.updateOwnUserProfile(uid, {
          name: cleanedName,
          phone: cleanedPhone,
        });
        firestoreSaved = fsResult.saved;
        firestoreError = fsResult.error;
        if (fsResult.saved) {
          setFsProfile((prev) => ({
            ...(prev || { uid }),
            name: cleanedName,
            phone: cleanedPhone,
          }));
        }

        // Also update the existing Firestore `/students/{uid}` document for Student accounts
        if (authUser.role === 'STUDENT') {
          const stuResult = await firestoreService.updateOwnStudentProfile(uid, {
            name: cleanedName,
            language: draftLanguage,
          });
          studentDocSaved = stuResult.saved;
          if (stuResult.saved) {
            setFsStudent((prev) =>
              prev ? { ...prev, name: cleanedName, language: draftLanguage } : prev
            );
          } else if (stuResult.exists && stuResult.error) {
            firestoreError = firestoreError || stuResult.error;
          }
        }
      }

      if (!updatedServerUser && !firestoreSaved && !studentDocSaved) {
        setSaveMessage({
          type: 'error',
          text: firestoreError || 'Could not save profile changes. Please try again.',
        });
        return;
      }

      const nextUser: AuthUser = updatedServerUser
        ? { ...updatedServerUser, phone: cleanedPhone, name: cleanedName, language: draftLanguage }
        : { ...authUser, name: cleanedName, phone: cleanedPhone, language: draftLanguage };

      onUserUpdated(nextUser);
      soundService.playSuccessChime();
      setIsEditing(false);
      if (auth.currentUser?.emailVerified && !firestoreSaved && !studentDocSaved) {
        setSaveMessage({
          type: 'error',
          text: `Saved to server, but Cloud Firestore could not confirm the update: ${
            firestoreError || 'please try again'
          }`,
        });
      } else {
        setSaveMessage({
          type: 'success',
          text:
            authUser.role === 'STUDENT' && studentDocSaved
              ? 'Your profile changes have been saved to your student record.'
              : 'Your profile details have been saved.',
        });
      }
    } catch (err: any) {
      setSaveMessage({
        type: 'error',
        text: err?.message || 'Could not save profile changes.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className={embedded ? 'flex flex-col gap-5' : 'flex-1 w-full max-w-3xl mx-auto px-4 md:px-8 py-6 pb-20 flex flex-col gap-5'}>
      {/* Top Heading & Back Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Profile</h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium">
            Your verified {ROLE_DISPLAY_LABEL[authUser.role]} account details and saved links
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            soundService.playTapSound();
            onBackToDashboard();
          }}
          className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
        >
          <span className="material-symbols-outlined text-base">arrow_back</span>
          <span>Back to Dashboard</span>
        </button>
      </div>

      {/* Feedback Banner */}
      {saveMessage && (
        <div
          className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center gap-2 ${
            saveMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <span className="material-symbols-outlined text-lg">
            {saveMessage.type === 'success' ? 'check_circle' : 'error'}
          </span>
          <span>{saveMessage.text}</span>
        </div>
      )}

      {/* Profile Header Card */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-orange-50 border-2 border-orange-200 flex items-center justify-center text-3xl sm:text-4xl shrink-0">
            {roleEmoji}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 truncate">
                {displayName}
              </h2>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${roleBadgeClass}`}>
                {ROLE_DISPLAY_LABEL[authUser.role]}
              </span>
              {authUser.isAdmin && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-200">
                  Admin
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-600 font-medium truncate">{displayEmail}</p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border ${
                  displayStatus === 'ACTIVE'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : displayStatus === 'PENDING'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-red-50 text-red-700 border-red-200'
                }`}
              >
                <span>{displayStatus}</span>
              </span>
              <span className="text-[11px] font-semibold text-slate-500">
                {displayVerified ? '✓ Email Verified' : 'Email verification pending'}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundService.playTapSound();
            setSaveMessage(null);
            setIsEditing((prev) => !prev);
          }}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start sm:self-center shrink-0"
        >
          <span className="material-symbols-outlined text-base">
            {isEditing ? 'close' : 'edit'}
          </span>
          <span>{isEditing ? 'Cancel Edit' : 'Edit Profile'}</span>
        </button>
      </div>

      {/* Edit Profile Form (Permitted Personal Details Only) */}
      {isEditing && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-indigo-50/60 rounded-3xl border border-indigo-200 p-6 space-y-4"
        >
          <div>
            <h3 className="text-base font-black text-indigo-950">Edit Personal Details</h3>
            <p className="text-xs text-slate-600">
              You can update your name, phone number{authUser.role === 'STUDENT' ? '' : ' (optional)'}, and
              preferred language. Roles, email address, account status, and assigned relationships are protected.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Phone Number <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                type="tel"
                maxLength={30}
                value={draftPhone}
                onChange={(e) => setDraftPhone(e.target.value)}
                placeholder="Enter phone number"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Preferred Language</label>
              <select
                value={draftLanguage}
                onChange={(e) => setDraftLanguage(e.target.value === 'Hindi' ? 'Hindi' : 'English')}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="English">English</option>
                <option value="Hindi">हिंदी (Hindi)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">
                Email Address (read-only)
              </label>
              <input
                type="text"
                value={displayEmail}
                disabled
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-sm font-semibold text-slate-500 cursor-not-allowed"
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      )}

      {/* Personal Information */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
        <h3 className="text-base font-black text-slate-900">Personal Information</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <DetailRow label="Full Name" value={displayName} />
          <DetailRow label="Email Address" value={displayEmail || '—'} />
          {authUser.role !== 'STUDENT' && (
            <DetailRow label="Phone Number" value={displayPhone || 'Not provided'} />
          )}
          {authUser.role === 'STUDENT' && (
            <>
              <DetailRow label="Username" value={studentDetails?.username || authUser.username || '—'} />
              <DetailRow label="Student ID" value={displayStudentId} mono />
              <DetailRow
                label="Class & Section"
                value={`${displayStudentGrade}${
                  displayStudentSection ? ` - Section ${displayStudentSection}` : ''
                }`}
              />
              {displayPhone && <DetailRow label="Phone Number" value={displayPhone} />}
            </>
          )}
          {authUser.role === 'TEACHER' && (
            <DetailRow label="Teacher ID" value={authUser.id} mono />
          )}
          <DetailRow label="Preferred Language" value={displayLanguage} />
          <DetailRow label="Role" value={ROLE_DISPLAY_LABEL[authUser.role]} />
        </div>
      </div>

      {/* Role-Specific Linked Relationships */}
      {authUser.role === 'PARENT' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
          <h3 className="text-base font-black text-slate-900">
            Linked Child &amp; Assigned Teacher ({mergedParentChildren.length})
          </h3>
          {isLoadingDetails && mergedParentChildren.length === 0 ? (
            <p className="text-xs text-slate-500">Loading linked student details...</p>
          ) : mergedParentChildren.length === 0 ? (
            <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-600">
              No linked child record is saved for this account yet.
            </div>
          ) : (
            <div className="space-y-3">
              {mergedParentChildren.map((child) => (
                <div
                  key={`${child.id}-${child.name}`}
                  className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                      Child Name
                    </p>
                    <p className="text-sm font-black text-slate-900">{child.name}</p>
                    {child.email && <p className="text-xs text-slate-600">{child.email}</p>}
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                      Class &amp; Assigned Teacher
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      {child.grade || '—'}
                      {child.section ? ` - Section ${child.section}` : ''}
                    </p>
                    <p className="text-xs text-slate-700">
                      Teacher: <strong>{child.assignedTeacherName || 'Assignment pending'}</strong>
                    </p>
                  </div>
                  <div className="sm:col-span-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-600 font-mono">
                    <span>Student ID: {child.id || '—'}</span>
                    {child.status && (
                      <span className="font-sans font-bold text-emerald-800 uppercase">
                        Status: {child.status}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {authUser.role === 'STUDENT' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
          <h3 className="text-base font-black text-slate-900">Class Teacher &amp; Linked Parent</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <DetailRow
              label="Assigned Class Teacher"
              value={displayStudentTeacher || 'Assignment pending'}
            />
            <DetailRow
              label="Linked Parent(s)"
              value={
                isLoadingDetails && mergedStudentParents.length === 0
                  ? 'Loading...'
                  : mergedStudentParents.length > 0
                  ? mergedStudentParents.map((p) => (
                      <div key={`${p.id}-${p.email || p.name}`} className="text-sm font-bold text-slate-900">
                        {p.name}
                        {p.email && (
                          <span className="block text-xs font-normal text-slate-600 break-all">
                            {p.email}
                          </span>
                        )}
                      </div>
                    ))
                  : 'No parent linked yet'
              }
            />
          </div>
        </div>
      )}

      {authUser.role === 'TEACHER' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-black text-slate-900">
              Assigned Class &amp; Students ({teacherStudents.length})
            </h3>
            {teacherClasses.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {teacherClasses.map((cls) => (
                  <span
                    key={cls}
                    className="px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 text-[11px] font-bold"
                  >
                    {cls}
                  </span>
                ))}
              </div>
            )}
          </div>
          {isLoadingDetails && teacherStudents.length === 0 ? (
            <p className="text-xs text-slate-500">Loading assigned students...</p>
          ) : teacherStudents.length === 0 ? (
            <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-600">
              No students are assigned to you yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 overflow-hidden">
              {teacherStudents.map((s) => (
                <div
                  key={s.id}
                  className="px-4 py-3 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">{s.name}</p>
                    <p className="text-slate-500">{s.email || s.id}</p>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700 font-semibold">
                    <span>
                      {s.grade}
                      {s.section ? ` - ${s.section}` : ''}
                    </span>
                    <span className="text-slate-300">•</span>
                    <span className={s.parents && s.parents.length > 0 ? 'text-emerald-700' : 'text-slate-400'}>
                      {s.parents && s.parents.length > 0
                        ? `Parent: ${s.parents[0].name}`
                        : 'No parent linked'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Registration Details & Account Status */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
        <h3 className="text-base font-black text-slate-900">Registration Details &amp; Account Status</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <DetailRow label="Account Status" value={displayStatus} />
          <DetailRow label="Registration Status" value={displayRegStatus.replace(/_/g, ' ')} />
          <DetailRow
            label="Email Verification"
            value={displayVerified ? 'Verified' : 'Pending Verification'}
          />
          <DetailRow label="Sign-In Method" value={formatAuthProvider(displayProvider)} />
          <DetailRow label="Account Created" value={formatDateValue(displayCreatedAt)} />
          <DetailRow label="Last Login" value={formatDateValue(displayLastLoginAt)} />
          {activeFbUid && <DetailRow label="Firebase UID" value={activeFbUid} mono />}
        </div>
      </div>
    </div>
  );
};

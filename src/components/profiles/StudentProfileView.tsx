import React, { useCallback, useEffect, useState } from 'react';
import { authService, AuthUser } from '../../services/authService';
import { auth } from '../../services/firebase';
import {
  firestoreService,
  FirestoreParentLinkRecord,
  FirestoreStudentRecord,
} from '../../services/firestoreService';
import {
  DetailRow,
  formatAuthProvider,
  formatDateOrNotProvided,
  formatTextOrNotProvided,
  isSafeHttpsPhoto,
  NOT_PROVIDED,
  ProfileAvatar,
  ProfileEditForm,
  ProfileHeroCard,
  ProfileSectionCard,
  ProfileStatusBadge,
} from './ProfileShared';

interface StudentProfileViewProps {
  authUser: AuthUser;
  onBackToDashboard: () => void;
  onUserUpdated: (user: AuthUser) => void;
  embedded?: boolean;
}

interface StudentDetailsPayload {
  studentId: string;
  firebaseUid: string | null;
  username: string | null;
  grade: 'Class 3' | 'Class 4' | 'Class 5';
  section: string | null;
  assignedTeacher: { id: string | null; uid: string | null; name: string } | null;
  linkedParents: Array<{ id: string; username?: string | null; name: string; email: string; status: string }>;
}

export const StudentProfileView: React.FC<StudentProfileViewProps> = ({
  authUser,
  onBackToDashboard,
  onUserUpdated,
  embedded = false,
}) => {
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [fsUser, setFsUser] = useState<Awaited<ReturnType<typeof firestoreService.getOwnUserProfile>>>(null);
  const [fsStudent, setFsStudent] = useState<FirestoreStudentRecord | null>(null);
  const [fsParentLinks, setFsParentLinks] = useState<FirestoreParentLinkRecord[]>([]);
  const [apiDetails, setApiDetails] = useState<StudentDetailsPayload | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    const uid = auth.currentUser?.uid || authUser.firebaseUid || null;
    try {
      const [userDoc, studentDoc, parentLinks, serverDetails] = await Promise.all([
        uid ? firestoreService.getOwnUserProfile(uid) : Promise.resolve(null),
        uid ? firestoreService.getOwnStudentProfile(uid) : Promise.resolve(null),
        uid ? firestoreService.getOwnStudentParentLinks(uid) : Promise.resolve([]),
        authService.getStudentMyProfileDetails().catch(() => null),
      ]);
      setFsUser(userDoc);
      setFsStudent(studentDoc);
      setFsParentLinks(parentLinks);
      setApiDetails(serverDetails);
    } finally {
      setLoading(false);
    }
  }, [authUser.firebaseUid]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const resolvedUid = fsUser?.uid || authUser.firebaseUid || apiDetails?.firebaseUid || null;
  const resolvedName = fsUser?.name || fsStudent?.name || authUser.name;
  const resolvedEmail = fsUser?.email || authUser.email;
  const resolvedPhone = fsUser?.phone ?? authUser.phone ?? '';
  const resolvedLanguage: 'English' | 'Hindi' =
    fsStudent?.language === 'Hindi' || authUser.language === 'Hindi' ? 'Hindi' : 'English';
  const resolvedPhoto = isSafeHttpsPhoto(
    fsUser?.photoURL || authUser.photoURL || auth.currentUser?.photoURL || null
  );
  const resolvedGrade = fsStudent?.grade || apiDetails?.grade || authUser.grade || null;
  const resolvedSection =
    fsStudent?.section || fsUser?.section || apiDetails?.section || authUser.section || null;
  const resolvedTeacherName =
    fsStudent?.teacherName ||
    fsUser?.assignedTeacherName ||
    apiDetails?.assignedTeacher?.name ||
    authUser.assignedTeacherName ||
    null;
  const resolvedTeacherUid =
    fsStudent?.teacherUid ||
    fsUser?.assignedTeacherUid ||
    apiDetails?.assignedTeacher?.uid ||
    authUser.assignedTeacherUid ||
    null;

  // Merge linked parents from server + Firestore links without duplicating
  const mergedParents: Array<{ key: string; name: string; username?: string | null; email?: string; status?: string }> = [];
  const seenParentKeys = new Set<string>();
  (apiDetails?.linkedParents || []).forEach((p) => {
    const key = (p.email || p.id || p.name).toLowerCase();
    if (seenParentKeys.has(key)) return;
    seenParentKeys.add(key);
    mergedParents.push({ key, name: p.name, username: p.username || null, email: p.email, status: p.status });
  });
  fsParentLinks.forEach((link) => {
    const key = (link.parentEmail || link.parentUid || link.parentName).toLowerCase();
    if (seenParentKeys.has(key)) return;
    seenParentKeys.add(key);
    mergedParents.push({
      key,
      name: link.parentName,
      email: link.parentEmail || undefined,
      status: 'ACTIVE',
    });
  });

  const handleSave = async (values: {
    name: string;
    phone: string;
    language: 'English' | 'Hindi';
  }) => {
    setIsSaving(true);
    setFeedback(null);
    try {
      const updatedUser = await authService.updatePreferences({
        name: values.name,
        phone: values.phone,
        language: values.language,
      });

      const activeUid = auth.currentUser?.uid || authUser.firebaseUid || null;
      const warnings: string[] = [];
      if (activeUid && auth.currentUser?.emailVerified) {
        const [userRes, studentRes] = await Promise.all([
          firestoreService.updateOwnUserProfile(activeUid, {
            name: values.name,
            phone: values.phone,
          }),
          firestoreService.updateOwnStudentProfile(activeUid, {
            name: values.name,
            language: values.language,
          }),
        ]);
        if (!userRes.saved) warnings.push(userRes.error || 'Could not sync user record.');
        if (studentRes.exists && !studentRes.saved) {
          warnings.push(studentRes.error || 'Could not sync student progress profile.');
        }
      }

      if (updatedUser) {
        onUserUpdated(updatedUser);
      }
      await loadProfile();
      setIsEditing(false);
      setFeedback(
        warnings.length > 0
          ? {
              type: 'error',
              message: `Profile saved to your account, but Firestore reported: ${warnings.join(' ')}`,
            }
          : {
              type: 'success',
              message: 'Your Student profile changes have been saved to Cloud Firestore.',
            }
      );
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Could not save your profile changes.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className={embedded ? 'flex flex-col gap-5' : 'flex-1 w-full max-w-4xl mx-auto px-4 md:px-8 py-6 pb-20 flex flex-col gap-5'}>
      <ProfileHeroCard
        role="STUDENT"
        name={resolvedName}
        email={resolvedEmail}
        photoURL={resolvedPhoto}
        accountStatus={fsUser?.accountStatus || authUser.status}
        emailVerified={Boolean(fsUser?.emailVerified ?? authUser.emailVerified)}
        isEditing={isEditing}
        onToggleEdit={() => {
          setFeedback(null);
          setIsEditing((prev) => !prev);
        }}
        onBackToDashboard={onBackToDashboard}
        embedded={embedded}
        syncLabel={fsStudent ? 'Synced with Cloud Firestore' : loading ? 'Loading profile…' : null}
      />

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-bold flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <span className="material-symbols-outlined text-lg shrink-0">
            {feedback.type === 'success' ? 'check_circle' : 'error'}
          </span>
          <span>{feedback.message}</span>
        </div>
      )}

      {isEditing && (
        <ProfileEditForm
          initialName={resolvedName || ''}
          initialPhone={resolvedPhone}
          initialLanguage={resolvedLanguage}
          email={resolvedEmail}
          role="STUDENT"
          isSaving={isSaving}
          onSave={handleSave}
          onCancel={() => setIsEditing(false)}
        />
      )}

      {/* 1. Personal Information */}
      <ProfileSectionCard
        title="Personal Information"
        icon="person"
        subtitle="Your saved personal identity and contact preferences"
      >
        <DetailRow label="Full Name" value={resolvedName} />
        <DetailRow label="Email Address" value={resolvedEmail} />
        <DetailRow
          label="Username"
          value={
            apiDetails?.username || fsUser?.username || fsStudent?.username || authUser.username
              ? `@${apiDetails?.username || fsUser?.username || fsStudent?.username || authUser.username}`
              : null
          }
          mono
        />
        <DetailRow label="Phone Number" value={resolvedPhone || null} />
        <DetailRow label="Preferred Language" value={resolvedLanguage} />
        <DetailRow label="Profile Photo">
          {resolvedPhoto ? (
            <div className="flex items-center gap-2.5 mt-0.5">
              <ProfileAvatar photoURL={resolvedPhoto} name={resolvedName} role="STUDENT" size="sm" />
              <span className="text-xs font-semibold text-slate-600">Photo available</span>
            </div>
          ) : (
            <span className="italic font-medium text-slate-400">{NOT_PROVIDED}</span>
          )}
        </DetailRow>
      </ProfileSectionCard>

      {/* 2. Academic Information */}
      <ProfileSectionCard
        title="Academic Information"
        icon="school"
        subtitle="Class, section, and saved learning record details"
      >
        <DetailRow label="Student ID" value={fsStudent?.studentId || apiDetails?.studentId || authUser.id} mono />
        <DetailRow label="Class / Grade" value={resolvedGrade} />
        <DetailRow label="Section" value={resolvedSection} />
        <DetailRow
          label="Active Subject"
          value={
            fsStudent?.activeSubject === 'ENGLISH'
              ? 'English'
              : fsStudent?.activeSubject === 'MATH'
              ? 'Mathematics'
              : null
          }
        />
        <DetailRow
          label="Lessons Completed"
          value={fsStudent ? fsStudent.completedLessonsCount : null}
        />
        <DetailRow
          label="Skills Mastered"
          value={fsStudent ? fsStudent.masteredSkillCount : null}
        />
      </ProfileSectionCard>

      {/* 3. Account Information */}
      <ProfileSectionCard
        title="Account Information"
        icon="verified_user"
        subtitle="Verification, login method, and registration timestamps"
      >
        <DetailRow label="Role" value="Student" />
        <DetailRow label="Account Status">
          <ProfileStatusBadge status={fsUser?.accountStatus || authUser.status} />
        </DetailRow>
        <DetailRow label="Registration Status">
          <ProfileStatusBadge status={fsUser?.registrationStatus || authUser.registrationStatus} />
        </DetailRow>
        <DetailRow
          label="Email Verified"
          value={
            fsUser?.emailVerified ?? authUser.emailVerified
              ? 'Yes — Verified'
              : 'Not verified'
          }
        />
        <DetailRow
          label="Sign-In Method"
          value={formatAuthProvider(fsUser?.authProvider || authUser.authProvider)}
        />
        <DetailRow
          label="Registered Date"
          value={formatDateOrNotProvided(fsUser?.createdAt || fsStudent?.createdAt || authUser.createdAt)}
        />
        <DetailRow
          label="Last Sign-In"
          value={formatDateOrNotProvided(fsUser?.lastLoginAt || authUser.lastLoginAt)}
        />
        <DetailRow label="Firebase UID" value={resolvedUid} mono />
      </ProfileSectionCard>

      {/* 4. Linked Information */}
      <ProfileSectionCard
        title="Linked Information"
        icon="hub"
        subtitle="Your assigned Class Teacher and linked Parent accounts"
      >
        <DetailRow label="Assigned Class Teacher" value={resolvedTeacherName} />
        <DetailRow label="Assigned Teacher ID" value={resolvedTeacherUid} mono />

        <div className="sm:col-span-2 rounded-2xl bg-slate-50 border border-slate-200/80 px-3.5 py-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
            Linked Parent Account(s)
          </p>
          {mergedParents.length === 0 ? (
            <p className="text-sm italic font-medium text-slate-400">{NOT_PROVIDED}</p>
          ) : (
            <div className="space-y-2">
              {mergedParents.map((parent) => (
                <div
                  key={parent.key}
                  className="bg-white rounded-xl border border-slate-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {formatTextOrNotProvided(parent.name)}
                      {parent.username ? (
                        <span className="ml-1.5 text-xs font-semibold text-emerald-700">
                          @{parent.username}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {formatTextOrNotProvided(parent.email)}
                    </p>
                  </div>
                  <ProfileStatusBadge status={parent.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </ProfileSectionCard>
    </div>
  );
};

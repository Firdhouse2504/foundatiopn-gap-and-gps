import React, { useCallback, useEffect, useState } from 'react';
import { authService, AuthUser } from '../../services/authService';
import { auth } from '../../services/firebase';
import { firestoreService } from '../../services/firestoreService';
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

interface TeacherProfileViewProps {
  authUser: AuthUser;
  onBackToDashboard: () => void;
  onUserUpdated: (user: AuthUser) => void;
}

type TeacherDetailsPayload = Awaited<ReturnType<typeof authService.getTeacherMyProfileDetails>>;
type OwnTeacherProfileDoc = Awaited<ReturnType<typeof firestoreService.getOwnTeacherProfile>>;

export const TeacherProfileView: React.FC<TeacherProfileViewProps> = ({
  authUser,
  onBackToDashboard,
  onUserUpdated,
}) => {
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [fsUser, setFsUser] = useState<Awaited<ReturnType<typeof firestoreService.getOwnUserProfile>>>(null);
  const [fsTeacherProfile, setFsTeacherProfile] = useState<OwnTeacherProfileDoc>(null);
  const [apiDetails, setApiDetails] = useState<TeacherDetailsPayload | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    const uid = auth.currentUser?.uid || authUser.firebaseUid || null;
    try {
      const [userDoc, teacherDoc, serverDetails] = await Promise.all([
        uid ? firestoreService.getOwnUserProfile(uid) : Promise.resolve(null),
        uid ? firestoreService.getOwnTeacherProfile(uid) : Promise.resolve(null),
        authService.getTeacherMyProfileDetails().catch(() => null),
      ]);
      setFsUser(userDoc);
      setFsTeacherProfile(teacherDoc);
      setApiDetails(serverDetails);
    } finally {
      setLoading(false);
    }
  }, [authUser.firebaseUid]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const resolvedUid =
    fsTeacherProfile?.uid || fsUser?.uid || authUser.firebaseUid || apiDetails?.firebaseUid || null;
  const resolvedName = fsTeacherProfile?.name || fsUser?.name || authUser.name;
  const resolvedEmail = fsTeacherProfile?.email || fsUser?.email || authUser.email;
  const resolvedPhone =
    fsTeacherProfile?.phone ?? fsUser?.phone ?? apiDetails?.phone ?? authUser.phone ?? '';
  const resolvedLanguage: 'English' | 'Hindi' =
    fsTeacherProfile?.language === 'Hindi' || authUser.language === 'Hindi' ? 'Hindi' : 'English';
  const resolvedPhoto = isSafeHttpsPhoto(
    fsTeacherProfile?.photoURL ||
      fsUser?.photoURL ||
      apiDetails?.photoURL ||
      authUser.photoURL ||
      auth.currentUser?.photoURL ||
      null
  );
  const resolvedGrade = apiDetails?.grade || apiDetails?.classCode?.grade || authUser.grade || null;
  const resolvedSection =
    fsTeacherProfile?.section ||
    fsUser?.section ||
    apiDetails?.section ||
    apiDetails?.classCode?.section ||
    authUser.section ||
    null;
  const assignedStudents = apiDetails?.assignedStudents || [];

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
        const [userRes, teacherRes] = await Promise.all([
          firestoreService.updateOwnUserProfile(activeUid, {
            name: values.name,
            phone: values.phone,
          }),
          firestoreService.updateOwnTeacherProfile(activeUid, {
            name: values.name,
            phone: values.phone,
            language: values.language,
          }),
        ]);
        if (!userRes.saved) warnings.push(userRes.error || 'Could not sync user record.');
        if (teacherRes.exists && !teacherRes.saved) {
          warnings.push(teacherRes.error || 'Could not sync teacher profile.');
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
              message: 'Your Class Teacher profile changes have been saved to Cloud Firestore.',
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
    <div className="flex-1 w-full max-w-4xl mx-auto px-4 md:px-8 py-6 pb-20 flex flex-col gap-5">
      <ProfileHeroCard
        role="TEACHER"
        name={resolvedName}
        email={resolvedEmail}
        photoURL={resolvedPhoto}
        accountStatus={fsTeacherProfile?.accountStatus || fsUser?.accountStatus || authUser.status}
        emailVerified={Boolean(
          fsTeacherProfile?.emailVerified ?? fsUser?.emailVerified ?? authUser.emailVerified
        )}
        isEditing={isEditing}
        onToggleEdit={() => {
          setFeedback(null);
          setIsEditing((prev) => !prev);
        }}
        onBackToDashboard={onBackToDashboard}
        syncLabel={fsTeacherProfile ? 'Synced with Cloud Firestore' : loading ? 'Loading profile…' : null}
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
          role="TEACHER"
          isSaving={isSaving}
          onSave={handleSave}
          onCancel={() => setIsEditing(false)}
        />
      )}

      {/* 1. Personal Information */}
      <ProfileSectionCard
        title="Personal Information"
        icon="person"
        subtitle="Your saved contact details and language preference"
      >
        <DetailRow label="Full Name" value={resolvedName} />
        <DetailRow label="Email Address" value={resolvedEmail} />
        <DetailRow
          label="Username"
          value={
            apiDetails?.username || fsTeacherProfile?.username || fsUser?.username || authUser.username
              ? `@${apiDetails?.username || fsTeacherProfile?.username || fsUser?.username || authUser.username}`
              : null
          }
          mono
        />
        <DetailRow label="Phone Number" value={resolvedPhone || null} />
        <DetailRow label="Preferred Language" value={resolvedLanguage} />
        <DetailRow label="Profile Photo">
          {resolvedPhoto ? (
            <div className="flex items-center gap-2.5 mt-0.5">
              <ProfileAvatar photoURL={resolvedPhoto} name={resolvedName} role="TEACHER" size="sm" />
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
        subtitle="Assigned class, section, and classroom registration code"
      >
        <DetailRow
          label="Teacher ID"
          value={fsTeacherProfile?.teacherId || apiDetails?.teacherId || authUser.id}
          mono
        />
        <DetailRow label="Assigned Class" value={resolvedGrade} />
        <DetailRow label="Section" value={resolvedSection} />
        <DetailRow label="Class Registration Code">
          {apiDetails?.classCode ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-black text-indigo-700">{apiDetails.classCode.code}</span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  apiDetails.classCode.isActive
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {apiDetails.classCode.isActive ? 'Active' : 'Signups Paused'}
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
                <span className="material-symbols-outlined text-[12px]">lock</span>
                <span>Permanent &amp; Locked</span>
              </span>
            </div>
          ) : (
            <span className="italic font-medium text-slate-400">{NOT_PROVIDED}</span>
          )}
        </DetailRow>
        <DetailRow
          label="Role Permissions"
          value={apiDetails?.isAdmin || authUser.isAdmin ? 'Class Teacher & Administrator' : 'Class Teacher'}
        />
      </ProfileSectionCard>

      {/* 3. Account Information */}
      <ProfileSectionCard
        title="Account Information"
        icon="verified_user"
        subtitle="Verification, login method, and registration timestamps"
      >
        <DetailRow label="Role" value="Class Teacher" />
        <DetailRow label="Account Status">
          <ProfileStatusBadge
            status={fsTeacherProfile?.accountStatus || fsUser?.accountStatus || authUser.status}
          />
        </DetailRow>
        <DetailRow label="Registration Status">
          <ProfileStatusBadge
            status={
              fsTeacherProfile?.registrationStatus ||
              fsUser?.registrationStatus ||
              authUser.registrationStatus
            }
          />
        </DetailRow>
        <DetailRow
          label="Email Verified"
          value={
            fsTeacherProfile?.emailVerified ?? fsUser?.emailVerified ?? authUser.emailVerified
              ? 'Yes — Verified'
              : 'Not verified'
          }
        />
        <DetailRow
          label="Sign-In Method"
          value={formatAuthProvider(
            fsTeacherProfile?.authProvider || fsUser?.authProvider || authUser.authProvider
          )}
        />
        <DetailRow
          label="Registered Date"
          value={formatDateOrNotProvided(
            fsTeacherProfile?.createdAt || fsUser?.createdAt || authUser.createdAt
          )}
        />
        <DetailRow
          label="Last Sign-In"
          value={formatDateOrNotProvided(
            fsTeacherProfile?.lastLoginAt || fsUser?.lastLoginAt || authUser.lastLoginAt
          )}
        />
        <DetailRow label="Firebase UID" value={resolvedUid} mono />
      </ProfileSectionCard>

      {/* 4. Linked Information */}
      <ProfileSectionCard
        title="Linked Information"
        icon="groups"
        subtitle="Students assigned to your class and linked parent accounts"
      >
        <DetailRow label="Assigned Students Count" value={assignedStudents.length} />
        <DetailRow
          label="Linked Parents Count"
          value={apiDetails ? apiDetails.linkedParentsCount : null}
        />

        <div className="sm:col-span-2 rounded-2xl bg-slate-50 border border-slate-200/80 px-3.5 py-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
            Assigned Students
          </p>
          {assignedStudents.length === 0 ? (
            <p className="text-sm italic font-medium text-slate-400">{NOT_PROVIDED}</p>
          ) : (
            <div className="space-y-2">
              {assignedStudents.map((stu) => (
                <div
                  key={stu.id}
                  className="bg-white rounded-xl border border-slate-200 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {formatTextOrNotProvided(stu.name)}
                      {stu.username ? (
                        <span className="ml-1.5 text-xs font-semibold text-indigo-600">
                          @{stu.username}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-slate-500">
                      Class: {formatTextOrNotProvided(stu.grade)} • Section:{' '}
                      {formatTextOrNotProvided(stu.section)} • {formatTextOrNotProvided(stu.email)}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Parent(s):{' '}
                      {stu.parents && stu.parents.length > 0
                        ? stu.parents
                            .map((p) => (p.username ? `${p.name} (@${p.username})` : p.name))
                            .join(', ')
                        : NOT_PROVIDED}
                    </p>
                  </div>
                  <ProfileStatusBadge status={stu.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </ProfileSectionCard>
    </div>
  );
};

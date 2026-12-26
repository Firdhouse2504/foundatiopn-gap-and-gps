import React, { useCallback, useEffect, useState } from 'react';
import { authService, AuthUser } from '../../services/authService';
import { auth } from '../../services/firebase';
import {
  firestoreService,
  LiveParentChildBundle,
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

interface ParentProfileViewProps {
  authUser: AuthUser;
  onBackToDashboard: () => void;
  onUserUpdated: (user: AuthUser) => void;
}

type ParentDetailsPayload = Awaited<ReturnType<typeof authService.getParentMyProfileDetails>>;
type OwnParentProfileDoc = Awaited<ReturnType<typeof firestoreService.getOwnParentProfile>>;

export const ParentProfileView: React.FC<ParentProfileViewProps> = ({
  authUser,
  onBackToDashboard,
  onUserUpdated,
}) => {
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [fsUser, setFsUser] = useState<Awaited<ReturnType<typeof firestoreService.getOwnUserProfile>>>(null);
  const [fsParentProfile, setFsParentProfile] = useState<OwnParentProfileDoc>(null);
  const [apiDetails, setApiDetails] = useState<ParentDetailsPayload | null>(null);
  const [liveChildren, setLiveChildren] = useState<LiveParentChildBundle[]>([]);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    const uid = auth.currentUser?.uid || authUser.firebaseUid || null;
    try {
      const [userDoc, parentDoc, serverDetails] = await Promise.all([
        uid ? firestoreService.getOwnUserProfile(uid) : Promise.resolve(null),
        uid ? firestoreService.getOwnParentProfile(uid) : Promise.resolve(null),
        authService.getParentMyProfileDetails().catch(() => null),
      ]);
      setFsUser(userDoc);
      setFsParentProfile(parentDoc);
      setApiDetails(serverDetails);
    } finally {
      setLoading(false);
    }
  }, [authUser.firebaseUid]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    const uid = auth.currentUser?.uid || authUser.firebaseUid;
    if (!uid || !auth.currentUser?.emailVerified) return;
    const unsubscribe = firestoreService.subscribeToParentChildrenFirestore(
      uid,
      (bundles) => setLiveChildren(bundles),
      () => {
        // Fall back silently to server-fetched child list if Firestore listener is denied
      }
    );
    return () => unsubscribe();
  }, [authUser.firebaseUid]);

  const resolvedUid =
    fsParentProfile?.uid || fsUser?.uid || authUser.firebaseUid || apiDetails?.firebaseUid || null;
  const resolvedName = fsParentProfile?.name || fsUser?.name || authUser.name;
  const resolvedEmail = fsParentProfile?.email || fsUser?.email || authUser.email;
  const resolvedPhone =
    fsParentProfile?.phone ?? fsUser?.phone ?? apiDetails?.phone ?? authUser.phone ?? '';
  const resolvedLanguage: 'English' | 'Hindi' =
    fsParentProfile?.language === 'Hindi' || authUser.language === 'Hindi' ? 'Hindi' : 'English';
  const resolvedPhoto = isSafeHttpsPhoto(
    fsParentProfile?.photoURL ||
      fsUser?.photoURL ||
      apiDetails?.photoURL ||
      authUser.photoURL ||
      auth.currentUser?.photoURL ||
      null
  );
  const resolvedSection =
    fsParentProfile?.section || fsUser?.section || apiDetails?.section || authUser.section || null;
  const resolvedTeacherName =
    fsParentProfile?.assignedTeacherName ||
    fsUser?.assignedTeacherName ||
    apiDetails?.assignedTeacher?.name ||
    authUser.assignedTeacherName ||
    null;
  const resolvedTeacherUid =
    fsParentProfile?.assignedTeacherUid ||
    fsUser?.assignedTeacherUid ||
    apiDetails?.assignedTeacher?.uid ||
    authUser.assignedTeacherUid ||
    null;

  // Merge linked children from server API and live Firestore bundles without duplicates
  const mergedChildren: Array<{
    key: string;
    name: string;
    username?: string | null;
    email?: string | null;
    grade?: string | null;
    section?: string | null;
    teacherName?: string | null;
    status?: string | null;
  }> = [];
  const seenChildKeys = new Set<string>();

  liveChildren.forEach((bundle) => {
    const childId = bundle.link.studentUid;
    const key = (childId || bundle.link.studentName).toLowerCase();
    if (seenChildKeys.has(key)) return;
    seenChildKeys.add(key);
    mergedChildren.push({
      key,
      name: bundle.profile?.name || bundle.link.studentName,
      username: bundle.profile?.username || null,
      grade: bundle.profile?.grade || bundle.link.grade || null,
      section: bundle.profile?.section || bundle.link.section || null,
      teacherName: bundle.profile?.teacherName || bundle.link.teacherName || null,
      status: 'ACTIVE',
    });
  });

  (apiDetails?.linkedChildren || []).forEach((child) => {
    const keyByUid = child.uid ? child.uid.toLowerCase() : '';
    const keyById = child.id.toLowerCase();
    if ((keyByUid && seenChildKeys.has(keyByUid)) || seenChildKeys.has(keyById)) {
      // Backfill username/email if live Firestore bundle didn't include them yet
      const existing = mergedChildren.find((c) => c.key === keyByUid || c.key === keyById);
      if (existing) {
        if (!existing.username && child.username) existing.username = child.username;
        if (!existing.email && child.email) existing.email = child.email;
      }
      return;
    }
    seenChildKeys.add(keyByUid || keyById);
    mergedChildren.push({
      key: keyByUid || keyById,
      name: child.name,
      username: child.username || null,
      email: child.email,
      grade: child.grade,
      section: child.section,
      teacherName: child.assignedTeacherName,
      status: child.status,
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
        const [userRes, parentRes] = await Promise.all([
          firestoreService.updateOwnUserProfile(activeUid, {
            name: values.name,
            phone: values.phone,
          }),
          firestoreService.updateOwnParentProfile(activeUid, {
            name: values.name,
            phone: values.phone,
            language: values.language,
          }),
        ]);
        if (!userRes.saved) warnings.push(userRes.error || 'Could not sync user record.');
        if (parentRes.exists && !parentRes.saved) {
          warnings.push(parentRes.error || 'Could not sync parent profile.');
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
              message: 'Your Parent profile changes have been saved to Cloud Firestore.',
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
        role="PARENT"
        name={resolvedName}
        email={resolvedEmail}
        photoURL={resolvedPhoto}
        accountStatus={fsParentProfile?.accountStatus || fsUser?.accountStatus || authUser.status}
        emailVerified={Boolean(
          fsParentProfile?.emailVerified ?? fsUser?.emailVerified ?? authUser.emailVerified
        )}
        isEditing={isEditing}
        onToggleEdit={() => {
          setFeedback(null);
          setIsEditing((prev) => !prev);
        }}
        onBackToDashboard={onBackToDashboard}
        syncLabel={fsParentProfile ? 'Synced with Cloud Firestore' : loading ? 'Loading profile…' : null}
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
          role="PARENT"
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
            apiDetails?.username || fsParentProfile?.username || fsUser?.username || authUser.username
              ? `@${apiDetails?.username || fsParentProfile?.username || fsUser?.username || authUser.username}`
              : null
          }
          mono
        />
        <DetailRow label="Phone Number" value={resolvedPhone || null} />
        <DetailRow label="Preferred Language" value={resolvedLanguage} />
        <DetailRow label="Profile Photo">
          {resolvedPhoto ? (
            <div className="flex items-center gap-2.5 mt-0.5">
              <ProfileAvatar photoURL={resolvedPhoto} name={resolvedName} role="PARENT" size="sm" />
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
        subtitle="Family enrollment summary and linked class details"
      >
        <DetailRow
          label="Parent ID"
          value={fsParentProfile?.parentId || apiDetails?.parentId || authUser.id}
          mono
        />
        <DetailRow label="Section" value={resolvedSection} />
        <DetailRow label="Linked Children Count" value={mergedChildren.length} />
        <DetailRow
          label="Pending Link Requests"
          value={apiDetails ? apiDetails.pendingLinkRequestsCount : null}
        />
      </ProfileSectionCard>

      {/* 3. Account Information */}
      <ProfileSectionCard
        title="Account Information"
        icon="verified_user"
        subtitle="Verification, login method, and registration timestamps"
      >
        <DetailRow label="Role" value="Parent" />
        <DetailRow label="Account Status">
          <ProfileStatusBadge
            status={fsParentProfile?.accountStatus || fsUser?.accountStatus || authUser.status}
          />
        </DetailRow>
        <DetailRow label="Registration Status">
          <ProfileStatusBadge
            status={
              fsParentProfile?.registrationStatus ||
              fsUser?.registrationStatus ||
              authUser.registrationStatus
            }
          />
        </DetailRow>
        <DetailRow
          label="Email Verified"
          value={
            fsParentProfile?.emailVerified ?? fsUser?.emailVerified ?? authUser.emailVerified
              ? 'Yes — Verified'
              : 'Not verified'
          }
        />
        <DetailRow
          label="Sign-In Method"
          value={formatAuthProvider(
            fsParentProfile?.authProvider || fsUser?.authProvider || authUser.authProvider
          )}
        />
        <DetailRow
          label="Registered Date"
          value={formatDateOrNotProvided(
            fsParentProfile?.createdAt || fsUser?.createdAt || authUser.createdAt
          )}
        />
        <DetailRow
          label="Last Sign-In"
          value={formatDateOrNotProvided(
            fsParentProfile?.lastLoginAt || fsUser?.lastLoginAt || authUser.lastLoginAt
          )}
        />
        <DetailRow label="Firebase UID" value={resolvedUid} mono />
      </ProfileSectionCard>

      {/* 4. Linked Information */}
      <ProfileSectionCard
        title="Linked Information"
        icon="family_restroom"
        subtitle="Your linked child or children and assigned Class Teacher"
      >
        <DetailRow label="Assigned Class Teacher" value={resolvedTeacherName} />
        <DetailRow label="Assigned Teacher ID" value={resolvedTeacherUid} mono />

        <div className="sm:col-span-2 rounded-2xl bg-slate-50 border border-slate-200/80 px-3.5 py-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
            Linked Child / Children
          </p>
          {mergedChildren.length === 0 ? (
            <p className="text-sm italic font-medium text-slate-400">{NOT_PROVIDED}</p>
          ) : (
            <div className="space-y-2">
              {mergedChildren.map((child) => (
                <div
                  key={child.key}
                  className="bg-white rounded-xl border border-slate-200 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {formatTextOrNotProvided(child.name)}
                      {child.username ? (
                        <span className="ml-1.5 text-xs font-semibold text-indigo-600">
                          @{child.username}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-slate-500">
                      Class: {formatTextOrNotProvided(child.grade)} • Section:{' '}
                      {formatTextOrNotProvided(child.section)} • Teacher:{' '}
                      {formatTextOrNotProvided(child.teacherName)}
                    </p>
                    {child.email && (
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">{child.email}</p>
                    )}
                  </div>
                  <ProfileStatusBadge status={child.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </ProfileSectionCard>
    </div>
  );
};

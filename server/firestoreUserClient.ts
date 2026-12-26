import fs from 'fs';
import path from 'path';

export interface FirestoreUserProfile {
  uid: string;
  username?: string;
  name: string;
  email: string;
  phone?: string;
  photoURL?: string;
  role: 'STUDENT' | 'PARENT' | 'TEACHER';
  accountStatus: 'ACTIVE' | 'PENDING' | 'REJECTED';
  authProvider: 'google.com' | 'password';
  emailVerified?: boolean;
  registrationStatus?: 'INVITED' | 'PENDING_VERIFICATION' | 'ACTIVE' | 'REVOKED';
  assignedTeacherUid?: string;
  assignedTeacherName?: string;
  section?: string;
  createdAt?: string;
  lastLoginAt?: string;
  updatedAt?: string;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

function getFirebaseConfig(): { projectId: string; databaseId: string } {
  let projectId = String(process.env.FIREBASE_PROJECT_ID || '').trim();
  let databaseId = String(process.env.FIREBASE_DATABASE_ID || '').trim();

  if (!projectId || !databaseId) {
    try {
      const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
        if (!projectId && parsed?.projectId) projectId = String(parsed.projectId).trim();
        if (!databaseId && parsed?.firestoreDatabaseId) {
          databaseId = String(parsed.firestoreDatabaseId).trim();
        }
      }
    } catch {
      // Fall back to env vars only
    }
  }

  return {
    projectId,
    databaseId: databaseId || '(default)',
  };
}

function getStringField(fields: Record<string, any>, key: string): string | undefined {
  const raw = fields[key]?.stringValue;
  return typeof raw === 'string' && raw.length > 0 ? raw : undefined;
}

function getBooleanField(fields: Record<string, any>, key: string): boolean | undefined {
  const raw = fields[key]?.booleanValue;
  return typeof raw === 'boolean' ? raw : undefined;
}

function getTimestampField(fields: Record<string, any>, key: string): string | undefined {
  const raw = fields[key]?.timestampValue;
  return typeof raw === 'string' && raw.length > 0 ? raw : undefined;
}

function parseFirestoreUserDocument(doc: any, expectedUid: string): FirestoreUserProfile | null {
  const fields = doc?.fields;
  if (!fields || typeof fields !== 'object') return null;

  const uid = getStringField(fields, 'uid') || expectedUid;
  if (uid !== expectedUid || !VALID_ID_REGEX.test(uid)) return null;

  const email = (getStringField(fields, 'email') || '').trim().toLowerCase();
  const name = (getStringField(fields, 'name') || '').trim();
  const role = getStringField(fields, 'role');
  const accountStatus = getStringField(fields, 'accountStatus');

  if (!email || !name) return null;
  if (role !== 'STUDENT' && role !== 'PARENT' && role !== 'TEACHER') return null;
  if (accountStatus !== 'ACTIVE' && accountStatus !== 'PENDING' && accountStatus !== 'REJECTED') {
    return null;
  }

  const rawProvider = getStringField(fields, 'authProvider');
  const authProvider: 'google.com' | 'password' =
    rawProvider === 'password' ? 'password' : 'google.com';

  const rawRegStatus = getStringField(fields, 'registrationStatus');
  const registrationStatus =
    rawRegStatus === 'INVITED' ||
    rawRegStatus === 'PENDING_VERIFICATION' ||
    rawRegStatus === 'ACTIVE' ||
    rawRegStatus === 'REVOKED'
      ? rawRegStatus
      : undefined;

  const photoURL = getStringField(fields, 'photoURL');
  const safePhoto =
    photoURL && photoURL.startsWith('https://') ? photoURL.slice(0, 512) : undefined;

  const rawUsername = getStringField(fields, 'username');
  const safeUsername =
    rawUsername && /^[a-z0-9._-]{3,30}$/.test(rawUsername) ? rawUsername : undefined;

  return {
    uid,
    username: safeUsername,
    name: name.slice(0, 100),
    email: email.slice(0, 160),
    phone: getStringField(fields, 'phone'),
    photoURL: safePhoto,
    role,
    accountStatus,
    authProvider,
    emailVerified: getBooleanField(fields, 'emailVerified'),
    registrationStatus,
    assignedTeacherUid: getStringField(fields, 'assignedTeacherUid'),
    assignedTeacherName: getStringField(fields, 'assignedTeacherName'),
    section: getStringField(fields, 'section'),
    createdAt: getTimestampField(fields, 'createdAt'),
    lastLoginAt: getTimestampField(fields, 'lastLoginAt'),
    updatedAt: getTimestampField(fields, 'updatedAt'),
  };
}

/**
 * Reads `/users/{uid}` from Cloud Firestore using the caller's own verified Firebase ID token.
 * Strictly obeys firestore.rules (no Admin SDK, no service account keys, no privilege escalation).
 */
export async function fetchFirestoreUserProfile(
  idToken: string,
  uid: string
): Promise<FirestoreUserProfile | null> {
  if (!idToken || !uid || !VALID_ID_REGEX.test(uid)) return null;
  const { projectId, databaseId } = getFirebaseConfig();
  if (!projectId) return null;

  const url =
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}` +
    `/databases/${encodeURIComponent(databaseId)}/documents/users/${encodeURIComponent(uid)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    return parseFirestoreUserDocument(data, uid);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export interface FirestoreTeacherAllowlistProfile {
  uid: string;
  displayName?: string;
  isAdmin: boolean;
  createdAt?: string;
}

/**
 * Reads `/teachers/{uid}` from Cloud Firestore using the caller's own verified Firebase ID token.
 * Allowed by firestore.rules for the owning UID (`isOwner(teacherUid)`), zero Admin SDK required.
 */
export async function fetchFirestoreTeacherAllowlistDoc(
  idToken: string,
  uid: string
): Promise<FirestoreTeacherAllowlistProfile | null> {
  if (!idToken || !uid || !VALID_ID_REGEX.test(uid)) return null;
  const { projectId, databaseId } = getFirebaseConfig();
  if (!projectId) return null;

  const url =
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}` +
    `/databases/${encodeURIComponent(databaseId)}/documents/teachers/${encodeURIComponent(uid)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    const fields = data?.fields;
    if (!fields || typeof fields !== 'object') return null;
    const docUid = getStringField(fields, 'uid') || uid;
    if (docUid !== uid || !VALID_ID_REGEX.test(docUid)) return null;
    return {
      uid: docUid,
      displayName: getStringField(fields, 'displayName'),
      isAdmin: getBooleanField(fields, 'isAdmin') === true,
      createdAt: getTimestampField(fields, 'createdAt'),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Creates or updates `/users/{uid}` in Cloud Firestore strictly as the authenticated user
 * using their own verified Firebase ID token (enforced by firestore.rules).
 * Never stores passwords, password hashes, tokens, or secrets.
 */
export async function upsertFirestoreUserProfile(
  idToken: string,
  profile: {
    uid: string;
    username?: string;
    name: string;
    email: string;
    phone?: string;
    photoURL?: string;
    role: 'STUDENT' | 'PARENT' | 'TEACHER';
    accountStatus?: 'ACTIVE' | 'PENDING' | 'REJECTED';
    authProvider: 'google.com' | 'password';
    emailVerified: boolean;
  }
): Promise<{ saved: boolean; status?: number; reason?: string }> {
  if (!idToken || !profile.uid || !VALID_ID_REGEX.test(profile.uid)) {
    return { saved: false, reason: 'Invalid user identifier' };
  }
  const { projectId, databaseId } = getFirebaseConfig();
  if (!projectId) {
    return { saved: false, reason: 'Missing Firebase project configuration' };
  }

  const docPath = `projects/${projectId}/databases/${databaseId}/documents/users/${profile.uid}`;
  const commitUrl =
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}` +
    `/databases/${encodeURIComponent(databaseId)}/documents:commit`;

  const safeName = String(profile.name || 'User').trim().slice(0, 100) || 'User';
  const safeEmail = String(profile.email || '').trim().toLowerCase().slice(0, 160);
  const safePhoto =
    profile.photoURL && profile.photoURL.startsWith('https://')
      ? profile.photoURL.slice(0, 512)
      : '';
  const rawProfileUsername = typeof profile.username === 'string' ? profile.username.trim().toLowerCase() : '';
  const safeUsername = /^[a-z0-9._-]{3,30}$/.test(rawProfileUsername) ? rawProfileUsername : undefined;

  const existing = await fetchFirestoreUserProfile(idToken, profile.uid);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    let writes: any[];
    if (existing) {
      // Only update owner-permitted fields so role, accountStatus, email, and createdAt remain immutable.
      const safePhone =
        typeof profile.phone === 'string'
          ? profile.phone.trim().replace(/[^0-9+()\s-]/g, '').slice(0, 30)
          : undefined;
      const updateFields: Record<string, any> = {
        name: { stringValue: safeName },
        authProvider: { stringValue: profile.authProvider },
        loginStatus: { stringValue: 'Online' },
        emailVerified: { booleanValue: Boolean(profile.emailVerified) },
      };
      const fieldPaths = ['name', 'authProvider', 'loginStatus', 'emailVerified'];
      if (!existing.username && safeUsername) {
        updateFields.username = { stringValue: safeUsername };
        fieldPaths.push('username');
      }
      if (safePhoto) {
        updateFields.photoURL = { stringValue: safePhoto };
        fieldPaths.push('photoURL');
      }
      if (safePhone !== undefined) {
        updateFields.phone = { stringValue: safePhone };
        fieldPaths.push('phone');
      }
      writes = [
        {
          update: {
            name: docPath,
            fields: updateFields,
          },
          updateMask: {
            fieldPaths,
          },
          updateTransforms: [
            { fieldPath: 'lastLoginAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        },
      ];
    } else {
      // Match firestore.rules role/accountStatus invariants strictly on initial create.
      const createStatus =
        profile.role === 'STUDENT' || profile.role === 'TEACHER'
          ? 'ACTIVE'
          : profile.accountStatus === 'ACTIVE'
          ? 'ACTIVE'
          : 'PENDING';
      const safePhoneCreate =
        typeof profile.phone === 'string'
          ? profile.phone.trim().replace(/[^0-9+()\s-]/g, '').slice(0, 30)
          : '';
      const createFields: Record<string, any> = {
        uid: { stringValue: profile.uid },
        name: { stringValue: safeName },
        email: { stringValue: safeEmail },
        photoURL: { stringValue: safePhoto },
        role: { stringValue: profile.role },
        authProvider: { stringValue: profile.authProvider },
        loginStatus: { stringValue: 'Online' },
        accountStatus: { stringValue: createStatus },
        emailVerified: { booleanValue: Boolean(profile.emailVerified) },
        registrationStatus: {
          stringValue: profile.emailVerified ? 'ACTIVE' : 'PENDING_VERIFICATION',
        },
      };
      if (safePhoneCreate) {
        createFields.phone = { stringValue: safePhoneCreate };
      }
      if (safeUsername) {
        createFields.username = { stringValue: safeUsername };
      }
      writes = [
        {
          update: {
            name: docPath,
            fields: createFields,
          },
          currentDocument: { exists: false },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'lastLoginAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        },
      ];
    }

    const res = await fetch(commitUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ writes }),
      signal: controller.signal,
    });

    if (!res.ok) {
      return { saved: false, status: res.status, reason: 'Firestore rules denied write' };
    }
    return { saved: true, status: res.status };
  } catch (err: any) {
    return { saved: false, reason: err?.message || 'Firestore request failed' };
  } finally {
    clearTimeout(timeout);
  }
}

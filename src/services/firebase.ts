import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  reload,
  User,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Reuse existing Firebase app instance if already initialized
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Pass firestoreDatabaseId explicitly (never rely on default database)
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Standard Firebase Authentication provider (no Google Sheets or Drive scopes)
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function onFirebaseAuthChange(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithFirebaseGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function registerWithFirebaseEmail(
  email: string,
  password: string,
  displayName?: string
): Promise<User> {
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName && displayName.trim().length >= 2) {
    await updateProfile(result.user, { displayName: displayName.trim().slice(0, 80) }).catch(() => {});
  }
  await sendEmailVerification(result.user);
  return result.user;
}

export async function signInWithFirebaseEmail(email: string, password: string): Promise<User> {
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  return result.user;
}

export async function resendFirebaseVerification(user?: User | null): Promise<void> {
  const target = user || auth.currentUser;
  if (!target) {
    throw new Error('Please sign in first to resend your verification email.');
  }
  await sendEmailVerification(target);
}

export async function reloadFirebaseUser(user?: User | null): Promise<User | null> {
  const target = user || auth.currentUser;
  if (!target) return null;
  await reload(target);
  return auth.currentUser || target;
}

export async function sendFirebasePasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export function getFirebaseUser(): User | null {
  return auth.currentUser;
}

/**
 * Waits for Firebase Auth to finish hydrating its persisted browser session (IndexedDB).
 * Resolves immediately if auth.currentUser is already known; falls back to null after timeoutMs.
 */
export function waitForFirebaseAuth(timeoutMs = 3000): Promise<User | null> {
  if (auth.currentUser) {
    return Promise.resolve(auth.currentUser);
  }
  return new Promise((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const finish = (user: User | null) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      unsubscribe();
      resolve(user);
    };
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      finish(user);
    });
    timer = setTimeout(() => {
      finish(auth.currentUser || null);
    }, timeoutMs);
  });
}

/**
 * Returns an X-Firebase-Id-Token header when a verified Firebase user is currently signed in.
 * Kept separate from Authorization so Google Sheets OAuth Bearer headers are never overwritten.
 */
export async function getFirebaseIdTokenHeader(): Promise<Record<string, string>> {
  try {
    const user = auth.currentUser;
    if (!user || !user.emailVerified) return {};
    const token = await user.getIdToken();
    return token ? { 'X-Firebase-Id-Token': token } : {};
  } catch {
    return {};
  }
}


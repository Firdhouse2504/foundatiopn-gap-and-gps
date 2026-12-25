import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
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

export type GoogleAuthRole = 'STUDENT' | 'PARENT' | 'TEACHER';

export interface PendingGoogleRedirectContext {
  source: 'auth-view' | 'teacher-firestore';
  expectedRole?: GoogleAuthRole;
  mode?: 'LOGIN' | 'REGISTER';
  grade?: 'Class 3' | 'Class 4' | 'Class 5';
  language?: 'English' | 'Hindi';
  inviteCode?: string;
  studentEmail?: string;
  createdAt: number;
}

export type GoogleAuthResult =
  | { status: 'success'; user: User }
  | { status: 'redirecting' }
  | { status: 'cancelled' }
  | { status: 'blocked'; isEmbedded: boolean };

const PENDING_GOOGLE_REDIRECT_KEY = 'gps_pending_google_redirect_v1';
const PENDING_REDIRECT_TTL_MS = 10 * 60 * 1000;

let inFlightGoogleSignIn: Promise<GoogleAuthResult> | null = null;
let inFlightGooglePopup: Promise<User> | null = null;
let cachedRedirectResultPromise: Promise<{
  status: 'success' | 'cancelled' | 'error' | 'none';
  user?: User;
  context?: PendingGoogleRedirectContext | null;
  error?: unknown;
}> | null = null;

export function isEmbeddedFrame(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function getGoogleAuthErrorMessage(err: unknown): {
  code: string;
  isCancelled: boolean;
  isBlocked: boolean;
  isDomainError: boolean;
  message: string;
} {
  const code = typeof (err as any)?.code === 'string' ? (err as any).code : '';
  const rawMessage = err instanceof Error ? err.message : String(err || '');

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return {
      code,
      isCancelled: true,
      isBlocked: false,
      isDomainError: false,
      message: 'Google Sign-In was closed before finishing. You can try again anytime.',
    };
  }
  if (
    code === 'auth/popup-blocked' ||
    code === 'auth/operation-not-supported-in-this-environment'
  ) {
    return {
      code,
      isCancelled: false,
      isBlocked: true,
      isDomainError: false,
      message: isEmbeddedFrame()
        ? 'Your browser blocked the Google Sign-In pop-up. Please allow pop-ups for this site and try again.'
        : 'Your browser blocked the Google Sign-In pop-up. You can continue using redirect sign-in instead.',
    };
  }
  if (code === 'auth/unauthorized-domain') {
    return {
      code,
      isCancelled: false,
      isBlocked: false,
      isDomainError: true,
      message:
        'This domain is not yet authorized in Firebase Authentication. Add it in Firebase Console → Authentication → Settings → Authorized domains.',
    };
  }
  if (code === 'auth/operation-not-allowed') {
    return {
      code,
      isCancelled: false,
      isBlocked: false,
      isDomainError: false,
      message:
        'Google Sign-In is not yet enabled in Firebase Console → Authentication → Sign-in method → Google.',
    };
  }
  if (code === 'auth/network-request-failed') {
    return {
      code,
      isCancelled: false,
      isBlocked: false,
      isDomainError: false,
      message: 'Network issue while connecting to Google. Please check your connection and try again.',
    };
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return {
      code,
      isCancelled: false,
      isBlocked: false,
      isDomainError: false,
      message:
        'An account already exists with this email using a different sign-in method. Please sign in with your email and password.',
    };
  }
  if (rawMessage.includes('auth/popup-closed-by-user') || rawMessage.includes('auth/cancelled-popup-request')) {
    return {
      code: 'auth/popup-closed-by-user',
      isCancelled: true,
      isBlocked: false,
      isDomainError: false,
      message: 'Google Sign-In was closed before finishing. You can try again anytime.',
    };
  }
  return {
    code,
    isCancelled: false,
    isBlocked: false,
    isDomainError: false,
    message: rawMessage || 'Google Sign-In failed. Please try again.',
  };
}

function savePendingGoogleRedirect(context: Omit<PendingGoogleRedirectContext, 'createdAt'>): void {
  try {
    const payload: PendingGoogleRedirectContext = { ...context, createdAt: Date.now() };
    window.sessionStorage.setItem(PENDING_GOOGLE_REDIRECT_KEY, JSON.stringify(payload));
  } catch {
    // sessionStorage unavailable (e.g., strict privacy mode)
  }
}

export function readPendingGoogleRedirect(): PendingGoogleRedirectContext | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_GOOGLE_REDIRECT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingGoogleRedirectContext;
    if (!parsed || typeof parsed.createdAt !== 'number') return null;
    if (Date.now() - parsed.createdAt > PENDING_REDIRECT_TTL_MS) {
      window.sessionStorage.removeItem(PENDING_GOOGLE_REDIRECT_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hasPendingGoogleRedirect(source?: PendingGoogleRedirectContext['source']): boolean {
  const pending = readPendingGoogleRedirect();
  if (!pending) return false;
  return source ? pending.source === source : true;
}

export function clearPendingGoogleRedirect(): void {
  try {
    window.sessionStorage.removeItem(PENDING_GOOGLE_REDIRECT_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function signInWithFirebaseGoogle(): Promise<User> {
  if (inFlightGooglePopup) {
    return inFlightGooglePopup;
  }
  inFlightGooglePopup = signInWithPopup(auth, googleProvider)
    .then((result) => result.user)
    .finally(() => {
      inFlightGooglePopup = null;
    });
  return inFlightGooglePopup;
}

export async function signInWithFirebaseGoogleRedirect(
  redirectContext?: Omit<PendingGoogleRedirectContext, 'createdAt'>
): Promise<void> {
  if (redirectContext) {
    savePendingGoogleRedirect(redirectContext);
  }
  await signInWithRedirect(auth, googleProvider);
}

export async function signInWithFirebaseGoogleWithFallback(options?: {
  allowRedirectFallback?: boolean;
  redirectContext?: Omit<PendingGoogleRedirectContext, 'createdAt'>;
}): Promise<GoogleAuthResult> {
  if (inFlightGoogleSignIn) {
    return inFlightGoogleSignIn;
  }

  const allowRedirectFallback = options?.allowRedirectFallback !== false;

  const task = (async (): Promise<GoogleAuthResult> => {
    try {
      const user = await signInWithFirebaseGoogle();
      return { status: 'success', user };
    } catch (err) {
      const info = getGoogleAuthErrorMessage(err);
      if (info.isCancelled) {
        return { status: 'cancelled' };
      }
      if (info.isBlocked) {
        const embedded = isEmbeddedFrame();
        if (allowRedirectFallback && !embedded) {
          if (options?.redirectContext) {
            savePendingGoogleRedirect(options.redirectContext);
          }
          await signInWithRedirect(auth, googleProvider);
          return { status: 'redirecting' };
        }
        return { status: 'blocked', isEmbedded: embedded };
      }
      throw err;
    }
  })();

  inFlightGoogleSignIn = task.finally(() => {
    inFlightGoogleSignIn = null;
  });
  return inFlightGoogleSignIn;
}

/**
 * Safely consumes the result of a prior signInWithRedirect once per page load
 * (deduplicated so React StrictMode double-mounts never lose redirect context).
 */
export async function consumeFirebaseGoogleRedirectResult(
  expectedSource?: PendingGoogleRedirectContext['source']
): Promise<{
  status: 'success' | 'cancelled' | 'error' | 'none';
  user?: User;
  context?: PendingGoogleRedirectContext | null;
  error?: unknown;
}> {
  if (!cachedRedirectResultPromise) {
    const context = readPendingGoogleRedirect();
    cachedRedirectResultPromise = getRedirectResult(auth)
      .then((result) => {
        if (!result?.user) {
          return { status: 'none' as const, context };
        }
        return {
          status: 'success' as const,
          user: result.user,
          context,
        };
      })
      .catch((error) => {
        const info = getGoogleAuthErrorMessage(error);
        if (info.isCancelled) {
          return { status: 'cancelled' as const, context };
        }
        return { status: 'error' as const, context, error };
      });
  }

  const outcome = await cachedRedirectResultPromise;
  if (
    expectedSource &&
    outcome.context?.source &&
    outcome.context.source !== expectedSource
  ) {
    return { status: 'none' };
  }
  if (outcome.status !== 'none') {
    clearPendingGoogleRedirect();
    cachedRedirectResultPromise = null;
  }
  return outcome;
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


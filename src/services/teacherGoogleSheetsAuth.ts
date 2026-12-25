import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, User } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

// Reuse existing Firebase app instance (never initializes a duplicate app)
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

// Minimal least-privilege scope for appending student login rows to the teacher's existing Google Sheet
const SHEETS_PROVIDER_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';

// STRICTLY in-memory token cache (never stored in localStorage/sessionStorage or sent to students/parents)
let cachedTeacherSheetsToken: string | null = null;

let inFlightSheetsPopup: Promise<{ user: User; accessToken: string }> | null = null;

export async function signInTeacherForSheets(): Promise<{ user: User; accessToken: string }> {
  if (inFlightSheetsPopup) {
    return inFlightSheetsPopup;
  }

  const provider = new GoogleAuthProvider();
  provider.addScope(SHEETS_PROVIDER_SCOPE);
  provider.setCustomParameters({ prompt: 'select_account' });

  inFlightSheetsPopup = signInWithPopup(auth, provider)
    .then((result) => {
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        throw new Error('Could not obtain Google Sheets permission from Google Sign-In.');
      }

      cachedTeacherSheetsToken = credential.accessToken;
      return { user: result.user, accessToken: cachedTeacherSheetsToken };
    })
    .finally(() => {
      inFlightSheetsPopup = null;
    });

  return inFlightSheetsPopup;
}

export function getTeacherSheetsToken(): string | null {
  return cachedTeacherSheetsToken;
}

export function clearTeacherSheetsToken(): void {
  cachedTeacherSheetsToken = null;
}

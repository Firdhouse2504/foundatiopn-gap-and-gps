import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  photoURL: string;
  provider: string;
}

const CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: Record<string, string> = {};
let certsExpiresAtMs = 0;

function getFirebaseProjectId(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(cfgPath, 'utf-8');
    const parsed = JSON.parse(raw);
    return String(parsed?.projectId || '').trim();
  } catch {
    return String(process.env.FIREBASE_PROJECT_ID || '').trim();
  }
}

function base64UrlDecode(segment: string): Buffer {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = cacheControl.match(/max-age=(\d+)/i);
  if (!match) return 3600;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 60 ? parsed : 3600;
}

async function fetchGoogleCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && Object.keys(cachedCerts).length > 0 && now < certsExpiresAtMs) {
    return cachedCerts;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(CERTS_URL, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`Could not fetch Firebase signing certificates (HTTP ${res.status}).`);
    }
    const certs = (await res.json()) as Record<string, string>;
    if (!certs || typeof certs !== 'object' || Object.keys(certs).length === 0) {
      throw new Error('Firebase signing certificates response was empty.');
    }
    const maxAgeSec = parseMaxAgeSeconds(res.headers.get('cache-control'));
    cachedCerts = certs;
    certsExpiresAtMs = now + maxAgeSec * 1000;
    return certs;
  } finally {
    clearTimeout(timeout);
  }
}

function sanitizeHttpsPhotoUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

/**
 * Cryptographically verify a Firebase Authentication ID token (RS256)
 * using Google's official public x509 certificates. Requires zero IAM or Admin keys.
 */
export async function verifyFirebaseIdToken(
  idToken: string,
  options?: { allowUnverified?: boolean }
): Promise<VerifiedFirebaseToken> {
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('Missing authentication token.');
  }

  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid authentication token format.');
  }

  const projectId = getFirebaseProjectId();
  if (!projectId) {
    throw new Error('Firebase project configuration is missing on the server.');
  }

  let header: { alg?: string; kid?: string };
  let payload: Record<string, any>;
  try {
    header = JSON.parse(base64UrlDecode(parts[0]).toString('utf-8'));
    payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf-8'));
  } catch {
    throw new Error('Malformed authentication token.');
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw new Error('Unsupported authentication token algorithm.');
  }

  let certs = await fetchGoogleCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    // Handle Google key rotation with one forced refresh
    certs = await fetchGoogleCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new Error('Authentication token signing key could not be verified.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${parts[0]}.${parts[1]}`);
  verifier.end();
  const signature = base64UrlDecode(parts[2]);

  if (!verifier.verify(certPem, signature)) {
    throw new Error('Authentication token signature verification failed.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const exp = Number(payload.exp);
  const iat = Number(payload.iat);
  const authTime = Number(payload.auth_time || payload.iat);

  if (!Number.isFinite(exp) || exp <= nowSec) {
    throw new Error('Authentication session expired. Please sign in again.');
  }
  if (!Number.isFinite(iat) || iat > nowSec + 300) {
    throw new Error('Authentication token issued-at time is invalid.');
  }
  if (!Number.isFinite(authTime) || authTime > nowSec + 300) {
    throw new Error('Authentication time is invalid.');
  }
  if (payload.aud !== projectId) {
    throw new Error('Authentication token belongs to a different Firebase project.');
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Authentication token issuer is invalid.');
  }

  const uid = typeof payload.sub === 'string' ? payload.sub.trim() : '';
  if (!uid || uid.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(uid)) {
    throw new Error('Authentication token is missing a valid user ID.');
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Your account must provide a valid email address.');
  }

  const isEmailVerified = payload.email_verified === true;
  if (!options?.allowUnverified && !isEmailVerified) {
    throw new Error('Please verify your email address before signing in.');
  }

  const provider =
    typeof payload.firebase?.sign_in_provider === 'string'
      ? payload.firebase.sign_in_provider
      : 'google.com';

  const fallbackName = email.split('@')[0] || 'Learner';
  const name =
    typeof payload.name === 'string' && payload.name.trim().length >= 2
      ? payload.name.trim().slice(0, 80)
      : fallbackName.slice(0, 80);

  return {
    uid,
    email,
    emailVerified: isEmailVerified,
    name,
    photoURL: sanitizeHttpsPhotoUrl(payload.picture),
    provider,
  };
}

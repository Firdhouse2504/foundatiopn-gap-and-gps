import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { isServerlessRuntime, resolveDataDir } from './dataPaths';
import type { FirestoreUserProfile } from './firestoreUserClient';

export type AccountRole = 'STUDENT' | 'PARENT' | 'TEACHER';
export type AccountStatus = 'ACTIVE' | 'PENDING' | 'REJECTED';

export interface ParentChildTeacherMapping {
  studentId: string;
  studentUid?: string;
  studentName: string;
  grade: string;
  section?: string;
  teacherId?: string;
  teacherUid?: string;
  teacherName?: string;
  updatedAt: string;
}

export interface TeacherStudentAssignment {
  studentId: string; // Unique key: 1 student -> 1 teacher
  studentUid?: string;
  studentName: string;
  grade: string;
  section?: string;
  teacherId: string;
  teacherUid?: string;
  teacherName: string;
  assignedBy: string;
  assignedByEmail: string;
  assignedAt: string;
  transferredFromTeacherId?: string;
  transferredFromTeacherName?: string;
  updatedAt: string;
}

export interface ParentStudentLinkRecord {
  id: string; // Deterministic key: `${parentId}_${studentId}` (zero duplicates)
  parentId: string;
  parentUid?: string;
  parentName: string;
  parentUsername?: string;
  parentEmail: string;
  studentId: string;
  studentUid?: string;
  studentName: string;
  studentUsername?: string;
  grade: string;
  section?: string;
  teacherId?: string;
  teacherUid?: string;
  teacherName?: string;
  linkedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredUser {
  id: string;
  firebaseUid?: string;
  username?: string;
  name: string;
  email: string;
  phone?: string;
  photoURL?: string;
  authProvider?: 'password' | 'google.com';
  emailVerified?: boolean;
  registrationStatus?: 'INVITED' | 'PENDING_VERIFICATION' | 'ACTIVE' | 'REVOKED';
  inviteId?: string;
  passwordHash: string;
  salt: string;
  role: AccountRole;
  status: AccountStatus;
  isAdmin?: boolean;
  grade?: 'Class 3' | 'Class 4' | 'Class 5';
  section?: string;
  language?: 'English' | 'Hindi';
  assignedTeacherId?: string;
  assignedTeacherUid?: string;
  assignedTeacherName?: string;
  assignedTeacherAssignedAt?: string;
  assignedTeacherAssignedBy?: string;
  linkedStudentIds: string[];
  linkedParentIds?: string[];
  linkedTeacherIds?: string[];
  childTeacherMappings?: ParentChildTeacherMapping[];
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
}

export interface SafeUser {
  id: string;
  firebaseUid?: string;
  username?: string;
  name: string;
  email: string;
  phone?: string;
  photoURL?: string;
  authProvider?: 'password' | 'google.com';
  emailVerified?: boolean;
  registrationStatus?: 'INVITED' | 'PENDING_VERIFICATION' | 'ACTIVE' | 'REVOKED';
  inviteId?: string;
  role: AccountRole;
  status: AccountStatus;
  isAdmin?: boolean;
  grade?: 'Class 3' | 'Class 4' | 'Class 5';
  section?: string;
  language?: 'English' | 'Hindi';
  assignedTeacherId?: string;
  assignedTeacherUid?: string;
  assignedTeacherName?: string;
  assignedTeacherAssignedAt?: string;
  assignedTeacherAssignedBy?: string;
  linkedStudentIds: string[];
  linkedParentIds?: string[];
  linkedTeacherIds?: string[];
  childTeacherMappings?: ParentChildTeacherMapping[];
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
}

export interface StoredSession {
  tokenHash: string;
  sessionId?: string;
  userId: string;
  role: AccountRole;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string;
}

export type LinkRequestStatus = 'PENDING' | 'APPROVED' | 'DECLINED';

export interface ParentLinkRequest {
  id: string;
  parentId: string;
  parentName: string;
  parentUsername?: string;
  parentEmail: string;
  requestedTeacherId?: string;
  requestedTeacherName?: string;
  requestedStudentIdentifier: string; // Email, username, or ID entered by parent
  matchedStudentId?: string;
  matchedStudentName?: string;
  matchedStudentUsername?: string;
  matchedStudentGrade?: string;
  matchedStudentTeacherId?: string;
  matchedStudentTeacherName?: string;
  status: LinkRequestStatus;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

interface AuthDatabaseSchema {
  version: number;
  users: StoredUser[];
  sessions: StoredSession[];
  linkRequests: ParentLinkRequest[];
  teacherAssignments: TeacherStudentAssignment[];
  parentStudentLinks: ParentStudentLinkRecord[];
}

const DATA_DIR = resolveDataDir();
const DB_FILE = path.join(DATA_DIR, 'auth_store.json');
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

interface SignedSessionPayload {
  v: 2;
  sid: string;
  uid: string;
  email: string;
  username?: string;
  name: string;
  role: AccountRole;
  status: AccountStatus;
  grade?: 'Class 3' | 'Class 4' | 'Class 5';
  section?: string;
  language?: 'English' | 'Hindi';
  firebaseUid?: string;
  isAdmin?: boolean;
  assignedTeacherId?: string;
  assignedTeacherUid?: string;
  assignedTeacherName?: string;
  linkedStudentIds: string[];
  iat: number;
  exp: number;
}

let warnedMissingSessionSecret = false;

export function isSessionSecretConfigured(): boolean {
  return String(process.env.SESSION_SECRET || '').trim().length >= 16;
}

function getSessionSigningSecret(): string {
  const configured = String(process.env.SESSION_SECRET || '').trim();
  if (configured.length >= 16) {
    return configured;
  }
  if (!warnedMissingSessionSecret && (isServerlessRuntime || process.env.NODE_ENV === 'production')) {
    warnedMissingSessionSecret = true;
    console.error(
      '[Auth] SESSION_SECRET is missing or shorter than 16 characters. ' +
        'Signed session cookies cannot be verified across serverless function instances or cold starts. ' +
        'Configure a stable random 32+ character SESSION_SECRET environment variable in your host settings.'
    );
  }
  return EPHEMERAL_SESSION_SECRET;
}

function hasPersistentSessionSecret(): boolean {
  return isSessionSecretConfigured();
}

function signSessionPayload(payload: SignedSessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(`v2.${encoded}`)
    .digest('base64url');
  return `v2.${encoded}.${sig}`;
}

function verifySignedSessionToken(rawToken: string): SignedSessionPayload | null {
  if (!rawToken || !rawToken.startsWith('v2.')) return null;
  const parts = rawToken.split('.');
  if (parts.length !== 3 || parts[0] !== 'v2' || !parts[1] || !parts[2]) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(`v2.${parts[1]}`)
    .digest('base64url');
  const sigBuf = Buffer.from(parts[2], 'utf-8');
  const expectedBuf = Buffer.from(expectedSig, 'utf-8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf-8')) as Partial<SignedSessionPayload>;
    if (
      parsed.v !== 2 ||
      typeof parsed.sid !== 'string' ||
      !parsed.sid ||
      typeof parsed.uid !== 'string' ||
      !parsed.uid ||
      typeof parsed.email !== 'string' ||
      !parsed.email ||
      typeof parsed.name !== 'string' ||
      !parsed.name ||
      (parsed.role !== 'STUDENT' && parsed.role !== 'PARENT' && parsed.role !== 'TEACHER') ||
      parsed.status !== 'ACTIVE' ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    const now = Date.now();
    if (parsed.exp <= now || parsed.iat > now + 60_000) {
      return null;
    }
    return {
      ...parsed,
      linkedStudentIds: Array.isArray(parsed.linkedStudentIds)
        ? parsed.linkedStudentIds.filter((id): id is string => typeof id === 'string').slice(0, 25)
        : [],
    } as SignedSessionPayload;
  } catch {
    return null;
  }
}

function getDbMtimeMs(): number {
  try {
    return fs.existsSync(DB_FILE) ? fs.statSync(DB_FILE).mtimeMs : 0;
  } catch {
    return 0;
  }
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadDb(): AuthDatabaseSchema {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    return {
      version: 2,
      users: [],
      sessions: [],
      linkRequests: [],
      teacherAssignments: [],
      parentStudentLinks: [],
    };
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      version: 2,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      linkRequests: Array.isArray(parsed.linkRequests) ? parsed.linkRequests : [],
      teacherAssignments: Array.isArray(parsed.teacherAssignments) ? parsed.teacherAssignments : [],
      parentStudentLinks: Array.isArray(parsed.parentStudentLinks) ? parsed.parentStudentLinks : [],
    };
  } catch {
    // Preserve unreadable file for recovery instead of silently overwriting it on the next save.
    try {
      const backupFile = `${DB_FILE}.corrupt.${Date.now()}.bak`;
      fs.copyFileSync(DB_FILE, backupFile);
    } catch {
      // Ignore backup error if filesystem cannot copy
    }
    return {
      version: 2,
      users: [],
      sessions: [],
      linkRequests: [],
      teacherAssignments: [],
      parentStudentLinks: [],
    };
  }
}

function saveDb(db: AuthDatabaseSchema) {
  ensureDataDir();
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmpFile, DB_FILE);
}

export function normalizeEmail(email: string): string {
  return String(email || '').trim().toLowerCase();
}

export function normalizeUsername(username: string): string {
  return String(username || '').trim().toLowerCase();
}

export function isValidUsername(username: string): boolean {
  return /^[a-z0-9._-]{3,30}$/.test(normalizeUsername(username));
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}

export function sanitizeSection(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .toUpperCase()
    .slice(0, 12);
  return cleaned || undefined;
}

const DEFAULT_ADMIN_EMAILS = ['firdhouse.j0406@gmail.com'];

function getConfiguredAdminEmails(): Set<string> {
  const envRaw = String(process.env.ADMIN_EMAILS || '');
  const list = [
    ...DEFAULT_ADMIN_EMAILS,
    ...envRaw
      .split(',')
      .map((s) => normalizeEmail(s))
      .filter(Boolean),
  ];
  return new Set(list);
}

export function isConfiguredAdminEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  return Boolean(normalized) && getConfiguredAdminEmails().has(normalized);
}

export function isAdminUser(user: StoredUser | SafeUser | null | undefined): boolean {
  if (!user || user.role !== 'TEACHER' || user.status !== 'ACTIVE') return false;
  if (user.isAdmin === true) return true;
  if (user.approvedBy === 'INITIAL_BOOTSTRAP') return true;
  return getConfiguredAdminEmails().has(normalizeEmail(user.email));
}

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash: derived, salt: actualSalt };
}

export function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  if (!password || !salt || !storedHash) return false;
  try {
    const computed = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(storedHash, 'hex');
    if (computed.length !== expected.length) return false;
    return crypto.timingSafeEqual(computed, expected);
  } catch {
    return false;
  }
}

export function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(String(a || ''), 'utf-8');
  const bufB = Buffer.from(String(b || ''), 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function toSafeUser(user: StoredUser): SafeUser {
  const { passwordHash: _ph, salt: _s, ...safe } = user;
  return {
    ...safe,
    isAdmin: isAdminUser(user) ? true : Boolean(user.isAdmin),
  };
}

class AuthStore {
  private db: AuthDatabaseSchema;
  private lastLoadedMtimeMs: number;

  constructor() {
    this.db = loadDb();
    this.lastLoadedMtimeMs = getDbMtimeMs();
    this.pruneExpiredSessions();
    this.reconcileRelationships();
  }

  private reloadDbIfChanged() {
    const currentMtimeMs = getDbMtimeMs();
    if (currentMtimeMs > 0 && currentMtimeMs !== this.lastLoadedMtimeMs) {
      this.db = loadDb();
      this.lastLoadedMtimeMs = currentMtimeMs;
    }
  }

  /**
   * Non-destructively reconcile derived parent/student/teacher indexes so legacy
   * records stay intact while enforcing 1 student -> 1 teacher and zero duplicates.
   */
  private reconcileRelationships() {
    let dirty = false;
    const now = new Date().toISOString();

    // Ensure every user has linkedStudentIds array and a unique readable username (non-destructive backfill)
    const takenUsernames = new Set<string>();
    for (const u of this.db.users) {
      if (u.username && isValidUsername(u.username)) {
        takenUsernames.add(normalizeUsername(u.username));
      }
    }
    for (const u of this.db.users) {
      if (!Array.isArray(u.linkedStudentIds)) {
        u.linkedStudentIds = [];
        dirty = true;
      }
      if (u.role === 'STUDENT' && !Array.isArray(u.linkedParentIds)) {
        u.linkedParentIds = [];
        dirty = true;
      }
      if (!u.username || !isValidUsername(u.username)) {
        const nextUsername = this.buildUniqueUsernameFromSeed(u.email || u.name || 'user', takenUsernames);
        u.username = nextUsername;
        takenUsernames.add(nextUsername);
        dirty = true;
      }
    }

    // Backfill requestedTeacherId on existing pending link requests from parent's assigned teacher
    for (const req of this.db.linkRequests) {
      const parent = this.getUserById(req.parentId);
      if (parent) {
        if (!req.parentUsername && parent.username) {
          req.parentUsername = parent.username;
          dirty = true;
        }
        if (!req.requestedTeacherId && parent.assignedTeacherId) {
          req.requestedTeacherId = parent.assignedTeacherId;
          req.requestedTeacherName = parent.assignedTeacherName;
          dirty = true;
        }
      }
      if (req.matchedStudentId && !req.matchedStudentUsername) {
        const stu = this.getUserById(req.matchedStudentId);
        if (stu?.username) {
          req.matchedStudentUsername = stu.username;
          dirty = true;
        }
      }
    }

    // Deduplicate teacherAssignments keyed by studentId
    const assignmentByStudent = new Map<string, TeacherStudentAssignment>();
    for (const a of this.db.teacherAssignments) {
      if (a && a.studentId && a.teacherId) {
        assignmentByStudent.set(a.studentId, a);
      }
    }

    // Sync student fields from canonical assignments (and vice-versa if student has assignedTeacherId)
    for (const stu of this.db.users) {
      if (stu.role !== 'STUDENT') continue;
      const existingAssignment = assignmentByStudent.get(stu.id);
      if (existingAssignment) {
        const teacher = this.getUserById(existingAssignment.teacherId);
        if (teacher && teacher.role === 'TEACHER') {
          if (
            stu.assignedTeacherId !== teacher.id ||
            stu.assignedTeacherUid !== teacher.firebaseUid ||
            stu.assignedTeacherName !== teacher.name
          ) {
            stu.assignedTeacherId = teacher.id;
            stu.assignedTeacherUid = teacher.firebaseUid;
            stu.assignedTeacherName = teacher.name;
            dirty = true;
          }
          existingAssignment.studentUid = stu.firebaseUid;
          existingAssignment.studentName = stu.name;
          existingAssignment.grade = stu.grade || 'Class 5';
          existingAssignment.section = stu.section || existingAssignment.section;
          existingAssignment.teacherUid = teacher.firebaseUid;
          existingAssignment.teacherName = teacher.name;
        }
      } else if (stu.assignedTeacherId) {
        const teacher = this.getUserById(stu.assignedTeacherId);
        if (teacher && teacher.role === 'TEACHER') {
          assignmentByStudent.set(stu.id, {
            studentId: stu.id,
            studentUid: stu.firebaseUid,
            studentName: stu.name,
            grade: stu.grade || 'Class 5',
            section: stu.section,
            teacherId: teacher.id,
            teacherUid: teacher.firebaseUid,
            teacherName: teacher.name,
            assignedBy: stu.assignedTeacherAssignedBy || teacher.id,
            assignedByEmail: teacher.email,
            assignedAt: stu.assignedTeacherAssignedAt || now,
            updatedAt: now,
          });
          dirty = true;
        }
      }
    }
    this.db.teacherAssignments = Array.from(assignmentByStudent.values());

    // Rebuild deterministic parentStudentLinks & parent/student reverse indexes
    const linkById = new Map<string, ParentStudentLinkRecord>();
    for (const existingLink of this.db.parentStudentLinks) {
      if (existingLink && existingLink.parentId && existingLink.studentId) {
        linkById.set(`${existingLink.parentId}_${existingLink.studentId}`, existingLink);
      }
    }

    const parentIdsByStudent = new Map<string, Set<string>>();
    for (const parent of this.db.users) {
      if (parent.role !== 'PARENT') continue;
      // Deduplicate parent.linkedStudentIds
      const uniqueStuIds = Array.from(new Set(parent.linkedStudentIds));
      if (uniqueStuIds.length !== parent.linkedStudentIds.length) {
        parent.linkedStudentIds = uniqueStuIds;
        dirty = true;
      }

      const mappings: ParentChildTeacherMapping[] = [];
      const teacherIdSet = new Set<string>();
      if (parent.assignedTeacherId) {
        const directTeacher = this.getUserById(parent.assignedTeacherId);
        if (directTeacher && directTeacher.role === 'TEACHER') {
          teacherIdSet.add(directTeacher.id);
        }
      }

      for (const stuId of uniqueStuIds) {
        const stu = this.getUserById(stuId);
        if (!stu || stu.role !== 'STUDENT') continue;

        let pSet = parentIdsByStudent.get(stu.id);
        if (!pSet) {
          pSet = new Set<string>();
          parentIdsByStudent.set(stu.id, pSet);
        }
        pSet.add(parent.id);

        const teacher = stu.assignedTeacherId ? this.getUserById(stu.assignedTeacherId) : undefined;
        if (teacher && teacher.role === 'TEACHER') {
          teacherIdSet.add(teacher.id);
        }

        const linkId = `${parent.id}_${stu.id}`;
        const prevLink = linkById.get(linkId);
        linkById.set(linkId, {
          id: linkId,
          parentId: parent.id,
          parentUid: parent.firebaseUid,
          parentName: parent.name,
          parentUsername: parent.username,
          parentEmail: parent.email,
          studentId: stu.id,
          studentUid: stu.firebaseUid,
          studentName: stu.name,
          studentUsername: stu.username,
          grade: stu.grade || 'Class 5',
          section: stu.section,
          teacherId: teacher?.id,
          teacherUid: teacher?.firebaseUid,
          teacherName: teacher?.name,
          linkedBy: prevLink?.linkedBy || 'MIGRATION',
          createdAt: prevLink?.createdAt || now,
          updatedAt: prevLink?.updatedAt || now,
        });

        mappings.push({
          studentId: stu.id,
          studentUid: stu.firebaseUid,
          studentName: stu.name,
          grade: stu.grade || 'Class 5',
          section: stu.section,
          teacherId: teacher?.id,
          teacherUid: teacher?.firebaseUid,
          teacherName: teacher?.name,
          updatedAt: now,
        });
      }

      const nextTeacherIds = Array.from(teacherIdSet);
      if (JSON.stringify(parent.linkedTeacherIds || []) !== JSON.stringify(nextTeacherIds)) {
        parent.linkedTeacherIds = nextTeacherIds;
        dirty = true;
      }
      parent.childTeacherMappings = mappings;
    }

    for (const stu of this.db.users) {
      if (stu.role !== 'STUDENT') continue;
      const nextParents = Array.from(parentIdsByStudent.get(stu.id) || []);
      if (JSON.stringify(stu.linkedParentIds || []) !== JSON.stringify(nextParents)) {
        stu.linkedParentIds = nextParents;
        dirty = true;
      }
    }

    this.db.parentStudentLinks = Array.from(linkById.values());

    if (dirty) {
      this.persist();
    }
  }

  private persist() {
    saveDb(this.db);
    this.lastLoadedMtimeMs = getDbMtimeMs();
  }

  private pruneExpiredSessions() {
    const now = Date.now();
    const before = this.db.sessions.length;
    // Retain revoked tombstones until expiry so logged-out signed cookies remain rejected.
    this.db.sessions = this.db.sessions.filter(
      (s) => new Date(s.expiresAt).getTime() > now
    );
    if (this.db.sessions.length !== before) {
      this.persist();
    }
  }

  public hasActiveTeacher(): boolean {
    this.reloadDbIfChanged();
    return this.db.users.some((u) => u.role === 'TEACHER' && u.status === 'ACTIVE');
  }

  public getUserById(userId: string): StoredUser | undefined {
    this.reloadDbIfChanged();
    return this.db.users.find((u) => u.id === userId);
  }

  public getUserByEmail(email: string): StoredUser | undefined {
    this.reloadDbIfChanged();
    const normalized = normalizeEmail(email);
    if (!normalized) return undefined;
    return this.db.users.find((u) => normalizeEmail(u.email) === normalized);
  }

  public getUserByUsername(username: string): StoredUser | undefined {
    this.reloadDbIfChanged();
    const normalized = normalizeUsername(username);
    if (!normalized) return undefined;
    return this.db.users.find((u) => u.username && normalizeUsername(u.username) === normalized);
  }

  public getUserByIdentifier(identifier: string): StoredUser | undefined {
    this.reloadDbIfChanged();
    const trimmed = String(identifier || '').trim();
    if (!trimmed) return undefined;
    if (trimmed.includes('@')) {
      return this.getUserByEmail(trimmed);
    }
    const byUsername = this.getUserByUsername(trimmed);
    if (byUsername) return byUsername;
    // Fallback: match email local part ONLY if it uniquely identifies one user
    const lower = trimmed.toLowerCase();
    const matches = this.db.users.filter((u) => normalizeEmail(u.email).split('@')[0] === lower);
    return matches.length === 1 ? matches[0] : undefined;
  }

  public getUserByFirebaseUid(firebaseUid: string): StoredUser | undefined {
    this.reloadDbIfChanged();
    const target = String(firebaseUid || '').trim();
    if (!target) return undefined;
    return this.db.users.find((u) => u.firebaseUid && u.firebaseUid.trim() === target);
  }

  private buildUniqueUsernameFromSeed(rawSeed: string, takenSet: Set<string>): string {
    const localPart = String(rawSeed || '').split('@')[0] || 'user';
    let base = localPart
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '')
      .replace(/[._-]{2,}/g, '.')
      .replace(/^[._-]+|[._-]+$/g, '');
    if (base.length < 3) {
      base = `${base || 'user'}fg`;
      if (base.length < 3) base = 'user1';
    }
    base = base.slice(0, 26).replace(/[._-]+$/g, '') || 'user';
    if (!takenSet.has(base) && isValidUsername(base)) {
      return base;
    }
    for (let suffix = 2; suffix < 9999; suffix++) {
      const suffixStr = String(suffix);
      const trimmedBase = base.slice(0, Math.max(1, 30 - suffixStr.length));
      const candidate = `${trimmedBase}${suffixStr}`;
      if (!takenSet.has(candidate) && isValidUsername(candidate)) {
        return candidate;
      }
    }
    return `user${crypto.randomBytes(3).toString('hex')}`;
  }

  /**
   * Generates a unique, readable username from the email prefix before `@`.
   * Example: `firdhouse@gmail.com` -> `firdhouse`, or `firdhouse2` if already taken.
   */
  public generateUniqueUsername(rawSeed: string, excludeUserId?: string): string {
    const taken = new Set<string>();
    for (const u of this.db.users) {
      if (excludeUserId && u.id === excludeUserId) continue;
      if (u.username && isValidUsername(u.username)) {
        taken.add(normalizeUsername(u.username));
      }
    }
    return this.buildUniqueUsernameFromSeed(rawSeed, taken);
  }

  /**
   * Restores or reconciles an existing account record from Cloud Firestore (`/users/{uid}`)
   * when a cold serverless container lacks the local JSON mirror.
   * Never creates duplicates, overwrites passwords, or changes an existing user's role.
   */
  public restoreFromFirestoreProfile(profile: FirestoreUserProfile & { isAdmin?: boolean }): {
    user: StoredUser;
    restored: boolean;
  } {
    this.reloadDbIfChanged();
    const email = normalizeEmail(profile.email);
    const existing = this.getUserByFirebaseUid(profile.uid) || this.getUserByEmail(email);
    const now = new Date().toISOString();

    if (existing) {
      let dirty = false;
      if (!existing.firebaseUid) {
        existing.firebaseUid = profile.uid;
        dirty = true;
      }
      if (!existing.username || !isValidUsername(existing.username)) {
        existing.username =
          profile.username && isValidUsername(profile.username) && !this.getUserByUsername(profile.username)
            ? normalizeUsername(profile.username)
            : this.generateUniqueUsername(existing.email || existing.name, existing.id);
        dirty = true;
      }
      if (profile.photoURL && !existing.photoURL) {
        existing.photoURL = profile.photoURL;
        dirty = true;
      }
      if (profile.phone && !existing.phone) {
        existing.phone = profile.phone.slice(0, 30);
        dirty = true;
      }
      if (profile.emailVerified && !existing.emailVerified) {
        existing.emailVerified = true;
        dirty = true;
      }
      if (profile.isAdmin === true && existing.role === 'TEACHER' && !existing.isAdmin) {
        existing.isAdmin = true;
        dirty = true;
      }
      if (!existing.assignedTeacherUid && profile.assignedTeacherUid) {
        existing.assignedTeacherUid = profile.assignedTeacherUid;
        dirty = true;
      }
      if (!existing.assignedTeacherName && profile.assignedTeacherName) {
        existing.assignedTeacherName = profile.assignedTeacherName;
        dirty = true;
      }
      if (!existing.section && profile.section) {
        existing.section = sanitizeSection(profile.section);
        dirty = true;
      }
      if (dirty) {
        existing.updatedAt = now;
        this.reconcileRelationships();
        this.persist();
      }
      return { user: existing, restored: false };
    }

    const prefix = profile.role.toLowerCase();
    const autoUsername =
      profile.username && isValidUsername(profile.username) && !this.getUserByUsername(profile.username)
        ? normalizeUsername(profile.username)
        : this.generateUniqueUsername(email || profile.name);
    const restoredUser: StoredUser = {
      id: `${prefix}-fb-${profile.uid.slice(0, 24)}`,
      firebaseUid: profile.uid,
      username: autoUsername,
      name: profile.name.trim().slice(0, 80) || email.split('@')[0] || 'Learner',
      email,
      phone: profile.phone?.slice(0, 30),
      photoURL: profile.photoURL,
      authProvider: profile.authProvider,
      emailVerified: profile.emailVerified ?? profile.authProvider === 'google.com',
      registrationStatus:
        profile.registrationStatus ||
        (profile.accountStatus === 'ACTIVE' ? 'ACTIVE' : 'PENDING_VERIFICATION'),
      passwordHash: '', // Firebase Auth owns credentials — never store passwords
      salt: '',
      role: profile.role,
      status: profile.accountStatus,
      isAdmin: profile.role === 'TEACHER' && profile.isAdmin === true ? true : undefined,
      grade: profile.role === 'STUDENT' ? 'Class 5' : undefined,
      section: sanitizeSection(profile.section),
      language: 'English',
      assignedTeacherUid: profile.assignedTeacherUid,
      assignedTeacherName: profile.assignedTeacherName,
      linkedStudentIds: [],
      createdAt: profile.createdAt || now,
      lastLoginAt: profile.lastLoginAt || now,
      updatedAt: now,
    };

    this.db.users.push(restoredUser);
    this.reconcileRelationships();
    this.persist();
    return { user: restoredUser, restored: true };
  }

  public touchLastLogin(userId: string): SafeUser | null {
    const user = this.getUserById(userId);
    if (!user) return null;
    const now = new Date().toISOString();
    user.lastLoginAt = now;
    user.updatedAt = now;
    this.persist();
    return toSafeUser(user);
  }

  public linkOrCreateGoogleUser(params: {
    firebaseUid: string;
    name: string;
    email: string;
    photoURL?: string;
    role: AccountRole;
    status: AccountStatus;
    grade?: 'Class 3' | 'Class 4' | 'Class 5';
    language?: 'English' | 'Hindi';
    approvedBy?: string;
  }): { user?: SafeUser; isNew: boolean; error?: string; statusCode?: number } {
    const email = normalizeEmail(params.email);
    if (!isValidEmail(email)) {
      return { isNew: false, error: 'Invalid Google account email address.', statusCode: 400 };
    }

    const now = new Date().toISOString();

    // Prevent duplicates: look up by Firebase UID first, then verified email
    const existing = this.getUserByFirebaseUid(params.firebaseUid) || this.getUserByEmail(email);
    if (existing) {
      // Never modify an existing user's role or status during Google Sign-In
      existing.firebaseUid = params.firebaseUid;
      existing.emailVerified = true;
      if (!existing.username || !isValidUsername(existing.username)) {
        existing.username = this.generateUniqueUsername(existing.email || existing.name, existing.id);
      }
      if (existing.registrationStatus === 'PENDING_VERIFICATION') {
        existing.registrationStatus = 'ACTIVE';
      }
      if (params.photoURL) {
        existing.photoURL = params.photoURL;
      }
      if (!existing.authProvider) {
        existing.authProvider = existing.passwordHash ? 'password' : 'google.com';
      }
      existing.lastLoginAt = now;
      existing.updatedAt = now;
      this.reconcileRelationships();
      this.persist();
      return { user: toSafeUser(existing), isNew: false };
    }

    const prefix = params.role.toLowerCase();
    const user: StoredUser = {
      id: `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      firebaseUid: params.firebaseUid,
      username: this.generateUniqueUsername(email || params.name),
      name: (params.name || email.split('@')[0] || 'Learner').trim().slice(0, 80),
      email,
      photoURL: params.photoURL || undefined,
      authProvider: 'google.com',
      emailVerified: true,
      registrationStatus: 'ACTIVE',
      passwordHash: '',
      salt: '',
      role: params.role,
      status: params.status,
      grade: params.role === 'STUDENT' ? params.grade || 'Class 5' : undefined,
      language: params.language || 'English',
      linkedStudentIds: [],
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
      approvedBy: params.approvedBy,
      approvedAt: params.status === 'ACTIVE' && params.approvedBy ? now : undefined,
    };

    this.db.users.push(user);
    this.persist();
    return { user: toSafeUser(user), isNew: true };
  }

  public linkOrCreateFirebaseEmailUser(params: {
    firebaseUid: string;
    username?: string;
    name: string;
    email: string;
    emailVerified: boolean;
    role: AccountRole;
    status: AccountStatus;
    grade?: 'Class 3' | 'Class 4' | 'Class 5';
    section?: string;
    language?: 'English' | 'Hindi';
    assignedTeacherId?: string;
    inviteId?: string;
    approvedBy?: string;
  }): { user?: SafeUser; isNew: boolean; error?: string; statusCode?: number } {
    const email = normalizeEmail(params.email);
    if (!isValidEmail(email)) {
      return { isNew: false, error: 'Please enter a valid email address.', statusCode: 400 };
    }
    const cleanedUsername = params.username ? normalizeUsername(params.username) : '';
    const now = new Date().toISOString();
    const existing = this.getUserByFirebaseUid(params.firebaseUid) || this.getUserByEmail(email);

    if (existing) {
      // Never allow hijacking an existing account with a different UID
      if (existing.firebaseUid && existing.firebaseUid !== params.firebaseUid) {
        return {
          isNew: false,
          error: 'An account with this email already exists with a different sign-in method.',
          statusCode: 409,
        };
      }
      if (!existing.username || !isValidUsername(existing.username)) {
        existing.username =
          cleanedUsername && isValidUsername(cleanedUsername) && !this.getUserByUsername(cleanedUsername)
            ? cleanedUsername
            : this.generateUniqueUsername(email || existing.name, existing.id);
      }
      existing.firebaseUid = params.firebaseUid;
      existing.emailVerified = params.emailVerified || existing.emailVerified === true;
      if (params.inviteId && !existing.inviteId) {
        existing.inviteId = params.inviteId;
      }
      if (params.emailVerified) {
        if (existing.registrationStatus === 'PENDING_VERIFICATION' || existing.registrationStatus === 'INVITED') {
          existing.registrationStatus = 'ACTIVE';
        }
        existing.lastLoginAt = now;
      } else if (!existing.registrationStatus) {
        existing.registrationStatus = 'PENDING_VERIFICATION';
      }
      if (!existing.authProvider) {
        existing.authProvider = 'password';
      }
      existing.updatedAt = now;
      this.reconcileRelationships();
      this.persist();
      return { user: toSafeUser(existing), isNew: false };
    }

    // Automatically derive unique readable username from email prefix before '@'
    const assignedUsername =
      cleanedUsername && isValidUsername(cleanedUsername) && !this.getUserByUsername(cleanedUsername)
        ? cleanedUsername
        : this.generateUniqueUsername(email || params.name);

    const assignedTeacher =
      (params.role === 'STUDENT' || params.role === 'PARENT') && params.assignedTeacherId
        ? this.getUserById(params.assignedTeacherId)
        : undefined;
    const validTeacher =
      assignedTeacher && assignedTeacher.role === 'TEACHER' && assignedTeacher.status === 'ACTIVE'
        ? assignedTeacher
        : undefined;
    const cleanedSection =
      params.role === 'STUDENT' || params.role === 'PARENT' ? sanitizeSection(params.section) : undefined;

    const prefix = params.role.toLowerCase();
    const user: StoredUser = {
      id: `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      firebaseUid: params.firebaseUid,
      username: assignedUsername,
      name: (params.name || email.split('@')[0] || 'Learner').trim().slice(0, 80),
      email,
      authProvider: 'password',
      emailVerified: params.emailVerified,
      registrationStatus: params.emailVerified ? 'ACTIVE' : 'PENDING_VERIFICATION',
      inviteId: params.inviteId,
      passwordHash: '', // NEVER store passwords or password hashes for Firebase Auth accounts
      salt: '',
      role: params.role,
      status: params.status,
      grade: params.role === 'STUDENT' ? params.grade || 'Class 5' : undefined,
      section: cleanedSection,
      language: params.language || 'English',
      assignedTeacherId: validTeacher?.id,
      assignedTeacherUid: validTeacher?.firebaseUid,
      assignedTeacherName: validTeacher?.name,
      assignedTeacherAssignedAt: validTeacher ? now : undefined,
      assignedTeacherAssignedBy: validTeacher ? params.approvedBy || validTeacher.email : undefined,
      linkedStudentIds: [],
      linkedParentIds: params.role === 'STUDENT' ? [] : undefined,
      linkedTeacherIds: params.role === 'PARENT' ? [] : undefined,
      childTeacherMappings: params.role === 'PARENT' ? [] : undefined,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: params.emailVerified ? now : undefined,
      approvedBy: params.approvedBy,
      approvedAt: params.status === 'ACTIVE' && params.approvedBy ? now : undefined,
    };

    this.db.users.push(user);
    if (validTeacher && user.role === 'STUDENT') {
      this.db.teacherAssignments.push({
        studentId: user.id,
        studentUid: user.firebaseUid,
        studentName: user.name,
        grade: user.grade || 'Class 5',
        section: user.section,
        teacherId: validTeacher.id,
        teacherUid: validTeacher.firebaseUid,
        teacherName: validTeacher.name,
        assignedBy: validTeacher.id,
        assignedByEmail: params.approvedBy || validTeacher.email,
        assignedAt: now,
        updatedAt: now,
      });
    }
    this.reconcileRelationships();
    this.persist();
    return { user: toSafeUser(user), isNew: true };
  }

  public listUsers(): SafeUser[] {
    return this.db.users.map(toSafeUser);
  }

  public listPendingUsers(): SafeUser[] {
    return this.db.users.filter((u) => u.status === 'PENDING').map(toSafeUser);
  }

  public listStudents(): SafeUser[] {
    return this.db.users.filter((u) => u.role === 'STUDENT').map(toSafeUser);
  }

  public listTeachers(): SafeUser[] {
    return this.db.users.filter((u) => u.role === 'TEACHER').map(toSafeUser);
  }

  public listParents(): SafeUser[] {
    return this.db.users.filter((u) => u.role === 'PARENT').map(toSafeUser);
  }

  public getTeacherForStudent(studentId: string): SafeUser | null {
    const stu = this.getUserById(studentId);
    if (!stu || stu.role !== 'STUDENT' || !stu.assignedTeacherId) return null;
    const teacher = this.getUserById(stu.assignedTeacherId);
    if (!teacher || teacher.role !== 'TEACHER') return null;
    return toSafeUser(teacher);
  }

  public getAssignedStudentIdsForTeacher(teacherId: string): string[] {
    return this.db.users
      .filter((u) => u.role === 'STUDENT' && u.assignedTeacherId === teacherId)
      .map((u) => u.id);
  }

  public getAssignedStudentsForTeacher(teacherId: string): SafeUser[] {
    return this.db.users
      .filter((u) => u.role === 'STUDENT' && u.assignedTeacherId === teacherId)
      .map(toSafeUser);
  }

  public getParentsForStudent(studentId: string): SafeUser[] {
    return this.db.users
      .filter((u) => u.role === 'PARENT' && u.linkedStudentIds.includes(studentId))
      .map(toSafeUser);
  }

  public getTeacherAssignments(): TeacherStudentAssignment[] {
    return this.db.teacherAssignments.slice();
  }

  public getParentStudentLinks(): ParentStudentLinkRecord[] {
    return this.db.parentStudentLinks.slice();
  }

  public isAdmin(userId: string): boolean {
    return isAdminUser(this.getUserById(userId));
  }

  /**
   * Assign or transfer a student to a single Class Teacher.
   * Enforces: 1 student -> 1 teacher, and automatically cascades the teacher
   * reference to every parent linked to this student.
   */
  public assignOrTransferStudent(params: {
    studentId: string;
    teacherId: string;
    section?: string;
    actorId: string;
    actorEmail: string;
    isTransfer?: boolean;
  }): {
    student?: SafeUser;
    teacher?: SafeUser;
    assignment?: TeacherStudentAssignment;
    updatedParents?: SafeUser[];
    error?: string;
    statusCode?: number;
  } {
    const student = this.getUserById(params.studentId);
    if (!student || student.role !== 'STUDENT') {
      return { error: 'Student account not found.', statusCode: 404 };
    }

    const teacher = this.getUserById(params.teacherId);
    if (!teacher || teacher.role !== 'TEACHER' || teacher.status !== 'ACTIVE') {
      return { error: 'Target teacher must be an active Class Teacher account.', statusCode: 404 };
    }

    const previousTeacherId = student.assignedTeacherId;
    const previousTeacherName = student.assignedTeacherName;

    if (previousTeacherId && previousTeacherId !== teacher.id && !params.isTransfer) {
      return {
        error:
          'This student is already assigned to another teacher. Use transfer to move them.',
        statusCode: 409,
      };
    }

    const now = new Date().toISOString();
    const cleanedSection = sanitizeSection(params.section);

    student.assignedTeacherId = teacher.id;
    student.assignedTeacherUid = teacher.firebaseUid;
    student.assignedTeacherName = teacher.name;
    student.assignedTeacherAssignedAt = now;
    student.assignedTeacherAssignedBy = params.actorEmail;
    if (cleanedSection !== undefined) {
      student.section = cleanedSection;
    }
    student.updatedAt = now;

    // Upsert unique canonical assignment keyed by studentId
    const existingIdx = this.db.teacherAssignments.findIndex((a) => a.studentId === student.id);
    const assignment: TeacherStudentAssignment = {
      studentId: student.id,
      studentUid: student.firebaseUid,
      studentName: student.name,
      grade: student.grade || 'Class 5',
      section: student.section,
      teacherId: teacher.id,
      teacherUid: teacher.firebaseUid,
      teacherName: teacher.name,
      assignedBy: params.actorId,
      assignedByEmail: params.actorEmail,
      assignedAt:
        existingIdx >= 0 ? this.db.teacherAssignments[existingIdx].assignedAt : now,
      transferredFromTeacherId:
        previousTeacherId && previousTeacherId !== teacher.id
          ? previousTeacherId
          : existingIdx >= 0
          ? this.db.teacherAssignments[existingIdx].transferredFromTeacherId
          : undefined,
      transferredFromTeacherName:
        previousTeacherId && previousTeacherId !== teacher.id
          ? previousTeacherName
          : existingIdx >= 0
          ? this.db.teacherAssignments[existingIdx].transferredFromTeacherName
          : undefined,
      updatedAt: now,
    };

    if (existingIdx >= 0) {
      this.db.teacherAssignments[existingIdx] = assignment;
    } else {
      this.db.teacherAssignments.push(assignment);
    }

    // Automatically cascade teacher update to ALL linked parents & link requests
    for (const req of this.db.linkRequests) {
      if (req.matchedStudentId === student.id) {
        req.matchedStudentTeacherId = teacher.id;
        req.matchedStudentTeacherName = teacher.name;
      }
    }

    for (const link of this.db.parentStudentLinks) {
      if (link.studentId === student.id) {
        link.teacherId = teacher.id;
        link.teacherUid = teacher.firebaseUid;
        link.teacherName = teacher.name;
        link.grade = student.grade || 'Class 5';
        link.section = student.section;
        link.updatedAt = now;
      }
    }

    this.reconcileRelationships();
    this.persist();

    const updatedParents = this.getParentsForStudent(student.id);
    return {
      student: toSafeUser(student),
      teacher: toSafeUser(teacher),
      assignment,
      updatedParents,
    };
  }

  public createUser(params: {
    name: string;
    email: string;
    username?: string;
    password: string;
    role: AccountRole;
    status: AccountStatus;
    isAdmin?: boolean;
    grade?: 'Class 3' | 'Class 4' | 'Class 5';
    section?: string;
    language?: 'English' | 'Hindi';
    assignedTeacherId?: string;
    linkedStudentIds?: string[];
    approvedBy?: string;
  }): { user?: SafeUser; error?: string; statusCode?: number } {
    const email = normalizeEmail(params.email);
    if (!isValidEmail(email)) {
      return { error: 'Please enter a valid email address.', statusCode: 400 };
    }
    const cleanedUsername = params.username ? normalizeUsername(params.username) : '';
    const assignedUsername =
      cleanedUsername && isValidUsername(cleanedUsername) && !this.getUserByUsername(cleanedUsername)
        ? cleanedUsername
        : this.generateUniqueUsername(email || params.name);
    if (!params.name || params.name.trim().length < 2) {
      return { error: 'Please enter your full name (at least 2 characters).', statusCode: 400 };
    }
    if (!params.password || params.password.length < 8) {
      return { error: 'Password must be at least 8 characters long.', statusCode: 400 };
    }
    if (this.getUserByEmail(email)) {
      return { error: 'An account with this email already exists.', statusCode: 409 };
    }

    const { hash, salt } = hashPassword(params.password);
    const now = new Date().toISOString();
    const prefix = params.role.toLowerCase();

    const assignedTeacher =
      (params.role === 'STUDENT' || params.role === 'PARENT') && params.assignedTeacherId
        ? this.getUserById(params.assignedTeacherId)
        : undefined;
    const validTeacher =
      assignedTeacher && assignedTeacher.role === 'TEACHER' && assignedTeacher.status === 'ACTIVE'
        ? assignedTeacher
        : undefined;
    const cleanedSection =
      params.role === 'STUDENT' || params.role === 'PARENT' ? sanitizeSection(params.section) : undefined;

    const user: StoredUser = {
      id: `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      username: assignedUsername,
      name: params.name.trim().slice(0, 80),
      email,
      passwordHash: hash,
      salt,
      role: params.role,
      status: params.status,
      isAdmin: params.role === 'TEACHER' && params.isAdmin ? true : undefined,
      grade: params.role === 'STUDENT' ? params.grade || 'Class 5' : undefined,
      section: cleanedSection,
      language: params.language || 'English',
      assignedTeacherId: validTeacher?.id,
      assignedTeacherUid: validTeacher?.firebaseUid,
      assignedTeacherName: validTeacher?.name,
      assignedTeacherAssignedAt: validTeacher ? now : undefined,
      assignedTeacherAssignedBy: validTeacher ? params.approvedBy || validTeacher.email : undefined,
      linkedStudentIds: Array.isArray(params.linkedStudentIds) ? params.linkedStudentIds : [],
      linkedParentIds: params.role === 'STUDENT' ? [] : undefined,
      linkedTeacherIds: params.role === 'PARENT' ? [] : undefined,
      childTeacherMappings: params.role === 'PARENT' ? [] : undefined,
      createdAt: now,
      updatedAt: now,
      approvedBy: params.approvedBy,
      approvedAt: params.status === 'ACTIVE' && params.approvedBy ? now : undefined,
    };

    this.db.users.push(user);
    if (validTeacher && user.role === 'STUDENT') {
      this.db.teacherAssignments.push({
        studentId: user.id,
        studentUid: user.firebaseUid,
        studentName: user.name,
        grade: user.grade || 'Class 5',
        section: user.section,
        teacherId: validTeacher.id,
        teacherUid: validTeacher.firebaseUid,
        teacherName: validTeacher.name,
        assignedBy: validTeacher.id,
        assignedByEmail: params.approvedBy || validTeacher.email,
        assignedAt: now,
        updatedAt: now,
      });
    }
    this.reconcileRelationships();
    this.persist();
    return { user: toSafeUser(user) };
  }

  public updateUserStatus(
    userId: string,
    status: AccountStatus,
    actorEmail: string,
    rejectionReason?: string
  ): { user?: SafeUser; error?: string } {
    const user = this.getUserById(userId);
    if (!user) return { error: 'User account not found.' };

    user.status = status;
    user.updatedAt = new Date().toISOString();
    if (status === 'ACTIVE') {
      user.approvedBy = actorEmail;
      user.approvedAt = user.updatedAt;
      user.rejectionReason = undefined;
    } else if (status === 'REJECTED') {
      user.rejectionReason = rejectionReason || 'Rejected by Class Teacher';
      this.revokeAllUserSessions(user.id);
    }

    this.persist();
    return { user: toSafeUser(user) };
  }

  public updateStudentPreferences(
    userId: string,
    updates: {
      language?: 'English' | 'Hindi';
      grade?: 'Class 3' | 'Class 4' | 'Class 5';
      name?: string;
      phone?: string;
    }
  ): SafeUser | null {
    const user = this.getUserById(userId);
    if (!user) return null;
    if (updates.language === 'English' || updates.language === 'Hindi') {
      user.language = updates.language;
    }
    if (
      user.role === 'STUDENT' &&
      (updates.grade === 'Class 3' || updates.grade === 'Class 4' || updates.grade === 'Class 5')
    ) {
      user.grade = updates.grade;
    }
    if (typeof updates.name === 'string' && updates.name.trim().length >= 2) {
      user.name = updates.name.trim().slice(0, 80);
    }
    if (typeof updates.phone === 'string') {
      const cleanedPhone = updates.phone.trim().replace(/[^0-9+()\s-]/g, '').slice(0, 30);
      user.phone = cleanedPhone || undefined;
    }
    user.updatedAt = new Date().toISOString();
    this.reconcileRelationships();
    this.persist();
    return toSafeUser(user);
  }

  public linkParentToStudent(
    parentId: string,
    studentEmailOrId: string,
    actorEmail = 'ADMIN'
  ): {
    parent?: SafeUser;
    student?: SafeUser;
    link?: ParentStudentLinkRecord;
    alreadyLinked?: boolean;
    error?: string;
  } {
    const parent = this.getUserById(parentId);
    if (!parent || parent.role !== 'PARENT') {
      return { error: 'Parent account not found.' };
    }

    const query = String(studentEmailOrId || '').trim();
    const normEmail = normalizeEmail(query);
    const normUser = normalizeUsername(query);
    const student = this.db.users.find(
      (u) =>
        u.role === 'STUDENT' &&
        (u.id === query ||
          (Boolean(u.firebaseUid) && u.firebaseUid === query) ||
          u.email === normEmail ||
          (Boolean(u.username) && normalizeUsername(u.username!) === normUser))
    );

    if (!student) {
      return { error: 'No registered student found with that email, username, or ID.' };
    }

    const now = new Date().toISOString();
    const linkId = `${parent.id}_${student.id}`;
    const alreadyLinked =
      parent.linkedStudentIds.includes(student.id) &&
      this.db.parentStudentLinks.some((l) => l.id === linkId);

    if (!parent.linkedStudentIds.includes(student.id)) {
      parent.linkedStudentIds.push(student.id);
      parent.updatedAt = now;
    }

    const teacher = student.assignedTeacherId
      ? this.getUserById(student.assignedTeacherId)
      : undefined;
    const validTeacher = teacher && teacher.role === 'TEACHER' ? teacher : undefined;

    const existingLinkIdx = this.db.parentStudentLinks.findIndex((l) => l.id === linkId);
    const link: ParentStudentLinkRecord = {
      id: linkId,
      parentId: parent.id,
      parentUid: parent.firebaseUid,
      parentName: parent.name,
      parentUsername: parent.username,
      parentEmail: parent.email,
      studentId: student.id,
      studentUid: student.firebaseUid,
      studentName: student.name,
      studentUsername: student.username,
      grade: student.grade || 'Class 5',
      section: student.section,
      teacherId: validTeacher?.id,
      teacherUid: validTeacher?.firebaseUid,
      teacherName: validTeacher?.name,
      linkedBy: existingLinkIdx >= 0 ? this.db.parentStudentLinks[existingLinkIdx].linkedBy : actorEmail,
      createdAt: existingLinkIdx >= 0 ? this.db.parentStudentLinks[existingLinkIdx].createdAt : now,
      updatedAt: now,
    };

    if (existingLinkIdx >= 0) {
      this.db.parentStudentLinks[existingLinkIdx] = link;
    } else {
      this.db.parentStudentLinks.push(link);
    }

    this.reconcileRelationships();
    this.persist();

    return {
      parent: toSafeUser(parent),
      student: toSafeUser(student),
      link,
      alreadyLinked,
    };
  }

  public unlinkParentFromStudent(parentId: string, studentId: string): SafeUser | null {
    const parent = this.getUserById(parentId);
    if (!parent || parent.role !== 'PARENT') return null;
    parent.linkedStudentIds = parent.linkedStudentIds.filter((id) => id !== studentId);
    this.db.parentStudentLinks = this.db.parentStudentLinks.filter(
      (l) => !(l.parentId === parentId && l.studentId === studentId)
    );
    parent.updatedAt = new Date().toISOString();
    this.reconcileRelationships();
    this.persist();
    return toSafeUser(parent);
  }

  // Create a PENDING parent-child link request (never grants access until the assigned Class Teacher approves)
  public createParentLinkRequest(
    parentId: string,
    studentEmailOrId: string,
    expectedTeacherId?: string
  ): {
    request?: ParentLinkRequest;
    alreadyPending?: boolean;
    alreadyLinked?: boolean;
    error?: string;
    statusCode?: number;
  } {
    const parent = this.getUserById(parentId);
    if (!parent || parent.role !== 'PARENT') {
      return { error: 'Parent account not found.', statusCode: 404 };
    }

    const cleanIdentifier = String(studentEmailOrId || '').trim().slice(0, 160);
    if (!cleanIdentifier || cleanIdentifier.length < 3) {
      return { error: 'Please enter a valid student email address or username.', statusCode: 400 };
    }

    const normalized = normalizeEmail(cleanIdentifier);
    const normalizedUser = normalizeUsername(cleanIdentifier);
    const scopedTeacherId = expectedTeacherId || parent.assignedTeacherId;
    const scopedTeacher = scopedTeacherId ? this.getUserById(scopedTeacherId) : undefined;

    // Match internally so Teachers & the Student can be notified cleanly (NEVER returned to Parent before approval)
    const directMatch = this.getUserByIdentifier(cleanIdentifier);
    const matchedStudent =
      directMatch?.role === 'STUDENT'
        ? directMatch
        : this.db.users.find(
            (u) =>
              u.role === 'STUDENT' &&
              (u.id === cleanIdentifier ||
                (Boolean(u.firebaseUid) && u.firebaseUid === cleanIdentifier) ||
                u.email === normalized ||
                (Boolean(u.username) && normalizeUsername(u.username!) === normalizedUser))
          );

    // Strict same-teacher isolation: block linking a child belonging to a different teacher
    if (
      matchedStudent &&
      scopedTeacherId &&
      matchedStudent.assignedTeacherId &&
      matchedStudent.assignedTeacherId !== scopedTeacherId
    ) {
      return {
        error: 'This child account belongs to a different Class Teacher. Please check your child’s email or username.',
        statusCode: 403,
      };
    }

    // Prevent duplicate link requests if already linked
    if (matchedStudent && parent.linkedStudentIds.includes(matchedStudent.id)) {
      return {
        alreadyLinked: true,
        error: 'This child account is already linked and approved in your Parent Portal.',
        statusCode: 409,
      };
    }

    const alreadyPending = this.db.linkRequests.find(
      (r) =>
        r.parentId === parentId &&
        r.status === 'PENDING' &&
        (normalizeEmail(r.requestedStudentIdentifier) === normalized ||
          normalizeUsername(r.requestedStudentIdentifier) === normalizedUser ||
          r.requestedStudentIdentifier === cleanIdentifier ||
          (matchedStudent && r.matchedStudentId === matchedStudent.id))
    );
    if (alreadyPending) {
      let updated = false;
      if (!alreadyPending.requestedTeacherId && scopedTeacherId) {
        alreadyPending.requestedTeacherId = scopedTeacherId;
        alreadyPending.requestedTeacherName = scopedTeacher?.name || parent.assignedTeacherName;
        updated = true;
      }
      if (!alreadyPending.matchedStudentId && matchedStudent) {
        alreadyPending.matchedStudentId = matchedStudent.id;
        alreadyPending.matchedStudentName = matchedStudent.name;
        alreadyPending.matchedStudentUsername = matchedStudent.username;
        alreadyPending.matchedStudentGrade = matchedStudent.grade;
        alreadyPending.matchedStudentTeacherId = matchedStudent.assignedTeacherId;
        alreadyPending.matchedStudentTeacherName = matchedStudent.assignedTeacherName;
        updated = true;
      }
      if (updated) this.persist();
      return { request: alreadyPending, alreadyPending: true };
    }

    const req: ParentLinkRequest = {
      id: `link-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      parentId: parent.id,
      parentName: parent.name,
      parentUsername: parent.username,
      parentEmail: parent.email,
      requestedTeacherId: scopedTeacherId || matchedStudent?.assignedTeacherId,
      requestedTeacherName: scopedTeacher?.name || parent.assignedTeacherName || matchedStudent?.assignedTeacherName,
      requestedStudentIdentifier: cleanIdentifier,
      matchedStudentId: matchedStudent?.id,
      matchedStudentName: matchedStudent?.name,
      matchedStudentUsername: matchedStudent?.username,
      matchedStudentGrade: matchedStudent?.grade,
      matchedStudentTeacherId: matchedStudent?.assignedTeacherId,
      matchedStudentTeacherName: matchedStudent?.assignedTeacherName,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };

    this.db.linkRequests.unshift(req);
    this.persist();
    return { request: req, alreadyPending: false };
  }

  // Parent-safe view: strips matched student details so parents cannot enumerate accounts
  public listLinkRequestsForParent(parentId: string): Array<{
    id: string;
    requestedStudentIdentifier: string;
    status: LinkRequestStatus;
    createdAt: string;
    reviewedAt?: string;
  }> {
    return this.db.linkRequests
      .filter((r) => r.parentId === parentId)
      .map((r) => ({
        id: r.id,
        requestedStudentIdentifier: r.requestedStudentIdentifier,
        status: r.status,
        createdAt: r.createdAt,
        reviewedAt: r.reviewedAt,
      }));
  }

  public listAllLinkRequests(): ParentLinkRequest[] {
    return this.db.linkRequests.slice();
  }

  public approveLinkRequest(
    requestId: string,
    teacherEmail: string,
    approvingTeacherId?: string,
    isAdmin = false
  ): { request?: ParentLinkRequest; parent?: SafeUser; student?: SafeUser; alreadyLinked?: boolean; error?: string; statusCode?: number } {
    const req = this.db.linkRequests.find((r) => r.id === requestId);
    if (!req) return { error: 'Link request not found.', statusCode: 404 };
    if (req.status !== 'PENDING') return { error: 'This request has already been reviewed.', statusCode: 409 };

    const identifier = req.matchedStudentId || req.requestedStudentIdentifier;
    const normEmail = normalizeEmail(identifier);
    const normUser = normalizeUsername(identifier);
    const candidateStudent = this.db.users.find(
      (u) =>
        u.role === 'STUDENT' &&
        (u.id === identifier ||
          (Boolean(u.firebaseUid) && u.firebaseUid === identifier) ||
          u.email === normEmail ||
          (Boolean(u.username) && normalizeUsername(u.username!) === normUser))
    );

    if (!candidateStudent) {
      return {
        error: 'The child account has not registered yet. Ask the student to join with your permanent class code first, then approve.',
        statusCode: 400,
      };
    }

    if (!isAdmin && approvingTeacherId) {
      if (candidateStudent.assignedTeacherId !== approvingTeacherId) {
        return {
          error: 'Access denied. You can only approve parent links for students assigned to you.',
          statusCode: 403,
        };
      }
      if (req.requestedTeacherId && req.requestedTeacherId !== approvingTeacherId) {
        return {
          error: 'Access denied. This link request belongs to another teacher’s class.',
          statusCode: 403,
        };
      }
    }

    const linkResult = this.linkParentToStudent(req.parentId, candidateStudent.id, teacherEmail);
    if (linkResult.error || !linkResult.parent || !linkResult.student) {
      return {
        error: linkResult.error || 'Could not find a matching student account to link.',
        statusCode: 400,
      };
    }

    req.status = 'APPROVED';
    req.matchedStudentId = linkResult.student.id;
    req.matchedStudentName = linkResult.student.name;
    req.matchedStudentUsername = linkResult.student.username;
    req.matchedStudentGrade = linkResult.student.grade;
    req.matchedStudentTeacherId = linkResult.student.assignedTeacherId;
    req.matchedStudentTeacherName = linkResult.student.assignedTeacherName;
    req.reviewedAt = new Date().toISOString();
    req.reviewedBy = teacherEmail;
    this.persist();

    return {
      request: req,
      parent: linkResult.parent,
      student: linkResult.student,
      alreadyLinked: Boolean(linkResult.alreadyLinked),
    };
  }

  public declineLinkRequest(
    requestId: string,
    teacherEmail: string
  ): { request?: ParentLinkRequest; error?: string } {
    const req = this.db.linkRequests.find((r) => r.id === requestId);
    if (!req) return { error: 'Link request not found.' };
    if (req.status !== 'PENDING') return { error: 'This request has already been reviewed.' };

    req.status = 'DECLINED';
    req.reviewedAt = new Date().toISOString();
    req.reviewedBy = teacherEmail;
    this.persist();
    return { request: req };
  }

  public assignTeacherToParent(
    parentId: string,
    teacherId: string,
    section?: string,
    actorLabel?: string
  ): SafeUser | null {
    const parent = this.getUserById(parentId);
    const teacher = this.getUserById(teacherId);
    if (!parent || parent.role !== 'PARENT' || !teacher || teacher.role !== 'TEACHER') {
      return null;
    }
    const now = new Date().toISOString();
    parent.assignedTeacherId = teacher.id;
    parent.assignedTeacherUid = teacher.firebaseUid;
    parent.assignedTeacherName = teacher.name;
    if (section) parent.section = sanitizeSection(section);
    parent.assignedTeacherAssignedAt = parent.assignedTeacherAssignedAt || now;
    parent.assignedTeacherAssignedBy = actorLabel || teacher.name;
    parent.updatedAt = now;
    this.reconcileRelationships();
    this.persist();
    return toSafeUser(parent);
  }

  /**
   * Queues a PENDING parent–child link request scoped strictly to `expectedTeacherId`.
   * NEVER auto-links or grants access to child data prior to explicit Class Teacher approval.
   */
  public tryLinkParentWithChildByIdentifier(params: {
    parentId: string;
    childIdentifier: string;
    expectedTeacherId: string;
    teacherName: string;
  }): {
    linked: boolean;
    pending: boolean;
    student?: SafeUser;
    linkRequest?: ParentLinkRequest;
    alreadyPending?: boolean;
    alreadyLinked?: boolean;
    error?: string;
    statusCode?: number;
  } {
    const clean = String(params.childIdentifier || '').trim();
    if (!clean) {
      return { linked: false, pending: false };
    }

    const queued = this.createParentLinkRequest(params.parentId, clean, params.expectedTeacherId);
    if (queued.error && !queued.alreadyLinked) {
      return {
        linked: false,
        pending: false,
        statusCode: queued.statusCode || 400,
        error: queued.error,
      };
    }
    if (queued.alreadyLinked) {
      return { linked: true, pending: false, alreadyLinked: true };
    }

    return {
      linked: false,
      pending: true,
      linkRequest: queued.request,
      alreadyPending: queued.alreadyPending,
    };
  }

  /**
   * When a student registers with a teacher's permanent class code, attach matched student info
   * to any PENDING parent link requests under that EXACT teacher so the teacher and student
   * get notified to verify and approve — NEVER auto-approves or grants premature access.
   */
  public matchPendingParentRequestsForStudent(
    studentId: string,
    teacherId: string,
    teacherName: string
  ): ParentLinkRequest[] {
    const student = this.getUserById(studentId);
    if (!student || student.role !== 'STUDENT') return [];

    const studentEmail = normalizeEmail(student.email);
    const studentUsername = student.username ? normalizeUsername(student.username) : '';
    const matchedRequests: ParentLinkRequest[] = [];

    for (const req of this.db.linkRequests) {
      if (req.status !== 'PENDING') continue;
      const parent = this.getUserById(req.parentId);
      if (!parent || parent.role !== 'PARENT') continue;
      // Strict isolation: only match parents already registered under the EXACT same teacher
      if ((req.requestedTeacherId || parent.assignedTeacherId) !== teacherId) continue;

      const rawId = String(req.requestedStudentIdentifier || '').trim();
      const normEmail = normalizeEmail(rawId);
      const normUser = normalizeUsername(rawId);
      const matches =
        normEmail === studentEmail ||
        (Boolean(studentUsername) && normUser === studentUsername) ||
        rawId === student.id ||
        (Boolean(student.firebaseUid) && rawId === student.firebaseUid);

      if (!matches) continue;

      req.requestedTeacherId = teacherId;
      req.requestedTeacherName = teacherName;
      req.matchedStudentId = student.id;
      req.matchedStudentName = student.name;
      req.matchedStudentUsername = student.username;
      req.matchedStudentGrade = student.grade;
      req.matchedStudentTeacherId = teacherId;
      req.matchedStudentTeacherName = teacherName;
      matchedRequests.push(req);
    }

    if (matchedRequests.length > 0) {
      this.persist();
    }
    return matchedRequests;
  }

  public autoFulfillPendingParentRequestsForStudent(
    studentId: string,
    teacherId: string,
    teacherName: string
  ): number {
    return this.matchPendingParentRequestsForStudent(studentId, teacherId, teacherName).length;
  }

  public createSession(user: StoredUser): { token: string; sessionId: string; expiresAt: string } {
    this.reloadDbIfChanged();
    this.pruneExpiredSessions();
    const now = Date.now();
    const exp = now + SESSION_TTL_MS;
    const sessionId = `sess-${now}-${crypto.randomBytes(6).toString('hex')}`;
    const expiresAt = new Date(exp).toISOString();
    const safeUser = toSafeUser(user);

    const payload: SignedSessionPayload = {
      v: 2,
      sid: sessionId,
      uid: safeUser.id,
      email: safeUser.email,
      ...(safeUser.username ? { username: safeUser.username } : {}),
      name: safeUser.name,
      role: safeUser.role,
      status: safeUser.status,
      ...(safeUser.grade ? { grade: safeUser.grade } : {}),
      ...(safeUser.section ? { section: safeUser.section } : {}),
      ...(safeUser.language ? { language: safeUser.language } : {}),
      ...(safeUser.firebaseUid ? { firebaseUid: safeUser.firebaseUid } : {}),
      ...(safeUser.isAdmin ? { isAdmin: true } : {}),
      ...(safeUser.assignedTeacherId ? { assignedTeacherId: safeUser.assignedTeacherId } : {}),
      ...(safeUser.assignedTeacherUid ? { assignedTeacherUid: safeUser.assignedTeacherUid } : {}),
      ...(safeUser.assignedTeacherName ? { assignedTeacherName: safeUser.assignedTeacherName } : {}),
      linkedStudentIds: Array.isArray(safeUser.linkedStudentIds)
        ? safeUser.linkedStudentIds.slice(0, 25)
        : [],
      iat: now,
      exp,
    };

    const token = signSessionPayload(payload);
    const tokenHash = hashSessionToken(token);

    this.db.sessions.push({
      tokenHash,
      sessionId,
      userId: user.id,
      role: user.role,
      createdAt: new Date(now).toISOString(),
      expiresAt,
    });
    this.persist();
    return { token, sessionId, expiresAt };
  }

  public verifySessionToken(rawToken: string | null | undefined): {
    user: SafeUser;
    session: StoredSession;
  } | null {
    if (!rawToken || typeof rawToken !== 'string' || rawToken.length < 20) {
      return null;
    }

    const tokenHash = hashSessionToken(rawToken);
    let session = this.db.sessions.find((s) => s.tokenHash === tokenHash);
    if (!session) {
      this.reloadDbIfChanged();
      session = this.db.sessions.find((s) => s.tokenHash === tokenHash);
    }

    // 1. Stored session record path (covers both legacy opaque tokens and local v2 tokens)
    if (session) {
      if (session.revokedAt) return null;
      if (new Date(session.expiresAt).getTime() <= Date.now()) {
        session.revokedAt = new Date().toISOString();
        this.persist();
        return null;
      }

      const user = this.getUserById(session.userId);
      // Reject session if user no longer exists, is disabled/pending/rejected, or role drifted
      if (!user || user.status !== 'ACTIVE' || user.role !== session.role) {
        return null;
      }

      return { user: toSafeUser(user), session };
    }

    // 2. Signed v2 fallback path (cross-container consistency when SESSION_SECRET is configured)
    const signed = verifySignedSessionToken(rawToken);
    if (!signed) return null;

    // Enforce revocation tombstone by sessionId as well as tokenHash
    const revokedRecord = this.db.sessions.find(
      (s) => s.sessionId === signed.sid && Boolean(s.revokedAt)
    );
    if (revokedRecord) return null;

    const existingUser = this.getUserById(signed.uid);
    if (existingUser) {
      if (existingUser.status !== 'ACTIVE' || existingUser.role !== signed.role) {
        return null;
      }
      return {
        user: toSafeUser(existingUser),
        session: {
          tokenHash,
          sessionId: signed.sid,
          userId: existingUser.id,
          role: existingUser.role,
          createdAt: new Date(signed.iat).toISOString(),
          expiresAt: new Date(signed.exp).toISOString(),
        },
      };
    }

    // Only allow stateless rehydration on serverless runtimes with a configured SESSION_SECRET
    if (!isServerlessRuntime || !hasPersistentSessionSecret()) {
      return null;
    }

    const rehydratedUser: SafeUser = {
      id: signed.uid,
      email: signed.email,
      ...(signed.username ? { username: signed.username } : {}),
      name: signed.name,
      role: signed.role,
      status: signed.status,
      ...(signed.grade ? { grade: signed.grade } : {}),
      ...(signed.section ? { section: signed.section } : {}),
      ...(signed.language ? { language: signed.language } : {}),
      ...(signed.firebaseUid ? { firebaseUid: signed.firebaseUid } : {}),
      ...(signed.isAdmin ? { isAdmin: true } : {}),
      ...(signed.assignedTeacherId ? { assignedTeacherId: signed.assignedTeacherId } : {}),
      ...(signed.assignedTeacherUid ? { assignedTeacherUid: signed.assignedTeacherUid } : {}),
      ...(signed.assignedTeacherName ? { assignedTeacherName: signed.assignedTeacherName } : {}),
      linkedStudentIds: signed.linkedStudentIds,
      createdAt: new Date(signed.iat).toISOString(),
      updatedAt: new Date(signed.iat).toISOString(),
    };

    return {
      user: rehydratedUser,
      session: {
        tokenHash,
        sessionId: signed.sid,
        userId: rehydratedUser.id,
        role: rehydratedUser.role,
        createdAt: new Date(signed.iat).toISOString(),
        expiresAt: new Date(signed.exp).toISOString(),
      },
    };
  }

  public revokeSessionToken(rawToken: string | null | undefined): boolean {
    if (!rawToken) return false;
    this.reloadDbIfChanged();
    const tokenHash = hashSessionToken(rawToken);
    const nowIso = new Date().toISOString();
    const existing = this.db.sessions.find((s) => s.tokenHash === tokenHash);
    if (existing) {
      if (!existing.revokedAt) {
        existing.revokedAt = nowIso;
        this.persist();
      }
      return true;
    }

    const signed = verifySignedSessionToken(rawToken);
    if (signed) {
      this.db.sessions.push({
        tokenHash,
        sessionId: signed.sid,
        userId: signed.uid,
        role: signed.role,
        createdAt: new Date(signed.iat).toISOString(),
        expiresAt: new Date(signed.exp).toISOString(),
        revokedAt: nowIso,
      });
      this.persist();
      return true;
    }
    return false;
  }

  public revokeAllUserSessions(userId: string) {
    this.reloadDbIfChanged();
    const nowIso = new Date().toISOString();
    let changed = false;
    for (const s of this.db.sessions) {
      if (s.userId === userId && !s.revokedAt) {
        s.revokedAt = nowIso;
        changed = true;
      }
    }
    if (changed) {
      this.persist();
    }
  }
}

export const authStore = new AuthStore();

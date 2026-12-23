import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export type AccountRole = 'STUDENT' | 'PARENT' | 'TEACHER';
export type AccountStatus = 'ACTIVE' | 'PENDING' | 'REJECTED';

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  salt: string;
  role: AccountRole;
  status: AccountStatus;
  grade?: 'Class 3' | 'Class 4' | 'Class 5';
  language?: 'English' | 'Hindi';
  linkedStudentIds: string[];
  createdAt: string;
  updatedAt: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
}

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: AccountRole;
  status: AccountStatus;
  grade?: 'Class 3' | 'Class 4' | 'Class 5';
  language?: 'English' | 'Hindi';
  linkedStudentIds: string[];
  createdAt: string;
  updatedAt: string;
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
  parentEmail: string;
  requestedStudentIdentifier: string; // Email or ID entered by parent
  matchedStudentId?: string;
  matchedStudentName?: string;
  matchedStudentGrade?: string;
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
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'auth_store.json');
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadDb(): AuthDatabaseSchema {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    return { version: 1, users: [], sessions: [], linkRequests: [] };
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      version: 1,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      linkRequests: Array.isArray(parsed.linkRequests) ? parsed.linkRequests : [],
    };
  } catch {
    return { version: 1, users: [], sessions: [], linkRequests: [] };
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

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash: derived, salt: actualSalt };
}

export function verifyPassword(password: string, salt: string, storedHash: string): boolean {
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
  return safe;
}

class AuthStore {
  private db: AuthDatabaseSchema;

  constructor() {
    this.db = loadDb();
    this.pruneExpiredSessions();
  }

  private persist() {
    saveDb(this.db);
  }

  private pruneExpiredSessions() {
    const now = Date.now();
    const before = this.db.sessions.length;
    this.db.sessions = this.db.sessions.filter(
      (s) => !s.revokedAt && new Date(s.expiresAt).getTime() > now
    );
    if (this.db.sessions.length !== before) {
      this.persist();
    }
  }

  public hasActiveTeacher(): boolean {
    return this.db.users.some((u) => u.role === 'TEACHER' && u.status === 'ACTIVE');
  }

  public getUserById(userId: string): StoredUser | undefined {
    return this.db.users.find((u) => u.id === userId);
  }

  public getUserByEmail(email: string): StoredUser | undefined {
    const normalized = normalizeEmail(email);
    return this.db.users.find((u) => u.email === normalized);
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

  public createUser(params: {
    name: string;
    email: string;
    password: string;
    role: AccountRole;
    status: AccountStatus;
    grade?: 'Class 3' | 'Class 4' | 'Class 5';
    language?: 'English' | 'Hindi';
    linkedStudentIds?: string[];
    approvedBy?: string;
  }): { user?: SafeUser; error?: string; statusCode?: number } {
    const email = normalizeEmail(params.email);
    if (!isValidEmail(email)) {
      return { error: 'Please enter a valid email address.', statusCode: 400 };
    }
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

    const user: StoredUser = {
      id: `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      name: params.name.trim().slice(0, 80),
      email,
      passwordHash: hash,
      salt,
      role: params.role,
      status: params.status,
      grade: params.role === 'STUDENT' ? params.grade || 'Class 5' : undefined,
      language: params.language || 'English',
      linkedStudentIds: Array.isArray(params.linkedStudentIds) ? params.linkedStudentIds : [],
      createdAt: now,
      updatedAt: now,
      approvedBy: params.approvedBy,
      approvedAt: params.status === 'ACTIVE' && params.approvedBy ? now : undefined,
    };

    this.db.users.push(user);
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
    updates: { language?: 'English' | 'Hindi'; grade?: 'Class 3' | 'Class 4' | 'Class 5'; name?: string }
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
    user.updatedAt = new Date().toISOString();
    this.persist();
    return toSafeUser(user);
  }

  public linkParentToStudent(parentId: string, studentEmailOrId: string): {
    parent?: SafeUser;
    student?: SafeUser;
    error?: string;
  } {
    const parent = this.getUserById(parentId);
    if (!parent || parent.role !== 'PARENT') {
      return { error: 'Parent account not found.' };
    }

    const query = String(studentEmailOrId || '').trim();
    const student = this.db.users.find(
      (u) =>
        u.role === 'STUDENT' &&
        (u.id === query || u.email === normalizeEmail(query))
    );

    if (!student) {
      return { error: 'No registered student found with that email or ID.' };
    }

    if (!parent.linkedStudentIds.includes(student.id)) {
      parent.linkedStudentIds.push(student.id);
      parent.updatedAt = new Date().toISOString();
      this.persist();
    }

    return { parent: toSafeUser(parent), student: toSafeUser(student) };
  }

  public unlinkParentFromStudent(parentId: string, studentId: string): SafeUser | null {
    const parent = this.getUserById(parentId);
    if (!parent || parent.role !== 'PARENT') return null;
    parent.linkedStudentIds = parent.linkedStudentIds.filter((id) => id !== studentId);
    parent.updatedAt = new Date().toISOString();
    this.persist();
    return toSafeUser(parent);
  }

  // Create a PENDING parent-child link request (never grants access until a Class Teacher approves)
  public createParentLinkRequest(
    parentId: string,
    studentEmailOrId: string
  ): { request?: ParentLinkRequest; error?: string } {
    const parent = this.getUserById(parentId);
    if (!parent || parent.role !== 'PARENT') {
      return { error: 'Parent account not found.' };
    }

    const cleanIdentifier = String(studentEmailOrId || '').trim().slice(0, 160);
    if (!cleanIdentifier || cleanIdentifier.length < 3) {
      return { error: 'Please enter a valid student email address or student ID.' };
    }

    const normalized = normalizeEmail(cleanIdentifier);
    const alreadyPending = this.db.linkRequests.find(
      (r) =>
        r.parentId === parentId &&
        r.status === 'PENDING' &&
        (normalizeEmail(r.requestedStudentIdentifier) === normalized ||
          r.requestedStudentIdentifier === cleanIdentifier)
    );
    if (alreadyPending) {
      return { request: alreadyPending };
    }

    // Match internally so Teachers can verify cleanly (NEVER returned to Parent before approval)
    const matchedStudent = this.db.users.find(
      (u) =>
        u.role === 'STUDENT' &&
        (u.id === cleanIdentifier || u.email === normalized)
    );

    const req: ParentLinkRequest = {
      id: `link-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      parentId: parent.id,
      parentName: parent.name,
      parentEmail: parent.email,
      requestedStudentIdentifier: cleanIdentifier,
      matchedStudentId: matchedStudent?.id,
      matchedStudentName: matchedStudent?.name,
      matchedStudentGrade: matchedStudent?.grade,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };

    this.db.linkRequests.unshift(req);
    this.persist();
    return { request: req };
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
    teacherEmail: string
  ): { request?: ParentLinkRequest; parent?: SafeUser; student?: SafeUser; error?: string } {
    const req = this.db.linkRequests.find((r) => r.id === requestId);
    if (!req) return { error: 'Link request not found.' };
    if (req.status !== 'PENDING') return { error: 'This request has already been reviewed.' };

    const identifier = req.matchedStudentId || req.requestedStudentIdentifier;
    const linkResult = this.linkParentToStudent(req.parentId, identifier);
    if (linkResult.error || !linkResult.parent || !linkResult.student) {
      return {
        error: linkResult.error || 'Could not find a matching student account to link.',
      };
    }

    req.status = 'APPROVED';
    req.matchedStudentId = linkResult.student.id;
    req.matchedStudentName = linkResult.student.name;
    req.matchedStudentGrade = linkResult.student.grade;
    req.reviewedAt = new Date().toISOString();
    req.reviewedBy = teacherEmail;
    this.persist();

    return { request: req, parent: linkResult.parent, student: linkResult.student };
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

  public createSession(user: StoredUser): { token: string; sessionId: string; expiresAt: string } {
    this.pruneExpiredSessions();
    const token = crypto.randomBytes(32).toString('base64url');
    const tokenHash = hashSessionToken(token);
    const now = Date.now();
    const sessionId = `sess-${now}-${crypto.randomBytes(5).toString('hex')}`;
    const expiresAt = new Date(now + SESSION_TTL_MS).toISOString();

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
    const session = this.db.sessions.find((s) => s.tokenHash === tokenHash);
    if (!session || session.revokedAt) return null;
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

  public revokeSessionToken(rawToken: string | null | undefined): boolean {
    if (!rawToken) return false;
    const tokenHash = hashSessionToken(rawToken);
    const before = this.db.sessions.length;
    this.db.sessions = this.db.sessions.filter((s) => s.tokenHash !== tokenHash);
    if (this.db.sessions.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  public revokeAllUserSessions(userId: string) {
    this.db.sessions = this.db.sessions.filter((s) => s.userId !== userId);
    this.persist();
  }
}

export const authStore = new AuthStore();

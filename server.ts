import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { isServerlessRuntime, resolveDataDir } from './server/dataPaths';
import {
  authStore,
  AccountRole,
  SafeUser,
  ParentLinkRequest,
  normalizeEmail,
  verifyPassword,
  safeEqualString,
  isAdminUser,
  isConfiguredAdminEmail,
  sanitizeSection,
  toSafeUser,
} from './server/authStore';
import {
  loginActivityStore,
  pushLoginRecordToWebhook,
  LOGIN_SHEET_HEADERS,
  toSheetRow,
  quoteSheetName,
  isValidAppsScriptWebhookUrl,
  buildAppsScriptTemplate,
  sanitizeSheetCell,
  LoginDeviceType,
} from './server/loginActivityStore';
import { verifyFirebaseIdToken } from './server/firebaseTokenVerifier';
import {
  fetchFirestoreUserProfile,
  fetchFirestoreTeacherAllowlistDoc,
  upsertFirestoreUserProfile,
} from './server/firestoreUserClient';
import { cheersStore, PREDEFINED_CHEERS } from './server/cheersStore';
import { invitationStore, InviteRole } from './server/invitationStore';
import { notificationsStore } from './server/notificationsStore';

function notifyPartiesForPendingLinkRequest(linkReq?: ParentLinkRequest | null) {
  if (!linkReq || linkReq.status !== 'PENDING') return;
  const parent = authStore.getUserById(linkReq.parentId);
  const parentName = parent?.name || linkReq.parentName || 'Parent';
  const parentEmail = parent?.email || linkReq.parentEmail || '';
  const senderUid = parent?.firebaseUid || linkReq.parentId;

  const student = linkReq.matchedStudentId
    ? authStore.getUserById(linkReq.matchedStudentId)
    : undefined;

  if (student && student.role === 'STUDENT') {
    const assignedTeacher = authStore.getTeacherForStudent(student.id);
    const teacherLabel = assignedTeacher?.name || 'your Class Teacher';

    // 1. Notify the matched Student
    notificationsStore.createNotification({
      recipientUserId: student.id,
      recipientUid: student.firebaseUid,
      recipientRole: 'STUDENT',
      senderUid,
      senderName: parentName,
      senderRole: 'PARENT',
      type: 'SYSTEM_LINK',
      title: 'Parent Link Request',
      body: `${parentName}${parentEmail ? ` (${parentEmail})` : ''} requested to connect with your account. Waiting for ${teacherLabel} to approve.`,
      relatedLinkRequestId: linkReq.id,
      relatedStudentUid: student.firebaseUid || student.id,
      relatedStudentName: student.name,
      dedupeKey: `link-req:${linkReq.id}:student:${student.id}`,
    });

    // 2. Notify ONLY that student's particular assigned Class Teacher (fallback to active admin teacher(s) only if unassigned)
    if (assignedTeacher) {
      notificationsStore.createNotification({
        recipientUserId: assignedTeacher.id,
        recipientUid: assignedTeacher.firebaseUid,
        recipientRole: 'TEACHER',
        senderUid,
        senderName: parentName,
        senderRole: 'PARENT',
        type: 'SYSTEM_LINK',
        title: `Parent–Child Link Request for ${student.name}`,
        body: `${parentName}${parentEmail ? ` (${parentEmail})` : ''} requested to link with ${student.name}${student.grade ? ` (${student.grade}${student.section ? ` - ${student.section}` : ''})` : ''}. Review in Account Management.`,
        relatedLinkRequestId: linkReq.id,
        relatedStudentUid: student.firebaseUid || student.id,
        relatedStudentName: student.name,
        dedupeKey: `link-req:${linkReq.id}:teacher:${assignedTeacher.id}`,
      });
    } else {
      const adminTeachers = authStore
        .listTeachers()
        .filter((t) => t.status === 'ACTIVE' && isAdminUser(t));
      for (const adminTeacher of adminTeachers) {
        notificationsStore.createNotification({
          recipientUserId: adminTeacher.id,
          recipientUid: adminTeacher.firebaseUid,
          recipientRole: 'TEACHER',
          senderUid,
          senderName: parentName,
          senderRole: 'PARENT',
          type: 'SYSTEM_LINK',
          title: `Unassigned Parent–Child Link Request: ${student.name}`,
          body: `${parentName}${parentEmail ? ` (${parentEmail})` : ''} requested to link with ${student.name}. This student does not have an assigned Class Teacher yet — review in Account Management.`,
          relatedLinkRequestId: linkReq.id,
          relatedStudentUid: student.firebaseUid || student.id,
          relatedStudentName: student.name,
          dedupeKey: `link-req:${linkReq.id}:teacher:${adminTeacher.id}`,
        });
      }
    }
    return;
  }

  // Unmatched identifier: notify the specific requested teacher (if parent registered with their permanent class code)
  // and fall back to active admin teacher(s) if no teacher was attached.
  const requestedTeacher = linkReq.requestedTeacherId
    ? authStore.getUserById(linkReq.requestedTeacherId)
    : undefined;
  if (requestedTeacher && requestedTeacher.role === 'TEACHER' && requestedTeacher.status === 'ACTIVE') {
    notificationsStore.createNotification({
      recipientUserId: requestedTeacher.id,
      recipientUid: requestedTeacher.firebaseUid,
      recipientRole: 'TEACHER',
      senderUid,
      senderName: parentName,
      senderRole: 'PARENT',
      type: 'SYSTEM_LINK',
      title: 'Parent–Child Link Request (Awaiting Child)',
      body: `${parentName}${parentEmail ? ` (${parentEmail})` : ''} registered with your class code and requested to link with "${linkReq.requestedStudentIdentifier}". Once that student joins with your class code, verify and approve in Account Management.`,
      relatedLinkRequestId: linkReq.id,
      dedupeKey: `link-req:${linkReq.id}:teacher:${requestedTeacher.id}`,
    });
    return;
  }

  const adminTeachers = authStore
    .listTeachers()
    .filter((t) => t.status === 'ACTIVE' && isAdminUser(t));
  for (const adminTeacher of adminTeachers) {
    notificationsStore.createNotification({
      recipientUserId: adminTeacher.id,
      recipientUid: adminTeacher.firebaseUid,
      recipientRole: 'TEACHER',
      senderUid,
      senderName: parentName,
      senderRole: 'PARENT',
      type: 'SYSTEM_LINK',
      title: 'New Parent–Child Link Request',
      body: `${parentName}${parentEmail ? ` (${parentEmail})` : ''} requested to link with student identifier "${linkReq.requestedStudentIdentifier}". Review in Account Management.`,
      relatedLinkRequestId: linkReq.id,
      dedupeKey: `link-req:${linkReq.id}:teacher:${adminTeacher.id}`,
    });
  }
}

function notifyPartiesForLinkDecision(
  linkReq: ParentLinkRequest,
  decision: 'APPROVED' | 'DECLINED',
  teacher: SafeUser,
  student?: SafeUser | null
) {
  const parent = authStore.getUserById(linkReq.parentId);
  const teacherUid = teacher.firebaseUid || teacher.id;
  const studentName = student?.name || linkReq.matchedStudentName || 'your child';

  if (parent && parent.role === 'PARENT') {
    notificationsStore.createNotification({
      recipientUserId: parent.id,
      recipientUid: parent.firebaseUid,
      recipientRole: 'PARENT',
      senderUid: teacherUid,
      senderName: teacher.name,
      senderRole: 'TEACHER',
      type: 'SYSTEM_LINK',
      title: decision === 'APPROVED' ? 'Child Link Approved' : 'Child Link Request Declined',
      body:
        decision === 'APPROVED'
          ? `${teacher.name} approved your request to connect with ${studentName}. You can now view their learning updates on your dashboard.`
          : `${teacher.name} declined the link request for "${linkReq.requestedStudentIdentifier}". Please double-check the email/ID or contact the Class Teacher.`,
      relatedLinkRequestId: linkReq.id,
      relatedStudentUid: student?.firebaseUid || student?.id,
      relatedStudentName: student?.name || linkReq.matchedStudentName,
      dedupeKey: `link-decision:${linkReq.id}:${decision}:parent:${parent.id}`,
    });
  }

  if (decision === 'APPROVED' && student && student.role === 'STUDENT') {
    const parentName = parent?.name || linkReq.parentName || 'Your parent';
    notificationsStore.createNotification({
      recipientUserId: student.id,
      recipientUid: student.firebaseUid,
      recipientRole: 'STUDENT',
      senderUid: teacherUid,
      senderName: teacher.name,
      senderRole: 'TEACHER',
      type: 'SYSTEM_LINK',
      title: 'Parent Account Linked',
      body: `${teacher.name} approved ${parentName} to connect with your learning account.`,
      relatedLinkRequestId: linkReq.id,
      relatedStudentUid: student.firebaseUid || student.id,
      relatedStudentName: student.name,
      dedupeKey: `link-decision:${linkReq.id}:APPROVED:student:${student.id}`,
    });
  }
}

interface TelemetryEvent {
  id: string;
  clientEventId?: string;
  sessionId?: string;
  studentId: string;
  studentName?: string;
  grade?: string;
  eventType: string;
  activityName?: string;
  skillId?: string;
  result?: string;
  completionStatus?: 'STARTED' | 'COMPLETED' | 'ATTEMPTED' | 'IN_PROGRESS' | 'EARNED' | 'UPDATED';
  syncedFromOffline?: boolean;
  details?: Record<string, any>;
  occurredAt?: string;
  timestamp: string;
}

interface QuestionAttemptRecord {
  id: string;
  clientAttemptId?: string;
  sessionId?: string;
  studentId: string;
  studentName?: string;
  skillId: string;
  attemptType: 'PRACTICE' | 'DIAGNOSTIC' | 'REASSESSMENT' | 'REVISION' | 'SANDBOX';
  questionId?: string;
  questionPrompt?: string;
  selectedAnswer: any;
  correctAnswer: any;
  isCorrect: boolean;
  scoreChange: number;
  creditsAwarded: number;
  timeSpentMs?: number;
  syncedFromOffline?: boolean;
  occurredAt?: string;
  timestamp: string;
}

interface StudentStateRecord {
  id: string;
  name: string;
  grade: string;
  language: string;
  activeSkillId: string;
  creditPoints: number;
  completedActivitiesCount: number;
  skills: Record<string, any>;
  lastActive: string;
  updatedAt: string;
}

// Persistent Store for Collected Learning Data (Starts empty — no sample data)
const APP_DATA_DIR = resolveDataDir();
const APP_DATA_FILE = path.join(APP_DATA_DIR, 'app_data.json');

interface AppDataSchema {
  events: TelemetryEvent[];
  attempts: QuestionAttemptRecord[];
  students: Record<string, StudentStateRecord>;
}

function loadAppData(): AppDataSchema {
  try {
    if (!fs.existsSync(APP_DATA_DIR)) {
      fs.mkdirSync(APP_DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(APP_DATA_FILE)) {
      return { events: [], attempts: [], students: {} };
    }
    const parsed = JSON.parse(fs.readFileSync(APP_DATA_FILE, 'utf-8'));
    return {
      events: Array.isArray(parsed.events) ? parsed.events : [],
      attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
      students: parsed.students && typeof parsed.students === 'object' ? parsed.students : {},
    };
  } catch {
    return { events: [], attempts: [], students: {} };
  }
}

const initialAppData = loadAppData();
const collectedEvents: TelemetryEvent[] = initialAppData.events;
const collectedAttempts: QuestionAttemptRecord[] = initialAppData.attempts;
const studentRecords: Record<string, StudentStateRecord> = initialAppData.students;

function persistAppData() {
  try {
    if (!fs.existsSync(APP_DATA_DIR)) {
      fs.mkdirSync(APP_DATA_DIR, { recursive: true });
    }
    const tmp = `${APP_DATA_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(
      tmp,
      JSON.stringify(
        { events: collectedEvents, attempts: collectedAttempts, students: studentRecords },
        null,
        2
      ),
      { encoding: 'utf-8', mode: 0o600 }
    );
    fs.renameSync(tmp, APP_DATA_FILE);
  } catch {
    // Non-fatal persistence error
  }
}

const SESSION_COOKIE_NAME = 'gps_session';

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  });
  return out;
}

function getSessionTokensFromReq(req: Request): string[] {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return [];
  const tokens: string[] = [];
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    if (key !== SESSION_COOKIE_NAME) return;
    const rawVal = part.slice(idx + 1).trim();
    let decoded = rawVal;
    try {
      decoded = decodeURIComponent(rawVal);
    } catch {
      decoded = rawVal;
    }
    if (decoded && !tokens.includes(decoded)) {
      tokens.push(decoded);
    }
  });
  return tokens;
}

function verifySessionFromReq(req: Request) {
  const tokens = getSessionTokensFromReq(req);
  for (let i = tokens.length - 1; i >= 0; i--) {
    const verified = authStore.verifySessionToken(tokens[i]);
    if (verified) return verified;
  }
  return null;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  if (proto.includes('https')) return true;
  const ssl = String(req.headers['x-forwarded-ssl'] || '').toLowerCase();
  if (ssl === 'on') return true;
  if (isServerlessRuntime) return true;
  return false;
}

function setSessionCookie(req: Request, res: Response, token: string) {
  const maxAge = 24 * 60 * 60; // 24 hours
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Max-Age=${maxAge}; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Max-Age=${maxAge}; SameSite=Lax`
    );
  }
}

function clearSessionCookie(req: Request, res: Response) {
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax`
    );
  }
}

function verifyCsrf(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  if (req.headers['x-requested-with'] === 'LearningGPS') return true;
  const origin = req.headers.origin;
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      const rawExpectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '');
      const expectedHosts = rawExpectedHost
        .split(',')
        .map((h) => h.trim().toLowerCase())
        .filter(Boolean);
      if (expectedHosts.includes(originHost)) return true;
    } catch {
      return false;
    }
  }
  return false;
}

interface AuthedRequest extends Request {
  authUser?: SafeUser;
  authSessionId?: string;
}

function getFirebaseIdTokenFromReq(req: Request): string {
  const headerVal = req.headers['x-firebase-id-token'];
  if (typeof headerVal !== 'string') return '';
  return headerVal.trim();
}

/**
 * Authoritative lookup/recovery for a verified Firebase ID token.
 * Checks local authStore first, then Firestore /users/{uid}, configured owner allowlist,
 * and previously claimed teacher-issued invitations. Never trusts client-supplied roles
 * and never auto-creates unknown accounts.
 */
async function resolveVerifiedFirebaseUser(
  idToken: string,
  verifiedToken: Awaited<ReturnType<typeof verifyFirebaseIdToken>>
) {
  let userRecord =
    authStore.getUserByFirebaseUid(verifiedToken.uid) ||
    authStore.getUserByEmail(verifiedToken.email);

  // Recover permanent account record from Cloud Firestore /users/{uid} when local store lacks it
  if (!userRecord) {
    const firestoreProfile = await fetchFirestoreUserProfile(idToken, verifiedToken.uid);
    if (
      firestoreProfile &&
      normalizeEmail(firestoreProfile.email) === normalizeEmail(verifiedToken.email)
    ) {
      const restored = authStore.restoreFromFirestoreProfile(firestoreProfile);
      userRecord = restored.user;
    }
  }

  // Recover authorized teacher from Cloud Firestore /teachers/{uid} allowlist when /users/{uid} is absent
  if (!userRecord && verifiedToken.emailVerified) {
    const teacherDoc = await fetchFirestoreTeacherAllowlistDoc(idToken, verifiedToken.uid);
    if (teacherDoc) {
      const restored = authStore.restoreFromFirestoreProfile({
        uid: verifiedToken.uid,
        name: teacherDoc.displayName || verifiedToken.name || verifiedToken.email.split('@')[0] || 'Class Teacher',
        email: verifiedToken.email,
        role: 'TEACHER',
        accountStatus: 'ACTIVE',
        authProvider: 'password',
        emailVerified: true,
        registrationStatus: 'ACTIVE',
        isAdmin: teacherDoc.isAdmin,
        createdAt: teacherDoc.createdAt,
      });
      userRecord = restored.user;
    }
  }

  // Recover bootstrapped owner Teacher account (strictly verified email in configured admin allowlist)
  if (!userRecord && verifiedToken.emailVerified && isConfiguredAdminEmail(verifiedToken.email)) {
    const ownerRes = authStore.linkOrCreateFirebaseEmailUser({
      firebaseUid: verifiedToken.uid,
      name: verifiedToken.name || verifiedToken.email.split('@')[0] || 'Class Teacher',
      email: verifiedToken.email,
      emailVerified: true,
      role: 'TEACHER',
      status: 'ACTIVE',
      approvedBy: 'INITIAL_BOOTSTRAP',
    });
    if (ownerRes.user) {
      userRecord = authStore.getUserById(ownerRes.user.id);
    }
  }

  // Recover account if a teacher-issued invitation was already claimed by this exact Firebase UID
  if (!userRecord) {
    const claimed = invitationStore.findByClaimedFirebaseUid(verifiedToken.uid);
    if (claimed && claimed.status !== 'REVOKED' && claimed.status !== 'EXPIRED') {
      const invRes = authStore.linkOrCreateFirebaseEmailUser({
        firebaseUid: verifiedToken.uid,
        name: verifiedToken.name || claimed.intendedName || verifiedToken.email.split('@')[0] || 'Learner',
        email: verifiedToken.email,
        emailVerified: true,
        role: claimed.role,
        status: 'ACTIVE',
        grade: claimed.role === 'STUDENT' ? claimed.grade : undefined,
        section: claimed.section,
        assignedTeacherId: claimed.teacherId,
        inviteId: claimed.id,
        approvedBy: claimed.teacherName,
      });
      if (invRes.user) {
        userRecord = authStore.getUserById(invRes.user.id);
      }
    }
  }

  return userRecord;
}

async function restoreSessionFromHeaderToken(req: Request, res: Response) {
  const idToken = getFirebaseIdTokenFromReq(req);
  if (!idToken) return null;
  try {
    const verifiedToken = await verifyFirebaseIdToken(idToken);
    if (!verifiedToken.emailVerified) return null;
    const userRecord = await resolveVerifiedFirebaseUser(idToken, verifiedToken);
    if (!userRecord || userRecord.status !== 'ACTIVE') return null;

    // Ensure local authStore keeps the verified Firebase UID linked for future lookups
    const session = authStore.createSession(userRecord);
    setSessionCookie(req, res, session.token);
    return {
      user: toSafeUser(userRecord),
      session: { sessionId: session.sessionId },
    };
  } catch {
    return null;
  }
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!verifyCsrf(req)) {
    return res.status(403).json({ error: 'Invalid request origin or missing security header.' });
  }
  const verified = verifySessionFromReq(req);
  if (verified) {
    req.authUser = verified.user;
    req.authSessionId = verified.session.sessionId;
    next();
    return;
  }
  // Cold-start / cross-instance serverless fallback: verify caller's live Firebase ID token if provided
  void (async () => {
    try {
      const restored = await restoreSessionFromHeaderToken(req, res);
      if (!restored) {
        return res.status(401).json({ error: 'Authentication required. Please sign in.' });
      }
      req.authUser = restored.user;
      req.authSessionId = restored.session.sessionId;
      next();
    } catch {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }
  })();
}

function requireRole(...allowedRoles: AccountRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    requireAuth(req, res, () => {
      if (!req.authUser || !allowedRoles.includes(req.authUser.role)) {
        return res.status(403).json({
          error: `Access denied. This resource requires role: ${allowedRoles.join(' or ')}.`,
          assignedRole: req.authUser?.role,
        });
      }
      next();
    });
  };
}

function requireAdminTeacher(req: AuthedRequest, res: Response, next: NextFunction) {
  requireRole('TEACHER')(req, res, () => {
    if (!req.authUser || !isAdminUser(req.authUser)) {
      return res.status(403).json({
        error: 'Access denied. Only an authorized administrator can manage teacher assignments and transfers.',
      });
    }
    next();
  });
}

function canTeacherAccessStudent(teacher: SafeUser, studentId: string): boolean {
  if (teacher.role !== 'TEACHER' || teacher.status !== 'ACTIVE') return false;
  if (isAdminUser(teacher)) return true;
  const student = authStore.getUserById(studentId);
  if (!student || student.role !== 'STUDENT') return false;
  return student.assignedTeacherId === teacher.id;
}

function getScopedStudentIdsForTeacher(teacher: SafeUser, includeAllForAdmin = false): Set<string> {
  if (includeAllForAdmin && isAdminUser(teacher)) {
    return new Set(authStore.listStudents().map((s) => s.id));
  }
  return new Set(authStore.getAssignedStudentIdsForTeacher(teacher.id));
}

function getDashboardRouteForRole(role: AccountRole): string {
  if (role === 'TEACHER') return '/teacher';
  if (role === 'PARENT') return '/parent';
  return '/student';
}

export interface CreateAppOptions {
  mountFrontend?: boolean;
}

export async function createApp(options: CreateAppOptions = {}) {
  const mountFrontend = options.mountFrontend ?? !isServerlessRuntime;
  const app = express();
  app.set('trust proxy', 1);

  // Middlewares
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Never emit wildcard CORS on any authenticated API endpoint and prevent caching auth responses
  app.use((req, res, next) => {
    if (req.path === '/api/health') {
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Methods', 'GET, OPTIONS');
    }
    if (req.path.startsWith('/api/auth/')) {
      res.setHeader('Cache-Control', 'no-store, private');
      res.setHeader('Pragma', 'no-cache');
    }
    next();
  });

  // ==========================================
  // ROLE-BASED AUTHENTICATION & RBAC APIs
  // ==========================================

  // Setup status: lets Login screen show one-time first-run Teacher claim ONLY when no Teacher exists yet
  app.get('/api/auth/setup-status', (_req: Request, res: Response) => {
    return res.json({
      needsTeacherBootstrap: !authStore.hasActiveTeacher(),
      inviteCodesConfigured: {
        teacher: Boolean(process.env.TEACHER_INVITE_CODE),
        parent: Boolean(process.env.PARENT_INVITE_CODE),
      },
      requiresSetupCode: Boolean(process.env.ADMIN_SETUP_CODE),
    });
  });

  // One-time atomic first-run Teacher setup (permanently locks once an active Teacher exists)
  app.post('/api/auth/bootstrap-teacher', (req: Request, res: Response) => {
    if (!verifyCsrf(req)) {
      return res.status(403).json({ error: 'Invalid request origin or missing security header.' });
    }
    if (authStore.hasActiveTeacher()) {
      return res.status(403).json({
        error: 'An authorized Class Teacher account already exists. Ask a Class Teacher to approve your account or provide a teacher invite code.',
      });
    }

    const envSetupCode = process.env.ADMIN_SETUP_CODE;
    if (envSetupCode) {
      const provided = String(req.body?.setupCode || '');
      if (!safeEqualString(provided, envSetupCode)) {
        return res.status(403).json({ error: 'Invalid setup code.' });
      }
    }

    const result = authStore.createUser({
      name: req.body?.name,
      email: req.body?.email,
      password: req.body?.password,
      role: 'TEACHER', // Server-assigned role
      status: 'ACTIVE',
      language: req.body?.language === 'Hindi' ? 'Hindi' : 'English',
      approvedBy: 'INITIAL_BOOTSTRAP',
    });

    if (result.error || !result.user) {
      return res.status(result.statusCode || 400).json({ error: result.error || 'Could not create teacher account.' });
    }

    const stored = authStore.getUserById(result.user.id)!;
    const session = authStore.createSession(stored);
    setSessionCookie(req, res, session.token);

    return res.status(201).json({
      success: true,
      user: result.user,
      redirectTo: getDashboardRouteForRole(result.user.role),
    });
  });

  // Registration endpoint: Students active immediately; Parents & Teachers require invite code or Teacher approval
  app.post('/api/auth/register', (req: Request, res: Response) => {
    if (!verifyCsrf(req)) {
      return res.status(403).json({ error: 'Invalid request origin or missing security header.' });
    }

    const requestedRole = String(req.body?.role || 'STUDENT').toUpperCase();
    if (requestedRole !== 'STUDENT' && requestedRole !== 'PARENT' && requestedRole !== 'TEACHER') {
      return res.status(400).json({ error: 'Invalid role selected.' });
    }

    const role = requestedRole as AccountRole;
    const gradeRaw = req.body?.grade;
    let grade: 'Class 3' | 'Class 4' | 'Class 5' =
      gradeRaw === 'Class 3' || gradeRaw === 'Class 4' || gradeRaw === 'Class 5'
        ? gradeRaw
        : 'Class 5';
    let section: string | undefined;
    let assignedTeacherId: string | undefined;
    let matchedClassCode: ReturnType<typeof invitationStore.getClassCodeForTeacher> = null;
    const language = req.body?.language === 'Hindi' ? 'Hindi' : 'English';
    const providedCode = String(req.body?.inviteCode || '').trim();
    const childIdentifier = String(req.body?.childIdentifier || req.body?.studentEmail || '').trim();

    // Determine account status strictly on the server (never trust client status flags!)
    let status: 'ACTIVE' | 'PENDING' = 'ACTIVE';
    let approvedBy: string | undefined;

    if (role === 'TEACHER') {
      // Teachers register normally without needing any invitation code
      status = 'ACTIVE';
      approvedBy = 'SELF_REGISTERED';
    } else if (providedCode) {
      const envCode = process.env.PARENT_INVITE_CODE;
      if (role === 'PARENT' && envCode && safeEqualString(providedCode, envCode)) {
        status = 'ACTIVE';
        approvedBy = 'PARENT_INVITE_CODE';
      } else {
        const check = invitationStore.validateCommonClassCode(providedCode, role);
        if (!check.valid || !check.classCode) {
          return res.status(check.statusCode || 400).json({ error: check.error || 'Invalid class registration code.' });
        }
        matchedClassCode = check.classCode;
        assignedTeacherId = matchedClassCode.teacherId;
        grade = matchedClassCode.grade;
        section = matchedClassCode.section;
        status = 'ACTIVE';
        approvedBy = matchedClassCode.teacherName;
      }
    } else if (role === 'STUDENT' || role === 'PARENT') {
      return res.status(400).json({
        error: 'Please enter the class registration code provided by your Class Teacher.',
      });
    }

    // Reject cross-teacher child linking BEFORE creating the parent account
    if (role === 'PARENT' && matchedClassCode && childIdentifier) {
      const existingChild = authStore.getUserByIdentifier(childIdentifier);
      if (
        existingChild &&
        existingChild.role === 'STUDENT' &&
        existingChild.assignedTeacherId &&
        existingChild.assignedTeacherId !== matchedClassCode.teacherId
      ) {
        return res.status(403).json({
          error: 'This child account belongs to a different teacher. Please check your child’s email or username.',
        });
      }
    }

    const result = authStore.createUser({
      name: req.body?.name,
      email: req.body?.email,
      username: req.body?.username,
      password: req.body?.password,
      role,
      status,
      grade: role === 'STUDENT' ? grade : undefined,
      section,
      language,
      assignedTeacherId,
      linkedStudentIds: [],
      approvedBy,
    });

    if (result.error || !result.user) {
      return res.status(result.statusCode || 400).json({ error: result.error || 'Registration failed.' });
    }

    // Ensure every new Class Teacher immediately gets ONE permanent, locked class code
    if (role === 'TEACHER') {
      invitationStore.getOrCreatePermanentClassCode({
        teacherId: result.user.id,
        teacherUid: result.user.firebaseUid,
        teacherName: result.user.name,
        grade: result.user.grade || 'Class 5',
        section: result.user.section || 'A',
      });
    }

    // Record common class code usage & queue teacher-approved parent–child requests (NO auto-linking)
    if (matchedClassCode) {
      invitationStore.incrementClassCodeUsage(matchedClassCode.id);
      if (role === 'STUDENT') {
        const matchedReqs = authStore.matchPendingParentRequestsForStudent(
          result.user.id,
          matchedClassCode.teacherId,
          matchedClassCode.teacherName
        );
        for (const reqItem of matchedReqs) {
          notifyPartiesForPendingLinkRequest(reqItem);
        }
      } else if (role === 'PARENT' && childIdentifier) {
        const tryRes = authStore.tryLinkParentWithChildByIdentifier({
          parentId: result.user.id,
          childIdentifier,
          expectedTeacherId: matchedClassCode.teacherId,
          teacherName: matchedClassCode.teacherName,
        });
        if (tryRes.pending && tryRes.linkRequest) {
          notifyPartiesForPendingLinkRequest(tryRes.linkRequest);
        }
      }
    } else if (role === 'PARENT' && childIdentifier) {
      const queued = authStore.createParentLinkRequest(result.user.id, childIdentifier);
      if (queued.request) {
        notifyPartiesForPendingLinkRequest(queued.request);
      }
    }

    // Create initial StudentStateRecord for new students so backend tracks them cleanly
    if (result.user.role === 'STUDENT') {
      studentRecords[result.user.id] = {
        id: result.user.id,
        name: result.user.name,
        grade: result.user.grade || 'Class 5',
        language: result.user.language || 'English',
        activeSkillId: 'num-rec',
        creditPoints: 0,
        completedActivitiesCount: 0,
        skills: {},
        lastActive: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      persistAppData();
    }

    const stored = authStore.getUserById(result.user.id)!;
    const session = authStore.createSession(stored);
    setSessionCookie(req, res, session.token);

    const safeUser = toSafeUser(stored);

    return res.status(201).json({
      success: true,
      pendingApproval: false,
      user: safeUser,
      redirectTo: getDashboardRouteForRole(safeUser.role),
    });
  });

  // Strict role-verified Login endpoint supporting BOTH Email Address and Username
  app.post('/api/auth/login', async (req: Request, res: Response) => {
    if (!verifyCsrf(req)) {
      return res.status(403).json({ error: 'Invalid request origin or missing security header.' });
    }

    const identifier = String(req.body?.identifier || req.body?.email || req.body?.username || '').trim();
    const password = String(req.body?.password || '');
    const expectedRoleRaw = req.body?.expectedRole
      ? String(req.body.expectedRole).toUpperCase()
      : null;

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email or username and password are required.' });
    }

    let user = authStore.getUserByIdentifier(identifier);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email, username, or password.' });
    }

    let usedFirebaseAuth = false;
    if (user.passwordHash && user.salt) {
      if (!verifyPassword(password, user.salt, user.passwordHash)) {
        return res.status(401).json({ error: 'Invalid email, username, or password.' });
      }
    } else if (user.firebaseUid) {
      // Verify password securely against Firebase Auth Identity Toolkit (never stores passwords/hashes)
      try {
        let apiKey = String(process.env.FIREBASE_API_KEY || '').trim();
        if (!apiKey) {
          const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
          if (fs.existsSync(cfgPath)) {
            apiKey = String(JSON.parse(fs.readFileSync(cfgPath, 'utf-8'))?.apiKey || '').trim();
          }
        }
        if (!apiKey) {
          return res.status(401).json({ error: 'Invalid email, username, or password.' });
        }
        const fbRes = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: user.email, password, returnSecureToken: true }),
          }
        );
        const fbData: any = await fbRes.json().catch(() => ({}));
        if (!fbRes.ok || !fbData?.idToken) {
          return res.status(401).json({ error: 'Invalid email, username, or password.' });
        }
        const verified = await verifyFirebaseIdToken(fbData.idToken, { allowUnverified: true });
        if (!verified.emailVerified) {
          return res.status(403).json({
            emailVerificationRequired: true,
            error: 'Please check your email to verify your account',
          });
        }
        usedFirebaseAuth = true;
        authStore.linkOrCreateFirebaseEmailUser({
          firebaseUid: verified.uid,
          name: user.name,
          email: verified.email,
          emailVerified: true,
          role: user.role,
          status: user.status,
        });
        const claimed = invitationStore.findByClaimedFirebaseUid(verified.uid);
        if (claimed && claimed.status !== 'ACTIVE') {
          invitationStore.activateInvite({
            inviteId: claimed.id,
            userId: user.id,
            firebaseUid: verified.uid,
            email: verified.email,
          });
        }
        user = authStore.getUserById(user.id) || user;
      } catch {
        return res.status(401).json({ error: 'Invalid email, username, or password.' });
      }
    } else {
      return res.status(401).json({ error: 'Please sign in with Google for this account.' });
    }
    void usedFirebaseAuth;

    // Strict role check BEFORE issuing a session
    if (
      expectedRoleRaw &&
      (expectedRoleRaw === 'STUDENT' || expectedRoleRaw === 'PARENT' || expectedRoleRaw === 'TEACHER') &&
      user.role !== expectedRoleRaw
    ) {
      const friendlyRole = (r: AccountRole) =>
        r === 'TEACHER' ? 'Class Teacher' : r === 'PARENT' ? 'Parent' : 'Student';
      return res.status(403).json({
        error: `This account is registered as a ${friendlyRole(user.role)}. Please log in through the ${friendlyRole(user.role)} portal.`,
        actualRole: user.role,
      });
    }

    if (user.status === 'PENDING') {
      return res.status(403).json({
        error: 'Your account is pending approval by an authorized Class Teacher.',
      });
    }
    if (user.status === 'REJECTED') {
      return res.status(403).json({
        error: 'Your account request was declined. Please contact your Class Teacher.',
      });
    }

    // Clear any old session cookies on this browser before creating a fresh one
    for (const oldToken of getSessionTokensFromReq(req)) {
      authStore.revokeSessionToken(oldToken);
    }

    const deviceTypeRaw = String(req.body?.deviceType || '').toLowerCase();
    const deviceType: LoginDeviceType =
      deviceTypeRaw === 'mobile' || deviceTypeRaw === 'tablet' ? deviceTypeRaw : 'desktop';
    const browser = String(req.body?.browser || 'Browser').replace(/[\r\n]+/g, ' ').trim().slice(0, 80) || 'Browser';

    authStore.touchLastLogin(user.id);
    const session = authStore.createSession(user);
    setSessionCookie(req, res, session.token);

    // Record login & device activity (Student logins also push automatically to Google Sheets)
    try {
      const { record, isDuplicate } = loginActivityStore.recordSuccessfulStudentLogin({
        sessionId: session.sessionId,
        studentId: user.id,
        firebaseUid: user.firebaseUid,
        teacherUid: user.assignedTeacherUid,
        role: user.role,
        studentName: user.name,
        grade: user.grade || 'Class 5',
        email: user.email,
        deviceType,
        browser,
        authProvider: 'password',
      });
      if (user.role === 'STUDENT' && !isDuplicate) {
        void pushLoginRecordToWebhook(record);
      }
    } catch (err) {
      console.error('Login activity tracking error:', err);
    }

    const freshUser = authStore.getUserById(user.id) || user;
    const { passwordHash: _ph, salt: _s, ...safeUser } = freshUser;
    return res.json({
      success: true,
      user: safeUser,
      sessionId: session.sessionId,
      redirectTo: getDashboardRouteForRole(user.role),
    });
  });

  // Google Sign-In / Sign-Up via verified Firebase Authentication ID token
  app.post('/api/auth/google', async (req: Request, res: Response) => {
    if (!verifyCsrf(req)) {
      return res.status(403).json({ error: 'Invalid request origin or missing security header.' });
    }

    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken) {
      return res.status(400).json({ error: 'Missing Google sign-in token.' });
    }

    let verifiedToken;
    try {
      verifiedToken = await verifyFirebaseIdToken(idToken);
    } catch (err: any) {
      return res.status(401).json({
        error: err?.message || 'Could not verify your Google account. Please try again.',
      });
    }

    const authMode: 'LOGIN' | 'REGISTER' =
      String(req.body?.mode || '').toUpperCase() === 'LOGIN' ? 'LOGIN' : 'REGISTER';

    const requestedRoleRaw = String(req.body?.expectedRole || 'STUDENT').toUpperCase();
    const requestedRole: AccountRole =
      requestedRoleRaw === 'PARENT' || requestedRoleRaw === 'TEACHER'
        ? (requestedRoleRaw as AccountRole)
        : 'STUDENT';

    const grade: 'Class 3' | 'Class 4' | 'Class 5' =
      req.body?.grade === 'Class 3' || req.body?.grade === 'Class 4' || req.body?.grade === 'Class 5'
        ? req.body.grade
        : 'Class 5';
    const language: 'English' | 'Hindi' = req.body?.language === 'Hindi' ? 'Hindi' : 'English';
    const deviceTypeRaw = String(req.body?.deviceType || '').toLowerCase();
    const deviceType: LoginDeviceType =
      deviceTypeRaw === 'mobile' || deviceTypeRaw === 'tablet' ? deviceTypeRaw : 'desktop';
    const browser = String(req.body?.browser || 'Browser').replace(/[\r\n]+/g, ' ').trim().slice(0, 80) || 'Browser';

    const googleInviteCode = String(req.body?.inviteCode || '').trim();
    const googleChildIdentifier = String(req.body?.childIdentifier || req.body?.studentEmail || '').trim();
    let matchedGoogleClassCode: ReturnType<typeof invitationStore.getClassCodeForTeacher> = null;

    // Determine server-controlled status ONLY for brand-new accounts (never trust client status)
    let newAccountStatus: 'ACTIVE' | 'PENDING' = 'ACTIVE';
    let approvedBy: string | undefined;
    if (requestedRole === 'TEACHER') {
      // Teachers register normally via Google without requiring an invitation code
      newAccountStatus = 'ACTIVE';
      approvedBy = 'SELF_REGISTERED';
    } else if (requestedRole === 'PARENT') {
      const envCode = process.env.PARENT_INVITE_CODE;
      if (envCode && googleInviteCode && safeEqualString(googleInviteCode, envCode)) {
        newAccountStatus = 'ACTIVE';
        approvedBy = 'PARENT_INVITE_CODE';
      } else if (googleInviteCode) {
        const check = invitationStore.validateCommonClassCode(googleInviteCode, 'PARENT');
        if (check.valid && check.classCode) {
          matchedGoogleClassCode = check.classCode;
          newAccountStatus = 'ACTIVE';
          approvedBy = check.classCode.teacherName;
        } else {
          newAccountStatus = 'PENDING';
        }
      } else {
        newAccountStatus = 'PENDING';
      }
    }

    // Look up existing account strictly: Firebase UID first, then normalized email,
    // then permanent Firestore /users/{uid}, configured owner allowlist, and claimed invites.
    const existingAccount = await resolveVerifiedFirebaseUser(idToken, verifiedToken);

    if (authMode === 'LOGIN' && !existingAccount) {
      const friendlyRole =
        requestedRole === 'TEACHER'
          ? 'Class Teacher'
          : requestedRole === 'PARENT'
          ? 'Parent'
          : 'Student';
      return res.status(404).json({
        needsProfileSetup: true,
        error:
          requestedRole === 'TEACHER'
            ? 'No Foundation Gap Class Teacher account was found for this Google account. Please select the Register Teacher tab to create your account.'
            : `No Foundation Gap ${friendlyRole} account was found for this Google account. Please select the Register ${friendlyRole} tab to create your account.`,
      });
    }

    // If an existing account is found, enforce matching role before modifying or issuing a session
    if (existingAccount && authMode === 'LOGIN' && existingAccount.role !== requestedRole) {
      const friendlyActual =
        existingAccount.role === 'TEACHER'
          ? 'Class Teacher'
          : existingAccount.role === 'PARENT'
          ? 'Parent'
          : 'Student';
      return res.status(403).json({
        error: `This Google account is registered as a ${friendlyActual}. Please switch to the ${friendlyActual} tab to sign in.`,
        actualRole: existingAccount.role,
      });
    }

    // Reuse existing account by Firebase UID or verified email to prevent duplicates
    const result = authStore.linkOrCreateGoogleUser({
      firebaseUid: verifiedToken.uid,
      name: existingAccount?.name || verifiedToken.name,
      email: verifiedToken.email,
      photoURL: verifiedToken.photoURL,
      role: existingAccount ? existingAccount.role : requestedRole,
      status: existingAccount ? existingAccount.status : newAccountStatus,
      grade: (existingAccount ? existingAccount.role : requestedRole) === 'STUDENT' ? grade : undefined,
      language,
      approvedBy,
    });

    if (result.error || !result.user) {
      return res.status(result.statusCode || 400).json({ error: result.error || 'Google sign-in failed.' });
    }

    const confirmedGoogleUser =
      authStore.getUserByFirebaseUid(verifiedToken.uid) ||
      authStore.getUserByEmail(verifiedToken.email);
    if (!confirmedGoogleUser) {
      return res.status(500).json({ error: 'Account could not be saved right now. Please try again.' });
    }

    // If a new Student/Parent supplied a teacher's common class registration code during Google Sign-In, validate & link strictly BEFORE persisting to Firestore
    const googleCodeToUse =
      matchedGoogleClassCode ||
      (result.isNew && googleInviteCode && (confirmedGoogleUser.role === 'STUDENT' || confirmedGoogleUser.role === 'PARENT')
        ? (() => {
            const check = invitationStore.validateCommonClassCode(googleInviteCode, confirmedGoogleUser.role as InviteRole);
            return check.valid && check.classCode ? check.classCode : null;
          })()
        : null);

    // Ensure every Teacher has ONE permanent, locked class code (never regenerated on login/refresh)
    if (confirmedGoogleUser.role === 'TEACHER') {
      invitationStore.getOrCreatePermanentClassCode({
        teacherId: confirmedGoogleUser.id,
        teacherUid: verifiedToken.uid,
        teacherName: confirmedGoogleUser.name,
        grade: confirmedGoogleUser.grade || 'Class 5',
        section: confirmedGoogleUser.section || 'A',
      });
    }

    if (result.isNew && googleCodeToUse && (confirmedGoogleUser.role === 'STUDENT' || confirmedGoogleUser.role === 'PARENT')) {
      const cc = googleCodeToUse;
      invitationStore.incrementClassCodeUsage(cc.id);
      if (confirmedGoogleUser.role === 'STUDENT') {
        authStore.updateStudentPreferences(confirmedGoogleUser.id, { grade: cc.grade });
        authStore.assignOrTransferStudent({
          studentId: confirmedGoogleUser.id,
          teacherId: cc.teacherId,
          actorId: cc.teacherId,
          actorEmail: cc.teacherName,
          section: cc.section,
        });
        const matchedReqs = authStore.matchPendingParentRequestsForStudent(
          confirmedGoogleUser.id,
          cc.teacherId,
          cc.teacherName
        );
        for (const reqItem of matchedReqs) {
          notifyPartiesForPendingLinkRequest(reqItem);
        }
      } else if (confirmedGoogleUser.role === 'PARENT') {
        authStore.assignTeacherToParent(confirmedGoogleUser.id, cc.teacherId, cc.section, cc.teacherName);
        authStore.updateUserStatus(confirmedGoogleUser.id, 'ACTIVE', cc.teacherName);
        if (googleChildIdentifier) {
          const tryRes = authStore.tryLinkParentWithChildByIdentifier({
            parentId: confirmedGoogleUser.id,
            childIdentifier: googleChildIdentifier,
            expectedTeacherId: cc.teacherId,
            teacherName: cc.teacherName,
          });
          if (tryRes.pending && tryRes.linkRequest) {
            notifyPartiesForPendingLinkRequest(tryRes.linkRequest);
          }
        }
      }
    }

    const userRecord = authStore.getUserById(result.user.id)!;

    // Sync permanent profile in Cloud Firestore using caller's verified ID token (strictly under firestore.rules)
    const fsGoogleSync = await upsertFirestoreUserProfile(idToken, {
      uid: verifiedToken.uid,
      username: userRecord.username,
      name: userRecord.name,
      email: verifiedToken.email,
      photoURL: userRecord.photoURL || verifiedToken.photoURL,
      role: userRecord.role,
      accountStatus: userRecord.status,
      authProvider: 'google.com',
      emailVerified: true,
    });
    if (!fsGoogleSync.saved) {
      console.error(
        `[Auth] Could not sync Google /users/${verifiedToken.uid} to Firestore (${fsGoogleSync.status || 'network'}): ${fsGoogleSync.reason || 'unknown'}`
      );
    }

    const refreshedGoogleUser = authStore.getUserById(userRecord.id) || userRecord;

    // Queue pending teacher-approved link request if new Parent supplied a child email without a common code link
    const requestedStudentEmail =
      result.isNew &&
      refreshedGoogleUser.role === 'PARENT' &&
      !refreshedGoogleUser.assignedTeacherId &&
      refreshedGoogleUser.linkedStudentIds.length === 0 &&
      googleChildIdentifier
        ? googleChildIdentifier
        : '';
    if (requestedStudentEmail) {
      const queued = authStore.createParentLinkRequest(refreshedGoogleUser.id, requestedStudentEmail);
      if (queued.request) {
        notifyPartiesForPendingLinkRequest(queued.request);
      }
    }

    // Create initial StudentStateRecord for brand-new Student accounts
    if (result.isNew && refreshedGoogleUser.role === 'STUDENT' && !studentRecords[refreshedGoogleUser.id]) {
      studentRecords[refreshedGoogleUser.id] = {
        id: refreshedGoogleUser.id,
        name: refreshedGoogleUser.name,
        grade: refreshedGoogleUser.grade || 'Class 5',
        language: refreshedGoogleUser.language || 'English',
        activeSkillId: 'num-rec',
        creditPoints: 0,
        completedActivitiesCount: 0,
        skills: {},
        lastActive: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      persistAppData();
    }

    // Enforce account approval status strictly before issuing a session
    if (refreshedGoogleUser.status === 'PENDING') {
      return res.status(202).json({
        success: true,
        pendingApproval: true,
        user: result.user,
        message:
          refreshedGoogleUser.role === 'TEACHER'
            ? 'Your Class Teacher account request has been submitted via Google. An authorized Class Teacher must approve it before you can access the dashboard.'
            : 'Your Parent account request has been submitted via Google. An authorized Class Teacher must approve it before you can access the dashboard.',
      });
    }
    if (refreshedGoogleUser.status === 'REJECTED') {
      return res.status(403).json({
        error: 'Your account request was declined. Please contact your Class Teacher.',
      });
    }

    // Clear any old session cookies on this browser before creating a fresh one
    for (const oldToken of getSessionTokensFromReq(req)) {
      authStore.revokeSessionToken(oldToken);
    }

    const session = authStore.createSession(refreshedGoogleUser);
    setSessionCookie(req, res, session.token);

    // Record login & device activity (Student logins also push automatically to Google Sheets)
    try {
      const { record, isDuplicate } = loginActivityStore.recordSuccessfulStudentLogin({
        sessionId: session.sessionId,
        studentId: refreshedGoogleUser.id,
        firebaseUid: verifiedToken.uid,
        teacherUid: refreshedGoogleUser.assignedTeacherUid,
        role: refreshedGoogleUser.role,
        studentName: refreshedGoogleUser.name,
        grade: refreshedGoogleUser.grade || 'Class 5',
        email: refreshedGoogleUser.email,
        deviceType,
        browser,
        authProvider: 'google.com',
      });
      if (refreshedGoogleUser.role === 'STUDENT' && !isDuplicate) {
        void pushLoginRecordToWebhook(record);
      }
    } catch (err) {
      console.error('Google login activity tracking error:', err);
    }

    const { passwordHash: _ph, salt: _s, ...safeUser } = refreshedGoogleUser;
    return res.json({
      success: true,
      pendingApproval: false,
      isNewAccount: result.isNew,
      user: safeUser,
      sessionId: session.sessionId,
      redirectTo: getDashboardRouteForRole(refreshedGoogleUser.role),
    });
  });

  // Simple in-memory sliding-window limiter for public invitation code checks
  const inviteCheckBuckets = new Map<string, number[]>();
  const allowInviteCheck = (ip: string): boolean => {
    const now = Date.now();
    const windowMs = 5 * 60 * 1000;
    const recent = (inviteCheckBuckets.get(ip) || []).filter((t) => now - t < windowMs);
    if (recent.length >= 30) {
      inviteCheckBuckets.set(ip, recent);
      return false;
    }
    recent.push(now);
    inviteCheckBuckets.set(ip, recent);
    return true;
  };

  // Public registration invitation code validator (returns non-PII prefill metadata only)
  app.post('/api/auth/invitations/validate', (req: Request, res: Response) => {
    if (!verifyCsrf(req)) {
      return res.status(403).json({ error: 'Invalid request origin or missing security header.' });
    }
    const clientIp = String(req.ip || req.socket.remoteAddress || 'unknown');
    if (!allowInviteCheck(clientIp)) {
      return res.status(429).json({
        error: 'Too many code verification attempts. Please wait a few minutes and try again.',
      });
    }
    const code = String(req.body?.code || '').trim();
    const expectedRoleRaw = String(req.body?.expectedRole || '').toUpperCase();
    const expectedRole: InviteRole | undefined =
      expectedRoleRaw === 'STUDENT' || expectedRoleRaw === 'PARENT'
        ? (expectedRoleRaw as InviteRole)
        : undefined;

    const result = invitationStore.validateCommonClassCode(code, expectedRole || 'STUDENT');
    if (!result.valid) {
      return res.status(result.statusCode || 400).json({ valid: false, error: result.error });
    }
    return res.json({ valid: true, invite: result.invite });
  });

  // Firebase Email/Password registration (enforces teacher-issued invitation code for Student & Parent)
  app.post('/api/auth/firebase-register', async (req: Request, res: Response) => {
    if (!verifyCsrf(req)) {
      return res.status(403).json({ error: 'Invalid request origin or missing security header.' });
    }
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken) {
      return res.status(400).json({ error: 'Missing Firebase authentication token.' });
    }

    let verifiedToken;
    try {
      verifiedToken = await verifyFirebaseIdToken(idToken, { allowUnverified: true });
    } catch (err: any) {
      return res.status(401).json({
        error: err?.message || 'Could not verify your account token. Please try again.',
      });
    }

    const requestedRoleRaw = String(req.body?.role || 'STUDENT').toUpperCase();
    const requestedRole: AccountRole =
      requestedRoleRaw === 'PARENT' || requestedRoleRaw === 'TEACHER'
        ? (requestedRoleRaw as AccountRole)
        : 'STUDENT';
    const fullName = String(req.body?.name || verifiedToken.name || '').trim().slice(0, 80);
    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    }
    const language: 'English' | 'Hindi' = req.body?.language === 'Hindi' ? 'Hindi' : 'English';
    const inviteCode = String(req.body?.inviteCode || '').trim();
    const childIdentifier = String(req.body?.childIdentifier || req.body?.studentEmail || '').trim();

    let matchedClassCode: ReturnType<typeof invitationStore.getClassCodeForTeacher> = null;
    let newAccountStatus: 'ACTIVE' | 'PENDING' = 'ACTIVE';
    let assignedTeacherId: string | undefined;
    let grade: 'Class 3' | 'Class 4' | 'Class 5' = 'Class 5';
    let section: string | undefined;
    let approvedBy: string | undefined;

    if (requestedRole === 'STUDENT' || requestedRole === 'PARENT') {
      if (!inviteCode) {
        return res.status(400).json({
          error: 'Please enter the class registration code provided by your Class Teacher.',
        });
      }
      const check = invitationStore.validateCommonClassCode(inviteCode, requestedRole);
      if (!check.valid || !check.classCode) {
        return res.status(check.statusCode || 400).json({ error: check.error || 'Invalid class registration code.' });
      }
      matchedClassCode = check.classCode;
      assignedTeacherId = matchedClassCode.teacherId;
      grade = matchedClassCode.grade;
      section = matchedClassCode.section;
      newAccountStatus = 'ACTIVE';
      approvedBy = matchedClassCode.teacherName;

      // Reject cross-teacher child linking BEFORE creating the parent account
      if (requestedRole === 'PARENT' && childIdentifier) {
        const existingChild = authStore.getUserByIdentifier(childIdentifier);
        if (
          existingChild &&
          existingChild.role === 'STUDENT' &&
          existingChild.assignedTeacherId &&
          existingChild.assignedTeacherId !== matchedClassCode.teacherId
        ) {
          return res.status(403).json({
            error: 'This child account belongs to a different teacher. Please check your child’s email or username.',
          });
        }
      }
    } else {
      // Teachers register normally without any invitation code
      newAccountStatus = 'ACTIVE';
      approvedBy = 'SELF_REGISTERED';
    }

    // Search ALL existing profiles first (authStore UID -> normalized email -> Firestore /users/{uid}
    // -> Firestore /teachers/{uid} -> configured owner allowlist -> claimed invitations).
    const existingAccount = await resolveVerifiedFirebaseUser(idToken, verifiedToken);

    if (existingAccount && existingAccount.role !== requestedRole) {
      const friendlyExisting =
        existingAccount.role === 'TEACHER'
          ? 'Class Teacher'
          : existingAccount.role === 'PARENT'
          ? 'Parent'
          : 'Student';
      return res.status(409).json({
        error: `An existing Foundation Gap ${friendlyExisting} account already exists for this email. Your existing profile was preserved and no duplicate account was created. Please sign in through the ${friendlyExisting} tab.`,
        actualRole: existingAccount.role,
      });
    }

    const result = authStore.linkOrCreateFirebaseEmailUser({
      firebaseUid: verifiedToken.uid,
      username: existingAccount ? undefined : typeof req.body?.username === 'string' ? req.body.username : undefined,
      name: existingAccount ? existingAccount.name : fullName,
      email: verifiedToken.email,
      emailVerified: verifiedToken.emailVerified,
      role: existingAccount ? existingAccount.role : requestedRole,
      status: existingAccount ? existingAccount.status : newAccountStatus,
      grade: (existingAccount ? existingAccount.role : requestedRole) === 'STUDENT' ? grade : undefined,
      section: existingAccount ? existingAccount.section : section,
      language: existingAccount ? existingAccount.language : language,
      assignedTeacherId: existingAccount ? existingAccount.assignedTeacherId : assignedTeacherId,
      inviteId: existingAccount ? existingAccount.inviteId : matchedClassCode?.id,
      approvedBy: existingAccount ? existingAccount.approvedBy : approvedBy,
    });

    if (result.error || !result.user) {
      return res.status(result.statusCode || 400).json({ error: result.error || 'Registration failed.' });
    }

    const userRecord =
      authStore.getUserById(result.user.id) ||
      authStore.getUserByEmail(verifiedToken.email);
    if (!userRecord) {
      return res.status(500).json({
        error: 'Could not confirm that your account was saved. Please try again.',
      });
    }

    // Permanent Firestore write using the caller's own verified ID token (enforced by firestore.rules)
    let firestoreSynced = false;
    if (verifiedToken.emailVerified) {
      const fsSync = await upsertFirestoreUserProfile(idToken, {
        uid: verifiedToken.uid,
        username: userRecord.username,
        name: userRecord.name,
        email: verifiedToken.email,
        photoURL: userRecord.photoURL,
        role: userRecord.role,
        accountStatus: userRecord.status,
        authProvider: userRecord.authProvider || 'password',
        emailVerified: true,
      });
      firestoreSynced = fsSync.saved;
      if (!fsSync.saved) {
        console.error(
          `[Auth] Could not sync /users/${verifiedToken.uid} to Firestore (${fsSync.status || 'network'}): ${fsSync.reason || 'unknown'}`
        );
      }
    }

    // Ensure every Teacher has ONE permanent, locked class code (never regenerated)
    if (userRecord.role === 'TEACHER') {
      invitationStore.getOrCreatePermanentClassCode({
        teacherId: userRecord.id,
        teacherUid: verifiedToken.uid,
        teacherName: userRecord.name,
        grade: userRecord.grade || 'Class 5',
        section: userRecord.section || 'A',
      });
    }

    // Create initial StudentStateRecord for new students
    if (result.isNew && userRecord.role === 'STUDENT' && !studentRecords[userRecord.id]) {
      studentRecords[userRecord.id] = {
        id: userRecord.id,
        name: userRecord.name,
        grade: userRecord.grade || 'Class 5',
        language: userRecord.language || 'English',
        activeSkillId: 'num-rec',
        creditPoints: 0,
        completedActivitiesCount: 0,
        skills: {},
        lastActive: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      persistAppData();
    }

    // Track common class code usage & queue teacher-approved parent–child requests (NO auto-linking)
    if (matchedClassCode) {
      if (result.isNew) {
        invitationStore.incrementClassCodeUsage(matchedClassCode.id);
      }
      if (userRecord.role === 'STUDENT') {
        const matchedReqs = authStore.matchPendingParentRequestsForStudent(
          userRecord.id,
          matchedClassCode.teacherId,
          matchedClassCode.teacherName
        );
        for (const reqItem of matchedReqs) {
          notifyPartiesForPendingLinkRequest(reqItem);
        }
      } else if (userRecord.role === 'PARENT' && childIdentifier) {
        const tryRes = authStore.tryLinkParentWithChildByIdentifier({
          parentId: userRecord.id,
          childIdentifier,
          expectedTeacherId: matchedClassCode.teacherId,
          teacherName: matchedClassCode.teacherName,
        });
        if (tryRes.pending && tryRes.linkRequest) {
          notifyPartiesForPendingLinkRequest(tryRes.linkRequest);
        }
      }
    }

    // STRICTLY block dashboard access until email is verified
    if (!verifiedToken.emailVerified) {
      return res.status(202).json({
        success: true,
        emailVerificationRequired: true,
        message: 'Please check your email to verify your account',
      });
    }

    if (userRecord.status === 'PENDING') {
      return res.status(202).json({
        success: true,
        pendingApproval: true,
        message:
          'Your Class Teacher account request has been submitted. An authorized administrator must approve it before you can access the dashboard.',
      });
    }

    const session = authStore.createSession(userRecord);
    setSessionCookie(req, res, session.token);
    const freshUser = authStore.getUserById(userRecord.id) || userRecord;
    const { passwordHash: _ph, salt: _s, ...safeUser } = freshUser;
    return res.json({
      success: true,
      accountSaved: true,
      firestoreSynced,
      isNewAccount: Boolean(result.isNew && !existingAccount),
      restoredExisting: Boolean(existingAccount),
      user: safeUser,
      sessionId: session.sessionId,
      redirectTo: getDashboardRouteForRole(freshUser.role),
    });
  });

  // Firebase Email/Password login (blocks unverified emails, activates claimed invitations upon verification)
  app.post('/api/auth/firebase-login', async (req: Request, res: Response) => {
    if (!verifyCsrf(req)) {
      return res.status(403).json({ error: 'Invalid request origin or missing security header.' });
    }
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken) {
      return res.status(400).json({ error: 'Missing authentication token.' });
    }

    let verifiedToken;
    try {
      verifiedToken = await verifyFirebaseIdToken(idToken, { allowUnverified: true });
    } catch (err: any) {
      return res.status(401).json({
        error: err?.message || 'Could not verify your account. Please sign in again.',
      });
    }

    if (!verifiedToken.emailVerified) {
      return res.status(403).json({
        emailVerificationRequired: true,
        error: 'Please check your email to verify your account',
      });
    }

    const expectedRoleRaw = String(req.body?.expectedRole || '').toUpperCase();
    const expectedRole: AccountRole | null =
      expectedRoleRaw === 'STUDENT' || expectedRoleRaw === 'PARENT' || expectedRoleRaw === 'TEACHER'
        ? (expectedRoleRaw as AccountRole)
        : null;

    let userRecord = await resolveVerifiedFirebaseUser(idToken, verifiedToken);

    if (!userRecord) {
      const friendlyRole =
        expectedRole === 'TEACHER'
          ? 'Class Teacher'
          : expectedRole === 'PARENT'
          ? 'Parent'
          : 'Student';
      return res.status(404).json({
        needsProfileSetup: true,
        error:
          expectedRole === 'TEACHER'
            ? 'No saved Class Teacher profile was found for this email. Click "Save Class Teacher Profile" below to link your verified email to your Teacher Dashboard (no invitation code needed).'
            : `No Foundation Gap ${friendlyRole} profile was found for this email. Please select Register ${friendlyRole} and enter your teacher’s class code to finish setup.`,
      });
    }

    if (expectedRole && userRecord.role !== expectedRole) {
      return res.status(403).json({
        error: `This email is registered as a ${userRecord.role === 'TEACHER' ? 'Class Teacher' : userRecord.role === 'PARENT' ? 'Parent' : 'Student'}. Please switch to the correct tab to sign in.`,
      });
    }

    if (userRecord.status === 'PENDING') {
      return res.status(403).json({
        error: 'Your account is awaiting approval from an authorized Class Teacher.',
      });
    }
    if (userRecord.status === 'REJECTED') {
      return res.status(403).json({
        error: 'Your account request was declined. Please contact your Class Teacher.',
      });
    }

    // Link & activate email-verified user and any claimed invitation
    authStore.linkOrCreateFirebaseEmailUser({
      firebaseUid: verifiedToken.uid,
      name: userRecord.name,
      email: verifiedToken.email,
      emailVerified: true,
      role: userRecord.role,
      status: userRecord.status,
    });

    // Keep permanent Cloud Firestore /users/{uid} record in sync (preserves exact ACTIVE/PENDING status)
    const fsLoginSync = await upsertFirestoreUserProfile(idToken, {
      uid: verifiedToken.uid,
      username: userRecord.username,
      name: userRecord.name,
      email: verifiedToken.email,
      photoURL: userRecord.photoURL,
      role: userRecord.role,
      accountStatus: userRecord.status,
      authProvider: userRecord.authProvider || 'password',
      emailVerified: true,
    });
    if (!fsLoginSync.saved) {
      console.error(
        `[Auth] Could not sync login /users/${verifiedToken.uid} to Firestore (${fsLoginSync.status || 'network'}): ${fsLoginSync.reason || 'unknown'}`
      );
    }

    const claimedInvite = invitationStore.findByClaimedFirebaseUid(verifiedToken.uid);
    if (claimedInvite && claimedInvite.status !== 'ACTIVE') {
      invitationStore.activateInvite({
        inviteId: claimedInvite.id,
        userId: userRecord.id,
        firebaseUid: verifiedToken.uid,
        email: verifiedToken.email,
      });
      if (userRecord.role === 'PARENT') {
        const pairedStu = claimedInvite.linkedStudentId
          ? authStore.getUserById(claimedInvite.linkedStudentId)
          : (() => {
              const stuInv = invitationStore.getPairedStudentInvite(claimedInvite);
              return stuInv?.linkedStudentId ? authStore.getUserById(stuInv.linkedStudentId) : undefined;
            })();
        if (pairedStu && pairedStu.role === 'STUDENT') {
          authStore.linkParentToStudent(userRecord.id, pairedStu.id, claimedInvite.teacherName);
        }
      }
    }

    userRecord = authStore.getUserById(userRecord.id)!;

    // Clear old sessions before issuing fresh session
    for (const oldToken of getSessionTokensFromReq(req)) {
      authStore.revokeSessionToken(oldToken);
    }

    const deviceTypeRaw = String(req.body?.deviceType || '').toLowerCase();
    const deviceType: LoginDeviceType =
      deviceTypeRaw === 'mobile' || deviceTypeRaw === 'tablet' ? deviceTypeRaw : 'desktop';
    const browser = String(req.body?.browser || 'Browser').replace(/[\r\n]+/g, ' ').trim().slice(0, 80) || 'Browser';

    const session = authStore.createSession(userRecord);
    setSessionCookie(req, res, session.token);

    try {
      const { record, isDuplicate } = loginActivityStore.recordSuccessfulStudentLogin({
        sessionId: session.sessionId,
        studentId: userRecord.id,
        firebaseUid: verifiedToken.uid,
        teacherUid: userRecord.assignedTeacherUid,
        role: userRecord.role,
        studentName: userRecord.name,
        grade: userRecord.grade || 'Class 5',
        email: userRecord.email,
        deviceType,
        browser,
        authProvider: 'password',
      });
      if (userRecord.role === 'STUDENT' && !isDuplicate) {
        void pushLoginRecordToWebhook(record);
      }
    } catch (err) {
      console.error('Firebase email login activity tracking error:', err);
    }

    const { passwordHash: _ph, salt: _s, ...safeUser } = userRecord;
    return res.json({
      success: true,
      user: safeUser,
      sessionId: session.sessionId,
      redirectTo: getDashboardRouteForRole(userRecord.role),
    });
  });

  // Logout: revokes session in server DB and marks student session cleanly ENDED
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const tokens = getSessionTokensFromReq(req);
    const verified = verifySessionFromReq(req);
    if (verified && verified.user.role === 'STUDENT') {
      try {
        loginActivityStore.markSessionEnded({
          studentId: verified.user.id,
          sessionId: verified.session.sessionId,
        });
      } catch {
        // Never block logout
      }
    }
    for (const token of tokens) {
      authStore.revokeSessionToken(token);
    }
    clearSessionCookie(req, res);
    return res.json({ success: true, message: 'Logged out successfully.' });
  });

  // Restore server session from a live verified Firebase ID token (survives serverless cold starts & refreshes)
  app.post('/api/auth/firebase-restore-session', async (req: Request, res: Response) => {
    if (!verifyCsrf(req)) {
      return res.status(403).json({ error: 'Invalid request origin or missing security header.' });
    }
    const idToken =
      (typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '') ||
      getFirebaseIdTokenFromReq(req);
    if (!idToken) {
      return res.status(400).json({ authenticated: false, error: 'Missing authentication token.' });
    }

    let verifiedToken;
    try {
      verifiedToken = await verifyFirebaseIdToken(idToken);
    } catch (err: any) {
      return res.status(401).json({
        authenticated: false,
        error: err?.message || 'Could not verify your session.',
      });
    }

    if (!verifiedToken.emailVerified) {
      return res.status(403).json({
        authenticated: false,
        emailVerificationRequired: true,
        error: 'Please check your email to verify your account',
      });
    }

    const userRecord = await resolveVerifiedFirebaseUser(idToken, verifiedToken);
    if (!userRecord || userRecord.status !== 'ACTIVE') {
      return res.status(401).json({
        authenticated: false,
        error: 'No active Foundation Gap account found for this session.',
      });
    }

    for (const oldToken of getSessionTokensFromReq(req)) {
      authStore.revokeSessionToken(oldToken);
    }
    const session = authStore.createSession(userRecord);
    setSessionCookie(req, res, session.token);

    const safeUser = toSafeUser(userRecord);
    return res.json({
      authenticated: true,
      user: safeUser,
      sessionId: session.sessionId,
      redirectTo: getDashboardRouteForRole(safeUser.role),
    });
  });

  // Current authenticated session check (used on login and every page refresh)
  app.get('/api/auth/me', async (req: Request, res: Response) => {
    const verified = verifySessionFromReq(req);
    if (verified) {
      return res.json({
        authenticated: true,
        user: verified.user,
        sessionId: verified.session.sessionId,
        redirectTo: getDashboardRouteForRole(verified.user.role),
      });
    }

    // Attempt seamless cold-start restoration via verified X-Firebase-Id-Token before clearing cookie
    const restored = await restoreSessionFromHeaderToken(req, res);
    if (restored) {
      return res.json({
        authenticated: true,
        user: restored.user,
        sessionId: restored.session.sessionId,
        redirectTo: getDashboardRouteForRole(restored.user.role),
      });
    }

    clearSessionCookie(req, res);
    return res.status(401).json({ authenticated: false });
  });

  // Update own non-privileged profile fields only (role & status are NEVER modifiable here)
  app.patch('/api/auth/preferences', requireAuth, (req: AuthedRequest, res: Response) => {
    const updated = authStore.updateStudentPreferences(req.authUser!.id, {
      language: req.body?.language,
      grade: req.body?.grade,
      name: req.body?.name,
      phone: req.body?.phone,
    });
    if (!updated) {
      return res.status(404).json({ error: 'User not found.' });
    }
    if (studentRecords[updated.id]) {
      studentRecords[updated.id].name = updated.name;
      studentRecords[updated.id].language = updated.language || studentRecords[updated.id].language;
      if (updated.grade) studentRecords[updated.id].grade = updated.grade;
      studentRecords[updated.id].updatedAt = new Date().toISOString();
      persistAppData();
    }
    return res.json({ success: true, user: updated });
  });

  // ==========================================
  // AUTHORIZED CLASS TEACHER ADMIN APIs
  // ==========================================

  app.get('/api/auth/admin/users', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const caller = req.authUser!;
    if (isAdminUser(caller)) {
      return res.json({ users: authStore.listUsers(), isAdmin: true });
    }
    // Non-admin teachers see only themselves, their assigned students, and those students' linked parents
    const assignedStudentIds = new Set(authStore.getAssignedStudentIdsForTeacher(caller.id));
    const scopedUsers = authStore.listUsers().filter((u) => {
      if (u.id === caller.id) return true;
      if (u.role === 'STUDENT') return assignedStudentIds.has(u.id);
      if (u.role === 'PARENT') {
        return u.linkedStudentIds.some((sid) => assignedStudentIds.has(sid));
      }
      return false;
    });
    return res.json({ users: scopedUsers, isAdmin: false });
  });

  app.get('/api/auth/admin/pending', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const caller = req.authUser!;
    if (isAdminUser(caller)) {
      return res.json({ pending: authStore.listPendingUsers() });
    }
    // Non-admin teachers only see pending parents whose link request targets one of their assigned students
    const assignedStudentIds = new Set(authStore.getAssignedStudentIdsForTeacher(caller.id));
    const relatedParentIds = new Set(
      authStore
        .listAllLinkRequests()
        .filter((r) => r.matchedStudentId && assignedStudentIds.has(r.matchedStudentId))
        .map((r) => r.parentId)
    );
    const pending = authStore
      .listPendingUsers()
      .filter((u) => u.role === 'PARENT' && relatedParentIds.has(u.id));
    return res.json({ pending });
  });

  app.post('/api/auth/admin/approve', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const caller = req.authUser!;
    const userId = String(req.body?.userId || '');
    const target = authStore.getUserById(userId);
    if (!target) return res.status(404).json({ error: 'User account not found.' });
    if (target.role === 'TEACHER' && !isAdminUser(caller)) {
      return res.status(403).json({ error: 'Only an authorized administrator can approve teacher accounts.' });
    }
    if (target.role === 'STUDENT' && !canTeacherAccessStudent(caller, target.id)) {
      return res.status(403).json({ error: 'You can only manage students assigned to you.' });
    }
    if (target.role === 'PARENT' && !isAdminUser(caller)) {
      const assignedIds = new Set(authStore.getAssignedStudentIdsForTeacher(caller.id));
      const hasLinkedOrRequested =
        target.linkedStudentIds.some((sid) => assignedIds.has(sid)) ||
        authStore.listAllLinkRequests().some(
          (r) => r.parentId === target.id && r.matchedStudentId && assignedIds.has(r.matchedStudentId)
        );
      if (!hasLinkedOrRequested) {
        return res.status(403).json({ error: 'You can only approve parents linked to your assigned students.' });
      }
    }
    const result = authStore.updateUserStatus(userId, 'ACTIVE', caller.email);
    if (result.error) return res.status(404).json({ error: result.error });
    return res.json({ success: true, user: result.user });
  });

  app.post('/api/auth/admin/reject', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const caller = req.authUser!;
    const userId = String(req.body?.userId || '');
    const target = authStore.getUserById(userId);
    if (!target) return res.status(404).json({ error: 'User account not found.' });
    if (target.role === 'TEACHER' && !isAdminUser(caller)) {
      return res.status(403).json({ error: 'Only an authorized administrator can decline teacher accounts.' });
    }
    if (target.role === 'STUDENT' && !canTeacherAccessStudent(caller, target.id)) {
      return res.status(403).json({ error: 'You can only manage students assigned to you.' });
    }
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.slice(0, 200) : undefined;
    const result = authStore.updateUserStatus(userId, 'REJECTED', caller.email, reason);
    if (result.error) return res.status(404).json({ error: result.error });
    return res.json({ success: true, user: result.user });
  });

  app.post('/api/auth/admin/create-user', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const caller = req.authUser!;
    const roleRaw = String(req.body?.role || '').toUpperCase();
    if (roleRaw !== 'STUDENT' && roleRaw !== 'PARENT' && roleRaw !== 'TEACHER') {
      return res.status(400).json({ error: 'Role must be STUDENT, PARENT, or TEACHER.' });
    }
    const role = roleRaw as AccountRole;
    if (role === 'TEACHER' && !isAdminUser(caller)) {
      return res.status(403).json({ error: 'Only an authorized administrator can create Teacher accounts.' });
    }

    // For new students created by a teacher/admin: assign to the chosen teacher (admin) or creating teacher
    let assignedTeacherId: string | undefined;
    if (role === 'STUDENT') {
      const requestedTeacherId =
        isAdminUser(caller) && typeof req.body?.assignedTeacherId === 'string' && req.body.assignedTeacherId.trim()
          ? req.body.assignedTeacherId.trim()
          : caller.id;
      const targetTeacher = authStore.getUserById(requestedTeacherId);
      if (!targetTeacher || targetTeacher.role !== 'TEACHER' || targetTeacher.status !== 'ACTIVE') {
        return res.status(400).json({ error: 'Assigned teacher must be an active Class Teacher account.' });
      }
      assignedTeacherId = targetTeacher.id;
    }

    const result = authStore.createUser({
      name: req.body?.name,
      email: req.body?.email,
      password: req.body?.password,
      role,
      status: 'ACTIVE',
      grade: req.body?.grade,
      section: role === 'STUDENT' ? sanitizeSection(req.body?.section) : undefined,
      assignedTeacherId,
      language: req.body?.language === 'Hindi' ? 'Hindi' : 'English',
      approvedBy: caller.email,
    });
    if (result.error || !result.user) {
      return res.status(result.statusCode || 400).json({ error: result.error || 'Could not create user.' });
    }
    if (role === 'STUDENT') {
      studentRecords[result.user.id] = {
        id: result.user.id,
        name: result.user.name,
        grade: result.user.grade || 'Class 5',
        language: result.user.language || 'English',
        activeSkillId: 'num-rec',
        creditPoints: 0,
        completedActivitiesCount: 0,
        skills: {},
        lastActive: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      persistAppData();
    }
    return res.status(201).json({ success: true, user: result.user });
  });

  app.post('/api/auth/admin/link-parent', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const caller = req.authUser!;
    const { parentId, studentEmailOrId } = req.body || {};
    const query = String(studentEmailOrId || '').trim();
    const matchedStudent = authStore.listStudents().find(
      (s) => s.id === query || s.email === normalizeEmail(query)
    );
    if (!matchedStudent) {
      return res.status(404).json({ error: 'No registered student found with that email or ID.' });
    }
    if (!canTeacherAccessStudent(caller, matchedStudent.id)) {
      return res.status(403).json({
        error: 'Access denied. You can only link parents to students assigned to you.',
      });
    }
    const result = authStore.linkParentToStudent(String(parentId || ''), matchedStudent.id, caller.email);
    if (result.error) return res.status(400).json({ error: result.error });
    return res.json({
      success: true,
      alreadyLinked: Boolean(result.alreadyLinked),
      parent: result.parent,
      student: result.student,
      link: result.link,
    });
  });

  app.post('/api/auth/admin/unlink-parent', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const caller = req.authUser!;
    const { parentId, studentId } = req.body || {};
    if (!canTeacherAccessStudent(caller, String(studentId || ''))) {
      return res.status(403).json({
        error: 'Access denied. You can only unlink parents for students assigned to you.',
      });
    }
    const parent = authStore.unlinkParentFromStudent(String(parentId || ''), String(studentId || ''));
    if (!parent) return res.status(404).json({ error: 'Parent not found.' });
    return res.json({ success: true, parent });
  });

  // ==========================================
  // AUTHORIZED ADMINISTRATOR: TEACHER–STUDENT–PARENT MAPPING APIs
  // ==========================================

  app.get('/api/admin/assignments', requireAdminTeacher, (_req: AuthedRequest, res: Response) => {
    return res.json({
      teachers: authStore.listTeachers().filter((t) => t.status === 'ACTIVE'),
      students: authStore.listStudents(),
      parents: authStore.listParents(),
      assignments: authStore.getTeacherAssignments(),
      parentLinks: authStore.getParentStudentLinks(),
    });
  });

  app.post('/api/admin/assign-student', requireAdminTeacher, (req: AuthedRequest, res: Response) => {
    const { studentId, teacherId, section } = req.body || {};
    const result = authStore.assignOrTransferStudent({
      studentId: String(studentId || '').trim(),
      teacherId: String(teacherId || '').trim(),
      section: typeof section === 'string' ? section : undefined,
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      isTransfer: false,
    });
    if (result.error) {
      return res.status(result.statusCode || 400).json({ error: result.error });
    }
    return res.json({
      success: true,
      student: result.student,
      teacher: result.teacher,
      assignment: result.assignment,
      updatedParentsCount: result.updatedParents?.length || 0,
    });
  });

  app.post('/api/admin/transfer-student', requireAdminTeacher, (req: AuthedRequest, res: Response) => {
    const { studentId, teacherId, section } = req.body || {};
    const result = authStore.assignOrTransferStudent({
      studentId: String(studentId || '').trim(),
      teacherId: String(teacherId || '').trim(),
      section: typeof section === 'string' ? section : undefined,
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      isTransfer: true,
    });
    if (result.error) {
      return res.status(result.statusCode || 400).json({ error: result.error });
    }
    return res.json({
      success: true,
      student: result.student,
      teacher: result.teacher,
      assignment: result.assignment,
      updatedParentsCount: result.updatedParents?.length || 0,
      message: `${result.student?.name} transferred to ${result.teacher?.name}. ${result.updatedParents?.length || 0} linked parent record(s) updated automatically.`,
    });
  });

  // ==========================================
  // PARENT-ONLY DATA API (Strictly verified linked children only)
  // ==========================================

  const MATH_SKILL_IDS = new Set([
    'num-rec',
    'counting',
    'num-comp',
    'place-val',
    'addition',
    'subtraction',
    'multiplication',
    'division',
  ]);
  const ENGLISH_SKILL_IDS = new Set([
    'nouns-pronouns',
    'articles-plurals',
    'adjectives',
    'verbs-tenses',
    'prepositions',
    'sentence-building',
    'conjunctions',
    'adverbs-comparison',
    'punctuation-dialogue',
  ]);

  const computeStudentSummary = (stuUser: SafeUser) => {
    const record = studentRecords[stuUser.id] || null;
    const attempts = collectedAttempts.filter((a) => a.studentId === stuUser.id);
    const events = collectedEvents.filter((e) => e.studentId === stuUser.id);
    const skillsMap: Record<string, any> = record?.skills && typeof record.skills === 'object' ? record.skills : {};
    const skillEntries = Object.values(skillsMap);

    const mathEntries = skillEntries.filter((s: any) => MATH_SKILL_IDS.has(s?.skillId));
    const engEntries = skillEntries.filter((s: any) => ENGLISH_SKILL_IDS.has(s?.skillId));

    const avgMastery = (entries: any[]) => {
      if (entries.length === 0) return 0;
      const sum = entries.reduce((acc, s) => acc + (Number(s?.masteryScore) || 0), 0);
      return Math.round(sum / entries.length);
    };

    const masteredSkillIds = skillEntries
      .filter((s: any) => s?.status === 'MASTERED')
      .map((s: any) => String(s.skillId));
    const needsSupportSkillIds = skillEntries
      .filter((s: any) => s?.status === 'NEEDS_SUPPORT' || (Number(s?.attemptsCount) >= 2 && Number(s?.masteryScore) < 50))
      .map((s: any) => String(s.skillId));

    const totalAttempts = attempts.length;
    const correctCount = attempts.filter((a) => a.isCorrect).length;
    const mathAttempts = attempts.filter((a) => MATH_SKILL_IDS.has(a.skillId));
    const mathCorrect = mathAttempts.filter((a) => a.isCorrect).length;
    const engAttempts = attempts.filter((a) => ENGLISH_SKILL_IDS.has(a.skillId));
    const engCorrect = engAttempts.filter((a) => a.isCorrect).length;

    const totalTimeMs = attempts.reduce((sum, a) => sum + (Number(a.timeSpentMs) || 0), 0);
    const lessonEvents = events.filter(
      (e) => e.eventType === 'LESSON_COMPLETED' || e.eventType === 'SKILL_MASTERED'
    );
    const loginEvents = loginActivityStore.listRecords({ search: stuUser.id, limit: 100 }).records.filter(
      (r) => r.studentId === stuUser.id
    );

    const completedLessonsCount = Math.max(
      Number(record?.completedActivitiesCount) || 0,
      lessonEvents.length
    );

    const mathProgress =
      mathEntries.length > 0
        ? avgMastery(mathEntries)
        : mathAttempts.length > 0
        ? Math.round((mathCorrect / mathAttempts.length) * 100)
        : 0;
    const englishProgress =
      engEntries.length > 0
        ? avgMastery(engEntries)
        : engAttempts.length > 0
        ? Math.round((engCorrect / engAttempts.length) * 100)
        : 0;
    const overallProgress =
      skillEntries.length > 0
        ? avgMastery(skillEntries)
        : totalAttempts > 0
        ? Math.round((correctCount / totalAttempts) * 100)
        : 0;

    const accuracyRate = totalAttempts > 0 ? Math.round((correctCount / totalAttempts) * 100) : 0;
    const needsSupport =
      needsSupportSkillIds.length > 0 || (totalAttempts >= 3 && accuracyRate < 55);

    const lastActivityTs =
      attempts[0]?.timestamp || events[0]?.timestamp || loginEvents[0]?.timestamp || record?.updatedAt || stuUser.updatedAt;
    const isActive =
      totalAttempts > 0 ||
      events.length > 0 ||
      loginEvents.length > 0 ||
      (Number(record?.completedActivitiesCount) || 0) > 0;

    const assignedTeacher = authStore.getTeacherForStudent(stuUser.id);
    const linkedParents = authStore.getParentsForStudent(stuUser.id).map((p) => ({
      id: p.id,
      firebaseUid: p.firebaseUid || null,
      username: p.username || null,
      name: p.name,
      email: p.email,
      status: p.status,
      emailVerified: p.emailVerified ?? (p.authProvider === 'google.com'),
      registrationStatus: p.registrationStatus || (p.status === 'ACTIVE' ? 'ACTIVE' : 'PENDING_VERIFICATION'),
    }));
    const latestParentInvite = invitationStore.findLatestForStudent(stuUser.id, 'PARENT');
    const parentRegistrationStatus =
      linkedParents.length > 0
        ? linkedParents[0].registrationStatus
        : latestParentInvite?.status || 'NOT_INVITED';

    return {
      id: stuUser.id,
      firebaseUid: stuUser.firebaseUid || null,
      username: stuUser.username || null,
      name: stuUser.name,
      email: stuUser.email,
      photoURL: stuUser.photoURL || null,
      grade: stuUser.grade || 'Class 5',
      section: stuUser.section || '',
      language: stuUser.language || 'English',
      accountStatus: stuUser.status,
      authProvider: stuUser.authProvider || 'password',
      emailVerified: stuUser.emailVerified ?? (stuUser.authProvider === 'google.com'),
      registrationStatus: stuUser.registrationStatus || (stuUser.status === 'ACTIVE' ? 'ACTIVE' : 'PENDING_VERIFICATION'),
      parentRegistrationStatus,
      lastLoginAt: stuUser.lastLoginAt || loginEvents[0]?.timestamp || null,
      assignedTeacherId: assignedTeacher?.id || stuUser.assignedTeacherId || null,
      assignedTeacherUid: assignedTeacher?.firebaseUid || stuUser.assignedTeacherUid || null,
      assignedTeacherName: assignedTeacher?.name || stuUser.assignedTeacherName || null,
      parents: linkedParents,
      creditPoints: Number(record?.creditPoints) || 0,
      completedLessonsCount,
      learningTimeMinutes: Math.max(0, Math.round(totalTimeMs / 60000)),
      overallProgress,
      mathProgress,
      englishProgress,
      mathAccuracy: mathAttempts.length > 0 ? Math.round((mathCorrect / mathAttempts.length) * 100) : null,
      englishAccuracy: engAttempts.length > 0 ? Math.round((engCorrect / engAttempts.length) * 100) : null,
      masteredSkillIds,
      needsSupportSkillIds,
      activeSkillId: record?.activeSkillId || '',
      needsSupport,
      isActive,
      lastActiveAt: lastActivityTs,
      sessionCount: loginEvents.length,
      metrics: {
        totalAttempts,
        correctCount,
        accuracyRate,
      },
      record,
      recentAttempts: attempts.slice(0, 12),
      recentEvents: events.slice(0, 12),
    };
  };

  const normalizeGrade = (raw?: string): 'Class 3' | 'Class 4' | 'Class 5' => {
    const trimmed = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
    if (trimmed === 'class 3' || trimmed === 'grade 3' || trimmed === '3') return 'Class 3';
    if (trimmed === 'class 4' || trimmed === 'grade 4' || trimmed === '4') return 'Class 4';
    return 'Class 5';
  };

  const computeStudentScoreDetails = (stuUser: SafeUser) => {
    const record = studentRecords[stuUser.id] || null;
    const attempts = collectedAttempts.filter((a) => a.studentId === stuUser.id);
    const events = collectedEvents.filter((e) => e.studentId === stuUser.id);
    const skillsMap: Record<string, any> =
      record?.skills && typeof record.skills === 'object' ? record.skills : {};
    const skillEntries = Object.values(skillsMap);

    const recordPoints = Math.max(0, Math.round(Number(record?.creditPoints) || 0));
    const attemptCreditsSum = attempts.reduce(
      (sum, a) => sum + (a.isCorrect ? Math.max(0, Math.round(Number(a.creditsAwarded) || 0)) : 0),
      0
    );
    const points = Math.max(recordPoints, attemptCreditsSum);

    const masteredSkillsCount = skillEntries.filter((s: any) => s?.status === 'MASTERED').length;
    const lessonEventsCount = events.filter(
      (e) => e.eventType === 'LESSON_COMPLETED' || e.eventType === 'SKILL_MASTERED'
    ).length;
    const completedLessonsCount = Math.max(
      Math.max(0, Math.round(Number(record?.completedActivitiesCount) || 0)),
      lessonEventsCount
    );
    const correctAttempts = attempts.filter((a) => a.isCorrect).length;
    const grade = normalizeGrade(stuUser.grade || record?.grade);

    return {
      studentId: stuUser.id,
      grade,
      points,
      masteredSkillsCount,
      completedLessonsCount,
      correctAttempts,
      updatedAt:
        attempts[0]?.timestamp || events[0]?.timestamp || record?.updatedAt || stuUser.updatedAt,
    };
  };

  const computeClassRankingMap = () => {
    const activeStudents = authStore
      .listStudents()
      .filter((u) => u.status === 'ACTIVE');

    const byGrade = new Map<string, ReturnType<typeof computeStudentScoreDetails>[]>();
    for (const stu of activeStudents) {
      const details = computeStudentScoreDetails(stu);
      const list = byGrade.get(details.grade) || [];
      list.push(details);
      byGrade.set(details.grade, list);
    }

    const rankMap = new Map<
      string,
      {
        studentId: string;
        grade: 'Class 3' | 'Class 4' | 'Class 5';
        rank: number;
        totalStudentsInClass: number;
        points: number;
        masteredSkillsCount: number;
        completedLessonsCount: number;
        correctAttempts: number;
        isTied: boolean;
        tiedCount: number;
        isTopRank: boolean;
        nextRank: number | null;
        nextRankPoints: number | null;
        pointsToNextRank: number;
        progressToNextRankPercent: number;
        updatedAt: string;
      }
    >();

    for (const [grade, list] of byGrade.entries()) {
      // Sort descending by consistent score (points)
      list.sort((a, b) => b.points - a.points);

      // Standard competition ranking (1, 1, 3)
      const ranked: Array<{ entry: (typeof list)[number]; rank: number }> = [];
      for (let i = 0; i < list.length; i += 1) {
        const rank = i > 0 && list[i].points === list[i - 1].points ? ranked[i - 1].rank : i + 1;
        ranked.push({ entry: list[i], rank });
      }

      const countByPoints = new Map<number, number>();
      for (const r of ranked) {
        countByPoints.set(r.entry.points, (countByPoints.get(r.entry.points) || 0) + 1);
      }

      for (const item of ranked) {
        const myPoints = item.entry.points;
        const tiedCount = countByPoints.get(myPoints) || 1;
        const isTied = tiedCount > 1;

        // Nearest higher score in the same class
        const higherEntries = ranked.filter((r) => r.entry.points > myPoints);
        const nextTier = higherEntries.length > 0 ? higherEntries[higherEntries.length - 1] : null;
        const isTopRank = !nextTier;
        const nextRank = nextTier ? nextTier.rank : null;
        const nextRankPoints = nextTier ? nextTier.entry.points : null;
        const pointsToNextRank = nextRankPoints !== null ? Math.max(0, nextRankPoints - myPoints) : 0;
        const progressToNextRankPercent = isTopRank
          ? 100
          : nextRankPoints && nextRankPoints > 0
          ? Math.min(99, Math.max(0, Math.round((myPoints / nextRankPoints) * 100)))
          : 0;

        rankMap.set(item.entry.studentId, {
          studentId: item.entry.studentId,
          grade: grade as 'Class 3' | 'Class 4' | 'Class 5',
          rank: item.rank,
          totalStudentsInClass: list.length,
          points: myPoints,
          masteredSkillsCount: item.entry.masteredSkillsCount,
          completedLessonsCount: item.entry.completedLessonsCount,
          correctAttempts: item.entry.correctAttempts,
          isTied,
          tiedCount,
          isTopRank,
          nextRank,
          nextRankPoints,
          pointsToNextRank,
          progressToNextRankPercent,
          updatedAt: item.entry.updatedAt,
        });
      }
    }

    return rankMap;
  };

  app.get('/api/parent/children', requireRole('PARENT'), (req: AuthedRequest, res: Response) => {
    const parent = authStore.getUserById(req.authUser!.id) || req.authUser!;
    const rankMap = computeClassRankingMap();

    const children = parent.linkedStudentIds
      .map((studentId) => {
        const stuUser = authStore.getUserById(studentId);
        if (!stuUser || stuUser.role !== 'STUDENT') return null;
        const summary = computeStudentSummary({
          id: stuUser.id,
          firebaseUid: stuUser.firebaseUid,
          name: stuUser.name,
          email: stuUser.email,
          photoURL: stuUser.photoURL,
          role: stuUser.role,
          status: stuUser.status,
          grade: stuUser.grade,
          section: stuUser.section,
          language: stuUser.language,
          assignedTeacherId: stuUser.assignedTeacherId,
          assignedTeacherUid: stuUser.assignedTeacherUid,
          assignedTeacherName: stuUser.assignedTeacherName,
          linkedStudentIds: stuUser.linkedStudentIds,
          createdAt: stuUser.createdAt,
          updatedAt: stuUser.updatedAt,
        });
        const { parents: _omitParents, ...parentSafeSummary } = summary;
        return {
          ...parentSafeSummary,
          classRank: rankMap.get(stuUser.id) || null,
          cheers: cheersStore.listForStudent(stuUser.id),
        };
      })
      .filter(Boolean);

    return res.json({ children });
  });

  // View own link requests (never leaks unauthorized student names/emails)
  app.get('/api/parent/link-requests', requireRole('PARENT'), (req: AuthedRequest, res: Response) => {
    return res.json({
      requests: authStore.listLinkRequestsForParent(req.authUser!.id),
    });
  });

  // Submit a teacher-approved child link request (NO instant linking by email or username)
  app.post('/api/parent/link-child', requireRole('PARENT'), (req: AuthedRequest, res: Response) => {
    const caller = req.authUser!;
    const identifier = String(req.body?.studentEmail || req.body?.studentEmailOrId || '').trim();
    const result = authStore.createParentLinkRequest(caller.id, identifier, caller.assignedTeacherId);
    if (result.error) return res.status(result.statusCode || 400).json({ error: result.error });
    if (result.request) {
      notifyPartiesForPendingLinkRequest(result.request);
    }
    return res.status(202).json({
      success: true,
      pendingApproval: true,
      message: result.alreadyPending
        ? 'Your link request for this child is already pending Class Teacher verification and approval.'
        : 'Your request to link this child account has been sent to the Class Teacher for verification and approval.',
    });
  });

  // ==========================================
  // OWNER-SCOPED SERVER NOTIFICATIONS (link requests & decisions across all 3 roles)
  // ==========================================
  app.get('/api/notifications/me', requireAuth, (req: AuthedRequest, res: Response) => {
    const caller = req.authUser!;
    // Idempotently ensure any previously submitted PENDING link requests targeting this user are present
    const pendingReqs = authStore.listAllLinkRequests().filter((r) => r.status === 'PENDING');
    for (const lr of pendingReqs) {
      const currentTeacherId = lr.matchedStudentId
        ? authStore.getTeacherForStudent(lr.matchedStudentId)?.id || lr.matchedStudentTeacherId
        : lr.requestedTeacherId || lr.matchedStudentTeacherId;
      const targetsStudent = caller.role === 'STUDENT' && lr.matchedStudentId === caller.id;
      const targetsAssignedTeacher =
        caller.role === 'TEACHER' &&
        (currentTeacherId === caller.id || (isAdminUser(caller) && !currentTeacherId));
      if (targetsStudent || targetsAssignedTeacher) {
        notifyPartiesForPendingLinkRequest(lr);
      }
    }

    const { notifications, unreadCount } = notificationsStore.listForRecipient({
      id: caller.id,
      firebaseUid: caller.firebaseUid,
      role: caller.role,
    });
    return res.json({ notifications, unreadCount });
  });

  app.post('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res: Response) => {
    const caller = req.authUser!;
    const notificationId = String(req.params.id || '').trim();
    if (!notificationId || notificationId.length > 140) {
      return res.status(400).json({ error: 'Invalid notification ID.' });
    }
    const updated = notificationsStore.markAsRead(notificationId, {
      id: caller.id,
      firebaseUid: caller.firebaseUid,
      role: caller.role,
    });
    if (!updated) {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    return res.json({ success: true, notification: updated });
  });

  app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res: Response) => {
    const caller = req.authUser!;
    const updatedCount = notificationsStore.markAllAsRead({
      id: caller.id,
      firebaseUid: caller.firebaseUid,
      role: caller.role,
    });
    return res.json({ success: true, updatedCount });
  });

  // ==========================================
  // TEACHER-ONLY LINK REQUEST & REAL CLASSROOM DASHBOARD APIs
  // ==========================================

  app.get('/api/teacher/link-requests', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const caller = req.authUser!;
    const allReqs = authStore.listAllLinkRequests();
    if (isAdminUser(caller)) {
      return res.json({ requests: allReqs });
    }
    const assignedIds = new Set(authStore.getAssignedStudentIdsForTeacher(caller.id));
    return res.json({
      requests: allReqs.filter(
        (r) =>
          (r.matchedStudentId && assignedIds.has(r.matchedStudentId)) ||
          (!r.matchedStudentId && r.requestedTeacherId === caller.id)
      ),
    });
  });

  app.post(
    '/api/teacher/link-requests/:id/approve',
    requireRole('TEACHER'),
    (req: AuthedRequest, res: Response) => {
      const caller = req.authUser!;
      const existingReq = authStore.listAllLinkRequests().find((r) => r.id === req.params.id);
      if (!existingReq) return res.status(404).json({ error: 'Link request not found.' });
      if (
        !isAdminUser(caller) &&
        existingReq.requestedTeacherId &&
        existingReq.requestedTeacherId !== caller.id
      ) {
        return res.status(403).json({
          error: 'Access denied. This link request belongs to another teacher’s class.',
        });
      }
      if (existingReq.matchedStudentId && !canTeacherAccessStudent(caller, existingReq.matchedStudentId)) {
        return res.status(403).json({
          error: 'Access denied. You can only approve parent links for students assigned to you.',
        });
      }
      const result = authStore.approveLinkRequest(
        req.params.id,
        caller.email,
        caller.id,
        isAdminUser(caller)
      );
      if (result.error) return res.status(result.statusCode || 400).json({ error: result.error });
      if (result.request) {
        notifyPartiesForLinkDecision(result.request, 'APPROVED', caller, result.student);
      }
      return res.json({
        success: true,
        alreadyLinked: Boolean(result.alreadyLinked),
        request: result.request,
        parent: result.parent,
        student: result.student,
      });
    }
  );

  app.post(
    '/api/teacher/link-requests/:id/decline',
    requireRole('TEACHER'),
    (req: AuthedRequest, res: Response) => {
      const caller = req.authUser!;
      const existingReq = authStore.listAllLinkRequests().find((r) => r.id === req.params.id);
      if (!existingReq) return res.status(404).json({ error: 'Link request not found.' });
      if (
        !isAdminUser(caller) &&
        existingReq.requestedTeacherId &&
        existingReq.requestedTeacherId !== caller.id
      ) {
        return res.status(403).json({
          error: 'Access denied. This link request belongs to another teacher’s class.',
        });
      }
      if (existingReq.matchedStudentId && !canTeacherAccessStudent(caller, existingReq.matchedStudentId)) {
        return res.status(403).json({
          error: 'Access denied. You can only manage parent links for students assigned to you.',
        });
      }
      const result = authStore.declineLinkRequest(req.params.id, caller.email);
      if (result.error) return res.status(400).json({ error: result.error });
      if (result.request) {
        notifyPartiesForLinkDecision(result.request, 'DECLINED', caller);
      }
      return res.json({ success: true, request: result.request });
    }
  );

  // Scoped Teacher Classroom Dashboard: each teacher sees ONLY their assigned students
  app.get('/api/teacher/dashboard', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const caller = req.authUser!;
    const assignedStudents = authStore.getAssignedStudentsForTeacher(caller.id);
    const assignedIds = new Set(assignedStudents.map((s) => s.id));
    const scopedAttempts = collectedAttempts.filter((a) => assignedIds.has(a.studentId));
    const rankMap = computeClassRankingMap();

    const studentSummaries = assignedStudents.map((stu) => {
      const sentCheers = cheersStore.listByTeacher(caller.id, stu.id);
      return {
        ...computeStudentSummary(stu),
        classRank: rankMap.get(stu.id) || null,
        cheersSentCount: sentCheers.length,
        recentCheers: sentCheers.slice(0, 5),
      };
    });

    const activeStudents = studentSummaries.filter((s) => s.isActive).length;
    const studentsNeedingSupport = studentSummaries.filter((s) => s.needsSupport).length;
    const overallProgressPercent =
      studentSummaries.length > 0
        ? Math.round(
            studentSummaries.reduce((acc, s) => acc + s.overallProgress, 0) /
              studentSummaries.length
          )
        : 0;

    const mathAttemptsAll = scopedAttempts.filter((a) => MATH_SKILL_IDS.has(a.skillId));
    const mathCorrectAll = mathAttemptsAll.filter((a) => a.isCorrect).length;
    const englishAttemptsAll = scopedAttempts.filter((a) => ENGLISH_SKILL_IDS.has(a.skillId));
    const englishCorrectAll = englishAttemptsAll.filter((a) => a.isCorrect).length;

    const mathPerformancePercent =
      mathAttemptsAll.length > 0 ? Math.round((mathCorrectAll / mathAttemptsAll.length) * 100) : 0;
    const englishPerformancePercent =
      englishAttemptsAll.length > 0
        ? Math.round((englishCorrectAll / englishAttemptsAll.length) * 100)
        : 0;

    const gapMap: Record<
      string,
      {
        skillId: string;
        subject: 'MATH' | 'ENGLISH';
        totalAttempts: number;
        correctAttempts: number;
        affectedStudentIds: Set<string>;
        affectedStudents: Array<{ id: string; name: string; grade: string }>;
      }
    > = {};

    const ensureGapEntry = (skillId: string) => {
      if (!gapMap[skillId]) {
        gapMap[skillId] = {
          skillId,
          subject: ENGLISH_SKILL_IDS.has(skillId) ? 'ENGLISH' : 'MATH',
          totalAttempts: 0,
          correctAttempts: 0,
          affectedStudentIds: new Set<string>(),
          affectedStudents: [],
        };
      }
      return gapMap[skillId];
    };

    const studentById = new Map(studentSummaries.map((s) => [s.id, s]));

    for (const att of scopedAttempts) {
      if (!att.skillId) continue;
      const entry = ensureGapEntry(att.skillId);
      entry.totalAttempts += 1;
      if (att.isCorrect) entry.correctAttempts += 1;
      if (!att.isCorrect && !entry.affectedStudentIds.has(att.studentId)) {
        const stu = studentById.get(att.studentId);
        if (stu) {
          entry.affectedStudentIds.add(stu.id);
          entry.affectedStudents.push({ id: stu.id, name: stu.name, grade: stu.grade });
        }
      }
    }

    for (const stu of studentSummaries) {
      for (const skillId of stu.needsSupportSkillIds) {
        const entry = ensureGapEntry(skillId);
        if (!entry.affectedStudentIds.has(stu.id)) {
          entry.affectedStudentIds.add(stu.id);
          entry.affectedStudents.push({ id: stu.id, name: stu.name, grade: stu.grade });
        }
      }
    }

    const skillBreakdown = Object.values(gapMap)
      .map((entry) => {
        const accuracyPercent =
          entry.totalAttempts > 0
            ? Math.round((entry.correctAttempts / entry.totalAttempts) * 100)
            : 0;
        return {
          skillId: entry.skillId,
          subject: entry.subject,
          totalAttempts: entry.totalAttempts,
          correctAttempts: entry.correctAttempts,
          accuracyPercent,
          affectedStudents: entry.affectedStudents,
          needsAttention: entry.affectedStudents.length > 0 || (entry.totalAttempts >= 2 && accuracyPercent < 65),
        };
      })
      .sort((a, b) => b.affectedStudents.length - a.affectedStudents.length || a.accuracyPercent - b.accuracyPercent);

    const masteredTotals: Record<string, number> = {};
    for (const stu of studentSummaries) {
      for (const sid of stu.masteredSkillIds) {
        masteredTotals[sid] = (masteredTotals[sid] || 0) + 1;
      }
    }

    return res.json({
      isAdmin: isAdminUser(caller),
      teacher: {
        id: caller.id,
        name: caller.name,
        firebaseUid: caller.firebaseUid || null,
      },
      summary: {
        totalRegisteredStudents: assignedStudents.length,
        activeStudents,
        studentsNeedingSupport,
        overallProgressPercent,
        mathPerformancePercent,
        englishPerformancePercent,
        totalAttempts: scopedAttempts.length,
        mathAttemptsCount: mathAttemptsAll.length,
        englishAttemptsCount: englishAttemptsAll.length,
      },
      students: studentSummaries,
      learningGaps: skillBreakdown.filter((g) => g.needsAttention),
      allSkillStats: skillBreakdown,
      masteredSkillCounts: Object.entries(masteredTotals)
        .map(([skillId, count]) => ({
          skillId,
          subject: ENGLISH_SKILL_IDS.has(skillId) ? 'ENGLISH' : 'MATH',
          count,
        }))
        .sort((a, b) => b.count - a.count),
    });
  });

  // ==========================================
  // TEACHER-ONLY STUDENT LOGIN ACTIVITY & GOOGLE SHEETS APIs
  // ==========================================

  app.get('/api/teacher/login-activity', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const caller = req.authUser!;
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const date = typeof req.query.date === 'string' ? req.query.date : '';
    const limit = Number(req.query.limit) || 200;
    const allowedUserIds = isAdminUser(caller)
      ? undefined
      : new Set([caller.id, ...authStore.getAssignedStudentIdsForTeacher(caller.id)]);
    const { records, stats } = loginActivityStore.listRecords({
      search,
      date,
      limit,
      allowedUserIds,
    });
    return res.json({ records, stats });
  });

  app.get('/api/teacher/login-activity/config', requireRole('TEACHER'), (_req: AuthedRequest, res: Response) => {
    return res.json({ config: loginActivityStore.getSanitizedConfig() });
  });

  app.post('/api/teacher/login-activity/config', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    if (!verifyCsrf(req)) {
      return res.status(403).json({ error: 'Invalid request origin or missing security header.' });
    }
    const result = loginActivityStore.updateConfig(
      {
        sheetUrlOrId: req.body?.sheetUrlOrId,
        tabName: req.body?.tabName,
        webhookUrl: req.body?.webhookUrl,
        webhookSecret: req.body?.webhookSecret,
        clearWebhook: Boolean(req.body?.clearWebhook),
        clearSheet: Boolean(req.body?.clearSheet),
      },
      req.authUser!.email
    );
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }
    return res.json({ success: true, config: result.config });
  });

  app.get(
    '/api/teacher/login-activity/apps-script-template',
    requireRole('TEACHER'),
    (_req: AuthedRequest, res: Response) => {
      const cfg = loginActivityStore.getSanitizedConfig();
      return res.json({
        tabName: cfg.tabName || 'Student Logins',
        headers: LOGIN_SHEET_HEADERS,
        script: buildAppsScriptTemplate(cfg.tabName || 'Student Logins'),
      });
    }
  );

  app.post(
    '/api/teacher/login-activity/test-webhook',
    requireRole('TEACHER'),
    async (req: AuthedRequest, res: Response) => {
      if (!verifyCsrf(req)) {
        return res.status(403).json({ error: 'Invalid request origin or missing security header.' });
      }
      const raw = loginActivityStore.getRawConfig();
      if (!raw.webhookUrl || !isValidAppsScriptWebhookUrl(raw.webhookUrl)) {
        return res.status(400).json({
          error: 'No valid Google Apps Script webhook URL is configured yet.',
        });
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      try {
        const resp = await fetch(raw.webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            action: 'ping',
            secret: raw.webhookSecret || undefined,
          }),
        });
        const text = await resp.text().catch(() => '');
        let data: any = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch {
          data = null;
        }
        if (!resp.ok || data?.ok === false) {
          return res.status(502).json({
            error: data?.error || `Webhook check failed (HTTP ${resp.status}). Verify deployment access and secret.`,
          });
        }
        return res.json({ success: true, message: 'Google Sheets webhook connection verified.' });
      } catch (err: any) {
        return res.status(502).json({
          error:
            err?.name === 'AbortError'
              ? 'Google Sheets webhook timed out.'
              : err?.message || 'Could not reach Google Sheets webhook.',
        });
      } finally {
        clearTimeout(timeout);
      }
    }
  );

  // Retry failed or pending student login rows through the configured automatic webhook
  app.post(
    '/api/teacher/login-activity/retry-failed',
    requireRole('TEACHER'),
    async (req: AuthedRequest, res: Response) => {
      if (!verifyCsrf(req)) {
        return res.status(403).json({ error: 'Invalid request origin or missing security header.' });
      }
      const raw = loginActivityStore.getRawConfig();
      if (!raw.webhookUrl || !isValidAppsScriptWebhookUrl(raw.webhookUrl)) {
        return res.status(400).json({
          error: 'Automatic Google Sheets webhook is not configured yet.',
        });
      }

      const unsynced = loginActivityStore.getUnsyncedRecords();
      if (unsynced.length === 0) {
        return res.json({
          success: true,
          syncedCount: 0,
          failedCount: 0,
          message: 'All student login records are already synced.',
        });
      }

      let syncedCount = 0;
      let failedCount = 0;
      for (const rec of unsynced.slice(0, 50)) {
        const result = await pushLoginRecordToWebhook(rec);
        if (result.ok) syncedCount += 1;
        else failedCount += 1;
      }

      return res.json({
        success: failedCount === 0,
        syncedCount,
        failedCount,
        message:
          failedCount === 0
            ? `Successfully synced ${syncedCount} login record(s) to Google Sheets.`
            : `Synced ${syncedCount} record(s); ${failedCount} could not be delivered yet.`,
      });
    }
  );

  app.post(
    '/api/teacher/login-activity/sync-sheet',
    requireRole('TEACHER'),
    async (req: AuthedRequest, res: Response) => {
      if (!verifyCsrf(req)) {
        return res.status(403).json({ error: 'Invalid request origin or missing security header.' });
      }
      const authHeader = req.headers.authorization;
      const bearerToken =
        authHeader && authHeader.startsWith('Bearer ')
          ? authHeader.slice('Bearer '.length).trim()
          : '';

      if (!bearerToken) {
        return res.status(401).json({
          error: 'Please sign in with Google as Class Teacher first to sync directly to Google Sheets.',
        });
      }

      const config = loginActivityStore.getRawConfig();
      if (!config.spreadsheetId) {
        return res.status(400).json({
          error: 'Please save your existing Google Sheet URL or ID first.',
        });
      }

      const unsynced = loginActivityStore.getUnsyncedRecords();
      if (unsynced.length === 0) {
        return res.json({
          success: true,
          syncedCount: 0,
          message: 'All student login records are already synced to Google Sheets.',
        });
      }

      const spreadsheetId = config.spreadsheetId;
      const tabName = config.tabName || 'Student Logins';

      const sheetsFetch = async (url: string, init?: RequestInit) => {
        const response = await fetch(url, {
          ...init,
          headers: {
            Authorization: `Bearer ${bearerToken}`,
            'Content-Type': 'application/json',
            ...(init?.headers || {}),
          },
        });
        const text = await response.text().catch(() => '');
        let json: any = null;
        try {
          json = text ? JSON.parse(text) : null;
        } catch {
          json = null;
        }
        return { ok: response.ok, status: response.status, data: json };
      };

      try {
        // 1. Inspect existing spreadsheet without modifying existing tabs
        const meta = await sheetsFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=properties.title,sheets(properties(title))`
        );
        if (!meta.ok) {
          return res.status(meta.status === 401 ? 401 : 502).json({
            error:
              meta.data?.error?.message ||
              'Could not access the Google Sheet. Check the link and confirm your teacher Google account has edit access.',
          });
        }

        const existingTitles: string[] = (meta.data?.sheets || [])
          .map((s: any) => s?.properties?.title)
          .filter(Boolean);

        // 2. Create the target tab ONLY if it does not already exist
        if (!existingTitles.includes(tabName)) {
          const addRes = await sheetsFetch(
            `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
            {
              method: 'POST',
              body: JSON.stringify({
                requests: [
                  {
                    addSheet: {
                      properties: {
                        title: tabName,
                        gridProperties: { rowCount: 1000, columnCount: 10, frozenRowCount: 1 },
                      },
                    },
                  },
                ],
              }),
            }
          );
          if (!addRes.ok) {
            return res.status(502).json({
              error: addRes.data?.error?.message || `Could not create "${tabName}" worksheet tab.`,
            });
          }
        }

        // 3. Write header row ONLY if row 1 is completely empty (never overwrite existing rows)
        const headerRange = encodeURIComponent(`${quoteSheetName(tabName)}!1:1`);
        const headerCheck = await sheetsFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${headerRange}`
        );
        if (
          headerCheck.ok &&
          (!headerCheck.data?.values || headerCheck.data.values.length === 0)
        ) {
          await sheetsFetch(
            `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`${quoteSheetName(tabName)}!A1`)}?valueInputOption=RAW`,
            {
              method: 'PUT',
              body: JSON.stringify({ values: [Array.from(LOGIN_SHEET_HEADERS)] }),
            }
          );
        }

        // 4. Append unsynced rows ONLY (never overwrites previous login rows)
        const rows = unsynced.map(toSheetRow);
        const appendRange = encodeURIComponent(`${quoteSheetName(tabName)}!A:A`);
        const appendRes = await sheetsFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${appendRange}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
          {
            method: 'POST',
            body: JSON.stringify({ values: rows }),
          }
        );

        if (!appendRes.ok) {
          const errMsg = appendRes.data?.error?.message || 'Failed to append rows to Google Sheets.';
          loginActivityStore.markSyncStatus(
            unsynced.map((r) => r.id),
            'FAILED',
            errMsg
          );
          return res.status(502).json({ error: errMsg });
        }

        loginActivityStore.markSyncStatus(
          unsynced.map((r) => r.id),
          'SYNCED'
        );
        return res.json({
          success: true,
          syncedCount: unsynced.length,
          tabName,
          spreadsheetUrl: config.spreadsheetUrl,
          message: `Synced ${unsynced.length} student login record(s) to "${tabName}".`,
        });
      } catch (err: any) {
        return res.status(502).json({
          error: err?.message || 'Google Sheets sync failed. Student logins remain safely stored on the server.',
        });
      }
    }
  );

  app.get(
    '/api/teacher/login-activity/export/csv',
    requireRole('TEACHER'),
    (req: AuthedRequest, res: Response) => {
      const caller = req.authUser!;
      const allowedUserIds = isAdminUser(caller)
        ? undefined
        : new Set([caller.id, ...authStore.getAssignedStudentIdsForTeacher(caller.id)]);
      const { records } = loginActivityStore.listRecords({ limit: 1000, allowedUserIds });
      const escapeCsv = (val: unknown) => {
        const clean = sanitizeSheetCell(val).replace(/"/g, '""');
        return `"${clean}"`;
      };
      const headers = [
        ...LOGIN_SHEET_HEADERS,
        'Role',
        'Firebase UID',
        'Device Type',
        'Browser',
        'Sign-In Method',
      ];
      const lines = [
        headers.map(escapeCsv).join(','),
        ...records.map((r) =>
          [
            r.studentId,
            r.studentName,
            r.grade,
            r.email,
            r.loginDate,
            r.loginTime,
            r.status,
            r.role || 'STUDENT',
            r.firebaseUid || '',
            r.deviceType || 'desktop',
            r.browser || '',
            r.authProvider === 'google.com' ? 'Google' : 'Email',
          ]
            .map(escapeCsv)
            .join(',')
        ),
      ];
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="student-login-activity.csv"');
      return res.send(lines.join('\n'));
    }
  );

  // ==========================================
  // Teacher Single Permanent Locked Class Registration Code
  // ==========================================
  app.get('/api/teacher/class-code', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const caller = req.authUser!;
    const classCode = invitationStore.getOrCreatePermanentClassCode({
      teacherId: caller.id,
      teacherUid: caller.firebaseUid,
      teacherName: caller.name,
      grade: caller.grade || 'Class 5',
      section: caller.section || 'A',
    });
    const assignedStudents = authStore.getAssignedStudentsForTeacher(caller.id);
    const registeredParentsCount = authStore
      .listUsers()
      .filter(
        (u) =>
          u.role === 'PARENT' &&
          (u.assignedTeacherId === caller.id || (u.linkedTeacherIds || []).includes(caller.id))
      ).length;
    return res.json({
      classCode: { ...classCode, isLocked: true },
      registeredStudentsCount: assignedStudents.length,
      registeredParentsCount,
    });
  });

  app.put('/api/teacher/class-code', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const caller = req.authUser!;
    const grade: 'Class 3' | 'Class 4' | 'Class 5' =
      req.body?.grade === 'Class 3' || req.body?.grade === 'Class 4' || req.body?.grade === 'Class 5'
        ? req.body.grade
        : 'Class 5';
    const section = sanitizeSection(req.body?.section) || 'A';
    const customCode = typeof req.body?.customCode === 'string' ? req.body.customCode : undefined;
    const regenerate = Boolean(req.body?.regenerate);

    const result = invitationStore.setTeacherClassCode({
      teacherId: caller.id,
      teacherUid: caller.firebaseUid,
      teacherName: caller.name,
      grade,
      section,
      customCode,
      regenerate,
    });
    if (result.error || !result.classCode) {
      return res.status(result.statusCode || 400).json({ error: result.error || 'Could not save class registration code.' });
    }
    return res.json({ success: true, classCode: { ...result.classCode, isLocked: true } });
  });

  app.post('/api/teacher/class-code/status', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const caller = req.authUser!;
    const isActive = Boolean(req.body?.isActive);
    const result = invitationStore.setTeacherClassCodeActive(caller.id, isActive);
    if (result.error || !result.classCode) {
      return res.status(result.statusCode || 400).json({ error: result.error || 'Could not update class code status.' });
    }
    return res.json({ success: true, classCode: { ...result.classCode, isLocked: true } });
  });

  // Legacy individual invitation routes (individual code creation is disabled in favor of one common class code per teacher)
  app.get('/api/teacher/invitations', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const caller = req.authUser!;
    const invites = invitationStore.listForTeacher(caller.id, isAdminUser(caller));
    return res.json({ invitations: invites });
  });

  app.post('/api/teacher/invitations', requireRole('TEACHER'), (_req: AuthedRequest, res: Response) => {
    return res.status(410).json({
      error:
        'Individual student and parent codes are disabled. Each teacher uses one common class registration code via PUT /api/teacher/class-code.',
    });
  });

  app.post(
    '/api/teacher/invitations/:id/regenerate',
    requireRole('TEACHER'),
    (_req: AuthedRequest, res: Response) => {
      return res.status(410).json({
        error:
          'Individual student and parent codes are disabled. Update your common class registration code instead.',
      });
    }
  );

  app.post(
    '/api/teacher/invitations/:id/revoke',
    requireRole('TEACHER'),
    (_req: AuthedRequest, res: Response) => {
      return res.status(410).json({
        error:
          'Individual student and parent codes are disabled. Deactivate your common class registration code instead.',
      });
    }
  );

  // Shared helper for scoped, deduplicated, zero-secret Student List rows
  const STUDENT_LIST_HEADERS = [
    'Student Name',
    'Student Email',
    'Student UID',
    'Class',
    'Section',
    'Parent Name',
    'Parent Email',
    'Registration Status',
    'Email Verification Status',
    'Last Login Date',
  ];

  const buildScopedStudentListRows = (teacher: SafeUser): string[][] => {
    const assigned = authStore.getAssignedStudentsForTeacher(teacher.id);
    const seen = new Set<string>();
    const rows: string[][] = [];

    for (const stu of assigned) {
      if (seen.has(stu.id)) continue;
      seen.add(stu.id);
      const parents = authStore.getParentsForStudent(stu.id);
      const parentNames = parents.map((p) => p.name).join('; ') || '—';
      const parentEmails = parents.map((p) => p.email).join('; ') || '—';
      const regStatus =
        stu.registrationStatus || (stu.status === 'ACTIVE' ? 'ACTIVE' : 'PENDING_VERIFICATION');
      const verified =
        stu.emailVerified ?? stu.authProvider === 'google.com' ? 'Verified' : 'Pending Verification';
      const lastLogin = stu.lastLoginAt
        ? new Date(stu.lastLoginAt).toISOString().replace('T', ' ').slice(0, 19) + ' UTC'
        : 'Never';
      // Never include passwords, password hashes, invitation codes, or auth tokens
      rows.push([
        stu.name,
        stu.email,
        stu.firebaseUid || stu.id,
        stu.grade || 'Class 5',
        stu.section || 'A',
        parentNames,
        parentEmails,
        regStatus,
        verified,
        lastLogin,
      ]);
    }
    return rows;
  };

  app.get(
    '/api/teacher/students/export/csv',
    requireRole('TEACHER'),
    (req: AuthedRequest, res: Response) => {
      const caller = req.authUser!;
      const rows = buildScopedStudentListRows(caller);
      const escapeCsv = (val: unknown) => {
        const clean = sanitizeSheetCell(val).replace(/"/g, '""');
        return `"${clean}"`;
      };
      const lines = [
        STUDENT_LIST_HEADERS.map(escapeCsv).join(','),
        ...rows.map((row) => row.map(escapeCsv).join(',')),
      ];
      // UTF-8 BOM ensures clean display in Excel & Google Sheets import
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="my-student-list.csv"');
      return res.send('\uFEFF' + lines.join('\n'));
    }
  );

  app.post(
    '/api/teacher/students/export/google-sheet',
    requireRole('TEACHER'),
    async (req: AuthedRequest, res: Response) => {
      const caller = req.authUser!;
      const config = loginActivityStore.getRawConfig();
      if (!config.spreadsheetId) {
        return res.status(400).json({
          connected: false,
          error: 'No Google Sheet is connected yet. Connect a spreadsheet in Student Activity Monitoring or download the CSV/Excel file.',
        });
      }
      const authHeader = String(req.headers.authorization || '');
      const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!bearerToken) {
        return res.status(401).json({
          connected: false,
          requiresGoogleAuth: true,
          error: 'Please authorize Google Sheets access with your teacher Google account.',
        });
      }

      const spreadsheetId = config.spreadsheetId;
      const tabName = 'Student List';
      const rows = buildScopedStudentListRows(caller);
      const safeValues = [
        STUDENT_LIST_HEADERS.map((h) => sanitizeSheetCell(h)),
        ...rows.map((r) => r.map((c) => sanitizeSheetCell(c))),
      ];

      const sheetsFetch = async (url: string, init?: RequestInit) => {
        const response = await fetch(url, {
          ...init,
          headers: {
            Authorization: `Bearer ${bearerToken}`,
            'Content-Type': 'application/json',
            ...(init?.headers || {}),
          },
        });
        const text = await response.text().catch(() => '');
        let json: any = null;
        try {
          json = text ? JSON.parse(text) : null;
        } catch {
          json = null;
        }
        return { ok: response.ok, status: response.status, data: json };
      };

      try {
        const meta = await sheetsFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=properties.title,sheets(properties(title))`
        );
        if (!meta.ok) {
          return res.status(meta.status === 401 ? 401 : 502).json({
            error:
              meta.data?.error?.message ||
              'Could not access the connected Google Sheet. Check permissions and try again.',
          });
        }
        const existingTitles: string[] = (meta.data?.sheets || [])
          .map((s: any) => s?.properties?.title)
          .filter(Boolean);

        if (!existingTitles.includes(tabName)) {
          const addRes = await sheetsFetch(
            `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
            {
              method: 'POST',
              body: JSON.stringify({
                requests: [
                  {
                    addSheet: {
                      properties: {
                        title: tabName,
                        gridProperties: {
                          rowCount: Math.max(100, safeValues.length + 20),
                          columnCount: STUDENT_LIST_HEADERS.length,
                          frozenRowCount: 1,
                        },
                      },
                    },
                  },
                ],
              }),
            }
          );
          if (!addRes.ok) {
            return res.status(502).json({
              error: addRes.data?.error?.message || `Could not create "${tabName}" tab.`,
            });
          }
        }

        // Clear & rewrite ONLY the dedicated "Student List" tab (leaves "Student Logins" untouched)
        const clearRange = encodeURIComponent(`${quoteSheetName(tabName)}!A:Z`);
        await sheetsFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${clearRange}:clear`,
          { method: 'POST' }
        );
        const updateRange = encodeURIComponent(`${quoteSheetName(tabName)}!A1`);
        const putRes = await sheetsFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${updateRange}?valueInputOption=RAW`,
          {
            method: 'PUT',
            body: JSON.stringify({ values: safeValues }),
          }
        );
        if (!putRes.ok) {
          return res.status(502).json({
            error: putRes.data?.error?.message || 'Failed to update the Student List sheet.',
          });
        }

        return res.json({
          success: true,
          exportedCount: rows.length,
          tabName,
          spreadsheetUrl: config.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
          message: `Exported ${rows.length} assigned student(s) to the "${tabName}" tab in Google Sheets.`,
        });
      } catch (err: any) {
        return res.status(502).json({
          error: err?.message || 'Google Sheet export failed. You can still download the CSV/Excel file.',
        });
      }
    }
  );

  // ==========================================
  // BACKEND REST APIs FOR DATA COLLECTION
  // ==========================================

  // 1. Health Check
  app.get('/api/health', (req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'Numeracy GPS Data Collection Backend',
      version: '1.0.0',
      uptimeSeconds: Math.floor(process.uptime()),
      stats: {
        totalEventsCollected: collectedEvents.length,
        totalAttemptsCollected: collectedAttempts.length,
        syncedStudents: Object.keys(studentRecords).length,
      },
    });
  });

  const SENSITIVE_DETAIL_KEY_RE = /pass|token|secret|cookie|auth|credential|sessionkey/i;

  const sanitizeActivityDetails = (raw: unknown): Record<string, any> => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (SENSITIVE_DETAIL_KEY_RE.test(k)) continue;
      if (typeof v === 'string') out[k] = v.slice(0, 300);
      else if (typeof v === 'number' || typeof v === 'boolean' || v === null) out[k] = v;
      else if (typeof v === 'object' && v !== null) {
        try {
          const serialized = JSON.stringify(v);
          if (serialized.length <= 600) out[k] = JSON.parse(serialized);
        } catch {
          // Skip unserializable fields
        }
      }
    }
    return out;
  };

  const validOccurredIso = (raw: unknown): string => {
    if (typeof raw === 'string' && raw.trim()) {
      const parsed = new Date(raw);
      if (!Number.isNaN(parsed.getTime())) {
        // Reject timestamps > 10 minutes in the future or > 90 days old
        const delta = Date.now() - parsed.getTime();
        if (delta >= -10 * 60 * 1000 && delta <= 90 * 24 * 60 * 60 * 1000) {
          return parsed.toISOString();
        }
      }
    }
    return new Date().toISOString();
  };

  const upsertTelemetryEvent = (
    user: SafeUser,
    sessionId: string | undefined,
    payload: any
  ): { event: TelemetryEvent; isDuplicate: boolean } => {
    const clientEventId =
      typeof payload?.clientEventId === 'string' && payload.clientEventId.trim()
        ? payload.clientEventId.trim().slice(0, 120)
        : undefined;

    if (clientEventId) {
      const existing = collectedEvents.find(
        (e) => e.studentId === user.id && e.clientEventId === clientEventId
      );
      if (existing) {
        return { event: existing, isDuplicate: true };
      }
    }

    const eventType = String(payload?.eventType || '').trim().slice(0, 80);
    const occurredAt = validOccurredIso(payload?.occurredAt);
    const allowedStatuses = new Set([
      'STARTED',
      'COMPLETED',
      'ATTEMPTED',
      'IN_PROGRESS',
      'EARNED',
      'UPDATED',
    ]);
    const rawStatus = typeof payload?.completionStatus === 'string'
      ? payload.completionStatus.toUpperCase()
      : '';
    const completionStatus = allowedStatuses.has(rawStatus)
      ? (rawStatus as TelemetryEvent['completionStatus'])
      : undefined;

    const eventRecord: TelemetryEvent = {
      id: `evt-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      clientEventId,
      sessionId: typeof sessionId === 'string' ? sessionId : undefined,
      studentId: user.id,
      studentName: user.name,
      grade: user.grade || 'Class 5',
      eventType,
      activityName:
        typeof payload?.activityName === 'string' && payload.activityName.trim()
          ? payload.activityName.trim().slice(0, 160)
          : undefined,
      skillId:
        typeof payload?.skillId === 'string' && payload.skillId.trim()
          ? payload.skillId.trim().slice(0, 80)
          : undefined,
      result:
        typeof payload?.result === 'string' && payload.result.trim()
          ? payload.result.trim().slice(0, 120)
          : undefined,
      completionStatus,
      syncedFromOffline: Boolean(payload?.syncedFromOffline),
      details: sanitizeActivityDetails(payload?.details),
      occurredAt,
      timestamp: occurredAt,
    };

    collectedEvents.unshift(eventRecord);
    if (collectedEvents.length > 5000) {
      collectedEvents.pop();
    }
    if (user.role === 'STUDENT') {
      loginActivityStore.recordSessionActivity({
        studentId: user.id,
        sessionId,
        at: new Date().toISOString(),
      });
    }
    return { event: eventRecord, isDuplicate: false };
  };

  const upsertQuestionAttempt = (
    user: SafeUser,
    sessionId: string | undefined,
    payload: any
  ): { attempt: QuestionAttemptRecord; isDuplicate: boolean } => {
    const clientAttemptId =
      typeof payload?.clientAttemptId === 'string' && payload.clientAttemptId.trim()
        ? payload.clientAttemptId.trim().slice(0, 120)
        : undefined;

    if (clientAttemptId) {
      const existing = collectedAttempts.find(
        (a) => a.studentId === user.id && a.clientAttemptId === clientAttemptId
      );
      if (existing) {
        return { attempt: existing, isDuplicate: true };
      }
    }

    const isCorrect = Boolean(payload?.isCorrect);
    const safeCredits = isCorrect
      ? Math.min(100, Math.max(0, Math.round(Number(payload?.creditsAwarded) || 0)))
      : 0;
    const occurredAt = validOccurredIso(payload?.occurredAt);
    const skillId = String(payload?.skillId || '').trim().slice(0, 80);

    const attemptRecord: QuestionAttemptRecord = {
      id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      clientAttemptId,
      sessionId: typeof sessionId === 'string' ? sessionId : undefined,
      studentId: user.id,
      studentName: user.name,
      skillId,
      attemptType: payload?.attemptType || 'PRACTICE',
      questionId:
        typeof payload?.questionId === 'string' ? payload.questionId.slice(0, 100) : undefined,
      questionPrompt:
        typeof payload?.questionPrompt === 'string'
          ? payload.questionPrompt.slice(0, 240)
          : 'Math Problem',
      selectedAnswer: payload?.selectedAnswer,
      correctAnswer: payload?.correctAnswer,
      isCorrect,
      scoreChange: Number(payload?.scoreChange) || 0,
      creditsAwarded: safeCredits,
      timeSpentMs: Math.max(0, Number(payload?.timeSpentMs) || 0),
      syncedFromOffline: Boolean(payload?.syncedFromOffline),
      occurredAt,
      timestamp: occurredAt,
    };

    collectedAttempts.unshift(attemptRecord);
    if (collectedAttempts.length > 5000) {
      collectedAttempts.pop();
    }

    if (safeCredits > 0 && studentRecords[attemptRecord.studentId]) {
      const currentCredits = Math.max(
        0,
        Math.round(Number(studentRecords[attemptRecord.studentId].creditPoints) || 0)
      );
      studentRecords[attemptRecord.studentId].creditPoints = currentCredits + safeCredits;
      studentRecords[attemptRecord.studentId].updatedAt = attemptRecord.timestamp;
    }

    collectedEvents.unshift({
      id: `evt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}-att`,
      clientEventId: clientAttemptId ? `evt-for-${clientAttemptId}` : undefined,
      sessionId: typeof sessionId === 'string' ? sessionId : undefined,
      studentId: attemptRecord.studentId,
      studentName: attemptRecord.studentName,
      grade: user.grade || 'Class 5',
      eventType: isCorrect ? 'QUESTION_CORRECT' : 'QUESTION_INCORRECT',
      activityName: attemptRecord.questionPrompt,
      skillId,
      result: isCorrect
        ? safeCredits > 0
          ? `Correct (+${safeCredits} pts)`
          : 'Correct'
        : 'Needs Retry',
      completionStatus: 'ATTEMPTED',
      syncedFromOffline: attemptRecord.syncedFromOffline,
      details: {
        attemptType: attemptRecord.attemptType,
        creditsAwarded: attemptRecord.creditsAwarded,
        scoreChange: attemptRecord.scoreChange,
      },
      occurredAt,
      timestamp: attemptRecord.timestamp,
    });
    if (collectedEvents.length > 5000) {
      collectedEvents.pop();
    }

    loginActivityStore.recordSessionActivity({
      studentId: user.id,
      sessionId,
      at: new Date().toISOString(),
    });
    return { attempt: attemptRecord, isDuplicate: false };
  };

  // 2. Telemetry Event Collection Endpoint (Authenticated, idempotent)
  app.post('/api/telemetry/event', requireAuth, (req: AuthedRequest, res: Response) => {
    try {
      const { eventType } = req.body || {};
      if (!eventType || typeof eventType !== 'string') {
        return res.status(400).json({ error: 'Missing required field: eventType' });
      }

      const { event, isDuplicate } = upsertTelemetryEvent(
        req.authUser!,
        req.authSessionId,
        req.body
      );
      if (!isDuplicate) persistAppData();

      return res.status(isDuplicate ? 200 : 201).json({
        success: true,
        duplicate: isDuplicate,
        message: isDuplicate
          ? 'Duplicate event ignored safely'
          : 'Telemetry event recorded successfully',
        event,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Internal Server Error' });
    }
  });

  // 3. Question Attempt & Learning Action Collection Endpoint (Student-scoped, idempotent)
  app.post('/api/telemetry/attempt', requireRole('STUDENT'), (req: AuthedRequest, res: Response) => {
    try {
      const { skillId, isCorrect } = req.body || {};
      if (!skillId || isCorrect === undefined) {
        return res.status(400).json({ error: 'Missing required fields: skillId, isCorrect' });
      }

      const { attempt, isDuplicate } = upsertQuestionAttempt(
        req.authUser!,
        req.authSessionId,
        req.body
      );
      if (!isDuplicate) persistAppData();

      return res.status(isDuplicate ? 200 : 201).json({
        success: true,
        duplicate: isDuplicate,
        message: isDuplicate
          ? 'Duplicate attempt ignored safely'
          : 'Question attempt recorded successfully',
        attempt,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Internal Server Error' });
    }
  });

  // 3b. Offline Queue Batch Sync Endpoint (Student-scoped, idempotent)
  app.post('/api/telemetry/batch', requireRole('STUDENT'), (req: AuthedRequest, res: Response) => {
    try {
      const items = Array.isArray(req.body?.items) ? req.body.items.slice(0, 100) : [];
      const syncedIds: string[] = [];
      const duplicateIds: string[] = [];
      const failedIds: string[] = [];
      let dirty = false;

      for (const item of items) {
        const itemId = typeof item?.id === 'string' ? item.id.slice(0, 120) : '';
        if (!itemId) continue;
        try {
          if (item.kind === 'EVENT' && item.payload?.eventType) {
            const { isDuplicate } = upsertTelemetryEvent(req.authUser!, req.authSessionId, {
              ...item.payload,
              clientEventId: item.payload.clientEventId || itemId,
              occurredAt: item.occurredAt || item.payload.occurredAt,
              syncedFromOffline: true,
            });
            if (isDuplicate) duplicateIds.push(itemId);
            else {
              syncedIds.push(itemId);
              dirty = true;
            }
          } else if (
            item.kind === 'ATTEMPT' &&
            item.payload?.skillId &&
            item.payload?.isCorrect !== undefined
          ) {
            const { isDuplicate } = upsertQuestionAttempt(req.authUser!, req.authSessionId, {
              ...item.payload,
              clientAttemptId: item.payload.clientAttemptId || itemId,
              occurredAt: item.occurredAt || item.payload.occurredAt,
              syncedFromOffline: true,
            });
            if (isDuplicate) duplicateIds.push(itemId);
            else {
              syncedIds.push(itemId);
              dirty = true;
            }
          } else {
            failedIds.push(itemId);
          }
        } catch {
          failedIds.push(itemId);
        }
      }

      if (dirty) persistAppData();
      return res.json({
        success: true,
        syncedIds,
        duplicateIds,
        failedIds,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Batch sync failed' });
    }
  });

  // 4. Student State Synchronization Endpoint (Strictly own student record only)
  app.post('/api/students/sync', requireRole('STUDENT'), (req: AuthedRequest, res: Response) => {
    try {
      const student = req.body;
      if (!student || typeof student !== 'object') {
        return res.status(400).json({ error: 'Missing valid student payload' });
      }

      // Server always enforces the authenticated student's own ID, name & registered class
      const ownerId = req.authUser!.id;
      const safeCredits = Math.max(0, Math.round(Number(student.creditPoints) || 0));
      const safeCompleted = Math.max(0, Math.round(Number(student.completedActivitiesCount) || 0));
      const nowIso = new Date().toISOString();
      studentRecords[ownerId] = {
        id: ownerId,
        name: req.authUser!.name,
        grade: req.authUser!.grade || normalizeGrade(student.grade),
        language: student.language || req.authUser!.language || 'English',
        activeSkillId: student.activeSkillId || 'place-val',
        creditPoints: safeCredits,
        completedActivitiesCount: safeCompleted,
        skills: student.skills || {},
        lastActive: 'Just now',
        updatedAt: nowIso,
      };
      persistAppData();
      loginActivityStore.recordSessionActivity({
        studentId: ownerId,
        sessionId: req.authSessionId,
        at: nowIso,
      });

      return res.json({
        success: true,
        message: 'Student state synchronized successfully',
        student: studentRecords[ownerId],
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Internal Server Error' });
    }
  });

  // Read-only assigned teacher info for the authenticated Student (no private teacher PII)
  app.get('/api/student/my-teacher', requireRole('STUDENT'), (req: AuthedRequest, res: Response) => {
    const student = authStore.getUserById(req.authUser!.id) || req.authUser!;
    const teacher = authStore.getTeacherForStudent(student.id);
    const teacherName = teacher?.name || student.assignedTeacherName || null;
    const teacherUid = teacher?.firebaseUid || student.assignedTeacherUid || null;
    return res.json({
      assigned: Boolean(teacher || teacherName || student.assignedTeacherId),
      teacherName,
      teacherUid,
      grade: student.grade || 'Class 5',
      section: student.section || null,
    });
  });

  // Read-only profile relationship summary for the authenticated Student (no private tokens or passwords)
  app.get('/api/student/my-profile-details', requireRole('STUDENT'), (req: AuthedRequest, res: Response) => {
    const student = authStore.getUserById(req.authUser!.id) || req.authUser!;
    const teacher = authStore.getTeacherForStudent(student.id);
    const parentIds = Array.isArray(student.linkedParentIds) ? student.linkedParentIds : [];
    const linkedParents = parentIds
      .map((pid) => authStore.getUserById(pid))
      .filter((p): p is NonNullable<typeof p> => Boolean(p && p.role === 'PARENT'))
      .map((p) => ({
        id: p.id,
        username: p.username || null,
        name: p.name,
        email: p.email,
        status: p.status,
      }));
    return res.json({
      studentId: student.id,
      firebaseUid: student.firebaseUid || null,
      username: student.username || null,
      grade: student.grade || 'Class 5',
      section: student.section || null,
      assignedTeacher: teacher || student.assignedTeacherName || student.assignedTeacherUid
        ? {
            id: teacher?.id || student.assignedTeacherId || null,
            uid: teacher?.firebaseUid || student.assignedTeacherUid || null,
            name: teacher?.name || student.assignedTeacherName || 'Class Teacher',
          }
        : null,
      linkedParents,
    });
  });

  // Read-only profile relationship summary for the authenticated Parent (strictly linked children only)
  app.get('/api/parent/my-profile-details', requireRole('PARENT'), (req: AuthedRequest, res: Response) => {
    const parent = authStore.getUserById(req.authUser!.id) || req.authUser!;
    const linkedIds = Array.isArray(parent.linkedStudentIds) ? parent.linkedStudentIds : [];
    const linkedChildren = linkedIds
      .map((sid) => authStore.getUserById(sid))
      .filter((s): s is NonNullable<typeof s> => Boolean(s && s.role === 'STUDENT'))
      .map((s) => {
        const assignedTeacher = authStore.getTeacherForStudent(s.id);
        return {
          id: s.id,
          uid: s.firebaseUid || null,
          username: s.username || null,
          name: s.name,
          email: s.email,
          grade: s.grade || null,
          section: s.section || null,
          status: s.status,
          assignedTeacherName: assignedTeacher?.name || s.assignedTeacherName || null,
          assignedTeacherUid: assignedTeacher?.firebaseUid || s.assignedTeacherUid || null,
        };
      });

    const firstTeacherFromChild = linkedChildren.find((c) => c.assignedTeacherName || c.assignedTeacherUid);
    const directTeacher =
      parent.assignedTeacherId ? authStore.getUserById(parent.assignedTeacherId) : null;
    const assignedTeacher =
      directTeacher || parent.assignedTeacherName || parent.assignedTeacherUid || firstTeacherFromChild
        ? {
            id: directTeacher?.id || parent.assignedTeacherId || null,
            uid:
              directTeacher?.firebaseUid ||
              parent.assignedTeacherUid ||
              firstTeacherFromChild?.assignedTeacherUid ||
              null,
            name:
              directTeacher?.name ||
              parent.assignedTeacherName ||
              firstTeacherFromChild?.assignedTeacherName ||
              'Class Teacher',
          }
        : null;

    const pendingLinkRequestsCount = authStore
      .listAllLinkRequests()
      .filter((r) => r.parentId === parent.id && r.status === 'PENDING').length;

    return res.json({
      parentId: parent.id,
      firebaseUid: parent.firebaseUid || null,
      username: parent.username || null,
      phone: parent.phone || null,
      photoURL: parent.photoURL || null,
      section: parent.section || null,
      assignedTeacher,
      linkedChildren,
      pendingLinkRequestsCount,
    });
  });

  // Read-only profile relationship summary for the authenticated Class Teacher (strictly assigned students only)
  app.get('/api/teacher/my-profile-details', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const teacher = authStore.getUserById(req.authUser!.id) || req.authUser!;
    const classCode = invitationStore.getOrCreatePermanentClassCode({
      teacherId: teacher.id,
      teacherUid: teacher.firebaseUid,
      teacherName: teacher.name,
      grade: teacher.grade || 'Class 5',
      section: teacher.section || 'A',
    });
    const assignedStudentUsers = authStore.getAssignedStudentsForTeacher(teacher.id);
    const assignedStudentIds = new Set(assignedStudentUsers.map((s) => s.id));
    const allUsers = authStore.listUsers();

    const assignedStudents = assignedStudentUsers.map((s) => {
      const parentIds = new Set(Array.isArray(s.linkedParentIds) ? s.linkedParentIds : []);
      const linkedParents = allUsers
        .filter((u) => u.role === 'PARENT' && (parentIds.has(u.id) || u.linkedStudentIds.includes(s.id)))
        .map((p) => ({
          id: p.id,
          username: p.username || null,
          name: p.name,
          email: p.email,
        }));
      return {
        id: s.id,
        uid: s.firebaseUid || null,
        username: s.username || null,
        name: s.name,
        email: s.email,
        grade: s.grade || null,
        section: s.section || null,
        status: s.status,
        parents: linkedParents,
      };
    });

    const linkedParentIds = new Set<string>();
    allUsers.forEach((u) => {
      if (
        u.role === 'PARENT' &&
        (u.assignedTeacherId === teacher.id ||
          (u.linkedTeacherIds || []).includes(teacher.id) ||
          u.linkedStudentIds.some((sid) => assignedStudentIds.has(sid)))
      ) {
        linkedParentIds.add(u.id);
      }
    });

    return res.json({
      teacherId: teacher.id,
      firebaseUid: teacher.firebaseUid || null,
      username: teacher.username || null,
      phone: teacher.phone || null,
      photoURL: teacher.photoURL || null,
      isAdmin: Boolean(teacher.isAdmin),
      grade: classCode?.grade || teacher.grade || null,
      section: classCode?.section || teacher.section || null,
      classCode: classCode
        ? {
            code: classCode.code,
            grade: classCode.grade,
            section: classCode.section,
            isActive: Boolean(classCode.isActive),
            isLocked: true,
          }
        : null,
      assignedStudents,
      linkedParentsCount: linkedParentIds.size,
    });
  });

  // 5. Retrieve Individual Student Profile & Telemetry (Ownership & teacher assignment enforced)
  app.get('/api/students/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const requestedId = req.params.id;
    const caller = req.authUser!;

    if (caller.role === 'STUDENT' && caller.id !== requestedId) {
      return res.status(403).json({ error: 'Students can only access their own learning record.' });
    }
    if (caller.role === 'PARENT' && !caller.linkedStudentIds.includes(requestedId)) {
      return res.status(403).json({ error: 'Parents can only access their linked child’s record.' });
    }
    if (caller.role === 'TEACHER' && !canTeacherAccessStudent(caller, requestedId)) {
      return res.status(403).json({ error: 'Teachers can only access students assigned to them.' });
    }

    const student = studentRecords[requestedId];
    if (!student) {
      return res.status(404).json({ error: 'Student not found in backend store' });
    }

    const studentAttempts = collectedAttempts.filter((a) => a.studentId === requestedId);
    const studentEvents = collectedEvents.filter((e) => e.studentId === requestedId);

    const totalAttempts = studentAttempts.length;
    const correctCount = studentAttempts.filter((a) => a.isCorrect).length;
    const accuracyRate = totalAttempts > 0 ? Math.round((correctCount / totalAttempts) * 100) : 0;

    return res.json({
      student,
      metrics: {
        totalAttempts,
        correctCount,
        accuracyRate,
        eventsCount: studentEvents.length,
      },
      recentAttempts: studentAttempts.slice(0, 20),
    });
  });

  // 6. Aggregated Analytics & Data Collection Overview (Scoped to assigned students)
  app.get('/api/data/overview', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const allowedIds = getScopedStudentIdsForTeacher(req.authUser!, true);
    const scopedAttempts = collectedAttempts.filter((a) => allowedIds.has(a.studentId));
    const scopedEvents = collectedEvents.filter((e) => allowedIds.has(e.studentId));
    const scopedStudents = Object.values(studentRecords).filter((s) => allowedIds.has(s.id));

    const totalAttempts = scopedAttempts.length;
    const correctAttempts = scopedAttempts.filter((a) => a.isCorrect).length;
    const accuracy = totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 0;

    const skillStats: Record<string, { total: number; correct: number; incorrect: number }> = {};
    scopedAttempts.forEach((att) => {
      if (!skillStats[att.skillId]) {
        skillStats[att.skillId] = { total: 0, correct: 0, incorrect: 0 };
      }
      skillStats[att.skillId].total += 1;
      if (att.isCorrect) {
        skillStats[att.skillId].correct += 1;
      } else {
        skillStats[att.skillId].incorrect += 1;
      }
    });

    const totalCreditsDistributed = scopedAttempts.reduce(
      (sum, att) => sum + (att.creditsAwarded || 0),
      0
    );

    const eventCounts: Record<string, number> = {};
    scopedEvents.forEach((e) => {
      eventCounts[e.eventType] = (eventCounts[e.eventType] || 0) + 1;
    });

    return res.json({
      summary: {
        totalEvents: scopedEvents.length,
        totalAttempts,
        correctAttempts,
        accuracyPercent: accuracy,
        totalCreditsDistributed,
        activeLearnersCount: scopedStudents.length,
      },
      skillBreakdown: skillStats,
      eventBreakdown: eventCounts,
      recentAttempts: scopedAttempts.slice(0, 15),
      recentEvents: scopedEvents.slice(0, 15),
    });
  });

  // 7. List Collected Attempts (Scoped to assigned students)
  app.get('/api/data/attempts', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const allowedIds = getScopedStudentIdsForTeacher(req.authUser!, true);
    let results = collectedAttempts.filter((a) => allowedIds.has(a.studentId));
    const { skillId, isCorrect, attemptType, limit } = req.query;

    if (skillId) {
      results = results.filter((a) => a.skillId === skillId);
    }
    if (isCorrect !== undefined) {
      const boolCorrect = isCorrect === 'true';
      results = results.filter((a) => a.isCorrect === boolCorrect);
    }
    if (attemptType) {
      results = results.filter((a) => a.attemptType === attemptType);
    }

    const maxLimit = limit ? Math.min(Number(limit), 500) : 100;
    return res.json({
      count: results.length,
      attempts: results.slice(0, maxLimit),
    });
  });

  // 8. List Collected Events (Scoped to assigned students)
  app.get('/api/data/events', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const allowedIds = getScopedStudentIdsForTeacher(req.authUser!, true);
    let results = collectedEvents.filter((e) => allowedIds.has(e.studentId));
    const { eventType, skillId, limit } = req.query;

    if (eventType) {
      results = results.filter((e) => e.eventType === eventType);
    }
    if (skillId) {
      results = results.filter((e) => e.skillId === skillId);
    }

    const maxLimit = limit ? Math.min(Number(limit), 500) : 100;
    return res.json({
      count: results.length,
      events: results.slice(0, maxLimit),
    });
  });

  // 9. Full JSON Export Endpoint (Scoped to assigned students)
  app.get('/api/data/export/json', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const allowedIds = getScopedStudentIdsForTeacher(req.authUser!, false);
    const scopedStudentsMap: Record<string, StudentStateRecord> = {};
    for (const [id, rec] of Object.entries(studentRecords)) {
      if (allowedIds.has(id)) scopedStudentsMap[id] = rec;
    }
    const scopedAttempts = collectedAttempts.filter((a) => allowedIds.has(a.studentId));
    const scopedEvents = collectedEvents.filter((e) => allowedIds.has(e.studentId));

    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="numeracy_gps_dataset_${Date.now()}.json"`
    );
    return res.json({
      exportedAt: new Date().toISOString(),
      service: 'Numeracy GPS Analytics & Data Pipeline',
      dataset: {
        students: scopedStudentsMap,
        questionAttempts: scopedAttempts,
        telemetryEvents: scopedEvents,
      },
    });
  });

  // 10. CSV Export Endpoint (Scoped to assigned students)
  app.get('/api/data/export/csv', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const allowedIds = getScopedStudentIdsForTeacher(req.authUser!, false);
    const scopedAttempts = collectedAttempts.filter((a) => allowedIds.has(a.studentId));

    const headers = [
      'AttemptID',
      'Timestamp',
      'StudentID',
      'StudentName',
      'SkillID',
      'AttemptType',
      'QuestionPrompt',
      'SelectedAnswer',
      'CorrectAnswer',
      'IsCorrect',
      'ScoreChange',
      'CreditsAwarded',
      'TimeSpentMs',
    ];

    const rows = scopedAttempts.map((a) => [
      a.id,
      `"${a.timestamp}"`,
      `"${a.studentId}"`,
      `"${a.studentName || 'Learner'}"`,
      `"${a.skillId}"`,
      `"${a.attemptType}"`,
      `"${(a.questionPrompt || '').replace(/"/g, '""')}"`,
      `"${String(a.selectedAnswer).replace(/"/g, '""')}"`,
      `"${String(a.correctAnswer).replace(/"/g, '""')}"`,
      a.isCorrect ? '1' : '0',
      a.scoreChange,
      a.creditsAwarded,
      a.timeSpentMs || 0,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="numeracy_gps_attempts_${Date.now()}.csv"`
    );
    return res.send(csvContent);
  });

  // 11. Clear Data / Reset (Authorized Administrator ONLY)
  app.post('/api/data/clear', requireAdminTeacher, (_req: AuthedRequest, res: Response) => {
    collectedEvents.length = 0;
    collectedAttempts.length = 0;
    persistAppData();
    return res.json({ success: true, message: 'Collected dataset cleared successfully' });
  });

  // ==========================================
  // SECURE TEACHER-TO-STUDENT CHEERS & APPRECIATION APIs
  // ==========================================

  app.get('/api/teacher/cheers/presets', requireRole('TEACHER'), (_req: AuthedRequest, res: Response) => {
    return res.json({ presets: PREDEFINED_CHEERS });
  });

  app.get('/api/teacher/cheers', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const caller = req.authUser!;
    const studentIdFilter =
      typeof req.query.studentId === 'string' && req.query.studentId.trim()
        ? req.query.studentId.trim()
        : undefined;
    if (studentIdFilter && !canTeacherAccessStudent(caller, studentIdFilter)) {
      return res.status(403).json({ error: 'Access denied. Student is not assigned to you.' });
    }
    const assignedIds = new Set(authStore.getAssignedStudentIdsForTeacher(caller.id));
    const cheers = cheersStore
      .listByTeacher(caller.id, studentIdFilter)
      .filter((c) => isAdminUser(caller) || assignedIds.has(c.studentId));
    return res.json({ cheers });
  });

  app.post('/api/teacher/cheers', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const teacher = authStore.getUserById(req.authUser!.id);
    if (!teacher || teacher.role !== 'TEACHER' || teacher.status !== 'ACTIVE') {
      return res.status(403).json({ error: 'Only active Class Teachers can send cheers.' });
    }

    const studentId = typeof req.body?.studentId === 'string' ? req.body.studentId.trim() : '';
    if (!studentId) {
      return res.status(400).json({ error: 'Please select a student to cheer.' });
    }

    const student = authStore.getUserById(studentId);
    if (!student || student.role !== 'STUDENT' || student.status !== 'ACTIVE') {
      return res.status(404).json({ error: 'Selected student account was not found or is inactive.' });
    }

    if (!canTeacherAccessStudent(req.authUser!, student.id)) {
      return res.status(403).json({
        error: 'Access denied. You can only send cheers to students assigned to you.',
      });
    }

    const presetId = typeof req.body?.presetId === 'string' ? req.body.presetId.trim() : undefined;
    const customMessage =
      typeof req.body?.customMessage === 'string' ? req.body.customMessage : undefined;

    const result = cheersStore.createCheer({
      teacherId: teacher.id,
      teacherName: teacher.name,
      studentId: student.id,
      studentName: student.name,
      studentGrade: student.grade || 'Class 5',
      presetId,
      customMessage,
    });

    if (result.error || !result.cheer) {
      return res.status(400).json({ error: result.error || 'Could not send cheer.' });
    }

    return res.status(201).json({ success: true, cheer: result.cheer });
  });

  app.get('/api/student/cheers', requireRole('STUDENT'), (req: AuthedRequest, res: Response) => {
    const cheers = cheersStore.listForStudent(req.authUser!.id);
    const unreadCount = cheers.filter((c) => !c.read).length;
    return res.json({ cheers, unreadCount });
  });

  app.post(
    '/api/student/cheers/:id/read',
    requireRole('STUDENT'),
    (req: AuthedRequest, res: Response) => {
      const cheerId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
      const result = cheersStore.markAsRead(cheerId, req.authUser!.id);
      if (result.error || !result.cheer) {
        return res.status(404).json({ error: result.error || 'Cheer not found.' });
      }
      return res.json({ success: true, cheer: result.cheer });
    }
  );

  app.get(
    '/api/parent/children/:studentId/cheers',
    requireRole('PARENT'),
    (req: AuthedRequest, res: Response) => {
      const studentId = typeof req.params.studentId === 'string' ? req.params.studentId.trim() : '';
      const parent = authStore.getUserById(req.authUser!.id);
      if (!parent || parent.role !== 'PARENT' || !parent.linkedStudentIds.includes(studentId)) {
        return res.status(403).json({
          error: 'Access denied. You can only view cheers for your verified linked child.',
        });
      }
      const student = authStore.getUserById(studentId);
      if (!student || student.role !== 'STUDENT') {
        return res.status(404).json({ error: 'Student account not found.' });
      }
      const cheers = cheersStore.listForStudent(student.id);
      return res.json({ cheers });
    }
  );

  // ==========================================
  // CLASS RANKING ENDPOINTS (Privacy-Safe, No Other Students' PII)
  // ==========================================
  app.get('/api/student/rank', requireRole('STUDENT'), (req: AuthedRequest, res: Response) => {
    const rankMap = computeClassRankingMap();
    const myRank = rankMap.get(req.authUser!.id);
    if (!myRank) {
      return res.status(404).json({ error: 'Ranking data is not available yet.' });
    }
    return res.json({ rank: myRank });
  });

  app.get(
    '/api/parent/children/:studentId/rank',
    requireRole('PARENT'),
    (req: AuthedRequest, res: Response) => {
      const studentId = typeof req.params.studentId === 'string' ? req.params.studentId.trim() : '';
      const parent = authStore.getUserById(req.authUser!.id);
      if (!parent || parent.role !== 'PARENT' || !parent.linkedStudentIds.includes(studentId)) {
        return res.status(403).json({
          error: 'Access denied. You can only view ranking for your verified linked child.',
        });
      }
      const student = authStore.getUserById(studentId);
      if (!student || student.role !== 'STUDENT') {
        return res.status(404).json({ error: 'Student account not found.' });
      }
      const rankMap = computeClassRankingMap();
      const childRank = rankMap.get(student.id);
      if (!childRank) {
        return res.status(404).json({ error: 'Ranking data is not available yet.' });
      }
      return res.json({ rank: childRank });
    }
  );

  // ==========================================
  // STUDENT SESSION HEARTBEAT & UNEXPECTED DISCONNECT ENDPOINTS
  // ==========================================
  app.post(
    '/api/student/session/heartbeat',
    requireRole('STUDENT'),
    (req: AuthedRequest, res: Response) => {
      const updated = loginActivityStore.touchSessionHeartbeat({
        studentId: req.authUser!.id,
        sessionId: req.authSessionId,
      });
      return res.json({
        success: true,
        sessionStatus: updated?.sessionStatus || 'ACTIVE',
        lastActiveAt: updated?.lastActiveAt || new Date().toISOString(),
      });
    }
  );

  // Called via navigator.sendBeacon on pagehide/beforeunload (never sets logoutAt!)
  app.post('/api/student/session/disconnect', (req: Request, res: Response) => {
    const origin = req.headers.origin;
    const expectedHosts = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean);
    const hasCustomHeader = req.headers['x-requested-with'] === 'LearningGPS';
    if (!hasCustomHeader && origin && expectedHosts.length > 0) {
      try {
        const originHost = new URL(origin).host.toLowerCase();
        if (!expectedHosts.includes(originHost)) {
          return res.status(403).json({ error: 'Invalid origin' });
        }
      } catch {
        return res.status(403).json({ error: 'Invalid origin' });
      }
    }
    const verified = verifySessionFromReq(req);
    if (!verified || verified.user.role !== 'STUDENT') {
      return res.status(204).end();
    }
    loginActivityStore.markSessionDisconnected({
      studentId: verified.user.id,
      sessionId: verified.session.sessionId,
    });
    return res.status(204).end();
  });

  // ==========================================
  // TEACHER-ONLY STUDENT ACTIVITY MONITORING ENDPOINTS
  // ==========================================
  const INACTIVE_THRESHOLD_MS = 24 * 60 * 60 * 1000; // 24 hours without activity

  const formatFriendlyEventTitle = (evt: TelemetryEvent): string => {
    const name = evt.activityName || (evt.skillId ? evt.skillId.replace(/-/g, ' ') : 'Activity');
    switch (evt.eventType) {
      case 'LESSON_OPENED':
      case 'LESSON_STARTED':
        return `Opened ${name}`;
      case 'LESSON_COMPLETED':
        return `Completed lesson: ${name}`;
      case 'DIAGNOSTIC_EVALUATION_COMPLETED':
      case 'DIAGNOSTIC_COMPLETED':
        return `Completed skill check (${name})`;
      case 'QUESTION_CORRECT':
        return `Answered correctly: ${name}`;
      case 'QUESTION_INCORRECT':
        return `Attempted question: ${name}`;
      case 'QUIZ_COMPLETED':
      case 'QUIZ_SCORED':
        return evt.result ? `Quiz completed — ${evt.result}` : `Completed quiz: ${name}`;
      case 'MATH_PUZZLE_ATTEMPTED':
      case 'PUZZLE_ATTEMPTED':
        return `Attempted Maths puzzle: ${name}`;
      case 'MATH_PUZZLE_SOLVED':
      case 'PUZZLE_SOLVED':
        return `Completed Maths puzzle: ${name}`;
      case 'POINTS_EARNED':
        return evt.result ? `Earned ${evt.result}` : `Earned points (${name})`;
      case 'ACHIEVEMENT_RECEIVED':
      case 'SKILL_MASTERED':
        return `Achievement earned: ${name}`;
      case 'SUBJECT_SWITCHED':
        return `Switched subject to ${evt.details?.activeSubject === 'ENGLISH' ? 'English' : 'Maths'}`;
      case 'PROGRESS_UPDATED':
        return `Progress updated (${name})`;
      default:
        return evt.activityName || evt.eventType.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
    }
  };

  app.get(
    '/api/teacher/monitoring/overview',
    requireRole('TEACHER'),
    (req: AuthedRequest, res: Response) => {
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const gradeFilter = typeof req.query.grade === 'string' ? req.query.grade.trim() : '';
      const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';
      const nowMs = Date.now();

      const caller = req.authUser!;
      const allStudents = authStore
        .getAssignedStudentsForTeacher(caller.id)
        .filter((s) => s.status === 'ACTIVE');
      const assignedIds = new Set(allStudents.map((s) => s.id));
      const rankMap = computeClassRankingMap();

      const items = allStudents.map((stu) => {
        const summary = computeStudentSummary(stu);
        const loginRecords = loginActivityStore.getRecordsForStudent(stu.id, 100);
        const latestLogin = loginRecords[0] || null;
        const events = collectedEvents.filter((e) => e.studentId === stu.id);
        const attempts = collectedAttempts.filter((a) => a.studentId === stu.id);
        const offlineSyncedCount = events.filter((e) => e.syncedFromOffline).length;

        const lastConfirmedActivityAt =
          events[0]?.occurredAt || events[0]?.timestamp || latestLogin?.lastConfirmedActivityAt || null;
        const lastActiveAt =
          latestLogin?.lastActiveAt || lastConfirmedActivityAt || summary.lastActiveAt || stu.updatedAt;
        const lastActiveMs = lastActiveAt ? new Date(lastActiveAt).getTime() : 0;
        const inactiveMinutes = lastActiveMs
          ? Math.max(0, Math.round((nowMs - lastActiveMs) / 60000))
          : null;
        const isInactiveRecently =
          !lastActiveMs || nowMs - lastActiveMs > INACTIVE_THRESHOLD_MS;

        const sessionStatus = latestLogin?.sessionStatus || 'OFFLINE';

        // Build compact chronological progress curve from attempts (up to 12 points)
        const chronoAttempts = attempts.slice(0, 60).reverse();
        let runningCorrect = 0;
        const progressOverTime = chronoAttempts.map((att, idx) => {
          if (att.isCorrect) runningCorrect += 1;
          return {
            index: idx + 1,
            timestamp: att.occurredAt || att.timestamp,
            accuracyPercent: Math.round((runningCorrect / (idx + 1)) * 100),
            skillId: att.skillId,
          };
        }).slice(-12);

        return {
          id: stu.id,
          name: stu.name,
          email: stu.email,
          grade: summary.grade,
          section: summary.section || '',
          assignedTeacherName: summary.assignedTeacherName || '',
          parents: summary.parents || [],
          classRank: rankMap.get(stu.id) || null,
          sessionId: latestLogin?.sessionId || null,
          sessionStatus,
          loginAt: latestLogin?.timestamp || null,
          lastActiveAt,
          lastConfirmedActivityAt,
          disconnectedAt: latestLogin?.disconnectedAt || null,
          logoutAt: latestLogin?.logoutAt || null,
          durationSeconds: latestLogin?.durationSeconds ?? null,
          totalLogins: loginRecords.length,
          completedCount: summary.completedLessonsCount,
          attemptsCount: summary.metrics.totalAttempts,
          correctCount: summary.metrics.correctCount,
          quizAccuracy: summary.metrics.accuracyRate,
          overallProgress: summary.overallProgress,
          creditPoints: summary.creditPoints,
          eventsCount: events.length,
          offlineSyncedCount,
          inactiveMinutes,
          isInactiveRecently,
          progressOverTime,
        };
      });

      const filtered = items.filter((item) => {
        if (gradeFilter && gradeFilter !== 'ALL' && item.grade !== gradeFilter) return false;
        if (statusFilter && statusFilter !== 'ALL') {
          if (statusFilter === 'INACTIVE' && !item.isInactiveRecently) return false;
          if (statusFilter !== 'INACTIVE' && item.sessionStatus !== statusFilter) return false;
        }
        if (search) {
          const hit =
            item.name.toLowerCase().includes(search) ||
            item.id.toLowerCase().includes(search) ||
            item.email.toLowerCase().includes(search) ||
            item.grade.toLowerCase().includes(search);
          if (!hit) return false;
        }
        return true;
      });

      return res.json({
        summary: {
          totalStudents: items.length,
          activeNow: items.filter((i) => i.sessionStatus === 'ACTIVE').length,
          interrupted: items.filter((i) => i.sessionStatus === 'INTERRUPTED').length,
          offline: items.filter((i) => i.sessionStatus === 'OFFLINE' || i.sessionStatus === 'ENDED').length,
          inactiveRecently: items.filter((i) => i.isInactiveRecently).length,
          totalActivities: collectedEvents.filter((e) => assignedIds.has(e.studentId)).length,
        },
        students: filtered,
      });
    }
  );

  app.get(
    '/api/teacher/monitoring/students/:studentId',
    requireRole('TEACHER'),
    (req: AuthedRequest, res: Response) => {
      const caller = req.authUser!;
      const studentId = typeof req.params.studentId === 'string' ? req.params.studentId.trim() : '';
      const stuUser = authStore.getUserById(studentId);
      if (!stuUser || stuUser.role !== 'STUDENT') {
        return res.status(404).json({ error: 'Student not found.' });
      }
      if (!canTeacherAccessStudent(caller, studentId)) {
        return res.status(403).json({
          error: 'Access denied. You can only monitor students assigned to you.',
        });
      }

      const summary = computeStudentSummary({
        id: stuUser.id,
        firebaseUid: stuUser.firebaseUid,
        name: stuUser.name,
        email: stuUser.email,
        photoURL: stuUser.photoURL,
        role: stuUser.role,
        status: stuUser.status,
        grade: stuUser.grade,
        section: stuUser.section,
        language: stuUser.language,
        assignedTeacherId: stuUser.assignedTeacherId,
        assignedTeacherUid: stuUser.assignedTeacherUid,
        assignedTeacherName: stuUser.assignedTeacherName,
        linkedStudentIds: stuUser.linkedStudentIds,
        createdAt: stuUser.createdAt,
        updatedAt: stuUser.updatedAt,
      });
      const rankMap = computeClassRankingMap();
      const studentRank = rankMap.get(studentId) || null;
      const sentCheers = cheersStore.listByTeacher(caller.id, studentId);

      const loginHistory = loginActivityStore.getRecordsForStudent(studentId, 50);
      const events = collectedEvents.filter((e) => e.studentId === studentId).slice(0, 200);
      const attempts = collectedAttempts.filter((a) => a.studentId === studentId).slice(0, 200);

      // Build unified chronological timeline (newest last or newest first — return sorted newest-first with exact ISO timestamps)
      type TimelineEntry = {
        id: string;
        timestamp: string;
        kind: 'LOGIN' | 'LOGOUT' | 'DISCONNECT' | 'ACTIVITY' | 'QUIZ' | 'ACHIEVEMENT' | 'POINTS';
        title: string;
        detail?: string;
        result?: string;
        completionStatus: string;
        syncState: 'CONFIRMED' | 'SYNCED_AFTER_RECONNECT';
        sessionId?: string;
      };

      const timeline: TimelineEntry[] = [];

      for (const rec of loginHistory) {
        timeline.push({
          id: `tl-login-${rec.id}`,
          timestamp: rec.timestamp,
          kind: 'LOGIN',
          title: 'Logged in',
          detail: `${rec.grade} • Session ${rec.sessionId || rec.id}`,
          completionStatus: 'CONFIRMED',
          syncState: 'CONFIRMED',
          sessionId: rec.sessionId,
        });
        if (rec.disconnectedAt && !rec.logoutAt) {
          const lastConf = rec.lastConfirmedActivityAt || rec.timestamp;
          timeline.push({
            id: `tl-disc-${rec.id}`,
            timestamp: rec.disconnectedAt,
            kind: 'DISCONNECT',
            title: 'Connection lost',
            detail: `Unexpected disconnect (not a logout). Last confirmed activity recorded.`,
            result: lastConf,
            completionStatus: 'INTERRUPTED',
            syncState: 'CONFIRMED',
            sessionId: rec.sessionId,
          });
        }
        if (rec.logoutAt) {
          timeline.push({
            id: `tl-logout-${rec.id}`,
            timestamp: rec.logoutAt,
            kind: 'LOGOUT',
            title: 'Logged out',
            detail:
              typeof rec.durationSeconds === 'number'
                ? `Session duration: ${Math.max(1, Math.round(rec.durationSeconds / 60))} min`
                : 'Ended cleanly',
            completionStatus: 'ENDED',
            syncState: 'CONFIRMED',
            sessionId: rec.sessionId,
          });
        }
      }

      for (const evt of events) {
        const isAch = evt.eventType === 'ACHIEVEMENT_RECEIVED' || evt.eventType === 'SKILL_MASTERED';
        const isPts = evt.eventType === 'POINTS_EARNED';
        const isQuiz =
          evt.eventType === 'QUESTION_CORRECT' ||
          evt.eventType === 'QUESTION_INCORRECT' ||
          evt.eventType === 'QUIZ_COMPLETED' ||
          evt.eventType === 'QUIZ_SCORED' ||
          evt.eventType === 'DIAGNOSTIC_EVALUATION_COMPLETED' ||
          evt.eventType === 'DIAGNOSTIC_COMPLETED';

        timeline.push({
          id: `tl-evt-${evt.id}`,
          timestamp: evt.occurredAt || evt.timestamp,
          kind: isAch ? 'ACHIEVEMENT' : isPts ? 'POINTS' : isQuiz ? 'QUIZ' : 'ACTIVITY',
          title: formatFriendlyEventTitle(evt),
          detail: evt.skillId ? `Topic: ${evt.skillId.replace(/-/g, ' ')}` : undefined,
          result: evt.result,
          completionStatus: evt.completionStatus || 'CONFIRMED',
          syncState: evt.syncedFromOffline ? 'SYNCED_AFTER_RECONNECT' : 'CONFIRMED',
          sessionId: evt.sessionId,
        });
      }

      timeline.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      // Progress over time from real attempts
      const chronoAttempts = attempts.slice().reverse();
      let correctRunning = 0;
      const progressOverTime = chronoAttempts.map((att, idx) => {
        if (att.isCorrect) correctRunning += 1;
        return {
          index: idx + 1,
          timestamp: att.occurredAt || att.timestamp,
          accuracyPercent: Math.round((correctRunning / (idx + 1)) * 100),
          skillId: att.skillId,
          isCorrect: att.isCorrect,
        };
      });

      const latestLogin = loginHistory[0] || null;
      const lastConfirmedActivityAt =
        events[0]?.occurredAt || events[0]?.timestamp || latestLogin?.lastConfirmedActivityAt || null;

      return res.json({
        student: {
          id: stuUser.id,
          name: stuUser.name,
          email: stuUser.email,
          grade: summary.grade,
          section: summary.section,
          assignedTeacherName: summary.assignedTeacherName,
          parents: summary.parents,
          classRank: studentRank,
          cheersSentCount: sentCheers.length,
          sessionStatus: latestLogin?.sessionStatus || 'OFFLINE',
          lastActiveAt: latestLogin?.lastActiveAt || lastConfirmedActivityAt || stuUser.updatedAt,
          lastConfirmedActivityAt,
          logoutAt: latestLogin?.logoutAt || null,
          disconnectedAt: latestLogin?.disconnectedAt || null,
          durationSeconds: latestLogin?.durationSeconds ?? null,
          overallProgress: summary.overallProgress,
          completedCount: summary.completedLessonsCount,
          creditPoints: summary.creditPoints,
          quizAccuracy: summary.metrics.accuracyRate,
          totalAttempts: summary.metrics.totalAttempts,
          correctCount: summary.metrics.correctCount,
        },
        loginHistory,
        quizResults: attempts.slice(0, 50),
        cheersSent: sentCheers.slice(0, 20),
        progressOverTime,
        timeline: timeline.slice(0, 200),
      });
    }
  );

  // ==========================================
  // VITE MIDDLEWARE & STATIC ASSET SERVING
  // ==========================================
  if (mountFrontend) {
    if (process.env.NODE_ENV !== 'production') {
      const viteModuleName = 'vite';
      const { createServer: createViteServer } = await import(/* @vite-ignore */ viteModuleName);
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distPath = path.join(process.cwd(), 'dist');
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  return app;
}

export async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const app = await createApp({ mountFrontend: true });
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Backend Data Collection Server] running on http://0.0.0.0:${PORT}`);
  });
}

const entryBasename = process.argv[1] ? path.basename(process.argv[1]) : '';
const isDirectServerEntry =
  !isServerlessRuntime &&
  process.env.FG_SKIP_SERVER_LISTEN !== '1' &&
  (entryBasename === 'server.ts' ||
    entryBasename === 'server.cjs' ||
    entryBasename === 'server.js');

if (isDirectServerEntry) {
  startServer();
}

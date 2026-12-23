import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  authStore,
  AccountRole,
  SafeUser,
  normalizeEmail,
  verifyPassword,
  safeEqualString,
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
} from './server/loginActivityStore';
import { cheersStore, PREDEFINED_CHEERS } from './server/cheersStore';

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
const APP_DATA_DIR = path.resolve(process.cwd(), 'data');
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

function getSessionTokenFromReq(req: Request): string | null {
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || null;
}

function isHttpsRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return req.secure || proto.includes('https');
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
      const originHost = new URL(origin).host;
      const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '');
      if (expectedHost && originHost === expectedHost) return true;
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

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!verifyCsrf(req)) {
    return res.status(403).json({ error: 'Invalid request origin or missing security header.' });
  }
  const token = getSessionTokenFromReq(req);
  const verified = authStore.verifySessionToken(token);
  if (!verified) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  req.authUser = verified.user;
  req.authSessionId = verified.session.sessionId;
  next();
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

function getDashboardRouteForRole(role: AccountRole): string {
  if (role === 'TEACHER') return '/teacher';
  if (role === 'PARENT') return '/parent';
  return '/student';
}

async function startServer() {
  const app = express();
  const PORT = 3000;
  app.set('trust proxy', 1);

  // Middlewares
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Never emit wildcard CORS on any authenticated API endpoint
  app.use((req, res, next) => {
    if (req.path === '/api/health') {
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Methods', 'GET, OPTIONS');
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
    const grade =
      gradeRaw === 'Class 3' || gradeRaw === 'Class 4' || gradeRaw === 'Class 5'
        ? gradeRaw
        : 'Class 5';
    const language = req.body?.language === 'Hindi' ? 'Hindi' : 'English';

    // Determine account status strictly on the server (never trust client status flags!)
    let status: 'ACTIVE' | 'PENDING' = 'ACTIVE';
    let approvedBy: string | undefined;

    if (role === 'TEACHER') {
      const envCode = process.env.TEACHER_INVITE_CODE;
      const providedCode = String(req.body?.inviteCode || '').trim();
      if (envCode && providedCode && safeEqualString(providedCode, envCode)) {
        status = 'ACTIVE';
        approvedBy = 'TEACHER_INVITE_CODE';
      } else {
        status = 'PENDING';
      }
    } else if (role === 'PARENT') {
      const envCode = process.env.PARENT_INVITE_CODE;
      const providedCode = String(req.body?.inviteCode || '').trim();
      if (envCode && providedCode && safeEqualString(providedCode, envCode)) {
        status = 'ACTIVE';
        approvedBy = 'PARENT_INVITE_CODE';
      } else {
        status = 'PENDING';
      }
    }

    // Do NOT auto-link a Parent simply by knowing a student's email.
    // Instead, queue a teacher-approved link request after account creation.
    const requestedStudentEmail =
      role === 'PARENT' && req.body?.studentEmail ? String(req.body.studentEmail).trim() : '';

    const result = authStore.createUser({
      name: req.body?.name,
      email: req.body?.email,
      password: req.body?.password,
      role,
      status,
      grade: role === 'STUDENT' ? grade : undefined,
      language,
      linkedStudentIds: [],
      approvedBy,
    });

    if (result.error || !result.user) {
      return res.status(result.statusCode || 400).json({ error: result.error || 'Registration failed.' });
    }

    // Queue pending teacher-approved link request if Parent supplied a child email
    if (role === 'PARENT' && requestedStudentEmail) {
      authStore.createParentLinkRequest(result.user.id, requestedStudentEmail);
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

    if (status === 'PENDING') {
      return res.status(202).json({
        success: true,
        pendingApproval: true,
        user: result.user,
        message:
          role === 'TEACHER'
            ? 'Your Class Teacher account request has been submitted. An authorized Class Teacher must approve it before you can log in.'
            : 'Your Parent account request has been submitted. An authorized Class Teacher must approve it before you can log in.',
      });
    }

    const stored = authStore.getUserById(result.user.id)!;
    const session = authStore.createSession(stored);
    setSessionCookie(req, res, session.token);

    return res.status(201).json({
      success: true,
      pendingApproval: false,
      user: result.user,
      redirectTo: getDashboardRouteForRole(result.user.role),
    });
  });

  // Strict role-verified Login endpoint
  app.post('/api/auth/login', (req: Request, res: Response) => {
    if (!verifyCsrf(req)) {
      return res.status(403).json({ error: 'Invalid request origin or missing security header.' });
    }

    const email = normalizeEmail(req.body?.email || '');
    const password = String(req.body?.password || '');
    const expectedRoleRaw = req.body?.expectedRole
      ? String(req.body.expectedRole).toUpperCase()
      : null;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = authStore.getUserByEmail(email);
    if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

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

    // Clear any old session cookie on this browser before creating a fresh one
    const oldToken = getSessionTokenFromReq(req);
    if (oldToken) {
      authStore.revokeSessionToken(oldToken);
    }

    const session = authStore.createSession(user);
    setSessionCookie(req, res, session.token);

    // Automatically record successful STUDENT logins only (never blocks or breaks login)
    if (user.role === 'STUDENT') {
      try {
        const { record, isDuplicate } = loginActivityStore.recordSuccessfulStudentLogin({
          sessionId: session.sessionId,
          studentId: user.id,
          studentName: user.name,
          grade: user.grade || 'Class 5',
          email: user.email,
        });
        if (!isDuplicate) {
          void pushLoginRecordToWebhook(record);
        }
      } catch (err) {
        console.error('Login activity tracking error:', err);
      }
    }

    const { passwordHash: _ph, salt: _s, ...safeUser } = user;
    return res.json({
      success: true,
      user: safeUser,
      sessionId: session.sessionId,
      redirectTo: getDashboardRouteForRole(user.role),
    });
  });

  // Logout: revokes session in server DB and marks student session cleanly ENDED
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = getSessionTokenFromReq(req);
    if (token) {
      const verified = authStore.verifySessionToken(token);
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
      authStore.revokeSessionToken(token);
    }
    clearSessionCookie(req, res);
    return res.json({ success: true, message: 'Logged out successfully.' });
  });

  // Current authenticated session check (used on login and every page refresh)
  app.get('/api/auth/me', (req: Request, res: Response) => {
    const token = getSessionTokenFromReq(req);
    const verified = authStore.verifySessionToken(token);
    if (!verified) {
      clearSessionCookie(req, res);
      return res.status(401).json({ authenticated: false });
    }
    return res.json({
      authenticated: true,
      user: verified.user,
      sessionId: verified.session.sessionId,
      redirectTo: getDashboardRouteForRole(verified.user.role),
    });
  });

  // Update own non-privileged profile fields only (role & status are NEVER modifiable here)
  app.patch('/api/auth/preferences', requireAuth, (req: AuthedRequest, res: Response) => {
    const updated = authStore.updateStudentPreferences(req.authUser!.id, {
      language: req.body?.language,
      grade: req.body?.grade,
      name: req.body?.name,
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

  app.get('/api/auth/admin/users', requireRole('TEACHER'), (_req: AuthedRequest, res: Response) => {
    return res.json({ users: authStore.listUsers() });
  });

  app.get('/api/auth/admin/pending', requireRole('TEACHER'), (_req: AuthedRequest, res: Response) => {
    return res.json({ pending: authStore.listPendingUsers() });
  });

  app.post('/api/auth/admin/approve', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const userId = String(req.body?.userId || '');
    const result = authStore.updateUserStatus(userId, 'ACTIVE', req.authUser!.email);
    if (result.error) return res.status(404).json({ error: result.error });
    return res.json({ success: true, user: result.user });
  });

  app.post('/api/auth/admin/reject', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const userId = String(req.body?.userId || '');
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.slice(0, 200) : undefined;
    const result = authStore.updateUserStatus(userId, 'REJECTED', req.authUser!.email, reason);
    if (result.error) return res.status(404).json({ error: result.error });
    return res.json({ success: true, user: result.user });
  });

  app.post('/api/auth/admin/create-user', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const roleRaw = String(req.body?.role || '').toUpperCase();
    if (roleRaw !== 'STUDENT' && roleRaw !== 'PARENT' && roleRaw !== 'TEACHER') {
      return res.status(400).json({ error: 'Role must be STUDENT, PARENT, or TEACHER.' });
    }
    const role = roleRaw as AccountRole;
    const result = authStore.createUser({
      name: req.body?.name,
      email: req.body?.email,
      password: req.body?.password,
      role,
      status: 'ACTIVE',
      grade: req.body?.grade,
      language: req.body?.language === 'Hindi' ? 'Hindi' : 'English',
      approvedBy: req.authUser!.email,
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
    const { parentId, studentEmailOrId } = req.body || {};
    const result = authStore.linkParentToStudent(String(parentId || ''), String(studentEmailOrId || ''));
    if (result.error) return res.status(400).json({ error: result.error });
    return res.json({ success: true, parent: result.parent, student: result.student });
  });

  app.post('/api/auth/admin/unlink-parent', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    const { parentId, studentId } = req.body || {};
    const parent = authStore.unlinkParentFromStudent(String(parentId || ''), String(studentId || ''));
    if (!parent) return res.status(404).json({ error: 'Parent not found.' });
    return res.json({ success: true, parent });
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

    return {
      id: stuUser.id,
      name: stuUser.name,
      email: stuUser.email,
      grade: stuUser.grade || 'Class 5',
      language: stuUser.language || 'English',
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
    const parent = authStore.getUserById(req.authUser!.id);
    if (!parent) return res.status(404).json({ error: 'Parent account not found.' });
    const rankMap = computeClassRankingMap();

    const children = parent.linkedStudentIds
      .map((studentId) => {
        const stuUser = authStore.getUserById(studentId);
        if (!stuUser || stuUser.role !== 'STUDENT') return null;
        const summary = computeStudentSummary({
          id: stuUser.id,
          name: stuUser.name,
          email: stuUser.email,
          role: stuUser.role,
          status: stuUser.status,
          grade: stuUser.grade,
          language: stuUser.language,
          linkedStudentIds: stuUser.linkedStudentIds,
          createdAt: stuUser.createdAt,
          updatedAt: stuUser.updatedAt,
        });
        return {
          ...summary,
          classRank: rankMap.get(stuUser.id) || null,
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

  // Submit a teacher-approved child link request (NO instant linking by email)
  app.post('/api/parent/link-child', requireRole('PARENT'), (req: AuthedRequest, res: Response) => {
    const identifier = String(req.body?.studentEmail || req.body?.studentEmailOrId || '').trim();
    const result = authStore.createParentLinkRequest(req.authUser!.id, identifier);
    if (result.error) return res.status(400).json({ error: result.error });
    // Always return a generic non-enumerating confirmation message
    return res.status(202).json({
      success: true,
      pendingApproval: true,
      message:
        'Your request to link this child account has been sent to the Class Teacher for verification and approval.',
    });
  });

  // ==========================================
  // TEACHER-ONLY LINK REQUEST & REAL CLASSROOM DASHBOARD APIs
  // ==========================================

  app.get('/api/teacher/link-requests', requireRole('TEACHER'), (_req: AuthedRequest, res: Response) => {
    return res.json({ requests: authStore.listAllLinkRequests() });
  });

  app.post(
    '/api/teacher/link-requests/:id/approve',
    requireRole('TEACHER'),
    (req: AuthedRequest, res: Response) => {
      const result = authStore.approveLinkRequest(req.params.id, req.authUser!.email);
      if (result.error) return res.status(400).json({ error: result.error });
      return res.json({
        success: true,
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
      const result = authStore.declineLinkRequest(req.params.id, req.authUser!.email);
      if (result.error) return res.status(400).json({ error: result.error });
      return res.json({ success: true, request: result.request });
    }
  );

  // Real-data Teacher Classroom Dashboard (zero hardcoded students or demo stats)
  app.get('/api/teacher/dashboard', requireRole('TEACHER'), (_req: AuthedRequest, res: Response) => {
    const allStudents = authStore.listStudents();
    const rankMap = computeClassRankingMap();
    const studentSummaries = allStudents.map((stu) => ({
      ...computeStudentSummary(stu),
      classRank: rankMap.get(stu.id) || null,
    }));

    const activeStudents = studentSummaries.filter((s) => s.isActive).length;
    const studentsNeedingSupport = studentSummaries.filter((s) => s.needsSupport).length;
    const overallProgressPercent =
      studentSummaries.length > 0
        ? Math.round(
            studentSummaries.reduce((acc, s) => acc + s.overallProgress, 0) /
              studentSummaries.length
          )
        : 0;

    const mathAttemptsAll = collectedAttempts.filter((a) => MATH_SKILL_IDS.has(a.skillId));
    const mathCorrectAll = mathAttemptsAll.filter((a) => a.isCorrect).length;
    const englishAttemptsAll = collectedAttempts.filter((a) => ENGLISH_SKILL_IDS.has(a.skillId));
    const englishCorrectAll = englishAttemptsAll.filter((a) => a.isCorrect).length;

    const mathPerformancePercent =
      mathAttemptsAll.length > 0 ? Math.round((mathCorrectAll / mathAttemptsAll.length) * 100) : 0;
    const englishPerformancePercent =
      englishAttemptsAll.length > 0
        ? Math.round((englishCorrectAll / englishAttemptsAll.length) * 100)
        : 0;

    // Real Learning Gap Analysis computed purely from actual student records & attempts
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

    for (const att of collectedAttempts) {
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
      summary: {
        totalRegisteredStudents: allStudents.length,
        activeStudents,
        studentsNeedingSupport,
        overallProgressPercent,
        mathPerformancePercent,
        englishPerformancePercent,
        totalAttempts: collectedAttempts.length,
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
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const date = typeof req.query.date === 'string' ? req.query.date : '';
    const limit = Number(req.query.limit) || 200;
    const { records, stats } = loginActivityStore.listRecords({ search, date, limit });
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
    (_req: AuthedRequest, res: Response) => {
      const { records } = loginActivityStore.listRecords({ limit: 1000 });
      const escapeCsv = (val: unknown) => {
        const clean = sanitizeSheetCell(val).replace(/"/g, '""');
        return `"${clean}"`;
      };
      const lines = [
        LOGIN_SHEET_HEADERS.map(escapeCsv).join(','),
        ...records.map((r) =>
          [
            r.studentId,
            r.studentName,
            r.grade,
            r.email,
            r.loginDate,
            r.loginTime,
            r.status,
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

  // 5. Retrieve Individual Student Profile & Telemetry (Ownership & role enforced)
  app.get('/api/students/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const requestedId = req.params.id;
    const caller = req.authUser!;

    if (caller.role === 'STUDENT' && caller.id !== requestedId) {
      return res.status(403).json({ error: 'Students can only access their own learning record.' });
    }
    if (caller.role === 'PARENT' && !caller.linkedStudentIds.includes(requestedId)) {
      return res.status(403).json({ error: 'Parents can only access their linked child’s record.' });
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

  // 6. Aggregated Analytics & Data Collection Overview (Class Teacher ONLY)
  app.get('/api/data/overview', requireRole('TEACHER'), (_req: AuthedRequest, res: Response) => {
    const totalAttempts = collectedAttempts.length;
    const correctAttempts = collectedAttempts.filter((a) => a.isCorrect).length;
    const accuracy = totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 0;

    const skillStats: Record<string, { total: number; correct: number; incorrect: number }> = {};
    collectedAttempts.forEach((att) => {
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

    const totalCreditsDistributed = collectedAttempts.reduce(
      (sum, att) => sum + (att.creditsAwarded || 0),
      0
    );

    const eventCounts: Record<string, number> = {};
    collectedEvents.forEach((e) => {
      eventCounts[e.eventType] = (eventCounts[e.eventType] || 0) + 1;
    });

    return res.json({
      summary: {
        totalEvents: collectedEvents.length,
        totalAttempts,
        correctAttempts,
        accuracyPercent: accuracy,
        totalCreditsDistributed,
        activeLearnersCount: Object.keys(studentRecords).length,
      },
      skillBreakdown: skillStats,
      eventBreakdown: eventCounts,
      recentAttempts: collectedAttempts.slice(0, 15),
      recentEvents: collectedEvents.slice(0, 15),
    });
  });

  // 7. List Collected Attempts (Class Teacher ONLY)
  app.get('/api/data/attempts', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    let results = [...collectedAttempts];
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

  // 8. List Collected Events (Class Teacher ONLY)
  app.get('/api/data/events', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    let results = [...collectedEvents];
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

  // 9. Full JSON Export Endpoint (Class Teacher ONLY)
  app.get('/api/data/export/json', requireRole('TEACHER'), (_req: AuthedRequest, res: Response) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="numeracy_gps_dataset_${Date.now()}.json"`
    );
    return res.json({
      exportedAt: new Date().toISOString(),
      service: 'Numeracy GPS Analytics & Data Pipeline',
      dataset: {
        students: studentRecords,
        questionAttempts: collectedAttempts,
        telemetryEvents: collectedEvents,
      },
    });
  });

  // 10. CSV Export Endpoint (Class Teacher ONLY)
  app.get('/api/data/export/csv', requireRole('TEACHER'), (_req: AuthedRequest, res: Response) => {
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

    const rows = collectedAttempts.map((a) => [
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

  // 11. Clear Data / Reset (Class Teacher ONLY)
  app.post('/api/data/clear', requireRole('TEACHER'), (_req: AuthedRequest, res: Response) => {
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
    const studentIdFilter =
      typeof req.query.studentId === 'string' && req.query.studentId.trim()
        ? req.query.studentId.trim()
        : undefined;
    const cheers = cheersStore.listByTeacher(req.authUser!.id, studentIdFilter);
    return res.json({ cheers });
  });

  app.post('/api/teacher/cheers', requireRole('TEACHER'), (req: AuthedRequest, res: Response) => {
    // Defense-in-depth: ensure teacher account is active and never trust client teacherId/teacherName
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
    const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '');
    const hasCustomHeader = req.headers['x-requested-with'] === 'LearningGPS';
    if (!hasCustomHeader && origin && expectedHost) {
      try {
        if (new URL(origin).host !== expectedHost) {
          return res.status(403).json({ error: 'Invalid origin' });
        }
      } catch {
        return res.status(403).json({ error: 'Invalid origin' });
      }
    }
    const token = getSessionTokenFromReq(req);
    const verified = authStore.verifySessionToken(token);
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

      const allStudents = authStore.listStudents().filter((s) => s.status === 'ACTIVE');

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
          totalActivities: collectedEvents.length,
        },
        students: filtered,
      });
    }
  );

  app.get(
    '/api/teacher/monitoring/students/:studentId',
    requireRole('TEACHER'),
    (req: AuthedRequest, res: Response) => {
      const studentId = typeof req.params.studentId === 'string' ? req.params.studentId.trim() : '';
      const stuUser = authStore.getUserById(studentId);
      if (!stuUser || stuUser.role !== 'STUDENT') {
        return res.status(404).json({ error: 'Student not found.' });
      }

      const summary = computeStudentSummary({
        id: stuUser.id,
        name: stuUser.name,
        email: stuUser.email,
        role: stuUser.role,
        status: stuUser.status,
        grade: stuUser.grade,
        language: stuUser.language,
        linkedStudentIds: stuUser.linkedStudentIds,
        createdAt: stuUser.createdAt,
        updatedAt: stuUser.updatedAt,
      });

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
        progressOverTime,
        timeline: timeline.slice(0, 200),
      });
    }
  );

  // ==========================================
  // VITE MIDDLEWARE & STATIC ASSET SERVING
  // ==========================================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Backend Data Collection Server] running on http://0.0.0.0:${PORT}`);
  });
}

startServer();

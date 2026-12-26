import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { resolveDataDir } from './dataPaths';

export type InviteRole = 'STUDENT' | 'PARENT';
export type InviteStatus = 'UNUSED' | 'PENDING_VERIFICATION' | 'ACTIVE' | 'EXPIRED' | 'REVOKED';

export interface RegistrationInviteRecord {
  id: string;
  slotGroupId: string; // Groups student invite + paired parent invite created together
  code: string; // Strictly returned ONLY to owning teacher/admin via authenticated teacher route
  codeHash: string; // SHA-256 hash used for constant-time validation
  codePreview: string; // Masked preview e.g. FG-••••-A9X2
  role: InviteRole;
  teacherId: string;
  teacherUid?: string;
  teacherName: string;
  studentName: string;
  grade: 'Class 3' | 'Class 4' | 'Class 5';
  section: string;
  intendedName: string;
  intendedEmail?: string;
  linkedStudentId?: string; // Set once student activates OR when teacher invites parent for existing student
  linkedStudentInviteId?: string; // For parent invites paired with a student invite
  status: InviteStatus;
  expiresAt: string;
  claimedByUserId?: string;
  claimedByUid?: string;
  claimedByEmail?: string;
  claimedAt?: string;
  activatedAt?: string;
  revokedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SafeInviteValidationResult {
  valid: boolean;
  error?: string;
  statusCode?: number;
  invite?: {
    id: string;
    role: InviteRole;
    studentName: string;
    intendedName: string;
    grade: 'Class 3' | 'Class 4' | 'Class 5';
    section: string;
    teacherName: string;
    expiresAt: string;
    emailHint?: string;
  };
}

export interface TeacherClassCodeRecord {
  id: string;
  teacherId: string;
  teacherUid?: string;
  teacherName: string;
  code: string;
  codeHash: string;
  grade: 'Class 3' | 'Class 4' | 'Class 5';
  section: string;
  isActive: boolean;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
  deactivatedAt?: string;
}

export interface CommonClassCodeValidationResult {
  valid: boolean;
  error?: string;
  statusCode?: number;
  classCode?: TeacherClassCodeRecord;
  invite?: {
    id: string;
    role: InviteRole;
    isCommonCode: true;
    studentName: string;
    intendedName: string;
    grade: 'Class 3' | 'Class 4' | 'Class 5';
    section: string;
    teacherName: string;
    expiresAt: string;
  };
}

interface InviteDbSchema {
  version: number;
  invites: RegistrationInviteRecord[];
  teacherCodes: TeacherClassCodeRecord[];
}

const DATA_DIR = resolveDataDir();
const INVITES_FILE = path.join(DATA_DIR, 'invitations.json');
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Unambiguous uppercase chars
const DEFAULT_TTL_DAYS = 7;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function normalizeCode(raw: unknown): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

export function hashInviteCode(raw: string): string {
  const normalized = normalizeCode(raw);
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf-8'), Buffer.from(b, 'utf-8'));
  } catch {
    return false;
  }
}

function generateSecureCode(role: InviteRole): string {
  const prefix = role === 'STUDENT' ? 'FGS' : 'FGP';
  const chars: string[] = [];
  const bytes = crypto.randomBytes(12);
  for (let i = 0; i < 12; i++) {
    chars.push(CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length]);
  }
  return `${prefix}-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
}

function maskCode(code: string): string {
  const parts = code.split('-');
  if (parts.length < 4) return 'FG-••••';
  return `${parts[0]}-••••-••••-${parts[3]}`;
}

function maskEmailHint(email?: string): string | undefined {
  if (!email || !email.includes('@')) return undefined;
  const [local, domain] = email.split('@');
  if (!local || !domain) return undefined;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(2, Math.min(5, local.length - visible.length)))}@${domain}`;
}

function cleanGrade(raw: unknown): 'Class 3' | 'Class 4' | 'Class 5' {
  if (raw === 'Class 3' || raw === 'Class 4' || raw === 'Class 5') return raw;
  return 'Class 5';
}

function cleanSection(raw: unknown): string {
  const cleaned = String(raw || 'A')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 12);
  return cleaned || 'A';
}

function isExpired(rec: RegistrationInviteRecord, nowMs = Date.now()): boolean {
  const expMs = new Date(rec.expiresAt).getTime();
  return Number.isFinite(expMs) && expMs <= nowMs;
}

class InvitationStore {
  private db: InviteDbSchema = { version: 2, invites: [], teacherCodes: [] };

  constructor() {
    this.db = this.load();
  }

  private load(): InviteDbSchema {
    ensureDataDir();
    if (!fs.existsSync(INVITES_FILE)) {
      return { version: 2, invites: [], teacherCodes: [] };
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(INVITES_FILE, 'utf-8'));
      return {
        version: 2,
        invites: Array.isArray(parsed.invites) ? parsed.invites : [],
        teacherCodes: Array.isArray(parsed.teacherCodes) ? parsed.teacherCodes : [],
      };
    } catch {
      return { version: 2, invites: [], teacherCodes: [] };
    }
  }

  private persist() {
    ensureDataDir();
    const tmp = `${INVITES_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.db, null, 2), {
      encoding: 'utf-8',
      mode: 0o600,
    });
    fs.renameSync(tmp, INVITES_FILE);
  }

  private syncExpiryStatuses(): boolean {
    const nowMs = Date.now();
    let changed = false;
    for (const inv of this.db.invites) {
      if ((inv.status === 'UNUSED' || inv.status === 'PENDING_VERIFICATION') && isExpired(inv, nowMs)) {
        // Only auto-expire UNUSED codes; keep pending-verification visible as EXPIRED if unverified too long
        if (inv.status === 'UNUSED') {
          inv.status = 'EXPIRED';
          inv.updatedAt = new Date(nowMs).toISOString();
          changed = true;
        }
      }
    }
    return changed;
  }

  private generateUniqueCode(role: InviteRole): string {
    const existingHashes = new Set(this.db.invites.map((i) => i.codeHash));
    for (let attempt = 0; attempt < 20; attempt++) {
      const candidate = generateSecureCode(role);
      const hash = hashInviteCode(candidate);
      if (!existingHashes.has(hash)) return candidate;
    }
    throw new Error('Could not generate a unique registration code. Please try again.');
  }

  private findByCode(rawCode: string): RegistrationInviteRecord | undefined {
    const normalized = normalizeCode(rawCode);
    if (normalized.length < 8) return undefined;
    const targetHash = hashInviteCode(normalized);
    return this.db.invites.find((inv) => safeEqualHex(inv.codeHash, targetHash));
  }

  public getById(id: string): RegistrationInviteRecord | undefined {
    return this.db.invites.find((inv) => inv.id === id);
  }

  private resolveNewCode(
    role: InviteRole,
    customCode?: string
  ): { code?: string; error?: string; statusCode?: number } {
    const cleaned = normalizeCode(customCode);
    if (!cleaned) {
      return { code: this.generateUniqueCode(role) };
    }
    if (!/^[A-Z0-9-]{6,32}$/.test(cleaned)) {
      return {
        error: 'Custom registration code must be 6–32 characters using letters, numbers, or hyphens.',
        statusCode: 400,
      };
    }
    const targetHash = hashInviteCode(cleaned);
    if (this.db.invites.some((i) => safeEqualHex(i.codeHash, targetHash))) {
      return {
        error: `The code "${cleaned}" is already in use. Please choose a different unique code.`,
        statusCode: 409,
      };
    }
    return { code: cleaned };
  }

  public createStudentAndParentInvites(params: {
    teacherId: string;
    teacherUid?: string;
    teacherName: string;
    studentName: string;
    grade: 'Class 3' | 'Class 4' | 'Class 5';
    section: string;
    studentEmail?: string;
    studentCustomCode?: string;
    parentName?: string;
    parentEmail?: string;
    parentCustomCode?: string;
    includeParent?: boolean;
    ttlDays?: number;
  }): {
    studentInvite?: RegistrationInviteRecord;
    parentInvite?: RegistrationInviteRecord;
    error?: string;
    statusCode?: number;
  } {
    const now = new Date();
    const nowIso = now.toISOString();
    const ttlDays = Math.min(30, Math.max(1, Number(params.ttlDays) || DEFAULT_TTL_DAYS));
    const expiresAt = new Date(now.getTime() + ttlDays * 24 * 60 * 60 * 1000).toISOString();
    const slotGroupId = `grp-${now.getTime()}-${crypto.randomBytes(4).toString('hex')}`;
    const grade = cleanGrade(params.grade);
    const section = cleanSection(params.section);
    const studentName = String(params.studentName || '').trim().slice(0, 80);
    const studentEmail = params.studentEmail
      ? String(params.studentEmail).trim().toLowerCase().slice(0, 160)
      : undefined;

    const studentCodeRes = this.resolveNewCode('STUDENT', params.studentCustomCode);
    if (studentCodeRes.error || !studentCodeRes.code) {
      return { error: studentCodeRes.error, statusCode: studentCodeRes.statusCode || 400 };
    }
    const studentCode = studentCodeRes.code;

    const cleanParentName = String(params.parentName || '').trim().slice(0, 80);
    const cleanParentEmail = String(params.parentEmail || '').trim().toLowerCase().slice(0, 160);
    const wantsParent = params.includeParent !== false && Boolean(cleanParentName || cleanParentEmail);
    let parentCode: string | undefined;
    if (wantsParent) {
      const parentCodeRes = this.resolveNewCode('PARENT', params.parentCustomCode);
      if (parentCodeRes.error || !parentCodeRes.code) {
        return { error: parentCodeRes.error, statusCode: parentCodeRes.statusCode || 400 };
      }
      if (parentCodeRes.code === studentCode) {
        return {
          error: 'Student and parent registration codes must be different.',
          statusCode: 400,
        };
      }
      parentCode = parentCodeRes.code;
    }

    const studentInvite: RegistrationInviteRecord = {
      id: `inv-stu-${now.getTime()}-${crypto.randomBytes(4).toString('hex')}`,
      slotGroupId,
      code: studentCode,
      codeHash: hashInviteCode(studentCode),
      codePreview: maskCode(studentCode),
      role: 'STUDENT',
      teacherId: params.teacherId,
      teacherUid: params.teacherUid,
      teacherName: params.teacherName.trim().slice(0, 100),
      studentName,
      grade,
      section,
      intendedName: studentName,
      intendedEmail: studentEmail || undefined,
      status: 'UNUSED',
      expiresAt,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.db.invites.unshift(studentInvite);

    let parentInvite: RegistrationInviteRecord | undefined;
    if (wantsParent && parentCode) {
      parentInvite = {
        id: `inv-par-${now.getTime()}-${crypto.randomBytes(4).toString('hex')}`,
        slotGroupId,
        code: parentCode,
        codeHash: hashInviteCode(parentCode),
        codePreview: maskCode(parentCode),
        role: 'PARENT',
        teacherId: params.teacherId,
        teacherUid: params.teacherUid,
        teacherName: params.teacherName.trim().slice(0, 100),
        studentName,
        grade,
        section,
        intendedName: cleanParentName || `Parent of ${studentName}`,
        intendedEmail: cleanParentEmail || undefined,
        linkedStudentInviteId: studentInvite.id,
        status: 'UNUSED',
        expiresAt,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      this.db.invites.unshift(parentInvite);
    }

    this.persist();
    return { studentInvite, parentInvite };
  }

  public createParentInviteForExistingStudent(params: {
    teacherId: string;
    teacherUid?: string;
    teacherName: string;
    studentId: string;
    studentName: string;
    grade: 'Class 3' | 'Class 4' | 'Class 5';
    section: string;
    parentName: string;
    parentEmail?: string;
    customCode?: string;
    ttlDays?: number;
  }): { parentInvite?: RegistrationInviteRecord; error?: string; statusCode?: number } {
    const parentCodeRes = this.resolveNewCode('PARENT', params.customCode);
    if (parentCodeRes.error || !parentCodeRes.code) {
      return { error: parentCodeRes.error, statusCode: parentCodeRes.statusCode || 400 };
    }
    const now = new Date();
    const nowIso = now.toISOString();
    const ttlDays = Math.min(30, Math.max(1, Number(params.ttlDays) || DEFAULT_TTL_DAYS));
    const expiresAt = new Date(now.getTime() + ttlDays * 24 * 60 * 60 * 1000).toISOString();
    const parentCode = parentCodeRes.code;
    const cleanParentName = String(params.parentName || '').trim().slice(0, 80);
    const cleanParentEmail = String(params.parentEmail || '').trim().toLowerCase().slice(0, 160);

    const parentInvite: RegistrationInviteRecord = {
      id: `inv-par-${now.getTime()}-${crypto.randomBytes(4).toString('hex')}`,
      slotGroupId: `grp-par-${now.getTime()}-${crypto.randomBytes(4).toString('hex')}`,
      code: parentCode,
      codeHash: hashInviteCode(parentCode),
      codePreview: maskCode(parentCode),
      role: 'PARENT',
      teacherId: params.teacherId,
      teacherUid: params.teacherUid,
      teacherName: params.teacherName.trim().slice(0, 100),
      studentName: params.studentName.trim().slice(0, 80),
      grade: cleanGrade(params.grade),
      section: cleanSection(params.section),
      intendedName: cleanParentName || `Parent of ${params.studentName}`,
      intendedEmail: cleanParentEmail || undefined,
      linkedStudentId: params.studentId,
      status: 'UNUSED',
      expiresAt,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.db.invites.unshift(parentInvite);
    this.persist();
    return { parentInvite };
  }

  public listForTeacher(teacherId: string, isAdmin = false): RegistrationInviteRecord[] {
    if (this.syncExpiryStatuses()) {
      this.persist();
    }
    const items = isAdmin
      ? this.db.invites
      : this.db.invites.filter((i) => i.teacherId === teacherId);
    return items
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public listPublicMetadataForStudentIds(studentIds: Set<string>): RegistrationInviteRecord[] {
    if (this.syncExpiryStatuses()) {
      this.persist();
    }
    return this.db.invites.filter(
      (i) => i.linkedStudentId && studentIds.has(i.linkedStudentId)
    );
  }

  public validateCode(rawCode: string, expectedRole?: InviteRole): SafeInviteValidationResult {
    if (this.syncExpiryStatuses()) {
      this.persist();
    }
    const normalized = normalizeCode(rawCode);
    if (!normalized || normalized.length < 8) {
      return { valid: false, statusCode: 400, error: 'Please enter a valid registration code.' };
    }

    const invite = this.findByCode(normalized);
    if (!invite) {
      return { valid: false, statusCode: 404, error: 'Registration code not found. Please check with your Class Teacher.' };
    }
    if (invite.status === 'REVOKED') {
      return { valid: false, statusCode: 403, error: 'This registration code has been revoked by your teacher.' };
    }
    if (invite.status === 'ACTIVE') {
      return { valid: false, statusCode: 409, error: 'This registration code has already been used.' };
    }
    if (invite.status === 'PENDING_VERIFICATION') {
      return {
        valid: false,
        statusCode: 409,
        error: 'This registration code is already claimed and waiting for email verification.',
      };
    }
    if (invite.status === 'EXPIRED' || isExpired(invite)) {
      if (invite.status !== 'EXPIRED') {
        invite.status = 'EXPIRED';
        invite.updatedAt = new Date().toISOString();
        this.persist();
      }
      return { valid: false, statusCode: 410, error: 'This registration code has expired. Please ask your teacher to regenerate it.' };
    }
    if (expectedRole && invite.role !== expectedRole) {
      return {
        valid: false,
        statusCode: 403,
        error: `This code is for a ${invite.role === 'STUDENT' ? 'Student' : 'Parent'} account. Please switch to the ${invite.role === 'STUDENT' ? 'Student' : 'Parent'} tab.`,
      };
    }

    return {
      valid: true,
      invite: {
        id: invite.id,
        role: invite.role,
        studentName: invite.studentName,
        intendedName: invite.intendedName,
        grade: invite.grade,
        section: invite.section,
        teacherName: invite.teacherName,
        expiresAt: invite.expiresAt,
        emailHint: maskEmailHint(invite.intendedEmail),
      },
    };
  }

  public getInviteForClaim(
    rawCode: string,
    expectedRole: InviteRole,
    claimantEmail: string
  ): { invite?: RegistrationInviteRecord; error?: string; statusCode?: number } {
    const check = this.validateCode(rawCode, expectedRole);
    if (!check.valid || !check.invite) {
      return { error: check.error, statusCode: check.statusCode || 400 };
    }
    const invite = this.getById(check.invite.id);
    if (!invite) {
      return { error: 'Registration code not found.', statusCode: 404 };
    }
    const normalizedEmail = String(claimantEmail || '').trim().toLowerCase();
    if (invite.intendedEmail && normalizedEmail && invite.intendedEmail !== normalizedEmail) {
      return {
        error: `This registration code is reserved for ${maskEmailHint(invite.intendedEmail)}. Please use that email address or ask your teacher to update the invitation.`,
        statusCode: 403,
      };
    }
    return { invite };
  }

  public claimForPendingVerification(params: {
    inviteId: string;
    userId: string;
    firebaseUid: string;
    email: string;
  }): RegistrationInviteRecord | null {
    const invite = this.getById(params.inviteId);
    if (!invite) return null;
    const now = new Date().toISOString();
    if (invite.status !== 'UNUSED') return null;
    invite.status = 'PENDING_VERIFICATION';
    invite.claimedByUserId = params.userId;
    invite.claimedByUid = params.firebaseUid;
    invite.claimedByEmail = String(params.email || '').trim().toLowerCase();
    invite.claimedAt = now;
    invite.updatedAt = now;
    if (invite.role === 'STUDENT') {
      invite.linkedStudentId = params.userId;
      // Propagate linkedStudentId to paired parent invite in same slot group!
      for (const other of this.db.invites) {
        if (other.slotGroupId === invite.slotGroupId && other.role === 'PARENT' && !other.linkedStudentId) {
          other.linkedStudentId = params.userId;
          other.updatedAt = now;
        }
      }
    }
    this.persist();
    return invite;
  }

  public activateInvite(params: {
    inviteId: string;
    userId: string;
    firebaseUid: string;
    email: string;
  }): RegistrationInviteRecord | null {
    const invite = this.getById(params.inviteId);
    if (!invite) return null;
    if (invite.status === 'REVOKED' || invite.status === 'EXPIRED') return null;
    if (invite.claimedByUid && invite.claimedByUid !== params.firebaseUid) return null;
    if (invite.claimedByUserId && invite.claimedByUserId !== params.userId) return null;

    const now = new Date().toISOString();
    invite.status = 'ACTIVE';
    invite.claimedByUserId = params.userId;
    invite.claimedByUid = params.firebaseUid;
    invite.claimedByEmail = String(params.email || '').trim().toLowerCase();
    invite.claimedAt = invite.claimedAt || now;
    invite.activatedAt = now;
    invite.updatedAt = now;

    if (invite.role === 'STUDENT') {
      invite.linkedStudentId = params.userId;
      for (const other of this.db.invites) {
        if (other.slotGroupId === invite.slotGroupId && other.role === 'PARENT' && !other.linkedStudentId) {
          other.linkedStudentId = params.userId;
          other.updatedAt = now;
        }
      }
    }

    this.persist();
    return invite;
  }

  public getPairedStudentInvite(parentInvite: RegistrationInviteRecord): RegistrationInviteRecord | undefined {
    if (parentInvite.linkedStudentInviteId) {
      const byId = this.getById(parentInvite.linkedStudentInviteId);
      if (byId) return byId;
    }
    return this.db.invites.find(
      (i) => i.slotGroupId === parentInvite.slotGroupId && i.role === 'STUDENT'
    );
  }

  public regenerateInvite(
    inviteId: string,
    actorTeacherId: string,
    isAdmin = false,
    ttlDays = DEFAULT_TTL_DAYS
  ): { invite?: RegistrationInviteRecord; error?: string; statusCode?: number } {
    const invite = this.getById(inviteId);
    if (!invite) return { error: 'Invitation not found.', statusCode: 404 };
    if (!isAdmin && invite.teacherId !== actorTeacherId) {
      return { error: 'You can only manage invitations for your own students.', statusCode: 403 };
    }
    if (invite.status === 'ACTIVE') {
      return { error: 'Active used invitations cannot be regenerated.', statusCode: 409 };
    }
    if (invite.status === 'PENDING_VERIFICATION') {
      return {
        error: 'This invitation is already claimed and awaiting email verification.',
        statusCode: 409,
      };
    }

    const now = new Date();
    const code = this.generateUniqueCode(invite.role);
    invite.code = code;
    invite.codeHash = hashInviteCode(code);
    invite.codePreview = maskCode(code);
    invite.status = 'UNUSED';
    invite.revokedAt = undefined;
    invite.expiresAt = new Date(
      now.getTime() + Math.min(30, Math.max(1, ttlDays)) * 24 * 60 * 60 * 1000
    ).toISOString();
    invite.updatedAt = now.toISOString();
    this.persist();
    return { invite };
  }

  public revokeInvite(
    inviteId: string,
    actorTeacherId: string,
    isAdmin = false
  ): { invite?: RegistrationInviteRecord; error?: string; statusCode?: number } {
    const invite = this.getById(inviteId);
    if (!invite) return { error: 'Invitation not found.', statusCode: 404 };
    if (!isAdmin && invite.teacherId !== actorTeacherId) {
      return { error: 'You can only manage invitations for your own students.', statusCode: 403 };
    }
    if (invite.status === 'ACTIVE') {
      return { error: 'Cannot revoke an invitation that has already been activated.', statusCode: 409 };
    }

    const now = new Date().toISOString();
    invite.status = 'REVOKED';
    invite.revokedAt = now;
    invite.updatedAt = now;
    this.persist();
    return { invite };
  }

  public findByClaimedFirebaseUid(firebaseUid: string): RegistrationInviteRecord | undefined {
    return this.db.invites.find((i) => i.claimedByUid === firebaseUid);
  }

  public findLatestForStudent(studentId: string, role: InviteRole): RegistrationInviteRecord | undefined {
    return this.db.invites.find(
      (i) => i.role === role && (i.linkedStudentId === studentId || i.claimedByUserId === studentId)
    );
  }

  // ==========================================
  // Single Common Class Registration Code per Teacher
  // ==========================================
  private generateUniqueClassCode(grade: 'Class 3' | 'Class 4' | 'Class 5', section: string): string {
    const gradeDigit = grade.replace(/\D/g, '') || '5';
    const secPart = cleanSection(section).slice(0, 3) || 'A';
    const existingHashes = new Set(this.db.teacherCodes.map((c) => c.codeHash));
    for (let attempt = 0; attempt < 25; attempt++) {
      const bytes = crypto.randomBytes(5);
      let suffix = '';
      for (let i = 0; i < 5; i++) {
        suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
      }
      const candidate = `FG${gradeDigit}${secPart}-${suffix}`;
      const hash = hashInviteCode(candidate);
      if (!existingHashes.has(hash)) return candidate;
    }
    throw new Error('Could not generate a unique class registration code. Please try again.');
  }

  public getClassCodeForTeacher(teacherId: string): TeacherClassCodeRecord | null {
    return this.db.teacherCodes.find((c) => c.teacherId === teacherId) || null;
  }

  /**
   * Automatically creates ONE unique permanent class code for a teacher if none exists yet.
   * NEVER replaces, regenerates, or mutates an existing code string.
   */
  public getOrCreatePermanentClassCode(params: {
    teacherId: string;
    teacherUid?: string;
    teacherName: string;
    grade?: 'Class 3' | 'Class 4' | 'Class 5';
    section?: string;
  }): TeacherClassCodeRecord {
    const existing = this.getClassCodeForTeacher(params.teacherId);
    if (existing) {
      let dirty = false;
      if (params.teacherUid && !existing.teacherUid) {
        existing.teacherUid = params.teacherUid;
        dirty = true;
      }
      if (params.teacherName && existing.teacherName !== params.teacherName.trim().slice(0, 100)) {
        existing.teacherName = params.teacherName.trim().slice(0, 100);
        dirty = true;
      }
      if (dirty) {
        existing.updatedAt = new Date().toISOString();
        this.persist();
      }
      return existing;
    }

    const grade = cleanGrade(params.grade);
    const section = cleanSection(params.section);
    const code = this.generateUniqueClassCode(grade, section);
    const nowIso = new Date().toISOString();
    const record: TeacherClassCodeRecord = {
      id: `cls-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      teacherId: params.teacherId,
      teacherUid: params.teacherUid,
      teacherName: (params.teacherName || 'Class Teacher').trim().slice(0, 100),
      code,
      codeHash: hashInviteCode(code),
      grade,
      section,
      isActive: true,
      usageCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    this.db.teacherCodes.unshift(record);
    this.persist();
    return record;
  }

  public setTeacherClassCode(params: {
    teacherId: string;
    teacherUid?: string;
    teacherName: string;
    grade: 'Class 3' | 'Class 4' | 'Class 5';
    section: string;
    customCode?: string;
    regenerate?: boolean;
  }): { classCode?: TeacherClassCodeRecord; error?: string; statusCode?: number } {
    const grade = cleanGrade(params.grade);
    const section = cleanSection(params.section);
    const existing = this.getClassCodeForTeacher(params.teacherId);
    const cleanedCustom = normalizeCode(params.customCode);

    // PERMANENT LOCK: Once a teacher's class code is created, its code string can NEVER be replaced or regenerated.
    if (existing) {
      if (params.regenerate) {
        return {
          error: `Your permanent class code (${existing.code}) is locked and cannot be regenerated.`,
          statusCode: 409,
        };
      }
      if (cleanedCustom && cleanedCustom !== existing.code) {
        return {
          error: `Your permanent class code (${existing.code}) is locked and cannot be changed.`,
          statusCode: 409,
        };
      }
      const nowIso = new Date().toISOString();
      existing.teacherUid = params.teacherUid || existing.teacherUid;
      existing.teacherName = params.teacherName.trim().slice(0, 100);
      existing.grade = grade;
      existing.section = section;
      existing.updatedAt = nowIso;
      this.persist();
      return { classCode: existing };
    }

    let nextCode = '';
    if (!cleanedCustom) {
      nextCode = this.generateUniqueClassCode(grade, section);
    } else {
      if (!/^[A-Z0-9-]{4,32}$/.test(cleanedCustom)) {
        return {
          error: 'Class registration code must be 4–32 characters using letters, numbers, or hyphens.',
          statusCode: 400,
        };
      }
      const targetHash = hashInviteCode(cleanedCustom);
      const conflict = this.db.teacherCodes.find(
        (c) => c.teacherId !== params.teacherId && safeEqualHex(c.codeHash, targetHash)
      );
      if (conflict) {
        return {
          error: `The code "${cleanedCustom}" is already used by another teacher. Please choose a different unique code.`,
          statusCode: 409,
        };
      }
      nextCode = cleanedCustom;
    }

    const nowIso = new Date().toISOString();
    const record: TeacherClassCodeRecord = {
      id: `cls-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      teacherId: params.teacherId,
      teacherUid: params.teacherUid,
      teacherName: params.teacherName.trim().slice(0, 100),
      code: nextCode,
      codeHash: hashInviteCode(nextCode),
      grade,
      section,
      isActive: true,
      usageCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    this.db.teacherCodes.unshift(record);
    this.persist();
    return { classCode: record };
  }

  public setTeacherClassCodeActive(
    teacherId: string,
    isActive: boolean
  ): { classCode?: TeacherClassCodeRecord; error?: string; statusCode?: number } {
    const existing = this.getClassCodeForTeacher(teacherId);
    if (!existing) {
      return {
        error: 'You have not created a class registration code yet.',
        statusCode: 404,
      };
    }
    const nowIso = new Date().toISOString();
    existing.isActive = Boolean(isActive);
    existing.deactivatedAt = isActive ? undefined : nowIso;
    existing.updatedAt = nowIso;
    this.persist();
    return { classCode: existing };
  }

  public validateCommonClassCode(
    rawCode: string,
    expectedRole: InviteRole = 'STUDENT'
  ): CommonClassCodeValidationResult {
    const normalized = normalizeCode(rawCode);
    if (!normalized || normalized.length < 4) {
      return {
        valid: false,
        statusCode: 400,
        error: 'Please enter a valid class registration code.',
      };
    }

    const targetHash = hashInviteCode(normalized);
    const match = this.db.teacherCodes.find((c) => safeEqualHex(c.codeHash, targetHash));
    if (!match) {
      return {
        valid: false,
        statusCode: 404,
        error: 'Registration code not found. Please check with your Class Teacher.',
      };
    }
    if (!match.isActive) {
      return {
        valid: false,
        statusCode: 403,
        error: 'This class registration code has been deactivated by the teacher.',
      };
    }

    return {
      valid: true,
      classCode: match,
      invite: {
        id: match.id,
        role: expectedRole,
        isCommonCode: true,
        studentName: '',
        intendedName: '',
        grade: match.grade,
        section: match.section,
        teacherName: match.teacherName,
        expiresAt: '',
      },
    };
  }

  public incrementClassCodeUsage(classCodeId: string): void {
    const match = this.db.teacherCodes.find((c) => c.id === classCodeId);
    if (!match) return;
    match.usageCount = (Number(match.usageCount) || 0) + 1;
    match.updatedAt = new Date().toISOString();
    this.persist();
  }
}

export const invitationStore = new InvitationStore();

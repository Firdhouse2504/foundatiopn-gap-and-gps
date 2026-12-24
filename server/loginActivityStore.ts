import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { resolveDataDir } from './dataPaths';

export type SheetSyncStatus = 'PENDING' | 'SYNCED' | 'FAILED';
export type SessionStatus = 'ACTIVE' | 'OFFLINE' | 'INTERRUPTED' | 'ENDED';
export type SessionEndReason = 'LOGOUT' | 'DISCONNECTED' | 'REPLACED';

export type LoginDeviceType = 'mobile' | 'tablet' | 'desktop';

export interface StudentLoginRecord {
  id: string;
  sessionId?: string;
  studentId: string;
  firebaseUid?: string;
  teacherUid?: string;
  role?: 'STUDENT' | 'PARENT' | 'TEACHER';
  studentName: string;
  grade: string;
  email: string;
  deviceType?: LoginDeviceType;
  browser?: string;
  authProvider?: 'password' | 'google.com';
  loginDate: string; // YYYY-MM-DD
  loginTime: string; // HH:MM:SS
  timestamp: string; // Full ISO timestamp (login time)
  lastActiveAt?: string; // Last heartbeat or confirmed activity
  lastConfirmedActivityAt?: string; // Last persisted learning activity
  disconnectedAt?: string; // Unexpected disconnect signal time (never sets logoutAt!)
  logoutAt?: string; // Explicit logout time ONLY
  endReason?: SessionEndReason;
  sessionStatus?: SessionStatus;
  durationSeconds?: number; // Reliably measured duration between login and logout/lastActive
  status: 'Successful';
  sheetSyncStatus: SheetSyncStatus;
  sheetSyncError?: string;
  syncedAt?: string;
}

export interface LoginSheetsConfig {
  spreadsheetId: string;
  spreadsheetUrl: string;
  tabName: string;
  webhookUrl: string;
  webhookSecret: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface SanitizedLoginSheetsConfig {
  spreadsheetId: string;
  spreadsheetUrl: string;
  tabName: string;
  webhookConfigured: boolean;
  webhookHost: string;
  webhookSecretConfigured: boolean;
  envWebhookActive: boolean;
  envSheetActive: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export const LOGIN_SHEET_HEADERS = [
  'Student ID',
  'Student Name',
  'Class',
  'Student Email',
  'Login Date',
  'Login Time',
  'Login Status',
] as const;

const DATA_DIR = resolveDataDir();
const ACTIVITY_FILE = path.join(DATA_DIR, 'login_activity.json');
const CONFIG_FILE = path.join(DATA_DIR, 'login_sheets_config.json');
const DEDUP_WINDOW_MS = 15_000; // Prevent duplicate rows on rapid repeat logins/retries
const ACTIVE_TIMEOUT_MS = 2 * 60 * 1000; // 2 minutes since last heartbeat/activity -> ACTIVE
const INTERRUPTED_TIMEOUT_MS = 15 * 60 * 1000; // 2-15 minutes without heartbeat -> INTERRUPTED
const SPREADSHEET_ID_REGEX = /^[a-zA-Z0-9_-]{10,120}$/;

export function computeSessionDurationSeconds(rec: StudentLoginRecord): number | null {
  const startMs = new Date(rec.timestamp).getTime();
  if (Number.isNaN(startMs)) return null;
  const endRef = rec.logoutAt || rec.disconnectedAt || rec.lastActiveAt || rec.lastConfirmedActivityAt;
  if (!endRef) return 0;
  const endMs = new Date(endRef).getTime();
  if (Number.isNaN(endMs) || endMs < startMs) return 0;
  return Math.round((endMs - startMs) / 1000);
}

/**
 * Derive honest session status without falsely claiming logout on disconnects.
 */
export function deriveSessionStatus(rec: StudentLoginRecord, nowMs = Date.now()): SessionStatus {
  if (rec.logoutAt || rec.endReason === 'LOGOUT') return 'ENDED';
  if (rec.endReason === 'DISCONNECTED') {
    const lastSignalMs = new Date(rec.disconnectedAt || rec.lastActiveAt || rec.timestamp).getTime();
    if (!Number.isNaN(lastSignalMs) && nowMs - lastSignalMs > INTERRUPTED_TIMEOUT_MS) {
      return 'OFFLINE';
    }
    return 'INTERRUPTED';
  }
  const lastMs = new Date(rec.lastActiveAt || rec.lastConfirmedActivityAt || rec.timestamp).getTime();
  if (Number.isNaN(lastMs)) return 'OFFLINE';
  const elapsed = nowMs - lastMs;
  if (elapsed <= ACTIVE_TIMEOUT_MS) return 'ACTIVE';
  if (elapsed <= INTERRUPTED_TIMEOUT_MS) return 'INTERRUPTED';
  return 'OFFLINE';
}

function hydrateRecord(rec: StudentLoginRecord): StudentLoginRecord {
  const computedStatus = deriveSessionStatus(rec);
  const durationSeconds = computeSessionDurationSeconds(rec);
  return {
    ...rec,
    sessionId: rec.sessionId || rec.id,
    lastActiveAt: rec.lastActiveAt || rec.timestamp,
    sessionStatus: computedStatus,
    durationSeconds: durationSeconds ?? undefined,
  };
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function atomicWriteJson(filePath: string, data: unknown) {
  ensureDataDir();
  const tmpFile = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmpFile, filePath);
}

export function extractSpreadsheetId(input: string): string | null {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  const urlMatch = trimmed.match(
    /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]{10,120})(?:[/?#].*)?$/
  );
  if (urlMatch && urlMatch[1]) {
    return urlMatch[1];
  }
  if (SPREADSHEET_ID_REGEX.test(trimmed)) {
    return trimmed;
  }
  return null;
}

/**
 * Only permit official Google Apps Script Web App URLs to prevent SSRF.
 */
export function isValidAppsScriptWebhookUrl(input: string): boolean {
  if (!input || typeof input !== 'string') return false;
  try {
    const parsed = new URL(input.trim());
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'script.google.com' &&
      parsed.pathname.startsWith('/macros/s/') &&
      parsed.pathname.endsWith('/exec')
    );
  } catch {
    return false;
  }
}

export function sanitizeSheetCell(value: unknown): string {
  const str = String(value ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, 500);
  // Protect against spreadsheet formula injection
  if (/^[=+\-@\t]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function toSheetRow(record: StudentLoginRecord): string[] {
  return [
    sanitizeSheetCell(record.studentId),
    sanitizeSheetCell(record.studentName),
    sanitizeSheetCell(record.grade),
    sanitizeSheetCell(record.email),
    sanitizeSheetCell(record.loginDate),
    sanitizeSheetCell(record.loginTime),
    sanitizeSheetCell(record.status),
  ];
}

export function quoteSheetName(name: string): string {
  return `'${name.replace(/'/g, "''")}'`;
}

function formatDateAndTime(date: Date): { loginDate: string; loginTime: string } {
  const pad = (n: number) => String(n).padStart(2, '0');
  const loginDate = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const loginTime = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  return { loginDate, loginTime };
}

class LoginActivityStore {
  private records: StudentLoginRecord[] = [];
  private storedConfig: LoginSheetsConfig = {
    spreadsheetId: '',
    spreadsheetUrl: '',
    tabName: 'Student Logins',
    webhookUrl: '',
    webhookSecret: '',
  };

  constructor() {
    this.load();
  }

  private load() {
    ensureDataDir();
    if (fs.existsSync(ACTIVITY_FILE)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(ACTIVITY_FILE, 'utf-8'));
        if (Array.isArray(parsed?.records)) {
          this.records = parsed.records;
        }
      } catch {
        this.records = [];
      }
    }

    if (fs.existsSync(CONFIG_FILE)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
        if (parsed && typeof parsed === 'object') {
          this.storedConfig = {
            spreadsheetId: String(parsed.spreadsheetId || ''),
            spreadsheetUrl: String(parsed.spreadsheetUrl || ''),
            tabName: String(parsed.tabName || 'Student Logins').slice(0, 60) || 'Student Logins',
            webhookUrl: String(parsed.webhookUrl || ''),
            webhookSecret: String(parsed.webhookSecret || ''),
            updatedAt: parsed.updatedAt,
            updatedBy: parsed.updatedBy,
          };
        }
      } catch {
        // Keep defaults
      }
    }
  }

  private persistRecords() {
    atomicWriteJson(ACTIVITY_FILE, { version: 1, records: this.records });
  }

  private persistConfig() {
    atomicWriteJson(CONFIG_FILE, this.storedConfig);
  }

  public getRawConfig(): LoginSheetsConfig {
    const envSheetId = extractSpreadsheetId(process.env.STUDENT_LOGIN_SHEET_ID || '') || '';
    const envTab = String(process.env.STUDENT_LOGIN_SHEET_TAB || '').trim().slice(0, 60);
    const envWebhook = String(process.env.GOOGLE_SHEETS_WEBHOOK_URL || '').trim();
    const envSecret = String(process.env.GOOGLE_SHEETS_WEBHOOK_SECRET || '').trim();

    const spreadsheetId = this.storedConfig.spreadsheetId || envSheetId;
    const spreadsheetUrl =
      this.storedConfig.spreadsheetUrl ||
      (spreadsheetId ? `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit` : '');

    return {
      spreadsheetId,
      spreadsheetUrl,
      tabName: this.storedConfig.tabName || envTab || 'Student Logins',
      webhookUrl: this.storedConfig.webhookUrl || (isValidAppsScriptWebhookUrl(envWebhook) ? envWebhook : ''),
      webhookSecret: this.storedConfig.webhookSecret || envSecret,
      updatedAt: this.storedConfig.updatedAt,
      updatedBy: this.storedConfig.updatedBy,
    };
  }

  public getSanitizedConfig(): SanitizedLoginSheetsConfig {
    const raw = this.getRawConfig();
    let webhookHost = '';
    if (raw.webhookUrl) {
      try {
        webhookHost = new URL(raw.webhookUrl).hostname;
      } catch {
        webhookHost = '';
      }
    }
    return {
      spreadsheetId: raw.spreadsheetId,
      spreadsheetUrl: raw.spreadsheetUrl,
      tabName: raw.tabName,
      webhookConfigured: Boolean(raw.webhookUrl),
      webhookHost,
      webhookSecretConfigured: Boolean(raw.webhookSecret),
      envWebhookActive: Boolean(
        !this.storedConfig.webhookUrl &&
          process.env.GOOGLE_SHEETS_WEBHOOK_URL &&
          isValidAppsScriptWebhookUrl(process.env.GOOGLE_SHEETS_WEBHOOK_URL)
      ),
      envSheetActive: Boolean(
        !this.storedConfig.spreadsheetId &&
          extractSpreadsheetId(process.env.STUDENT_LOGIN_SHEET_ID || '')
      ),
      updatedAt: raw.updatedAt,
      updatedBy: raw.updatedBy,
    };
  }

  public updateConfig(
    updates: {
      sheetUrlOrId?: string;
      tabName?: string;
      webhookUrl?: string;
      webhookSecret?: string;
      clearWebhook?: boolean;
      clearSheet?: boolean;
    },
    actorEmail: string
  ): { config?: SanitizedLoginSheetsConfig; error?: string } {
    const next: LoginSheetsConfig = { ...this.storedConfig };

    if (updates.clearSheet) {
      next.spreadsheetId = '';
      next.spreadsheetUrl = '';
    } else if (typeof updates.sheetUrlOrId === 'string' && updates.sheetUrlOrId.trim()) {
      const sheetId = extractSpreadsheetId(updates.sheetUrlOrId);
      if (!sheetId) {
        return {
          error: 'Please enter a valid Google Sheets URL or Spreadsheet ID.',
        };
      }
      next.spreadsheetId = sheetId;
      next.spreadsheetUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/edit`;
    }

    if (typeof updates.tabName === 'string' && updates.tabName.trim()) {
      const cleanTab = updates.tabName.trim().replace(/[\\/?*[\]:]/g, '').slice(0, 60);
      if (cleanTab) next.tabName = cleanTab;
    }

    if (updates.clearWebhook) {
      next.webhookUrl = '';
      next.webhookSecret = '';
    } else {
      if (typeof updates.webhookUrl === 'string' && updates.webhookUrl.trim()) {
        if (!isValidAppsScriptWebhookUrl(updates.webhookUrl)) {
          return {
            error:
              'Webhook URL must be a valid Google Apps Script deployment URL (https://script.google.com/macros/s/.../exec).',
          };
        }
        next.webhookUrl = updates.webhookUrl.trim();
      }
      if (typeof updates.webhookSecret === 'string' && updates.webhookSecret.trim()) {
        next.webhookSecret = updates.webhookSecret.trim().slice(0, 200);
      }
    }

    next.updatedAt = new Date().toISOString();
    next.updatedBy = actorEmail;

    this.storedConfig = next;
    this.persistConfig();
    return { config: this.getSanitizedConfig() };
  }

  /**
   * Append a new successful student login record.
   * Deduplicates rapid repeated requests from the same student within 15 seconds.
   */
  public recordSuccessfulStudentLogin(params: {
    sessionId?: string;
    studentId: string;
    firebaseUid?: string;
    teacherUid?: string;
    role?: 'STUDENT' | 'PARENT' | 'TEACHER';
    studentName: string;
    grade?: string;
    email: string;
    deviceType?: LoginDeviceType;
    browser?: string;
    authProvider?: 'password' | 'google.com';
  }): { record: StudentLoginRecord; isDuplicate: boolean } {
    const now = new Date();
    const nowMs = now.getTime();
    const safeDevice: LoginDeviceType =
      params.deviceType === 'mobile' || params.deviceType === 'tablet' ? params.deviceType : 'desktop';
    const safeBrowser = String(params.browser || 'Browser').replace(/[\r\n]+/g, ' ').trim().slice(0, 80) || 'Browser';
    const safeRole =
      params.role === 'PARENT' || params.role === 'TEACHER' ? params.role : 'STUDENT';
    const safeProvider = params.authProvider === 'google.com' ? 'google.com' : 'password';

    const recentMatch = this.records.find(
      (r) =>
        r.studentId === params.studentId &&
        nowMs - new Date(r.timestamp).getTime() < DEDUP_WINDOW_MS
    );

    if (recentMatch) {
      if (params.sessionId && !recentMatch.sessionId) {
        recentMatch.sessionId = params.sessionId;
      }
      if (params.firebaseUid && !recentMatch.firebaseUid) {
        recentMatch.firebaseUid = params.firebaseUid;
      }
      if (params.teacherUid && !recentMatch.teacherUid) {
        recentMatch.teacherUid = params.teacherUid;
      }
      recentMatch.deviceType = safeDevice;
      recentMatch.browser = safeBrowser;
      recentMatch.authProvider = safeProvider;
      recentMatch.role = recentMatch.role || safeRole;
      recentMatch.lastActiveAt = now.toISOString();
      recentMatch.sessionStatus = 'ACTIVE';
      this.persistRecords();
      return { record: hydrateRecord(recentMatch), isDuplicate: true };
    }

    const { loginDate, loginTime } = formatDateAndTime(now);
    const iso = now.toISOString();
    const record: StudentLoginRecord = {
      id: `login-${nowMs}-${crypto.randomBytes(4).toString('hex')}`,
      sessionId: params.sessionId || `sess-${nowMs}-${crypto.randomBytes(4).toString('hex')}`,
      studentId: String(params.studentId).slice(0, 120),
      firebaseUid: params.firebaseUid ? String(params.firebaseUid).slice(0, 128) : undefined,
      teacherUid: params.teacherUid ? String(params.teacherUid).slice(0, 128) : undefined,
      role: safeRole,
      studentName: String(params.studentName || 'User').trim().slice(0, 100),
      grade:
        safeRole === 'STUDENT'
          ? String(params.grade || 'Class 5').trim().slice(0, 32)
          : safeRole === 'PARENT'
          ? 'Parent'
          : 'Teacher',
      email: String(params.email || '').trim().toLowerCase().slice(0, 160),
      deviceType: safeDevice,
      browser: safeBrowser,
      authProvider: safeProvider,
      loginDate,
      loginTime,
      timestamp: iso,
      lastActiveAt: iso,
      sessionStatus: 'ACTIVE',
      durationSeconds: 0,
      status: 'Successful',
      sheetSyncStatus: safeRole === 'STUDENT' ? 'PENDING' : 'SYNCED',
    };

    // Store latest first
    this.records.unshift(record);
    // Keep up to 5000 login records in local DB without dropping older ones prematurely
    if (this.records.length > 5000) {
      this.records.pop();
    }
    this.persistRecords();
    return { record: hydrateRecord(record), isDuplicate: false };
  }

  private findLatestSessionRecord(studentId: string, sessionId?: string): StudentLoginRecord | undefined {
    if (sessionId) {
      const bySid = this.records.find((r) => r.studentId === studentId && r.sessionId === sessionId);
      if (bySid) return bySid;
    }
    return this.records.find((r) => r.studentId === studentId && !r.logoutAt);
  }

  public touchSessionHeartbeat(params: {
    studentId: string;
    sessionId?: string;
    at?: string;
  }): StudentLoginRecord | null {
    const rec = this.findLatestSessionRecord(params.studentId, params.sessionId);
    if (!rec || rec.logoutAt) return null;
    const ts = params.at && !Number.isNaN(new Date(params.at).getTime())
      ? new Date(params.at).toISOString()
      : new Date().toISOString();
    rec.lastActiveAt = ts;
    rec.disconnectedAt = undefined;
    if (rec.endReason === 'DISCONNECTED') {
      rec.endReason = undefined;
    }
    rec.sessionStatus = 'ACTIVE';
    rec.durationSeconds = computeSessionDurationSeconds(rec) ?? 0;
    this.persistRecords();
    return hydrateRecord(rec);
  }

  public recordSessionActivity(params: {
    studentId: string;
    sessionId?: string;
    at?: string;
  }): StudentLoginRecord | null {
    const rec = this.findLatestSessionRecord(params.studentId, params.sessionId);
    if (!rec) return null;
    const ts = params.at && !Number.isNaN(new Date(params.at).getTime())
      ? new Date(params.at).toISOString()
      : new Date().toISOString();
    const tsMs = new Date(ts).getTime();
    const prevConfirmedMs = rec.lastConfirmedActivityAt ? new Date(rec.lastConfirmedActivityAt).getTime() : 0;
    if (tsMs >= prevConfirmedMs) {
      rec.lastConfirmedActivityAt = ts;
    }
    const prevActiveMs = rec.lastActiveAt ? new Date(rec.lastActiveAt).getTime() : 0;
    if (tsMs >= prevActiveMs) {
      rec.lastActiveAt = ts;
    }
    if (!rec.logoutAt) {
      rec.disconnectedAt = undefined;
      if (rec.endReason === 'DISCONNECTED') {
        rec.endReason = undefined;
      }
      rec.sessionStatus = deriveSessionStatus(rec);
    }
    rec.durationSeconds = computeSessionDurationSeconds(rec) ?? 0;
    this.persistRecords();
    return hydrateRecord(rec);
  }

  /**
   * Mark a session as unexpectedly disconnected/interrupted.
   * NEVER sets logoutAt so teachers never see a false "Logged out" record.
   */
  public markSessionDisconnected(params: {
    studentId: string;
    sessionId?: string;
    at?: string;
  }): StudentLoginRecord | null {
    const rec = this.findLatestSessionRecord(params.studentId, params.sessionId);
    if (!rec || rec.logoutAt) return null;
    const ts = params.at && !Number.isNaN(new Date(params.at).getTime())
      ? new Date(params.at).toISOString()
      : new Date().toISOString();
    rec.disconnectedAt = ts;
    if (!rec.lastActiveAt || new Date(ts).getTime() > new Date(rec.lastActiveAt).getTime()) {
      rec.lastActiveAt = ts;
    }
    rec.endReason = 'DISCONNECTED';
    rec.sessionStatus = 'INTERRUPTED';
    rec.durationSeconds = computeSessionDurationSeconds(rec) ?? 0;
    this.persistRecords();
    return hydrateRecord(rec);
  }

  /**
   * Mark a session cleanly ended ONLY on explicit user logout.
   */
  public markSessionEnded(params: {
    studentId: string;
    sessionId?: string;
    at?: string;
  }): StudentLoginRecord | null {
    const rec = this.findLatestSessionRecord(params.studentId, params.sessionId);
    if (!rec) return null;
    const ts = params.at && !Number.isNaN(new Date(params.at).getTime())
      ? new Date(params.at).toISOString()
      : new Date().toISOString();
    rec.logoutAt = ts;
    rec.lastActiveAt = ts;
    rec.endReason = 'LOGOUT';
    rec.sessionStatus = 'ENDED';
    rec.durationSeconds = computeSessionDurationSeconds(rec) ?? 0;
    this.persistRecords();
    return hydrateRecord(rec);
  }

  public getRecordsForStudent(studentId: string, limit = 50): StudentLoginRecord[] {
    return this.records
      .filter((r) => r.studentId === studentId)
      .slice(0, Math.min(Math.max(limit, 1), 500))
      .map(hydrateRecord);
  }

  public getLatestRecordForStudent(studentId: string): StudentLoginRecord | null {
    const found = this.records.find((r) => r.studentId === studentId);
    return found ? hydrateRecord(found) : null;
  }

  public listRecords(filters?: {
    search?: string;
    date?: string;
    limit?: number;
    allowedUserIds?: Set<string>;
  }): {
    records: StudentLoginRecord[];
    stats: { total: number; synced: number; pending: number; failed: number };
  } {
    const scopedBase = filters?.allowedUserIds
      ? this.records.filter((r) => filters.allowedUserIds!.has(r.studentId))
      : this.records;

    const stats = {
      total: scopedBase.length,
      synced: scopedBase.filter((r) => r.sheetSyncStatus === 'SYNCED').length,
      pending: scopedBase.filter((r) => r.sheetSyncStatus === 'PENDING').length,
      failed: scopedBase.filter((r) => r.sheetSyncStatus === 'FAILED').length,
    };

    let filtered = scopedBase;

    if (filters?.date && /^\d{4}-\d{2}-\d{2}$/.test(filters.date)) {
      filtered = filtered.filter((r) => r.loginDate === filters.date);
    }

    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      filtered = filtered.filter(
        (r) =>
          r.studentName.toLowerCase().includes(q) ||
          r.studentId.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          r.grade.toLowerCase().includes(q)
      );
    }

    const max = Math.min(Math.max(Number(filters?.limit) || 200, 1), 1000);
    return {
      records: filtered.slice(0, max).map(hydrateRecord),
      stats,
    };
  }

  public getUnsyncedRecords(): StudentLoginRecord[] {
    // Reverse so oldest unsynced student logins are appended chronologically
    return this.records
      .filter((r) => (!r.role || r.role === 'STUDENT') && r.sheetSyncStatus !== 'SYNCED')
      .slice()
      .reverse();
  }

  public markSyncStatus(ids: string[], status: SheetSyncStatus, error?: string) {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const nowIso = new Date().toISOString();
    let changed = false;

    for (const rec of this.records) {
      if (idSet.has(rec.id)) {
        rec.sheetSyncStatus = status;
        if (status === 'SYNCED') {
          rec.syncedAt = nowIso;
          rec.sheetSyncError = undefined;
        } else if (error) {
          rec.sheetSyncError = error.slice(0, 240);
        }
        changed = true;
      }
    }

    if (changed) {
      this.persistRecords();
    }
  }
}

export const loginActivityStore = new LoginActivityStore();

/**
 * Push a single successful student login row to the configured Google Apps Script Web App.
 * Runs server-side only; failures never throw or break student authentication.
 */
export async function pushLoginRecordToWebhook(record: StudentLoginRecord): Promise<{
  ok: boolean;
  error?: string;
}> {
  const config = loginActivityStore.getRawConfig();
  if (!config.webhookUrl || !isValidAppsScriptWebhookUrl(config.webhookUrl)) {
    return { ok: false, error: 'Webhook not configured' };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const response = await fetch(config.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        action: 'appendLogin',
        secret: config.webhookSecret || undefined,
        tabName: config.tabName || 'Student Logins',
        eventId: record.id,
        row: toSheetRow(record),
      }),
    });

    const text = await response.text().catch(() => '');
    let parsed: any = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }

    if (!response.ok || parsed?.ok === false) {
      const errMsg = parsed?.error || `Google Sheets webhook responded with HTTP ${response.status}`;
      loginActivityStore.markSyncStatus([record.id], 'FAILED', errMsg);
      return { ok: false, error: errMsg };
    }

    loginActivityStore.markSyncStatus([record.id], 'SYNCED');
    return { ok: true };
  } catch (err: any) {
    const errMsg =
      err?.name === 'AbortError'
        ? 'Google Sheets webhook timed out'
        : err?.message || 'Could not reach Google Sheets webhook';
    loginActivityStore.markSyncStatus([record.id], 'FAILED', errMsg);
    return { ok: false, error: errMsg };
  } finally {
    clearTimeout(timeout);
  }
}

export function buildAppsScriptTemplate(tabName: string): string {
  const safeTab = String(tabName || 'Student Logins').replace(/['\\]/g, '').slice(0, 60);
  return `// Google Apps Script Web App for Foundation Gap Student Login Tracking
// 1. Open your EXISTING Google Sheet -> Extensions -> Apps Script
// 2. Replace Code.gs with this script and optionally set WEBHOOK_SECRET below
// 3. Click Deploy -> New deployment -> Web app
//    - Execute as: Me (Teacher account)
//    - Who has access: Anyone
// 4. Copy the Web App URL (ending in /exec) into the Teacher Dashboard or GOOGLE_SHEETS_WEBHOOK_URL secret.

var DEFAULT_TAB = '${safeTab}';
var WEBHOOK_SECRET = ''; // Optional: match GOOGLE_SHEETS_WEBHOOK_SECRET in your server settings
var HEADERS = ['Student ID', 'Student Name', 'Class', 'Student Email', 'Login Date', 'Login Time', 'Login Status'];

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents || '{}');
    if (WEBHOOK_SECRET && payload.secret !== WEBHOOK_SECRET) {
      return jsonOut({ ok: false, error: 'Unauthorized secret' });
    }
    if (payload.action === 'ping') {
      return jsonOut({ ok: true, status: 'connected' });
    }
    var sheetName = payload.tabName || DEFAULT_TAB;
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
    // Simple duplicate check using PropertiesService (last 100 event IDs)
    if (payload.eventId) {
      var props = PropertiesService.getScriptProperties();
      var seen = JSON.parse(props.getProperty('SEEN_IDS') || '[]');
      if (seen.indexOf(payload.eventId) !== -1) {
        return jsonOut({ ok: true, duplicate: true });
      }
      seen.push(payload.eventId);
      if (seen.length > 100) seen = seen.slice(seen.length - 100);
      props.setProperty('SEEN_IDS', JSON.stringify(seen));
    }
    if (Array.isArray(payload.row) && payload.row.length > 0) {
      sheet.appendRow(payload.row);
    }
    return jsonOut({ ok: true, appended: true });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}`;
}

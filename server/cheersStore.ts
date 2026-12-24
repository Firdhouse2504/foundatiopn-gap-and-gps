import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { resolveDataDir } from './dataPaths';

export interface CheerPreset {
  id: string;
  emoji: string;
  label: string;
  message: string;
}

export const PREDEFINED_CHEERS: CheerPreset[] = [
  { id: 'amazing-work', emoji: '🌟', label: 'Amazing Work!', message: 'Amazing Work!' },
  { id: 'excellent-performance', emoji: '🎉', label: 'Excellent Performance!', message: 'Excellent Performance!' },
  { id: 'maths-star', emoji: '🏆', label: 'Maths Star!', message: 'Maths Star!' },
  { id: 'keep-going', emoji: '💪', label: 'Keep Going!', message: 'Keep Going!' },
  { id: 'great-improvement', emoji: '❤️', label: 'Great Improvement!', message: 'Great Improvement!' },
  { id: 'doing-brilliantly', emoji: '🚀', label: "You're Doing Brilliantly!", message: "You're Doing Brilliantly!" },
  { id: 'wonderful-effort', emoji: '📚', label: 'Wonderful Effort!', message: 'Wonderful Effort!' },
  { id: 'super-learner', emoji: '⭐', label: 'Super Learner!', message: 'Super Learner!' },
];

export interface CheerRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  studentId: string;
  studentName: string;
  studentGrade: string;
  message: string;
  emoji: string;
  isPreset: boolean;
  read: boolean;
  readAt?: string;
  createdAt: string;
}

export interface StudentFacingCheer {
  id: string;
  teacherName: string;
  message: string;
  emoji: string;
  isPreset: boolean;
  read: boolean;
  readAt?: string;
  createdAt: string;
}

interface CheersDatabase {
  cheers: CheerRecord[];
}

const DATA_DIR = resolveDataDir();
const CHEERS_FILE = path.join(DATA_DIR, 'cheers.json');
const MAX_MESSAGE_LENGTH = 280;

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

/**
 * Strip ASCII control characters and bound length to keep cheer text clean and safe.
 */
export function sanitizeCheerMessage(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_MESSAGE_LENGTH);
}

class CheersStore {
  private db: CheersDatabase;

  constructor() {
    this.db = this.load();
  }

  private load(): CheersDatabase {
    try {
      ensureDataDir();
      if (!fs.existsSync(CHEERS_FILE)) {
        return { cheers: [] };
      }
      const parsed = JSON.parse(fs.readFileSync(CHEERS_FILE, 'utf-8'));
      return {
        cheers: Array.isArray(parsed?.cheers) ? parsed.cheers : [],
      };
    } catch {
      return { cheers: [] };
    }
  }

  private persist() {
    atomicWriteJson(CHEERS_FILE, this.db);
  }

  public createCheer(params: {
    teacherId: string;
    teacherName: string;
    studentId: string;
    studentName: string;
    studentGrade: string;
    presetId?: string;
    customMessage?: string;
  }): { cheer?: CheerRecord; error?: string } {
    const preset = params.presetId
      ? PREDEFINED_CHEERS.find((p) => p.id === params.presetId)
      : undefined;

    let finalMessage = '';
    let emoji = '🌟';
    let isPreset = false;

    const cleanedCustom = sanitizeCheerMessage(params.customMessage);

    if (cleanedCustom.length > 0) {
      finalMessage = cleanedCustom;
      emoji = preset?.emoji || '💛';
      isPreset = false;
    } else if (preset) {
      finalMessage = preset.message;
      emoji = preset.emoji;
      isPreset = true;
    } else {
      return { error: 'Please select a predefined cheer or write a custom appreciation message.' };
    }

    if (finalMessage.length < 2) {
      return { error: 'Cheer message must be at least 2 characters.' };
    }

    const cheer: CheerRecord = {
      id: `cheer-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      teacherId: params.teacherId,
      teacherName: params.teacherName,
      studentId: params.studentId,
      studentName: params.studentName,
      studentGrade: params.studentGrade || 'Class 5',
      message: finalMessage,
      emoji,
      isPreset,
      read: false,
      createdAt: new Date().toISOString(),
    };

    this.db.cheers.unshift(cheer);
    this.persist();
    return { cheer };
  }

  public listByTeacher(teacherId: string, studentIdFilter?: string): CheerRecord[] {
    return this.db.cheers
      .filter((c) => c.teacherId === teacherId && (!studentIdFilter || c.studentId === studentIdFilter))
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public listForStudent(studentId: string): StudentFacingCheer[] {
    return this.db.cheers
      .filter((c) => c.studentId === studentId)
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((c) => ({
        id: c.id,
        teacherName: c.teacherName,
        message: c.message,
        emoji: c.emoji,
        isPreset: c.isPreset,
        read: c.read,
        readAt: c.readAt,
        createdAt: c.createdAt,
      }));
  }

  public markAsRead(cheerId: string, studentId: string): { cheer?: StudentFacingCheer; error?: string } {
    const cheer = this.db.cheers.find((c) => c.id === cheerId && c.studentId === studentId);
    if (!cheer) {
      return { error: 'Cheer not found.' };
    }
    if (!cheer.read) {
      cheer.read = true;
      cheer.readAt = new Date().toISOString();
      this.persist();
    }
    return {
      cheer: {
        id: cheer.id,
        teacherName: cheer.teacherName,
        message: cheer.message,
        emoji: cheer.emoji,
        isPreset: cheer.isPreset,
        read: cheer.read,
        readAt: cheer.readAt,
        createdAt: cheer.createdAt,
      },
    };
  }
}

export const cheersStore = new CheersStore();

import {
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  addDoc,
  collection,
  getDocs,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  increment,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, auth, OperationType, handleFirestoreError } from './firebase';
import { Student } from '../types';
import { puzzleStreakService } from './puzzleStreakService';
import { DeviceType } from './deviceInfo';

const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

function sanitizeId(raw: string | undefined, fallback = 'general'): string {
  const cleaned = String(raw || fallback)
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 64);
  return ID_PATTERN.test(cleaned) && cleaned.length > 0 ? cleaned : fallback;
}

function clampString(raw: unknown, maxLen: number, fallback = ''): string {
  const str = String(raw ?? fallback).trim();
  return (str || fallback).slice(0, maxLen);
}

function clampNumber(raw: unknown, min = 0, max = 1000000): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function countMasteredSkills(student: Student): number {
  return Object.values(student.skills || {}).filter((s) => s.status === 'MASTERED').length;
}

function todayIsoDate(): string {
  return new Date().toISOString().split('T')[0];
}

export type StudyEventType =
  | 'LESSON_STARTED'
  | 'LESSON_COMPLETED'
  | 'PRACTICE_CORRECT'
  | 'PRACTICE_INCORRECT'
  | 'DIAGNOSTIC_COMPLETED'
  | 'QUIZ_ATTEMPT'
  | 'PUZZLE_SOLVED'
  | 'PUZZLE_ATTEMPTED'
  | 'SKILL_MASTERED'
  | 'SUBJECT_SWITCHED'
  | 'STUDY_SESSION_TIME'
  | 'STREAK_UPDATED';

export interface FirestoreStudentRecord {
  id: string;
  ownerId: string;
  studentId: string;
  teacherUid?: string;
  teacherName?: string;
  section?: string;
  username?: string;
  name: string;
  grade: 'Class 3' | 'Class 4' | 'Class 5';
  language: 'English' | 'Hindi';
  activeSubject: 'MATH' | 'ENGLISH';
  activeSkillId: string;
  creditPoints: number;
  completedActivitiesCount: number;
  completedLessonsCount: number;
  studyTimeSeconds: number;
  quizAttemptsCount: number;
  quizCorrectCount: number;
  currentStreak: number;
  bestStreak: number;
  totalPuzzlesSolved: number;
  masteredSkillCount: number;
  lastActiveDate: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface FirestoreActivityRecord {
  id: string;
  ownerId: string;
  teacherUid?: string;
  studentId: string;
  studentName: string;
  eventType: StudyEventType;
  subject: 'MATH' | 'ENGLISH';
  skillId?: string;
  summary: string;
  durationSeconds?: number;
  isCorrect?: boolean;
  creditsAwarded?: number;
  currentStreak?: number;
  createdAt?: any;
}

export interface FirestoreQuizAttemptRecord {
  id: string;
  ownerId: string;
  teacherUid?: string;
  studentId: string;
  studentName: string;
  skillId: string;
  attemptType: 'PRACTICE' | 'REASSESSMENT' | 'REVISION' | 'DIAGNOSTIC' | 'PUZZLE';
  questionPrompt: string;
  selectedAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  scoreChange: number;
  creditsAwarded: number;
  timeSpentMs: number;
  createdAt?: any;
}

export interface FirestoreParentLinkRecord {
  id: string;
  parentUid: string;
  studentUid: string;
  teacherUid: string;
  parentName: string;
  parentEmail?: string;
  studentName: string;
  teacherName: string;
  grade: 'Class 3' | 'Class 4' | 'Class 5';
  section?: string;
  linkedBy?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface LiveParentChildBundle {
  link: FirestoreParentLinkRecord;
  profile: FirestoreStudentRecord | null;
  activities: FirestoreActivityRecord[];
  quizAttempts: FirestoreQuizAttemptRecord[];
}

function toTimestampMillis(value: any): number {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? 0 : ms;
  }
  if (typeof value?.toMillis === 'function') return value.toMillis();
  if (typeof value?.seconds === 'number') return value.seconds * 1000;
  return 0;
}

function sortByTimestampDesc<T>(items: T[], field: keyof T): T[] {
  return [...items].sort(
    (a, b) => toTimestampMillis(b[field]) - toTimestampMillis(a[field])
  );
}

class FirestoreService {
  // Serialize profile syncs per UID so rapid/duplicate calls never race getDoc -> setDoc
  private profileSyncQueues = new Map<string, Promise<void>>();
  private cachedTeacherUidByStudent = new Map<string, string>();

  public setActiveTeacherUid(teacherUid?: string | null, studentUid?: string | null): void {
    const sUid = String(studentUid || auth.currentUser?.uid || '').trim();
    const cleaned = String(teacherUid || '').trim();
    if (sUid && ID_PATTERN.test(sUid) && cleaned && ID_PATTERN.test(cleaned)) {
      this.cachedTeacherUidByStudent.set(sUid, cleaned);
    }
  }

  /**
   * Resolves the student's verified assigned teacherUid directly from `/teacherAssignments/{uid}`
   * so studyActivities, quizAttempts, and loginLogs always satisfy `matchesAssignedTeacher`.
   */
  public async resolveAssignedTeacherUidForStudent(studentUid: string): Promise<string> {
    if (!studentUid || !ID_PATTERN.test(studentUid)) return '';
    if (this.cachedTeacherUidByStudent.has(studentUid)) {
      return this.cachedTeacherUidByStudent.get(studentUid) || '';
    }
    try {
      const snap = await getDoc(doc(db, 'teacherAssignments', studentUid));
      if (snap.exists()) {
        const uid = String(snap.data()?.teacherUid || '').trim();
        const validUid = uid && ID_PATTERN.test(uid) ? uid : '';
        this.cachedTeacherUidByStudent.set(studentUid, validUid);
        return validUid;
      }
      this.cachedTeacherUidByStudent.set(studentUid, '');
      return '';
    } catch {
      return '';
    }
  }

  public clearCachedTeacherAssignments(): void {
    this.cachedTeacherUidByStudent.clear();
  }

  private isReadyForWrites(): string | null {
    const user = auth.currentUser;
    if (!user || !user.uid || !user.emailVerified) return null;
    return user.uid;
  }

  /**
   * Create or update the authenticated student's summary document in Firestore
   * without overwriting accumulated server metrics (studyTimeSeconds, quiz counts).
   */
  public syncStudentProfile(
    student: Student,
    overrides?: {
      completedLessonsDelta?: number;
      studyTimeDeltaSeconds?: number;
      quizAttemptsDelta?: number;
      quizCorrectDelta?: number;
      currentStreak?: number;
      bestStreak?: number;
      totalPuzzlesSolved?: number;
    }
  ): Promise<void> {
    const uid = this.isReadyForWrites();
    if (!uid) return Promise.resolve();

    const prev = this.profileSyncQueues.get(uid) || Promise.resolve();
    const next = prev
      .catch(() => {
        // Keep queue alive even if an earlier write errored
      })
      .then(() => this.performSyncStudentProfile(uid, student, overrides));

    this.profileSyncQueues.set(uid, next);
    return next.finally(() => {
      if (this.profileSyncQueues.get(uid) === next) {
        this.profileSyncQueues.delete(uid);
      }
    });
  }

  private async performSyncStudentProfile(
    uid: string,
    student: Student,
    overrides?: {
      completedLessonsDelta?: number;
      studyTimeDeltaSeconds?: number;
      quizAttemptsDelta?: number;
      quizCorrectDelta?: number;
      currentStreak?: number;
      bestStreak?: number;
      totalPuzzlesSolved?: number;
    }
  ): Promise<void> {
    // Re-check auth state in case user signed out while queued
    if (!auth.currentUser || auth.currentUser.uid !== uid || !auth.currentUser.emailVerified) {
      return;
    }

    const path = `students/${uid}`;
    const ref = doc(db, 'students', uid);
    const streak = puzzleStreakService.getStreakData(student.id);
    const masteredSkillCount = countMasteredSkills(student);
    const safeGrade =
      student.grade === 'Class 3' || student.grade === 'Class 4' || student.grade === 'Class 5'
        ? student.grade
        : 'Class 5';
    const safeLang = student.language === 'Hindi' ? 'Hindi' : 'English';
    const safeSubject = student.activeSubject === 'ENGLISH' ? 'ENGLISH' : 'MATH';

    const buildUpdatePayload = (): Record<string, any> => {
      const payload: Record<string, any> = {
        studentId: sanitizeId(student.id, uid),
        name: clampString(student.name, 100, 'Learner'),
        grade: safeGrade,
        language: safeLang,
        activeSubject: safeSubject,
        activeSkillId: sanitizeId(student.activeSkillId, 'num-rec'),
        creditPoints: Math.round(clampNumber(student.creditPoints, 0, 10000000)),
        completedActivitiesCount: Math.round(
          clampNumber(student.completedActivitiesCount, 0, 1000000)
        ),
        currentStreak: Math.round(
          clampNumber(overrides?.currentStreak ?? streak.currentStreak, 0, 10000)
        ),
        bestStreak: Math.round(clampNumber(overrides?.bestStreak ?? streak.bestStreak, 0, 10000)),
        totalPuzzlesSolved: Math.round(
          clampNumber(overrides?.totalPuzzlesSolved ?? streak.totalPuzzlesSolved, 0, 1000000)
        ),
        masteredSkillCount: Math.round(clampNumber(masteredSkillCount, 0, 1000)),
        lastActiveDate: todayIsoDate(),
        updatedAt: serverTimestamp(),
      };

      if (overrides?.completedLessonsDelta && overrides.completedLessonsDelta > 0) {
        payload.completedLessonsCount = increment(Math.floor(overrides.completedLessonsDelta));
      }
      if (overrides?.studyTimeDeltaSeconds && overrides.studyTimeDeltaSeconds > 0) {
        payload.studyTimeSeconds = increment(Math.floor(overrides.studyTimeDeltaSeconds));
      }
      if (overrides?.quizAttemptsDelta && overrides.quizAttemptsDelta > 0) {
        payload.quizAttemptsCount = increment(Math.floor(overrides.quizAttemptsDelta));
      }
      if (overrides?.quizCorrectDelta && overrides.quizCorrectDelta > 0) {
        payload.quizCorrectCount = increment(Math.floor(overrides.quizCorrectDelta));
      }
      return payload;
    };

    const buildCreatePayload = (): Record<string, any> => ({
      ownerId: uid,
      studentId: sanitizeId(student.id, uid),
      name: clampString(student.name, 100, 'Learner'),
      grade: safeGrade,
      language: safeLang,
      activeSubject: safeSubject,
      activeSkillId: sanitizeId(student.activeSkillId, 'num-rec'),
      creditPoints: Math.round(clampNumber(student.creditPoints, 0, 10000000)),
      completedActivitiesCount: Math.round(
        clampNumber(student.completedActivitiesCount, 0, 1000000)
      ),
      completedLessonsCount: Math.round(clampNumber(overrides?.completedLessonsDelta ?? 0, 0, 100000)),
      studyTimeSeconds: Math.round(clampNumber(overrides?.studyTimeDeltaSeconds ?? 0, 0, 100000000)),
      quizAttemptsCount: Math.round(clampNumber(overrides?.quizAttemptsDelta ?? 0, 0, 1000000)),
      quizCorrectCount: Math.round(clampNumber(overrides?.quizCorrectDelta ?? 0, 0, 1000000)),
      currentStreak: Math.round(
        clampNumber(overrides?.currentStreak ?? streak.currentStreak, 0, 10000)
      ),
      bestStreak: Math.round(clampNumber(overrides?.bestStreak ?? streak.bestStreak, 0, 10000)),
      totalPuzzlesSolved: Math.round(
        clampNumber(overrides?.totalPuzzlesSolved ?? streak.totalPuzzlesSolved, 0, 1000000)
      ),
      masteredSkillCount: Math.round(clampNumber(masteredSkillCount, 0, 1000)),
      lastActiveDate: todayIsoDate(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        try {
          await setDoc(ref, buildCreatePayload());
        } catch (createErr: any) {
          // If the document was just created by another tab/session (stale cache),
          // retry cleanly as an update without modifying immutable createdAt/ownerId.
          if (createErr?.code === 'permission-denied') {
            const freshSnap = await getDocFromServer(ref).catch(() => null);
            if (freshSnap?.exists()) {
              const existingData = freshSnap.data();
              if (!existingData?.ownerId || existingData.ownerId === uid) {
                await updateDoc(ref, buildUpdatePayload());
              }
              return;
            }
          }
          // Silently skip background sync if Firestore rules reject (primary persistence is server API)
          return;
        }
      } else {
        const existingData = snap.data() || {};
        if (existingData.ownerId && existingData.ownerId !== uid) {
          return;
        }
        const updatePayload = buildUpdatePayload();
        // Ensure legacy documents missing required numeric fields still satisfy strict rules
        if (typeof existingData.completedLessonsCount !== 'number' && !('completedLessonsCount' in updatePayload)) {
          updatePayload.completedLessonsCount = 0;
        }
        if (typeof existingData.studyTimeSeconds !== 'number' && !('studyTimeSeconds' in updatePayload)) {
          updatePayload.studyTimeSeconds = 0;
        }
        if (typeof existingData.quizAttemptsCount !== 'number' && !('quizAttemptsCount' in updatePayload)) {
          updatePayload.quizAttemptsCount = 0;
        }
        if (typeof existingData.quizCorrectCount !== 'number' && !('quizCorrectCount' in updatePayload)) {
          updatePayload.quizCorrectCount = 0;
        }
        await updateDoc(ref, updatePayload);
      }
    } catch {
      // Background Cloud Firestore sync is best-effort; avoid crashing student flows with unhandled rejections
      return;
    }
  }

  public async recordStudySessionTime(student: Student, durationSeconds: number): Promise<void> {
    const seconds = Math.floor(clampNumber(durationSeconds, 0, 86400));
    if (seconds < 10) return;

    const uid = this.isReadyForWrites();
    if (!uid) return;

    await this.syncStudentProfile(student, { studyTimeDeltaSeconds: seconds });
    await this.logStudyActivity({
      student,
      eventType: 'STUDY_SESSION_TIME',
      skillId: student.activeSkillId,
      summary: `Studied ${student.activeSubject === 'ENGLISH' ? 'English' : 'Math'} for ${Math.max(1, Math.round(seconds / 60))} min`,
      durationSeconds: seconds,
    });
  }

  public async logStudyActivity(params: {
    student: Student;
    eventType: StudyEventType;
    skillId?: string;
    summary: string;
    durationSeconds?: number;
    isCorrect?: boolean;
    creditsAwarded?: number;
    currentStreak?: number;
    teacherUid?: string;
  }): Promise<void> {
    const uid = this.isReadyForWrites();
    if (!uid) return;

    const path = 'studyActivities';
    const payload: Record<string, any> = {
      ownerId: uid,
      studentId: sanitizeId(params.student.id, uid),
      studentName: clampString(params.student.name, 100, 'Learner'),
      eventType: params.eventType,
      subject: params.student.activeSubject === 'ENGLISH' ? 'ENGLISH' : 'MATH',
      summary: clampString(params.summary, 240, params.eventType),
      createdAt: serverTimestamp(),
    };

    // Resolve verified teacherUid from teacherAssignments/{uid} so the teacher's live dashboard receives this activity
    const resolvedTeacherUid =
      (params.teacherUid && ID_PATTERN.test(params.teacherUid) ? params.teacherUid : '') ||
      (await this.resolveAssignedTeacherUidForStudent(uid));
    if (resolvedTeacherUid && ID_PATTERN.test(resolvedTeacherUid)) {
      payload.teacherUid = resolvedTeacherUid;
    }
    if (params.skillId) {
      payload.skillId = clampString(params.skillId, 64);
    }
    if (typeof params.durationSeconds === 'number') {
      payload.durationSeconds = clampNumber(params.durationSeconds, 0, 86400);
    }
    if (typeof params.isCorrect === 'boolean') {
      payload.isCorrect = params.isCorrect;
    }
    if (typeof params.creditsAwarded === 'number') {
      payload.creditsAwarded = clampNumber(params.creditsAwarded, 0, 10000);
    }
    if (typeof params.currentStreak === 'number') {
      payload.currentStreak = clampNumber(params.currentStreak, 0, 10000);
    }

    try {
      await addDoc(collection(db, path), payload);
    } catch {
      // Background activity logging is best-effort; server API remains authoritative
      return;
    }
  }

  public async logQuizAttempt(params: {
    student: Student;
    skillId: string;
    attemptType: 'PRACTICE' | 'REASSESSMENT' | 'REVISION' | 'DIAGNOSTIC' | 'PUZZLE';
    questionPrompt: string;
    selectedAnswer: string | number;
    correctAnswer: string | number;
    isCorrect: boolean;
    scoreChange: number;
    creditsAwarded: number;
    timeSpentMs?: number;
    teacherUid?: string;
  }): Promise<void> {
    const uid = this.isReadyForWrites();
    if (!uid) return;

    const path = 'quizAttempts';
    const payload: Record<string, any> = {
      ownerId: uid,
      studentId: sanitizeId(params.student.id, uid),
      studentName: clampString(params.student.name, 100, 'Learner'),
      skillId: sanitizeId(params.skillId, 'general'),
      attemptType: params.attemptType,
      questionPrompt: clampString(params.questionPrompt, 400, 'Practice question'),
      selectedAnswer: clampString(params.selectedAnswer, 160, '-'),
      correctAnswer: clampString(params.correctAnswer, 160, '-'),
      isCorrect: Boolean(params.isCorrect),
      scoreChange: clampNumber(params.scoreChange, -100, 100),
      creditsAwarded: clampNumber(params.creditsAwarded, 0, 10000),
      timeSpentMs: clampNumber(params.timeSpentMs ?? 0, 0, 3600000),
      createdAt: serverTimestamp(),
    };
    const resolvedTeacherUid =
      (params.teacherUid && ID_PATTERN.test(params.teacherUid) ? params.teacherUid : '') ||
      (await this.resolveAssignedTeacherUidForStudent(uid));
    if (resolvedTeacherUid && ID_PATTERN.test(resolvedTeacherUid)) {
      payload.teacherUid = resolvedTeacherUid;
    }

    try {
      await addDoc(collection(db, path), payload);
      await this.syncStudentProfile(params.student, {
        quizAttemptsDelta: 1,
        quizCorrectDelta: params.isCorrect ? 1 : 0,
      });
    } catch {
      // Background quiz logging is best-effort; server API remains authoritative
      return;
    }
  }

  // ==========================================
  // TEACHER MONITORING QUERIES (FIRESTORE)
  // ==========================================

  public async fetchClassroomDashboard(scopeTeacherUid?: string): Promise<{
    students: FirestoreStudentRecord[];
    activities: FirestoreActivityRecord[];
    quizAttempts: FirestoreQuizAttemptRecord[];
    totalStudyMinutes: number;
    totalLessonsCompleted: number;
    totalQuizAttempts: number;
    overallQuizAccuracy: number;
    totalPuzzlesSolved: number;
    bestClassStreak: number;
  }> {
    if (!auth.currentUser) {
      return {
        students: [],
        activities: [],
        quizAttempts: [],
        totalStudyMinutes: 0,
        totalLessonsCompleted: 0,
        totalQuizAttempts: 0,
        overallQuizAccuracy: 0,
        totalPuzzlesSolved: 0,
        bestClassStreak: 0,
      };
    }

    const useTeacherScope = Boolean(scopeTeacherUid && ID_PATTERN.test(scopeTeacherUid));

    // Avoid composite-index requirements by filtering with where(...) + limit(...) and sorting client-side
    const studentsQuery = useTeacherScope
      ? query(
          collection(db, 'students'),
          where('teacherUid', '==', scopeTeacherUid),
          limit(100)
        )
      : query(collection(db, 'students'), orderBy('updatedAt', 'desc'), limit(100));

    const activitiesQuery = useTeacherScope
      ? query(
          collection(db, 'studyActivities'),
          where('teacherUid', '==', scopeTeacherUid),
          limit(100)
        )
      : query(collection(db, 'studyActivities'), orderBy('createdAt', 'desc'), limit(100));

    const attemptsQuery = useTeacherScope
      ? query(
          collection(db, 'quizAttempts'),
          where('teacherUid', '==', scopeTeacherUid),
          limit(100)
        )
      : query(collection(db, 'quizAttempts'), orderBy('createdAt', 'desc'), limit(100));

    const [studentsSnap, activitiesSnap, attemptsSnap] = await Promise.all([
      getDocs(studentsQuery).catch((err) => handleFirestoreError(err, OperationType.LIST, 'students')),
      getDocs(activitiesQuery).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, 'studyActivities')
      ),
      getDocs(attemptsQuery).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, 'quizAttempts')
      ),
    ]);

    const students = sortByTimestampDesc(
      studentsSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FirestoreStudentRecord, 'id'>),
      })),
      'updatedAt'
    );
    const activities = sortByTimestampDesc(
      activitiesSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FirestoreActivityRecord, 'id'>),
      })),
      'createdAt'
    );
    const quizAttempts = sortByTimestampDesc(
      attemptsSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FirestoreQuizAttemptRecord, 'id'>),
      })),
      'createdAt'
    );

    const totalStudySeconds = students.reduce((s, st) => s + (st.studyTimeSeconds || 0), 0);
    const totalLessonsCompleted = students.reduce((s, st) => s + (st.completedLessonsCount || 0), 0);
    const totalQuizAttempts = students.reduce((s, st) => s + (st.quizAttemptsCount || 0), 0);
    const totalQuizCorrect = students.reduce((s, st) => s + (st.quizCorrectCount || 0), 0);
    const totalPuzzlesSolved = students.reduce((s, st) => s + (st.totalPuzzlesSolved || 0), 0);
    const bestClassStreak = students.reduce((m, st) => Math.max(m, st.bestStreak || 0), 0);

    return {
      students,
      activities,
      quizAttempts,
      totalStudyMinutes: Math.round(totalStudySeconds / 60),
      totalLessonsCompleted,
      totalQuizAttempts,
      overallQuizAccuracy:
        totalQuizAttempts > 0 ? Math.round((totalQuizCorrect / totalQuizAttempts) * 100) : 0,
      totalPuzzlesSolved,
      bestClassStreak,
    };
  }

  /**
   * Real-time Firestore subscription for the Teacher Dashboard:
   * streams assigned students, their linked parents, study activities, and quiz attempts.
   */
  public subscribeToClassroomFirestore(
    options: { teacherUid: string; isAdmin: boolean },
    onUpdate: (data: {
      students: FirestoreStudentRecord[];
      activities: FirestoreActivityRecord[];
      quizAttempts: FirestoreQuizAttemptRecord[];
      parentLinks: FirestoreParentLinkRecord[];
    }) => void,
    onError?: (err: unknown) => void
  ): () => void {
    const activeUid = auth.currentUser?.uid;
    if (!activeUid || !auth.currentUser?.emailVerified) {
      return () => {};
    }

    const useTeacherScope = !options.isAdmin && Boolean(options.teacherUid && ID_PATTERN.test(options.teacherUid));
    let students: FirestoreStudentRecord[] = [];
    let activities: FirestoreActivityRecord[] = [];
    let quizAttempts: FirestoreQuizAttemptRecord[] = [];
    let parentLinks: FirestoreParentLinkRecord[] = [];

    const emit = () => {
      onUpdate({ students, activities, quizAttempts, parentLinks });
    };

    const studentsQuery = useTeacherScope
      ? query(collection(db, 'students'), where('teacherUid', '==', options.teacherUid), limit(100))
      : query(collection(db, 'students'), limit(100));
    const activitiesQuery = useTeacherScope
      ? query(collection(db, 'studyActivities'), where('teacherUid', '==', options.teacherUid), limit(100))
      : query(collection(db, 'studyActivities'), limit(100));
    const attemptsQuery = useTeacherScope
      ? query(collection(db, 'quizAttempts'), where('teacherUid', '==', options.teacherUid), limit(100))
      : query(collection(db, 'quizAttempts'), limit(100));
    const linksQuery = useTeacherScope
      ? query(collection(db, 'parentStudentLinks'), where('teacherUid', '==', options.teacherUid), limit(100))
      : query(collection(db, 'parentStudentLinks'), limit(100));

    const unsubs = [
      onSnapshot(
        studentsQuery,
        (snap) => {
          students = sortByTimestampDesc(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreStudentRecord, 'id'>) })),
            'updatedAt'
          );
          emit();
        },
        (err) => onError?.(err)
      ),
      onSnapshot(
        activitiesQuery,
        (snap) => {
          activities = sortByTimestampDesc(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreActivityRecord, 'id'>) })),
            'createdAt'
          );
          emit();
        },
        (err) => onError?.(err)
      ),
      onSnapshot(
        attemptsQuery,
        (snap) => {
          quizAttempts = sortByTimestampDesc(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreQuizAttemptRecord, 'id'>) })),
            'createdAt'
          );
          emit();
        },
        (err) => onError?.(err)
      ),
      onSnapshot(
        linksQuery,
        (snap) => {
          parentLinks = sortByTimestampDesc(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreParentLinkRecord, 'id'>) })),
            'updatedAt'
          );
          emit();
        },
        (err) => onError?.(err)
      ),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }

  /**
   * Real-time Firestore subscription for the Parent Portal:
   * watches strictly `/parentStudentLinks` where `parentUid == activeUid`, then subscribes
   * to each verified linked child's profile, activities, and quiz attempts.
   */
  public subscribeToParentChildrenFirestore(
    parentUid: string,
    onUpdate: (bundles: LiveParentChildBundle[]) => void,
    onError?: (err: unknown) => void
  ): () => void {
    if (!auth.currentUser || auth.currentUser.uid !== parentUid || !auth.currentUser.emailVerified) {
      return () => {};
    }

    const childUnsubs = new Map<string, Array<() => void>>();
    const bundleMap = new Map<string, LiveParentChildBundle>();

    const emit = () => {
      const sorted = Array.from(bundleMap.values()).sort((a, b) =>
        (a.link.studentName || '').localeCompare(b.link.studentName || '')
      );
      onUpdate(sorted);
    };

    const cleanupChild = (studentUid: string) => {
      const fns = childUnsubs.get(studentUid);
      if (fns) {
        fns.forEach((fn) => fn());
        childUnsubs.delete(studentUid);
      }
      bundleMap.delete(studentUid);
    };

    const linksQuery = query(
      collection(db, 'parentStudentLinks'),
      where('parentUid', '==', parentUid),
      limit(20)
    );

    const linksUnsub = onSnapshot(
      linksQuery,
      (snap) => {
        const currentIds = new Set<string>();
        snap.docs.forEach((d) => {
          const link = { id: d.id, ...(d.data() as Omit<FirestoreParentLinkRecord, 'id'>) };
          if (!link.studentUid || !ID_PATTERN.test(link.studentUid)) return;
          currentIds.add(link.studentUid);

          const existing = bundleMap.get(link.studentUid);
          if (existing) {
            existing.link = link;
          } else {
            bundleMap.set(link.studentUid, {
              link,
              profile: null,
              activities: [],
              quizAttempts: [],
            });
          }

          if (!childUnsubs.has(link.studentUid)) {
            const sUid = link.studentUid;
            const uProfile = onSnapshot(
              doc(db, 'students', sUid),
              (sSnap) => {
                const entry = bundleMap.get(sUid);
                if (!entry) return;
                entry.profile = sSnap.exists()
                  ? ({ id: sSnap.id, ...(sSnap.data() as Omit<FirestoreStudentRecord, 'id'>) } as FirestoreStudentRecord)
                  : null;
                emit();
              },
              (err) => onError?.(err)
            );
            const uActs = onSnapshot(
              query(collection(db, 'studyActivities'), where('ownerId', '==', sUid), limit(40)),
              (aSnap) => {
                const entry = bundleMap.get(sUid);
                if (!entry) return;
                entry.activities = sortByTimestampDesc(
                  aSnap.docs.map((ad) => ({
                    id: ad.id,
                    ...(ad.data() as Omit<FirestoreActivityRecord, 'id'>),
                  })),
                  'createdAt'
                );
                emit();
              },
              () => {
                // Keep profile visible even if activity query hits transient permission error
              }
            );
            const uAttempts = onSnapshot(
              query(collection(db, 'quizAttempts'), where('ownerId', '==', sUid), limit(40)),
              (qSnap) => {
                const entry = bundleMap.get(sUid);
                if (!entry) return;
                entry.quizAttempts = sortByTimestampDesc(
                  qSnap.docs.map((qd) => ({
                    id: qd.id,
                    ...(qd.data() as Omit<FirestoreQuizAttemptRecord, 'id'>),
                  })),
                  'createdAt'
                );
                emit();
              },
              () => {
                // Keep profile visible even if attempts query hits transient permission error
              }
            );
            childUnsubs.set(sUid, [uProfile, uActs, uAttempts]);
          }
        });

        for (const oldUid of Array.from(childUnsubs.keys())) {
          if (!currentIds.has(oldUid)) {
            cleanupChild(oldUid);
          }
        }
        emit();
      },
      (err) => onError?.(err)
    );

    return () => {
      linksUnsub();
      for (const oldUid of Array.from(childUnsubs.keys())) {
        cleanupChild(oldUid);
      }
    };
  }

  /**
   * Real-time subscription to the Student's own `/students/{uid}` summary document.
   */
  public subscribeToStudentProfile(
    studentUid: string,
    onUpdate: (profile: FirestoreStudentRecord | null) => void,
    onError?: (err: unknown) => void
  ): () => void {
    if (!auth.currentUser || auth.currentUser.uid !== studentUid || !auth.currentUser.emailVerified) {
      return () => {};
    }
    return onSnapshot(
      doc(db, 'students', studentUid),
      (snap) => {
        if (!snap.exists()) {
          onUpdate(null);
          return;
        }
        const record = { id: snap.id, ...(snap.data() as Omit<FirestoreStudentRecord, 'id'>) };
        if (record.teacherUid && ID_PATTERN.test(record.teacherUid)) {
          this.cachedTeacherUidByStudent.set(studentUid, record.teacherUid);
        }
        onUpdate(record);
      },
      (err) => onError?.(err)
    );
  }
  // ==========================================
  // AUTHENTICATED USER & LOGIN ACTIVITY (FIRESTORE)
  // ==========================================

  /**
   * Create or update `/users/{uid}` linked strictly to Firebase Auth UID.
   * Never stores passwords, ID tokens, or OAuth access tokens.
   */
  public async syncAuthenticatedUser(
    fbUser: User,
    appUser: {
      name: string;
      username?: string;
      role: 'STUDENT' | 'PARENT' | 'TEACHER';
      status: 'ACTIVE' | 'PENDING' | 'REJECTED';
      photoURL?: string;
      phone?: string;
      grade?: 'Class 3' | 'Class 4' | 'Class 5';
      language?: 'English' | 'Hindi';
    },
    authProvider: 'google.com' | 'password' = 'google.com'
  ): Promise<boolean> {
    if (!fbUser || !fbUser.uid || !fbUser.email || !fbUser.emailVerified) return false;
    if (!auth.currentUser || auth.currentUser.uid !== fbUser.uid) return false;

    const uid = fbUser.uid;
    const ref = doc(db, 'users', uid);
    const rawPhoto = appUser.photoURL || fbUser.photoURL || '';
    const safePhoto =
      typeof rawPhoto === 'string' && rawPhoto.startsWith('https://')
        ? rawPhoto.slice(0, 512)
        : '';
    const safeName = clampString(appUser.name || fbUser.displayName, 100, 'User');
    const rawUsername = typeof appUser.username === 'string' ? appUser.username.trim().toLowerCase() : '';
    const safeUsername = /^[a-z0-9._-]{3,30}$/.test(rawUsername) ? rawUsername : undefined;
    const safePhone =
      typeof appUser.phone === 'string'
        ? appUser.phone.trim().replace(/[^0-9+()\s-]/g, '').slice(0, 30)
        : undefined;

    try {
      const snap = await getDoc(ref);
      let effectiveStatus: 'ACTIVE' | 'PENDING' | 'REJECTED' =
        appUser.role === 'STUDENT' || appUser.role === 'TEACHER'
          ? 'ACTIVE'
          : appUser.status === 'ACTIVE'
          ? 'ACTIVE'
          : 'PENDING';
      if (!snap.exists()) {
        // Match firestore.rules role/accountStatus invariants strictly
        const userCreatePayload: Record<string, any> = {
          uid,
          name: safeName,
          email: fbUser.email.trim().toLowerCase(),
          photoURL: safePhoto,
          role: appUser.role,
          authProvider,
          loginStatus: 'Online',
          accountStatus: effectiveStatus,
          emailVerified: true,
          registrationStatus: 'ACTIVE',
          createdAt: serverTimestamp(),
          lastLoginAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (safeUsername) userCreatePayload.username = safeUsername;
        if (safePhone) userCreatePayload.phone = safePhone;
        await setDoc(ref, userCreatePayload);
      } else {
        const existingData = snap.data() || {};
        if (existingData.uid && existingData.uid !== uid) return false;
        if (
          existingData.accountStatus === 'ACTIVE' ||
          existingData.accountStatus === 'PENDING' ||
          existingData.accountStatus === 'REJECTED'
        ) {
          effectiveStatus = existingData.accountStatus;
        }
        const updatePayload: Record<string, any> = {
          name: safeName,
          authProvider,
          loginStatus: 'Online',
          emailVerified: true,
          lastLoginAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (safeUsername && !existingData.username) {
          updatePayload.username = safeUsername;
        }
        if (safePhoto) {
          updatePayload.photoURL = safePhoto;
        }
        if (safePhone !== undefined && safePhone.length > 0 && !existingData.phone) {
          updatePayload.phone = safePhone;
        }
        await updateDoc(ref, updatePayload);
      }

      // Automatically ensure the separate role-specific profile document exists (unique by Firebase UID, no duplicates)
      await this.ensureRoleProfileDocument(
        fbUser,
        {
          ...appUser,
          name: safeName,
          username: safeUsername,
          status: effectiveStatus,
          photoURL: safePhoto || undefined,
          phone: safePhone,
        },
        authProvider
      );
      return true;
    } catch {
      // Server auth store remains authoritative; skip silently if Firestore rules deny (e.g. non-bootstrapped teacher)
      return false;
    }
  }

  /**
   * Automatically create the authenticated user's unique role-specific Firestore profile
   * (`/students/{uid}`, `/parentProfiles/{uid}`, or `/teacherProfiles/{uid}`) if missing.
   * Never creates duplicates and never overwrites existing learning progress or user-edited fields.
   */
  public async ensureRoleProfileDocument(
    fbUser: User,
    appUser: {
      name: string;
      username?: string;
      role: 'STUDENT' | 'PARENT' | 'TEACHER';
      status: 'ACTIVE' | 'PENDING' | 'REJECTED';
      photoURL?: string;
      phone?: string;
      grade?: 'Class 3' | 'Class 4' | 'Class 5';
      language?: 'English' | 'Hindi';
    },
    authProvider: 'google.com' | 'password' = 'google.com'
  ): Promise<boolean> {
    if (!fbUser || !fbUser.uid || !fbUser.email || !fbUser.emailVerified) return false;
    if (!auth.currentUser || auth.currentUser.uid !== fbUser.uid) return false;

    const uid = fbUser.uid;
    const safeName = clampString(appUser.name || fbUser.displayName, 100, 'User');
    const safeEmail = fbUser.email.trim().toLowerCase().slice(0, 160);
    const rawUsername = typeof appUser.username === 'string' ? appUser.username.trim().toLowerCase() : '';
    const safeUsername = /^[a-z0-9._-]{3,30}$/.test(rawUsername) ? rawUsername : undefined;
    const rawPhoto = appUser.photoURL || fbUser.photoURL || '';
    const safePhoto =
      typeof rawPhoto === 'string' && rawPhoto.startsWith('https://')
        ? rawPhoto.slice(0, 512)
        : '';
    const safePhone =
      typeof appUser.phone === 'string'
        ? appUser.phone.trim().replace(/[^0-9+()\s-]/g, '').slice(0, 30)
        : '';
    const safeLanguage: 'English' | 'Hindi' = appUser.language === 'Hindi' ? 'Hindi' : 'English';
    const safeGrade: 'Class 3' | 'Class 4' | 'Class 5' =
      appUser.grade === 'Class 3' || appUser.grade === 'Class 4' || appUser.grade === 'Class 5'
        ? appUser.grade
        : 'Class 5';

    try {
      if (appUser.role === 'STUDENT') {
        const studentRef = doc(db, 'students', uid);
        const snap = await getDoc(studentRef);
        if (snap.exists()) {
          if (safeUsername && !snap.data()?.username) {
            await updateDoc(studentRef, {
              username: safeUsername,
              updatedAt: serverTimestamp(),
            }).catch(() => {});
          }
          // Reuse existing student progress document intact without overwriting progress/scores/assignments
          return true;
        }
        // Strictly omit teacherUid, teacherName, section on create (assigned by admin/backend only)
        const studentPayload: Record<string, any> = {
          ownerId: uid,
          studentId: uid,
          name: safeName,
          grade: safeGrade,
          language: safeLanguage,
          activeSubject: 'MATH',
          activeSkillId: 'num-rec',
          creditPoints: 0,
          completedActivitiesCount: 0,
          completedLessonsCount: 0,
          studyTimeSeconds: 0,
          quizAttemptsCount: 0,
          quizCorrectCount: 0,
          currentStreak: 0,
          bestStreak: 0,
          totalPuzzlesSolved: 0,
          masteredSkillCount: 0,
          lastActiveDate: new Date().toISOString().slice(0, 10),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (safeUsername) studentPayload.username = safeUsername;
        await setDoc(studentRef, studentPayload);
        return true;
      }

      if (appUser.role === 'PARENT') {
        const parentRef = doc(db, 'parentProfiles', uid);
        const snap = await getDoc(parentRef);
        if (!snap.exists()) {
          // Strictly omit assignedTeacherUid, assignedTeacherName, section on create per firestore.rules
          const payload: Record<string, any> = {
            uid,
            parentId: uid,
            name: safeName,
            email: safeEmail,
            phone: safePhone,
            photoURL: safePhoto,
            language: safeLanguage,
            authProvider,
            accountStatus:
              appUser.status === 'ACTIVE' || appUser.status === 'REJECTED'
                ? appUser.status
                : 'PENDING',
            registrationStatus: 'ACTIVE',
            emailVerified: true,
            createdAt: serverTimestamp(),
            lastLoginAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (safeUsername) payload.username = safeUsername;
          await setDoc(parentRef, payload);
        } else {
          // Update only login timestamp, missing username, and non-empty photoURL; never overwrite user-edited fields
          const updatePayload: Record<string, any> = {
            lastLoginAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (safeUsername && !snap.data()?.username) {
            updatePayload.username = safeUsername;
          }
          if (safePhoto && !snap.data()?.photoURL) {
            updatePayload.photoURL = safePhoto;
          }
          await updateDoc(parentRef, updatePayload);
        }
        return true;
      }

      if (appUser.role === 'TEACHER') {
        const teacherRef = doc(db, 'teacherProfiles', uid);
        const snap = await getDoc(teacherRef);
        if (!snap.exists()) {
          const payload: Record<string, any> = {
            uid,
            teacherId: uid,
            name: safeName,
            email: safeEmail,
            phone: safePhone,
            photoURL: safePhoto,
            language: safeLanguage,
            authProvider,
            accountStatus: 'ACTIVE',
            registrationStatus: 'ACTIVE',
            emailVerified: true,
            createdAt: serverTimestamp(),
            lastLoginAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (safeUsername) payload.username = safeUsername;
          await setDoc(teacherRef, payload);
        } else {
          // Update only login timestamp, missing username, and non-empty photoURL; never overwrite user-edited fields
          const updatePayload: Record<string, any> = {
            lastLoginAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (safeUsername && !snap.data()?.username) {
            updatePayload.username = safeUsername;
          }
          if (safePhoto && !snap.data()?.photoURL) {
            updatePayload.photoURL = safePhoto;
          }
          await updateDoc(teacherRef, updatePayload);
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  /**
   * Read the authenticated user's own `/users/{uid}` profile directly from Firestore.
   */
  public async getOwnUserProfile(uid?: string | null): Promise<{
    uid: string;
    username?: string;
    name?: string;
    email?: string;
    phone?: string;
    photoURL?: string;
    role?: 'STUDENT' | 'PARENT' | 'TEACHER';
    accountStatus?: 'ACTIVE' | 'PENDING' | 'REJECTED';
    registrationStatus?: string;
    emailVerified?: boolean;
    authProvider?: string;
    assignedTeacherUid?: string;
    assignedTeacherName?: string;
    section?: string;
    createdAt?: any;
    lastLoginAt?: any;
    updatedAt?: any;
  } | null> {
    const activeUid = uid || auth.currentUser?.uid;
    if (!activeUid || !auth.currentUser || auth.currentUser.uid !== activeUid) return null;
    try {
      const snap = await getDoc(doc(db, 'users', activeUid));
      if (!snap.exists()) return null;
      const d = snap.data() || {};
      const safePhoto =
        typeof d.photoURL === 'string' && d.photoURL.startsWith('https://')
          ? d.photoURL.slice(0, 512)
          : undefined;
      return {
        uid: activeUid,
        username: typeof d.username === 'string' ? d.username : undefined,
        name: typeof d.name === 'string' ? d.name : undefined,
        email: typeof d.email === 'string' ? d.email : undefined,
        phone: typeof d.phone === 'string' ? d.phone : undefined,
        photoURL: safePhoto,
        role: d.role,
        accountStatus: d.accountStatus,
        registrationStatus: d.registrationStatus,
        emailVerified: typeof d.emailVerified === 'boolean' ? d.emailVerified : undefined,
        authProvider: typeof d.authProvider === 'string' ? d.authProvider : undefined,
        assignedTeacherUid: typeof d.assignedTeacherUid === 'string' ? d.assignedTeacherUid : undefined,
        assignedTeacherName: typeof d.assignedTeacherName === 'string' ? d.assignedTeacherName : undefined,
        section: typeof d.section === 'string' ? d.section : undefined,
        createdAt: d.createdAt,
        lastLoginAt: d.lastLoginAt,
        updatedAt: d.updatedAt,
      };
    } catch {
      return null;
    }
  }

  /**
   * Read the authenticated parent's own `/parentProfiles/{uid}` document from Firestore.
   */
  public async getOwnParentProfile(uid?: string | null): Promise<{
    uid: string;
    parentId?: string;
    username?: string;
    name?: string;
    email?: string;
    phone?: string;
    photoURL?: string;
    language?: 'English' | 'Hindi';
    assignedTeacherUid?: string;
    assignedTeacherName?: string;
    section?: string;
    authProvider?: string;
    accountStatus?: 'ACTIVE' | 'PENDING' | 'REJECTED';
    registrationStatus?: string;
    emailVerified?: boolean;
    createdAt?: any;
    lastLoginAt?: any;
    updatedAt?: any;
  } | null> {
    const activeUid = uid || auth.currentUser?.uid;
    if (!activeUid || !auth.currentUser || auth.currentUser.uid !== activeUid) return null;
    try {
      const snap = await getDoc(doc(db, 'parentProfiles', activeUid));
      if (!snap.exists()) return null;
      const d = snap.data() || {};
      return {
        uid: activeUid,
        parentId: typeof d.parentId === 'string' ? d.parentId : activeUid,
        username: typeof d.username === 'string' ? d.username : undefined,
        name: typeof d.name === 'string' ? d.name : undefined,
        email: typeof d.email === 'string' ? d.email : undefined,
        phone: typeof d.phone === 'string' ? d.phone : undefined,
        photoURL:
          typeof d.photoURL === 'string' && d.photoURL.startsWith('https://')
            ? d.photoURL.slice(0, 512)
            : undefined,
        language: d.language === 'Hindi' ? 'Hindi' : d.language === 'English' ? 'English' : undefined,
        assignedTeacherUid: typeof d.assignedTeacherUid === 'string' ? d.assignedTeacherUid : undefined,
        assignedTeacherName: typeof d.assignedTeacherName === 'string' ? d.assignedTeacherName : undefined,
        section: typeof d.section === 'string' ? d.section : undefined,
        authProvider: typeof d.authProvider === 'string' ? d.authProvider : undefined,
        accountStatus: d.accountStatus,
        registrationStatus: typeof d.registrationStatus === 'string' ? d.registrationStatus : undefined,
        emailVerified: typeof d.emailVerified === 'boolean' ? d.emailVerified : undefined,
        createdAt: d.createdAt,
        lastLoginAt: d.lastLoginAt,
        updatedAt: d.updatedAt,
      };
    } catch {
      return null;
    }
  }

  /**
   * Update ONLY owner-permitted fields (`name`, `phone`, `language`) on `/parentProfiles/{uid}`.
   */
  public async updateOwnParentProfile(
    uid: string,
    updates: { name: string; phone?: string; language?: 'English' | 'Hindi' }
  ): Promise<{ saved: boolean; exists: boolean; error?: string }> {
    const activeUid = this.isReadyForWrites();
    if (!activeUid || activeUid !== uid) {
      return { saved: false, exists: false, error: 'Please sign in with your verified Parent account.' };
    }
    const safeName = clampString(updates.name, 100, '');
    if (safeName.length < 2) {
      return { saved: false, exists: false, error: 'Full name must be at least 2 characters.' };
    }
    const safePhone =
      typeof updates.phone === 'string'
        ? updates.phone.trim().replace(/[^0-9+()\s-]/g, '').slice(0, 30)
        : '';
    const safeLanguage: 'English' | 'Hindi' = updates.language === 'Hindi' ? 'Hindi' : 'English';
    try {
      const ref = doc(db, 'parentProfiles', activeUid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        return { saved: false, exists: false };
      }
      await updateDoc(ref, {
        name: safeName,
        phone: safePhone,
        language: safeLanguage,
        updatedAt: serverTimestamp(),
      });
      return { saved: true, exists: true };
    } catch (err: any) {
      return {
        saved: false,
        exists: true,
        error: err?.message || 'Could not update your Parent profile in Cloud Firestore.',
      };
    }
  }

  /**
   * Read the authenticated teacher's own `/teacherProfiles/{uid}` document from Firestore.
   */
  public async getOwnTeacherProfile(uid?: string | null): Promise<{
    uid: string;
    teacherId?: string;
    username?: string;
    name?: string;
    email?: string;
    phone?: string;
    photoURL?: string;
    language?: 'English' | 'Hindi';
    section?: string;
    authProvider?: string;
    accountStatus?: 'ACTIVE' | 'PENDING' | 'REJECTED';
    registrationStatus?: string;
    emailVerified?: boolean;
    createdAt?: any;
    lastLoginAt?: any;
    updatedAt?: any;
  } | null> {
    const activeUid = uid || auth.currentUser?.uid;
    if (!activeUid || !auth.currentUser || auth.currentUser.uid !== activeUid) return null;
    try {
      const snap = await getDoc(doc(db, 'teacherProfiles', activeUid));
      if (!snap.exists()) return null;
      const d = snap.data() || {};
      return {
        uid: activeUid,
        teacherId: typeof d.teacherId === 'string' ? d.teacherId : activeUid,
        username: typeof d.username === 'string' ? d.username : undefined,
        name: typeof d.name === 'string' ? d.name : undefined,
        email: typeof d.email === 'string' ? d.email : undefined,
        phone: typeof d.phone === 'string' ? d.phone : undefined,
        photoURL:
          typeof d.photoURL === 'string' && d.photoURL.startsWith('https://')
            ? d.photoURL.slice(0, 512)
            : undefined,
        language: d.language === 'Hindi' ? 'Hindi' : d.language === 'English' ? 'English' : undefined,
        section: typeof d.section === 'string' ? d.section : undefined,
        authProvider: typeof d.authProvider === 'string' ? d.authProvider : undefined,
        accountStatus: d.accountStatus,
        registrationStatus: typeof d.registrationStatus === 'string' ? d.registrationStatus : undefined,
        emailVerified: typeof d.emailVerified === 'boolean' ? d.emailVerified : undefined,
        createdAt: d.createdAt,
        lastLoginAt: d.lastLoginAt,
        updatedAt: d.updatedAt,
      };
    } catch {
      return null;
    }
  }

  /**
   * Update ONLY owner-permitted fields (`name`, `phone`, `language`) on `/teacherProfiles/{uid}`.
   */
  public async updateOwnTeacherProfile(
    uid: string,
    updates: { name: string; phone?: string; language?: 'English' | 'Hindi' }
  ): Promise<{ saved: boolean; exists: boolean; error?: string }> {
    const activeUid = this.isReadyForWrites();
    if (!activeUid || activeUid !== uid) {
      return { saved: false, exists: false, error: 'Please sign in with your verified Class Teacher account.' };
    }
    const safeName = clampString(updates.name, 100, '');
    if (safeName.length < 2) {
      return { saved: false, exists: false, error: 'Full name must be at least 2 characters.' };
    }
    const safePhone =
      typeof updates.phone === 'string'
        ? updates.phone.trim().replace(/[^0-9+()\s-]/g, '').slice(0, 30)
        : '';
    const safeLanguage: 'English' | 'Hindi' = updates.language === 'Hindi' ? 'Hindi' : 'English';
    try {
      const ref = doc(db, 'teacherProfiles', activeUid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        return { saved: false, exists: false };
      }
      await updateDoc(ref, {
        name: safeName,
        phone: safePhone,
        language: safeLanguage,
        updatedAt: serverTimestamp(),
      });
      return { saved: true, exists: true };
    } catch (err: any) {
      return {
        saved: false,
        exists: true,
        error: err?.message || 'Could not update your Class Teacher profile in Cloud Firestore.',
      };
    }
  }

  /**
   * Update ONLY owner-permitted personal fields (`name`, `phone`) on `/users/{uid}`.
   * Never modifies role, accountStatus, email, assignedTeacherUid, or permissions.
   */
  public async updateOwnUserProfile(
    uid: string,
    updates: { name: string; phone?: string }
  ): Promise<{ saved: boolean; error?: string }> {
    const activeUid = this.isReadyForWrites();
    if (!activeUid || activeUid !== uid) {
      return { saved: false, error: 'Please sign in with your verified account to save profile changes.' };
    }
    const safeName = clampString(updates.name, 100, '');
    if (safeName.length < 2) {
      return { saved: false, error: 'Full name must be at least 2 characters.' };
    }
    const safePhone =
      typeof updates.phone === 'string'
        ? updates.phone.trim().replace(/[^0-9+()\s-]/g, '').slice(0, 30)
        : '';
    try {
      const ref = doc(db, 'users', activeUid);
      await updateDoc(ref, {
        name: safeName,
        phone: safePhone,
        updatedAt: serverTimestamp(),
      });
      return { saved: true };
    } catch (err: any) {
      return {
        saved: false,
        error: err?.message || 'Could not save profile changes to Cloud Firestore.',
      };
    }
  }

  /**
   * Read the authenticated student's own existing `/students/{uid}` document.
   * Never creates a duplicate student record.
   */
  public async getOwnStudentProfile(uid?: string | null): Promise<FirestoreStudentRecord | null> {
    const activeUid = uid || auth.currentUser?.uid;
    if (!activeUid || !auth.currentUser || auth.currentUser.uid !== activeUid) return null;
    try {
      const snap = await getDoc(doc(db, 'students', activeUid));
      if (!snap.exists()) return null;
      return {
        id: snap.id,
        ...(snap.data() as Omit<FirestoreStudentRecord, 'id'>),
      };
    } catch {
      return null;
    }
  }

  /**
   * Update ONLY owner-permitted personal fields (`name`, `language`) on the existing
   * `/students/{uid}` Firestore document without creating duplicates or changing roles/scores/assignments.
   */
  public async updateOwnStudentProfile(
    uid: string,
    updates: { name: string; language: 'English' | 'Hindi' }
  ): Promise<{ saved: boolean; exists: boolean; error?: string }> {
    const activeUid = this.isReadyForWrites();
    if (!activeUid || activeUid !== uid) {
      return {
        saved: false,
        exists: false,
        error: 'Please sign in with your verified account to update your student profile.',
      };
    }
    const safeName = clampString(updates.name, 100, '');
    if (safeName.length < 2) {
      return { saved: false, exists: false, error: 'Full name must be at least 2 characters.' };
    }
    const safeLanguage = updates.language === 'Hindi' ? 'Hindi' : 'English';
    try {
      const ref = doc(db, 'students', activeUid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        return { saved: false, exists: false };
      }
      const existingData = snap.data() || {};
      if (existingData.ownerId && existingData.ownerId !== activeUid) {
        return {
          saved: false,
          exists: true,
          error: 'Student record ownership mismatch.',
        };
      }
      await updateDoc(ref, {
        name: safeName,
        language: safeLanguage,
        updatedAt: serverTimestamp(),
      });
      return { saved: true, exists: true };
    } catch (err: any) {
      return {
        saved: false,
        exists: true,
        error: err?.message || 'Could not update your Firestore student document.',
      };
    }
  }

  /**
   * Read parent link records strictly for the authenticated student (`studentUid == auth.uid`).
   * Permitted by firestore.rules for verified students.
   */
  public async getOwnStudentParentLinks(studentUid?: string | null): Promise<FirestoreParentLinkRecord[]> {
    const activeUid = studentUid || auth.currentUser?.uid;
    if (!activeUid || !auth.currentUser || auth.currentUser.uid !== activeUid || !auth.currentUser.emailVerified) {
      return [];
    }
    try {
      const snap = await getDocs(
        query(collection(db, 'parentStudentLinks'), where('studentUid', '==', activeUid), limit(20))
      );
      return snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FirestoreParentLinkRecord, 'id'>),
      }));
    } catch {
      return [];
    }
  }

  public async markUserOffline(uid?: string | null): Promise<void> {
    const activeUid = uid || auth.currentUser?.uid;
    if (!activeUid || !auth.currentUser || auth.currentUser.uid !== activeUid) return;
    try {
      await updateDoc(doc(db, 'users', activeUid), {
        loginStatus: 'Offline',
        updatedAt: serverTimestamp(),
      });
    } catch {
      return;
    }
  }

  /**
   * Append an immutable login & device record to `/loginLogs` (Teacher monitoring only).
   * Never collects passwords, access tokens, or raw fingerprints.
   */
  public async logLoginActivity(params: {
    fbUser: User;
    role: 'STUDENT' | 'PARENT' | 'TEACHER';
    name: string;
    deviceType: DeviceType;
    browser: string;
    authProvider: 'google.com' | 'password';
    teacherUid?: string;
  }): Promise<void> {
    const { fbUser } = params;
    if (!fbUser || !fbUser.uid || !fbUser.email || !fbUser.emailVerified) return;
    if (!auth.currentUser || auth.currentUser.uid !== fbUser.uid) return;

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const loginDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const loginTime = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

    const payload: Record<string, any> = {
      uid: fbUser.uid,
      name: clampString(params.name || fbUser.displayName, 100, 'User'),
      email: fbUser.email,
      role: params.role,
      deviceType: params.deviceType,
      browser: clampString(params.browser, 80, 'Browser'),
      loginStatus: 'Successful',
      authProvider: params.authProvider,
      loginDate,
      loginTime,
      createdAt: serverTimestamp(),
    };
    const resolvedTeacherUid =
      (params.teacherUid && ID_PATTERN.test(params.teacherUid) ? params.teacherUid : '') ||
      (params.role === 'STUDENT' ? await this.resolveAssignedTeacherUidForStudent(fbUser.uid) : '');
    if (resolvedTeacherUid && ID_PATTERN.test(resolvedTeacherUid)) {
      payload.teacherUid = resolvedTeacherUid;
    }

    try {
      await addDoc(collection(db, 'loginLogs'), payload);
    } catch {
      // Backend login_activity.json + Google Sheets remain active even if Firestore denies
      return;
    }
  }

  /**
   * Best-effort admin sync for `/teacherAssignments/{studentUid}` and matching
   * student/user/parentStudentLinks fields in Firestore. Server auth store remains authoritative.
   */
  public async syncTeacherAssignment(params: {
    studentUid: string;
    teacherUid: string;
    studentName: string;
    teacherName: string;
    grade: 'Class 3' | 'Class 4' | 'Class 5';
    section?: string;
  }): Promise<void> {
    const adminUid = this.isReadyForWrites();
    if (!adminUid) return;
    if (!ID_PATTERN.test(params.studentUid) || !ID_PATTERN.test(params.teacherUid)) return;

    const safeSection = clampString(params.section, 12, '');
    const safeGrade =
      params.grade === 'Class 3' || params.grade === 'Class 4' || params.grade === 'Class 5'
        ? params.grade
        : 'Class 5';

    try {
      const assignRef = doc(db, 'teacherAssignments', params.studentUid);
      const snap = await getDoc(assignRef);
      if (!snap.exists()) {
        await setDoc(assignRef, {
          studentUid: params.studentUid,
          teacherUid: params.teacherUid,
          studentName: clampString(params.studentName, 100, 'Student'),
          teacherName: clampString(params.teacherName, 100, 'Teacher'),
          grade: safeGrade,
          section: safeSection,
          assignedBy: adminUid,
          assignedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(assignRef, {
          teacherUid: params.teacherUid,
          teacherName: clampString(params.teacherName, 100, 'Teacher'),
          studentName: clampString(params.studentName, 100, 'Student'),
          grade: safeGrade,
          section: safeSection,
          assignedBy: adminUid,
          updatedAt: serverTimestamp(),
        });
      }

      // Mirror allowed admin fields onto users/{studentUid} and students/{studentUid}
      await Promise.allSettled([
        updateDoc(doc(db, 'users', params.studentUid), {
          assignedTeacherUid: params.teacherUid,
          assignedTeacherName: clampString(params.teacherName, 100, 'Teacher'),
          section: safeSection,
          updatedAt: serverTimestamp(),
        }),
        updateDoc(doc(db, 'students', params.studentUid), {
          teacherUid: params.teacherUid,
          teacherName: clampString(params.teacherName, 100, 'Teacher'),
          section: safeSection,
          updatedAt: serverTimestamp(),
        }),
      ]);

      // Cascade transfer to existing parentStudentLinks for this student
      const linksSnap = await getDocs(
        query(
          collection(db, 'parentStudentLinks'),
          where('studentUid', '==', params.studentUid),
          limit(50)
        )
      ).catch(() => null);
      if (linksSnap && !linksSnap.empty) {
        await Promise.allSettled(
          linksSnap.docs.map((linkDoc) =>
            updateDoc(linkDoc.ref, {
              teacherUid: params.teacherUid,
              teacherName: clampString(params.teacherName, 100, 'Teacher'),
              studentName: clampString(params.studentName, 100, 'Student'),
              grade: safeGrade,
              section: safeSection,
              linkedBy: adminUid,
              updatedAt: serverTimestamp(),
            })
          )
        );
      }
    } catch {
      return;
    }
  }

  /**
   * Best-effort sync for deterministic `/parentStudentLinks/{parentUid}_{studentUid}`.
   */
  public async syncParentStudentLink(params: {
    parentUid: string;
    studentUid: string;
    teacherUid?: string;
    parentName: string;
    parentEmail?: string;
    studentName: string;
    teacherName?: string;
    grade: 'Class 3' | 'Class 4' | 'Class 5';
    section?: string;
  }): Promise<void> {
    const actorUid = this.isReadyForWrites();
    if (!actorUid) return;
    if (!ID_PATTERN.test(params.parentUid) || !ID_PATTERN.test(params.studentUid)) return;

    const linkId = `${params.parentUid}_${params.studentUid}`;
    const safeTeacherUid =
      params.teacherUid && ID_PATTERN.test(params.teacherUid) ? params.teacherUid : '';
    const safeGrade =
      params.grade === 'Class 3' || params.grade === 'Class 4' || params.grade === 'Class 5'
        ? params.grade
        : 'Class 5';
    const safeParentEmail = params.parentEmail
      ? clampString(params.parentEmail.toLowerCase(), 160, '')
      : '';

    try {
      const linkRef = doc(db, 'parentStudentLinks', linkId);
      const snap = await getDoc(linkRef);
      if (!snap.exists()) {
        await setDoc(linkRef, {
          parentUid: params.parentUid,
          studentUid: params.studentUid,
          teacherUid: safeTeacherUid,
          parentName: clampString(params.parentName, 100, 'Parent'),
          ...(safeParentEmail ? { parentEmail: safeParentEmail } : {}),
          studentName: clampString(params.studentName, 100, 'Student'),
          teacherName: clampString(params.teacherName, 100, ''),
          grade: safeGrade,
          section: clampString(params.section, 12, ''),
          linkedBy: actorUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(linkRef, {
          teacherUid: safeTeacherUid,
          teacherName: clampString(params.teacherName, 100, ''),
          parentName: clampString(params.parentName, 100, 'Parent'),
          ...(safeParentEmail ? { parentEmail: safeParentEmail } : {}),
          studentName: clampString(params.studentName, 100, 'Student'),
          grade: safeGrade,
          section: clampString(params.section, 12, ''),
          linkedBy: actorUid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      return;
    }
  }

  /**
   * Mirrors the teacher's permanent locked class code to `/teacherClassCodes/{teacherUid}`.
   * `code`, `teacherUid`, `teacherId`, `isLocked`, and `createdAt` are strictly immutable once created.
   */
  public async syncTeacherClassCode(
    fbUser: User | null | undefined,
    classCode: {
      teacherId: string;
      teacherName: string;
      code: string;
      grade: 'Class 3' | 'Class 4' | 'Class 5';
      section: string;
      isActive: boolean;
      usageCount: number;
    }
  ): Promise<boolean> {
    if (!fbUser || !fbUser.uid || !fbUser.emailVerified) return false;
    if (!auth.currentUser || auth.currentUser.uid !== fbUser.uid) return false;
    const uid = fbUser.uid;
    const safeCode = String(classCode.code || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (safeCode.length < 4 || safeCode.length > 32) return false;
    const safeGrade: 'Class 3' | 'Class 4' | 'Class 5' =
      classCode.grade === 'Class 3' || classCode.grade === 'Class 4' || classCode.grade === 'Class 5'
        ? classCode.grade
        : 'Class 5';
    const safeSection = clampString(classCode.section || 'A', 12, 'A').toUpperCase();
    const safeTeacherName = clampString(classCode.teacherName || fbUser.displayName || 'Class Teacher', 100, 'Class Teacher');
    const safeUsage = Math.max(0, Math.floor(Number(classCode.usageCount) || 0));

    try {
      const codeRef = doc(db, 'teacherClassCodes', uid);
      const snap = await getDoc(codeRef);
      if (!snap.exists()) {
        await setDoc(codeRef, {
          teacherUid: uid,
          teacherId: clampString(classCode.teacherId, 64, uid),
          teacherName: safeTeacherName,
          code: safeCode,
          grade: safeGrade,
          section: safeSection,
          isActive: Boolean(classCode.isActive),
          isLocked: true,
          usageCount: safeUsage,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        // Strictly update only mutable metadata — NEVER touch code, teacherUid, teacherId, isLocked, or createdAt
        await updateDoc(codeRef, {
          teacherName: safeTeacherName,
          grade: safeGrade,
          section: safeSection,
          isActive: Boolean(classCode.isActive),
          usageCount: safeUsage,
          updatedAt: serverTimestamp(),
        });
      }
      return true;
    } catch {
      return false;
    }
  }
}

export const firestoreService = new FirestoreService();

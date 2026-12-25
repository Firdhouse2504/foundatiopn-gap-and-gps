import { getFirebaseIdTokenHeader } from './firebase';

export interface CheerPreset {
  id: string;
  emoji: string;
  label: string;
  message: string;
}

export interface StudentCheer {
  id: string;
  teacherName: string;
  message: string;
  emoji: string;
  isPreset: boolean;
  read: boolean;
  readAt?: string;
  createdAt: string;
}

export interface TeacherSentCheer {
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

export const PREDEFINED_CHEER_OPTIONS: CheerPreset[] = [
  { id: 'amazing-work', emoji: '🌟', label: 'Amazing Work!', message: 'Amazing Work!' },
  { id: 'excellent-performance', emoji: '🎉', label: 'Excellent Performance!', message: 'Excellent Performance!' },
  { id: 'maths-star', emoji: '🏆', label: 'Maths Star!', message: 'Maths Star!' },
  { id: 'keep-going', emoji: '💪', label: 'Keep Going!', message: 'Keep Going!' },
  { id: 'great-improvement', emoji: '❤️', label: 'Great Improvement!', message: 'Great Improvement!' },
  { id: 'doing-brilliantly', emoji: '🚀', label: "You're Doing Brilliantly!", message: "You're Doing Brilliantly!" },
  { id: 'wonderful-effort', emoji: '📚', label: 'Wonderful Effort!', message: 'Wonderful Effort!' },
  { id: 'super-learner', emoji: '⭐', label: 'Super Learner!', message: 'Super Learner!' },
];

const CSRF_HEADER = { 'X-Requested-With': 'LearningGPS' };

async function cheersFetch(url: string, init?: RequestInit) {
  const fbHeader = await getFirebaseIdTokenHeader();
  const response = await fetch(url, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...CSRF_HEADER,
      ...fbHeader,
      ...(init?.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

class CheersService {
  // Teacher-only endpoints
  public async getSentCheers(studentId?: string): Promise<TeacherSentCheer[]> {
    const query = studentId ? `?studentId=${encodeURIComponent(studentId)}` : '';
    const res = await cheersFetch(`/api/teacher/cheers${query}`);
    if (!res.ok) throw new Error(res.data?.error || 'Could not load sent cheers.');
    return (res.data?.cheers || []) as TeacherSentCheer[];
  }

  public async sendCheer(params: {
    studentId: string;
    presetId?: string;
    customMessage?: string;
  }): Promise<TeacherSentCheer> {
    const res = await cheersFetch('/api/teacher/cheers', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (!res.ok) throw new Error(res.data?.error || 'Could not send cheer.');
    return res.data.cheer as TeacherSentCheer;
  }

  // Student-only read endpoints
  public async getStudentCheers(): Promise<{ cheers: StudentCheer[]; unreadCount: number }> {
    const res = await cheersFetch('/api/student/cheers');
    if (!res.ok) throw new Error(res.data?.error || 'Could not load your cheers.');
    return {
      cheers: (res.data?.cheers || []) as StudentCheer[],
      unreadCount: Number(res.data?.unreadCount) || 0,
    };
  }

  public async markCheerRead(cheerId: string): Promise<StudentCheer> {
    const res = await cheersFetch(`/api/student/cheers/${encodeURIComponent(cheerId)}/read`, {
      method: 'POST',
    });
    if (!res.ok) throw new Error(res.data?.error || 'Could not update cheer.');
    return res.data.cheer as StudentCheer;
  }

  // Parent-only read endpoint (verified linked child only)
  public async getParentChildCheers(studentId: string): Promise<StudentCheer[]> {
    const res = await cheersFetch(`/api/parent/children/${encodeURIComponent(studentId)}/cheers`);
    if (!res.ok) throw new Error(res.data?.error || 'Could not load cheers for this child.');
    return (res.data?.cheers || []) as StudentCheer[];
  }
}

export const cheersService = new CheersService();

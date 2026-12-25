import { getFirebaseIdTokenHeader } from './firebase';

export interface ClassRankInfo {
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

const CSRF_HEADER = { 'X-Requested-With': 'LearningGPS' };

async function rankingFetch(url: string) {
  const fbHeader = await getFirebaseIdTokenHeader();
  const response = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...CSRF_HEADER,
      ...fbHeader,
    },
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

class RankingService {
  public async getMyRank(): Promise<ClassRankInfo> {
    const res = await rankingFetch('/api/student/rank');
    if (!res.ok || !res.data?.rank) {
      throw new Error(res.data?.error || 'Could not load your class rank.');
    }
    return res.data.rank as ClassRankInfo;
  }

  public async getParentChildRank(studentId: string): Promise<ClassRankInfo> {
    const res = await rankingFetch(`/api/parent/children/${encodeURIComponent(studentId)}/rank`);
    if (!res.ok || !res.data?.rank) {
      throw new Error(res.data?.error || 'Could not load class rank for this child.');
    }
    return res.data.rank as ClassRankInfo;
  }
}

export const rankingService = new RankingService();

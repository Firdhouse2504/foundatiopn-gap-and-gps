import { Student } from '../types';
import { puzzleStreakService } from './puzzleStreakService';

export interface LeaderboardEntry {
  id: string;
  name: string;
  avatar: string;
  avatarBg: string;
  grade: string;
  badgeTitle: string;
  todaySolved: number;
  totalSolved: number;
  streakDays: number;
  creditPoints: number;
  cheerCount: number;
  isCurrentUser: boolean;
  recentAchievement?: string;
}

const CHEERS_STORAGE_KEY = 'math_leaderboard_cheers_v1';

// Base mock peers for the class cohort
const CLASSMATE_PEERS: Omit<LeaderboardEntry, 'isCurrentUser'>[] = [
  {
    id: 'peer-pooja',
    name: 'Pooja K.',
    avatar: '🦊',
    avatarBg: 'from-amber-400 to-orange-500',
    grade: 'Class 5',
    badgeTitle: 'Logic Empress',
    todaySolved: 4,
    totalSolved: 26,
    streakDays: 6,
    creditPoints: 340,
    cheerCount: 14,
    recentAchievement: 'Cracked Cryptarithm Vault',
  },
  {
    id: 'peer-aanya',
    name: 'Aanya S.',
    avatar: '👧',
    avatarBg: 'from-pink-400 to-rose-500',
    grade: 'Class 5',
    badgeTitle: 'Scale Master',
    todaySolved: 3,
    totalSolved: 19,
    streakDays: 5,
    creditPoints: 260,
    cheerCount: 19,
    recentAchievement: 'Solved 3x3 Magic Square',
  },
  {
    id: 'peer-kabir',
    name: 'Kabir P.',
    avatar: '🦁',
    avatarBg: 'from-yellow-400 to-amber-500',
    grade: 'Class 5',
    badgeTitle: 'Number Sleuth',
    todaySolved: 2,
    totalSolved: 15,
    streakDays: 3,
    creditPoints: 210,
    cheerCount: 8,
    recentAchievement: 'Balance Scale Speed Run',
  },
  {
    id: 'peer-diya',
    name: 'Diya G.',
    avatar: '🦄',
    avatarBg: 'from-purple-400 to-indigo-500',
    grade: 'Class 5',
    badgeTitle: 'Pyramid Ace',
    todaySolved: 2,
    totalSolved: 17,
    streakDays: 4,
    creditPoints: 230,
    cheerCount: 11,
    recentAchievement: 'Pyramid Level 3 Cleared',
  },
  {
    id: 'peer-arjun',
    name: 'Arjun B.',
    avatar: '🐯',
    avatarBg: 'from-emerald-400 to-teal-500',
    grade: 'Class 5',
    badgeTitle: 'Pattern Hero',
    todaySolved: 1,
    totalSolved: 12,
    streakDays: 2,
    creditPoints: 175,
    cheerCount: 7,
    recentAchievement: 'Fruit Cipher Unlocked',
  },
  {
    id: 'peer-dev',
    name: 'Dev R.',
    avatar: '🐼',
    avatarBg: 'from-blue-400 to-cyan-500',
    grade: 'Class 5',
    badgeTitle: 'Math Explorer',
    todaySolved: 1,
    totalSolved: 10,
    streakDays: 2,
    creditPoints: 150,
    cheerCount: 5,
    recentAchievement: 'Daily Streak Rekindled',
  },
  {
    id: 'peer-meera',
    name: 'Meera N.',
    avatar: '🦚',
    avatarBg: 'from-teal-400 to-emerald-600',
    grade: 'Class 5',
    badgeTitle: 'Puzzle Apprentice',
    todaySolved: 0,
    totalSolved: 7,
    streakDays: 1,
    creditPoints: 110,
    cheerCount: 9,
    recentAchievement: 'Practice Session Complete',
  },
];

class LeaderboardService {
  private getCheerMap(): Record<string, number> {
    try {
      const data = localStorage.getItem(CHEERS_STORAGE_KEY);
      return data ? JSON.parse(data) : {};
    } catch {
      return {};
    }
  }

  public getCheeredPeerIds(): string[] {
    try {
      const cheerData = localStorage.getItem(`${CHEERS_STORAGE_KEY}_user_cheered`);
      return cheerData ? JSON.parse(cheerData) : [];
    } catch {
      return [];
    }
  }

  public cheerPeer(peerId: string): number {
    try {
      const cheers = this.getCheerMap();
      cheers[peerId] = (cheers[peerId] || 0) + 1;
      localStorage.setItem(CHEERS_STORAGE_KEY, JSON.stringify(cheers));

      const cheered = this.getCheeredPeerIds();
      if (!cheered.includes(peerId)) {
        cheered.push(peerId);
        localStorage.setItem(`${CHEERS_STORAGE_KEY}_user_cheered`, JSON.stringify(cheered));
      }
      return cheers[peerId];
    } catch {
      return 1;
    }
  }

  /**
   * Generates the combined leaderboard including classmates and the active student.
   * Sorts either by today's solved count or all-time solved count.
   */
  public getLeaderboard(
    student: Student,
    filter: 'TODAY' | 'ALL_TIME' = 'TODAY'
  ): {
    entries: (LeaderboardEntry & { rank: number })[];
    userRank: number;
    userEntry: LeaderboardEntry & { rank: number };
    aheadOfUser: (LeaderboardEntry & { rank: number }) | null;
  } {
    const studentStreak = puzzleStreakService.getStreakData(student.id);
    const extraCheers = this.getCheerMap();

    // Student's dynamic live entry
    const userEntryRaw: LeaderboardEntry = {
      id: student.id,
      name: `${student.name} (You)`,
      avatar: '🌟',
      avatarBg: 'from-amber-400 via-orange-500 to-rose-500',
      grade: student.grade || 'Class 5',
      badgeTitle: studentStreak.currentStreak >= 3 ? 'Fire Spark' : 'Rising Challenger',
      todaySolved: studentStreak.todaySolvedCount,
      totalSolved: Math.max(studentStreak.totalPuzzlesSolved, studentStreak.todaySolvedCount),
      streakDays: studentStreak.currentStreak,
      creditPoints: student.creditPoints ?? 120,
      cheerCount: 6 + (extraCheers[student.id] || 0),
      isCurrentUser: true,
      recentAchievement:
        studentStreak.todaySolvedCount > 0
          ? `${studentStreak.todaySolvedCount} solved today!`
          : 'Ready for today’s quest',
    };

    // Combine peers with cheer additions
    const peerEntries: LeaderboardEntry[] = CLASSMATE_PEERS.map((peer) => ({
      ...peer,
      cheerCount: peer.cheerCount + (extraCheers[peer.id] || 0),
      isCurrentUser: false,
    }));

    const combined = [...peerEntries, userEntryRaw];

    // Sorting logic
    if (filter === 'TODAY') {
      combined.sort((a, b) => {
        if (b.todaySolved !== a.todaySolved) {
          return b.todaySolved - a.todaySolved;
        }
        if (b.streakDays !== a.streakDays) {
          return b.streakDays - a.streakDays;
        }
        return b.creditPoints - a.creditPoints;
      });
    } else {
      combined.sort((a, b) => {
        if (b.totalSolved !== a.totalSolved) {
          return b.totalSolved - a.totalSolved;
        }
        if (b.streakDays !== a.streakDays) {
          return b.streakDays - a.streakDays;
        }
        return b.creditPoints - a.creditPoints;
      });
    }

    const rankedEntries = combined.map((entry, index) => ({
      ...entry,
      rank: index + 1,
    }));

    const userEntry = rankedEntries.find((e) => e.isCurrentUser)!;
    const userRank = userEntry.rank;
    const aheadOfUser = userRank > 1 ? rankedEntries[userRank - 2] : null;

    return {
      entries: rankedEntries,
      userRank,
      userEntry,
      aheadOfUser,
    };
  }
}

export const leaderboardService = new LeaderboardService();

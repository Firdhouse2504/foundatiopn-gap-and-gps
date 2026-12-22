import { MathPuzzleStreakData } from '../types';
export type { MathPuzzleStreakData };

const STORAGE_PREFIX = 'math_puzzle_streak_';

export interface StreakDayItem {
  dateStr: string; // 'YYYY-MM-DD'
  dayShort: string; // 'Mon', 'Tue', etc.
  dayNum: number; // 1..31
  monthShort: string; // 'Nov'
  isToday: boolean;
  isSolved: boolean;
  isPast: boolean;
}

export interface SolveStreakResult {
  streakData: MathPuzzleStreakData;
  isNewDaySolve: boolean;
  streakIncremented: boolean;
  milestoneAchieved: number | null;
  milestoneRewardCredits: number;
  newStreakCount: number;
}

export const STREAK_MILESTONES = [
  { days: 3, rewardCredits: 30, label: '3-Day Fire Spark', icon: '🔥' },
  { days: 7, rewardCredits: 70, label: '7-Day Logic Master', icon: '⚡' },
  { days: 14, rewardCredits: 150, label: '14-Day Olympiad Flame', icon: '🌟' },
  { days: 30, rewardCredits: 300, label: '30-Day Grand Legend', icon: '👑' },
];

export const getLocalDateString = (d: Date = new Date()): string => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getRelativeDateString = (offsetDays: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return getLocalDateString(d);
};

export const getDaysDifference = (fromStr: string, toStr: string): number => {
  if (!fromStr || !toStr) return 999;
  const [y1, m1, d1] = fromStr.split('-').map(Number);
  const [y2, m2, d2] = toStr.split('-').map(Number);
  const date1 = new Date(y1, m1 - 1, d1);
  const date2 = new Date(y2, m2 - 1, d2);
  const diffTime = date2.getTime() - date1.getTime();
  return Math.round(diffTime / (1000 * 60 * 60 * 24));
};

class PuzzleStreakService {
  private getStorageKey(studentId?: string): string {
    return `${STORAGE_PREFIX}${studentId || 'default'}`;
  }

  /**
   * Initializes starter demo streak data for demo students, or fresh 0 streak
   */
  private getInitialStreakData(studentId?: string): MathPuzzleStreakData {
    const today = getLocalDateString();
    const yesterday = getRelativeDateString(-1);
    const twoDaysAgo = getRelativeDateString(-2);

    // If demo student (Rahul), give an exciting 2-day starter streak so solving today triggers 3-day milestone!
    if (studentId === 'student-rahul-01' || !studentId) {
      return {
        currentStreak: 2,
        bestStreak: 2,
        lastSolvedDate: yesterday,
        solvedDates: [twoDaysAgo, yesterday],
        todaySolvedCount: 0,
        totalPuzzlesSolved: 4,
        streakMilestonesClaimed: [],
      };
    }

    return {
      currentStreak: 0,
      bestStreak: 0,
      lastSolvedDate: '',
      solvedDates: [],
      todaySolvedCount: 0,
      totalPuzzlesSolved: 0,
      streakMilestonesClaimed: [],
    };
  }

  /**
   * Loads streak data and validates calendar continuity against today
   */
  public getStreakData(studentId?: string): MathPuzzleStreakData {
    const key = this.getStorageKey(studentId);
    const today = getLocalDateString();
    const yesterday = getRelativeDateString(-1);

    try {
      const raw = localStorage.getItem(key);
      if (!raw) {
        const init = this.getInitialStreakData(studentId);
        this.saveStreakData(init, studentId);
        return init;
      }

      const data = JSON.parse(raw) as MathPuzzleStreakData;
      // Sanitize fields
      if (!Array.isArray(data.solvedDates)) data.solvedDates = [];
      if (!Array.isArray(data.streakMilestonesClaimed)) data.streakMilestonesClaimed = [];
      if (typeof data.currentStreak !== 'number') data.currentStreak = 0;
      if (typeof data.bestStreak !== 'number') data.bestStreak = data.currentStreak;
      if (typeof data.totalPuzzlesSolved !== 'number') data.totalPuzzlesSolved = data.solvedDates.length;

      // Check continuity
      if (data.lastSolvedDate === today) {
        // Solved today already, streak is active
        if (typeof data.todaySolvedCount !== 'number' || data.todaySolvedCount === 0) {
          data.todaySolvedCount = 1;
        }
      } else if (data.lastSolvedDate === yesterday) {
        // Solved yesterday, streak is currently active awaiting today's solve
        data.todaySolvedCount = 0;
      } else if (!data.lastSolvedDate) {
        data.currentStreak = 0;
        data.todaySolvedCount = 0;
      } else {
        // Last solved more than 1 day ago -> streak broken
        const daysDiff = getDaysDifference(data.lastSolvedDate, today);
        if (daysDiff > 1) {
          data.currentStreak = 0;
          data.todaySolvedCount = 0;
        }
      }

      return data;
    } catch {
      const fallback = this.getInitialStreakData(studentId);
      return fallback;
    }
  }

  public saveStreakData(data: MathPuzzleStreakData, studentId?: string): void {
    try {
      const key = this.getStorageKey(studentId);
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      // Ignore quota errors
    }
  }

  /**
   * Records a successfully solved puzzle and evaluates streak progress & milestones
   */
  public recordPuzzleSolved(puzzleId: string, studentId?: string): SolveStreakResult {
    const data = this.getStreakData(studentId);
    const today = getLocalDateString();
    const yesterday = getRelativeDateString(-1);

    let isNewDaySolve = false;
    let streakIncremented = false;

    if (data.lastSolvedDate === today) {
      // Already solved at least 1 puzzle today
      data.todaySolvedCount = (data.todaySolvedCount || 0) + 1;
      data.totalPuzzlesSolved = (data.totalPuzzlesSolved || 0) + 1;
      isNewDaySolve = false;
      streakIncremented = false;
    } else if (data.lastSolvedDate === yesterday) {
      // Solved yesterday: consecutive streak increment!
      data.currentStreak = (data.currentStreak || 0) + 1;
      data.lastSolvedDate = today;
      data.todaySolvedCount = 1;
      data.totalPuzzlesSolved = (data.totalPuzzlesSolved || 0) + 1;
      if (!data.solvedDates.includes(today)) {
        data.solvedDates.push(today);
      }
      isNewDaySolve = true;
      streakIncremented = true;
    } else {
      // Gap of 2+ days or first time solving: streak starts at 1
      data.currentStreak = 1;
      data.lastSolvedDate = today;
      data.todaySolvedCount = 1;
      data.totalPuzzlesSolved = (data.totalPuzzlesSolved || 0) + 1;
      if (!data.solvedDates.includes(today)) {
        data.solvedDates.push(today);
      }
      isNewDaySolve = true;
      streakIncremented = true;
    }

    // Update best streak record
    if (data.currentStreak > (data.bestStreak || 0)) {
      data.bestStreak = data.currentStreak;
    }

    // Check milestone rewards
    let milestoneAchieved: number | null = null;
    let milestoneRewardCredits = 0;

    for (const ms of STREAK_MILESTONES) {
      if (data.currentStreak >= ms.days && !data.streakMilestonesClaimed.includes(ms.days)) {
        data.streakMilestonesClaimed.push(ms.days);
        milestoneAchieved = ms.days;
        milestoneRewardCredits = ms.rewardCredits;
        break; // Award highest newly reached milestone
      }
    }

    this.saveStreakData(data, studentId);

    return {
      streakData: data,
      isNewDaySolve,
      streakIncremented,
      milestoneAchieved,
      milestoneRewardCredits,
      newStreakCount: data.currentStreak,
    };
  }

  /**
   * Returns a 7-day rolling window ending today for calendar visualization
   */
  public getLast7DaysTimeline(streakData: MathPuzzleStreakData): StreakDayItem[] {
    const today = getLocalDateString();
    const days: StreakDayItem[] = [];

    const dayShortNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const monthShortNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    // Rolling 7 days: from 6 days ago (-6) to today (0)
    for (let offset = -6; offset <= 0; offset++) {
      const d = new Date();
      d.setDate(d.getDate() + offset);
      const dateStr = getLocalDateString(d);
      const isToday = offset === 0;
      const isSolved = streakData.solvedDates.includes(dateStr) || (isToday && streakData.todaySolvedCount > 0);

      days.push({
        dateStr,
        dayShort: dayShortNames[d.getDay()],
        dayNum: d.getDate(),
        monthShort: monthShortNames[d.getMonth()],
        isToday,
        isSolved,
        isPast: offset < 0,
      });
    }

    return days;
  }

  /**
   * Returns motivational flame tier info
   */
  public getFlameTierInfo(streakCount: number): {
    title: string;
    description: string;
    flameEmoji: string;
    flameColor: string;
    bgColor: string;
    borderColor: string;
    textColor: string;
    badgeStyle: string;
  } {
    if (streakCount === 0) {
      return {
        title: 'Streak Inactive',
        description: 'Solve 1 puzzle today to spark your flame!',
        flameEmoji: '🕯️',
        flameColor: 'text-slate-400',
        bgColor: 'from-slate-800 to-slate-900',
        borderColor: 'border-slate-700',
        textColor: 'text-slate-300',
        badgeStyle: 'bg-slate-700 text-slate-300',
      };
    } else if (streakCount <= 2) {
      return {
        title: `${streakCount} Day Spark`,
        description: 'Great start! Solve tomorrow to reach the 3-day milestone!',
        flameEmoji: '🔥',
        flameColor: 'text-amber-400',
        bgColor: 'from-amber-950 via-orange-950 to-slate-950',
        borderColor: 'border-amber-500/30',
        textColor: 'text-amber-200',
        badgeStyle: 'bg-amber-400/20 text-amber-300 border border-amber-400/40',
      };
    } else if (streakCount <= 6) {
      return {
        title: `${streakCount} Day Fire Streak!`,
        description: 'You are on fire! Keep going toward the 7-day master reward!',
        flameEmoji: '🔥',
        flameColor: 'text-orange-500',
        bgColor: 'from-orange-950 via-amber-950 to-red-950',
        borderColor: 'border-orange-500/40',
        textColor: 'text-orange-200',
        badgeStyle: 'bg-orange-500/25 text-orange-300 border border-orange-400/50',
      };
    } else if (streakCount <= 13) {
      return {
        title: `${streakCount} Day Blazing Master!`,
        description: 'Incredible dedication! A true mathematical mind at work!',
        flameEmoji: '⚡',
        flameColor: 'text-yellow-400',
        bgColor: 'from-purple-950 via-indigo-950 to-slate-950',
        borderColor: 'border-yellow-500/40',
        textColor: 'text-yellow-200',
        badgeStyle: 'bg-yellow-400/25 text-yellow-300 border border-yellow-400/50',
      };
    } else {
      return {
        title: `${streakCount} Day Legendary Olympiad!`,
        description: 'Supreme consistency! You have achieved legendary puzzle mastery!',
        flameEmoji: '👑',
        flameColor: 'text-purple-300',
        bgColor: 'from-fuchsia-950 via-purple-950 to-indigo-950',
        borderColor: 'border-purple-500/40',
        textColor: 'text-purple-200',
        badgeStyle: 'bg-purple-400/25 text-purple-200 border border-purple-400/50',
      };
    }
  }

  /**
   * Resets streak to 0 for a fresh test or user action
   */
  public resetStreak(studentId?: string): MathPuzzleStreakData {
    const fresh: MathPuzzleStreakData = {
      currentStreak: 0,
      bestStreak: 0,
      lastSolvedDate: '',
      solvedDates: [],
      todaySolvedCount: 0,
      totalPuzzlesSolved: 0,
      streakMilestonesClaimed: [],
    };
    this.saveStreakData(fresh, studentId);
    return fresh;
  }
}

export const puzzleStreakService = new PuzzleStreakService();

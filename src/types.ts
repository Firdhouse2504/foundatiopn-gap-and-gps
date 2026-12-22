export type UserRole = 'CHILD' | 'PARENT' | 'TEACHER';

export type NavigationTab = 'HOME' | 'LEARN' | 'PRACTICE' | 'PUZZLES' | 'JOURNEY' | 'PROFILE';

export type SkillStatus = 'NEEDS_SUPPORT' | 'LEARNING' | 'MASTERED' | 'LOCKED';

export type SubjectType = 'MATH' | 'ENGLISH';

export type SkillLevel = 'Basic' | 'Intermediate' | 'Advance';

export type ActivityType =
  | 'MULTIPLE_CHOICE'
  | 'BUILD_NUMBER'
  | 'MATCH_PAIRS'
  | 'MISSING_VALUE'
  | 'WORD_ORDER'
  | 'FILL_BLANK'
  | 'TENSE_MATCH';

export type ContentType = 'WATCH' | 'LISTEN' | 'EXPLORE' | 'DO';

export interface Skill {
  id: string;
  name: string;
  shortDescription: string;
  order: number;
  prerequisiteId: string | null;
  subject: string;
  subjectType: SubjectType;
  icon: string;
  estimatedMinutes: number;
  targetConcept: string;
  level?: SkillLevel;
  levelCategory?: string;
}

export interface StudentSkill {
  skillId: string;
  masteryScore: number; // 0 - 100
  status: SkillStatus;
  attempts: number;
  consecutiveErrors: number;
  lastPracticed: string;
  history: {
    date: string;
    action: string;
    correct: boolean;
    scoreChange: number;
  }[];
}

export interface Question {
  id: string;
  skillId: string;
  subjectType?: SubjectType;
  prompt: string;
  subPrompt?: string;
  questionType: ActivityType;
  tensCount?: number;
  onesCount?: number;
  sentencePrompt?: string;
  wordTokens?: string[];
  options: {
    id: string;
    label: string;
    value: string | number;
    tens?: number;
    ones?: number;
    tag?: string;
  }[];
  correctAnswer: string | number;
  hint: string;
  remediationExplanation: {
    title: string;
    breakdown: string;
    stepByStep: string[];
    simplerExample: string;
  };
  difficulty: 'easy' | 'medium' | 'hard';
  isReassessment?: boolean;
}

export interface StorySceneWorkingExample {
  type: 'transformer' | 'sandbox' | 'sentence' | 'comparison' | 'connector' | 'placement' | 'counter' | 'vowel_magnet' | 'time_machine' | 'brush' | 'traffic_lights';
  title: string;
  instruction: string;
  interactiveItems?: {
    id: string;
    label: string;
    subLabel?: string;
    resultText: string;
    badgeColor?: string;
    icon?: string;
    category?: string;
  }[];
  activeDemoLabel?: string;
}

export interface StoryScene {
  sceneNumber: number;
  title: string;
  narrative: string;
  characterName: string;
  characterDialogue: string;
  visualTheme: 'castle' | 'lab' | 'nature' | 'space' | 'city' | 'classroom';
  animatedItems: {
    id: string;
    label: string;
    category?: string;
    icon?: string;
    color?: string;
    actionText?: string;
  }[];
  interactiveQuestion?: {
    prompt: string;
    options: string[];
    correct: string;
    feedback: string;
  };
  workingExample?: StorySceneWorkingExample;
}

export interface SongVerse {
  id: number;
  label: string;
  lyrics: string[];
  highlightKeywords?: string[];
  rhymeHint?: string;
}

export interface LearningLesson {
  skillId: string;
  subjectType?: SubjectType;
  title: string;
  subtitle: string;
  duration: string;
  level?: SkillLevel;
  watch: {
    videoTitle: string;
    duration: string;
    storyType: string;
    transcript: string;
    keyTakeaway: string;
    storyScenes: StoryScene[];
  };
  listen: {
    audioTitle: string;
    songGenre: string;
    tempoBpm: number;
    catchyChorus: string;
    verses: SongVerse[];
    audioScript: string;
  };
  explore: {
    number?: number;
    tens?: number;
    ones?: number;
    explanation: string;
    englishConcept?: {
      title: string;
      rule: string;
      examples: {
        present?: string;
        past?: string;
        sentence?: string;
        type?: string;
        word?: string;
        details?: string;
      }[];
    };
  };
  interactiveExample: {
    targetNumber?: number;
    initialTens?: number;
    initialOnes?: number;
    instruction: string;
    englishActivity?: {
      task: string;
      targetSentence: string;
      availableWords: string[];
      initialSelectedWords?: string[];
      verbPairs?: { base: string; past: string }[];
    };
  };
}

export interface Student {
  id: string;
  name: string;
  grade: 'Class 3' | 'Class 4' | 'Class 5';
  language: 'English' | 'Hindi';
  activeSubject: SubjectType;
  hasCompletedAssessment: boolean;
  activeSkillId: string;
  currentScreen: 'ONBOARDING' | 'PROFILE_SETUP' | 'SKILL_CHECK' | 'SKILL_RESULT' | 'MAIN_APP';
  activeTab: 'HOME' | 'LEARN' | 'PRACTICE' | 'PUZZLES' | 'JOURNEY' | 'PROFILE';
  viewMode: UserRole;
  completedActivitiesCount: number;
  creditPoints: number;
  learningSessionsCount: number;
  lastSessionDate: string;
  skills: Record<string, StudentSkill>;
  puzzleStreak?: MathPuzzleStreakData;
}

export interface MathPuzzleStreakData {
  currentStreak: number;
  bestStreak: number;
  lastSolvedDate: string; // ISO date format 'YYYY-MM-DD'
  solvedDates: string[]; // List of unique 'YYYY-MM-DD'
  todaySolvedCount: number;
  totalPuzzlesSolved: number;
  streakMilestonesClaimed: number[];
}


export interface TeacherLearnerSummary {
  id: string;
  name: string;
  grade: string;
  subject: SubjectType;
  currentSkill: string;
  masteryPercent: number;
  status: 'Mastered' | 'Learning' | 'Needs Support';
  strugglingSkill?: string;
}


import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { authService, AuthUser } from '../services/authService';
import { cheersService, StudentCheer } from '../services/cheersService';
import { rankingService, ClassRankInfo } from '../services/rankingService';
import { auth } from '../services/firebase';
import { firestoreService, LiveParentChildBundle } from '../services/firestoreService';
import {
  portalNotificationsService,
  PortalNotificationRecord,
  PortalRequestRecord,
  mergePortalNotifications,
} from '../services/portalNotificationsService';
import { PortalNotificationsPanel } from '../components/PortalNotificationsPanel';
import { ParentMessagesPanel } from '../components/ParentMessagesPanel';
import { Student } from '../types';
import { FOUNDATIONAL_SKILLS } from '../data/skillsData';
import { soundService } from '../services/soundService';

interface ParentDashboardViewProps {
  student?: Student;
  authUser?: AuthUser | null;
  onLogout: () => void;
}

type ParentTab = 'OVERVIEW' | 'PROGRESS' | 'ACTIVITY' | 'MESSAGES' | 'SUGGESTIONS';

interface LinkedChildSummary {
  id: string;
  firebaseUid?: string | null;
  name: string;
  email: string;
  grade: string;
  section?: string;
  assignedTeacherId?: string;
  assignedTeacherUid?: string;
  assignedTeacherName?: string;
  language: string;
  creditPoints: number;
  completedLessonsCount: number;
  learningTimeMinutes: number;
  overallProgress: number;
  mathProgress: number;
  englishProgress: number;
  mathAccuracy: number | null;
  englishAccuracy: number | null;
  masteredSkillIds: string[];
  needsSupportSkillIds: string[];
  activeSkillId: string;
  needsSupport: boolean;
  isActive: boolean;
  lastActiveAt: string;
  sessionCount: number;
  metrics: {
    totalAttempts: number;
    correctCount: number;
    accuracyRate: number;
  };
  recentAttempts: Array<{
    id: string;
    skillId: string;
    attemptType?: string;
    questionPrompt?: string;
    isCorrect: boolean;
    timestamp: string;
  }>;
  recentEvents: Array<{
    id: string;
    eventType: string;
    skillId?: string;
    timestamp: string;
  }>;
}

interface ParentLinkRequestItem {
  id: string;
  requestedStudentIdentifier: string;
  status: 'PENDING' | 'APPROVED' | 'DECLINED';
  createdAt: string;
  reviewedAt?: string;
}

const HOME_ACTIVITY_BY_SKILL: Record<string, { title: string; duration: string; steps: string[] }> = {
  'num-rec': {
    title: 'Everyday Number Hunt',
    duration: '5 min',
    steps: [
      'Point out 2-digit numbers on clocks, calendars, or book pages.',
      'Ask your child to read each number aloud and trace it in the air.',
      'Swap roles and let your child pick a number for you to read.',
    ],
  },
  counting: {
    title: 'Step & Skip Counting Walk',
    duration: '5 min',
    steps: [
      'Count footsteps together going up or down stairs.',
      'Practice counting by 2s, 5s, or 10s using spoons or coins.',
      'Pause randomly and ask: "What number comes next?"',
    ],
  },
  'num-comp': {
    title: 'Bigger or Smaller Card Game',
    duration: '5 min',
    steps: [
      'Write two 2-digit numbers on small slips of paper.',
      'Ask which number is larger and how they can tell.',
      'Celebrate clear explanations using the tens digit first.',
    ],
  },
  'place-val': {
    title: 'Bundles of Ten at Home',
    duration: '5 min',
    steps: [
      'Gather 30–40 small items like beans, buttons, or dry pasta.',
      'Group them into cups or piles of 10, leaving the rest loose.',
      'Count together: "3 tens and 4 ones makes 34!"',
    ],
  },
  addition: {
    title: 'Quick Kitchen Math',
    duration: '5 min',
    steps: [
      'Ask simple everyday addition questions while setting the table.',
      'Break bigger numbers into tens and ones before adding.',
      'Let your child explain the strategy out loud.',
    ],
  },
  subtraction: {
    title: 'Take-Away Story Game',
    duration: '5 min',
    steps: [
      'Start with a small pile of snacks or pencils and count the total.',
      'Move a few aside and ask how many remain.',
      'Practice counting up from the smaller number to check the answer.',
    ],
  },
  multiplication: {
    title: 'Equal Groups Around the House',
    duration: '5 min',
    steps: [
      'Arrange shoes, cups, or fruits into equal rows (for example, 3 rows of 4).',
      'Count by groups together instead of one by one.',
      'Talk about how 3 × 4 is the same as 4 + 4 + 4.',
    ],
  },
  division: {
    title: 'Fair Sharing Practice',
    duration: '5 min',
    steps: [
      'Take 12 small snacks or toys and share them equally among 3 or 4 plates.',
      'Ask: "How many does each person get? Are any left over?"',
      'Try another total like 15 shared among 3.',
    ],
  },
  'nouns-pronouns': {
    title: 'Room Name & Replace',
    duration: '5 min',
    steps: [
      'Name 5 objects or people in the room (nouns).',
      'Make a sentence using the noun, then repeat it using he, she, it, or they.',
      'Keep it lighthearted and laugh at silly sentences.',
    ],
  },
  'articles-plurals': {
    title: 'One vs. Many I-Spy',
    duration: '5 min',
    steps: [
      'Spot single items starting with vowel sounds ("an apple", "an umbrella").',
      'Change singular items into plurals ("one box → two boxes").',
      'Notice which words take "-s" and which take "-es".',
    ],
  },
  adjectives: {
    title: 'Describe the Mystery Object',
    duration: '5 min',
    steps: [
      'Pick a household object without saying its name.',
      'Take turns giving 3 describing words (color, size, texture).',
      'Guess the object together!',
    ],
  },
  'verbs-tenses': {
    title: 'Yesterday vs. Today Chat',
    duration: '5 min',
    steps: [
      'Share one thing you did yesterday and one thing you are doing today.',
      'Notice how action words change ("walk → walked", "play → played").',
      'Ask your child to share two quick sentences about their day.',
    ],
  },
  prepositions: {
    title: 'Mini Treasure Clues',
    duration: '5 min',
    steps: [
      'Place a small toy in a spot around the room.',
      'Give location clues using "in, on, under, behind, next to, or between".',
      'Let your child hide the toy and give you the clues next.',
    ],
  },
  'sentence-building': {
    title: 'Complete Sentence Check',
    duration: '5 min',
    steps: [
      'Say a short phrase and turn it into a complete sentence together.',
      'Write down one sentence and check for a capital letter and full stop.',
      'Praise effort before gently fixing punctuation.',
    ],
  },
  conjunctions: {
    title: 'Sentence Joiners',
    duration: '5 min',
    steps: [
      'Say two short sentences aloud.',
      'Join them with "and", "but", "because", or "so".',
      'See how the meaning changes with a different connector.',
    ],
  },
  'adverbs-comparison': {
    title: 'How Do We Do It?',
    duration: '5 min',
    steps: [
      'Pick an action like "walk" or "speak" and act it out slowly, quickly, or softly.',
      'Compare three household items ("big, bigger, biggest").',
      'Have fun making it playful and brief.',
    ],
  },
  'punctuation-dialogue': {
    title: 'Storybook Voice Reading',
    duration: '5 min',
    steps: [
      'Read a short story paragraph together.',
      'Pause at commas, raise your voice for question marks, and change voice for speech.',
      'Ask your child to pick their favorite dialogue line.',
    ],
  },
};

function getSkillName(skillId?: string): string {
  if (!skillId) return 'General Practice';
  return FOUNDATIONAL_SKILLS.find((s) => s.id === skillId)?.name || skillId.replace(/-/g, ' ');
}

function getSkillSubject(skillId?: string): 'MATH' | 'ENGLISH' {
  const found = FOUNDATIONAL_SKILLS.find((s) => s.id === skillId);
  return found?.subjectType === 'ENGLISH' ? 'ENGLISH' : 'MATH';
}

function toIsoString(ts: any): string {
  if (!ts) return '';
  if (typeof ts === 'string') return ts;
  if (typeof ts === 'number') return new Date(ts).toISOString();
  if (typeof ts?.toDate === 'function') return ts.toDate().toISOString();
  if (typeof ts?.seconds === 'number') return new Date(ts.seconds * 1000).toISOString();
  return '';
}

function formatShortDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatEventLabel(eventType: string): string {
  switch (eventType) {
    case 'LESSON_COMPLETED':
      return 'Completed a lesson';
    case 'SKILL_MASTERED':
      return 'Mastered a skill';
    case 'PUZZLE_SOLVED':
      return 'Solved a Maths puzzle';
    case 'PRACTICE_STARTED':
      return 'Started practice';
    case 'DIAGNOSTIC_COMPLETED':
      return 'Completed skill check';
    default:
      return eventType.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
  }
}

export const ParentDashboardView: React.FC<ParentDashboardViewProps> = ({
  authUser,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<ParentTab>('OVERVIEW');
  const [linkedChildren, setLinkedChildren] = useState<LinkedChildSummary[]>([]);
  const [linkRequests, setLinkRequests] = useState<ParentLinkRequestItem[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [childCheers, setChildCheers] = useState<StudentCheer[]>([]);
  const [isLoadingCheers, setIsLoadingCheers] = useState(false);
  const [childRank, setChildRank] = useState<ClassRankInfo | null>(null);

  // Real-time Firestore state for notifications, messages, and linked children
  const [fbUid, setFbUid] = useState<string>(() =>
    auth.currentUser?.emailVerified ? auth.currentUser.uid : ''
  );
  const [firestoreNotifications, setFirestoreNotifications] = useState<PortalNotificationRecord[]>([]);
  const [serverNotifications, setServerNotifications] = useState<PortalNotificationRecord[]>([]);
  const [showNotifPanel, setShowNotifPanel] = useState(false);
  const [portalRequests, setPortalRequests] = useState<PortalRequestRecord[]>([]);
  const [requestsError, setRequestsError] = useState<string | null>(null);
  const [liveBundles, setLiveBundles] = useState<LiveParentChildBundle[]>([]);

  // Child link request form
  const [showAddChildForm, setShowAddChildForm] = useState(false);
  const [linkIdentifier, setLinkIdentifier] = useState('');
  const [linkNotice, setLinkNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSubmittingLink, setIsSubmittingLink] = useState(false);

  const { notifications, unreadCount } = useMemo(
    () => mergePortalNotifications(firestoreNotifications, serverNotifications),
    [firestoreNotifications, serverNotifications]
  );

  const loadServerNotifs = useCallback(async () => {
    try {
      const res = await authService.getMyNotifications();
      setServerNotifications(res.notifications);
    } catch {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    const unsubAuth = auth.onAuthStateChanged((user) => {
      setFbUid(user?.emailVerified ? user.uid : '');
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    void loadServerNotifs();
    const onFocus = () => void loadServerNotifs();
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
    };
  }, [loadServerNotifs]);

  useEffect(() => {
    if (!fbUid) {
      setFirestoreNotifications([]);
      setPortalRequests([]);
      setLiveBundles([]);
      return;
    }

    const unsubNotifs = portalNotificationsService.subscribeToNotifications(
      fbUid,
      (data) => {
        setFirestoreNotifications(data.notifications);
      }
    );
    const unsubReqs = portalNotificationsService.subscribeToPortalRequests(
      'PARENT',
      fbUid,
      (list) => {
        setPortalRequests(list);
        setRequestsError(null);
      },
      () => {
        setRequestsError('Could not load live messages right now. Please refresh.');
      }
    );
    const unsubChildren = firestoreService.subscribeToParentChildrenFirestore(
      fbUid,
      (bundles) => setLiveBundles(bundles)
    );

    return () => {
      unsubNotifs();
      unsubReqs();
      unsubChildren();
    };
  }, [fbUid]);

  const loadParentData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [children, requests] = await Promise.all([
        authService.getParentChildren(),
        authService.getParentLinkRequests(),
        loadServerNotifs(),
      ]);
      const typedChildren = (children || []) as LinkedChildSummary[];
      setLinkedChildren(typedChildren);
      setLinkRequests((requests || []) as ParentLinkRequestItem[]);
      setSelectedChildId((prev) => {
        if (prev && typedChildren.some((c) => c.id === prev)) return prev;
        return typedChildren[0]?.id || '';
      });
    } catch (err: any) {
      setLoadError(err?.message || 'Unable to load your family dashboard right now.');
    } finally {
      setIsLoading(false);
    }
  }, [loadServerNotifs]);

  useEffect(() => {
    void loadParentData();
  }, [loadParentData]);

  // Merge live Firestore child bundles with server-fetched summaries
  const mergedChildren = useMemo<LinkedChildSummary[]>(() => {
    const byUid = new Map<string, LiveParentChildBundle>();
    liveBundles.forEach((b) => {
      if (b.link.studentUid) byUid.set(b.link.studentUid, b);
    });
    const matchedUids = new Set<string>();

    const merged = linkedChildren.map((child) => {
      const key = (child.firebaseUid && byUid.has(child.firebaseUid) ? child.firebaseUid : '') ||
        (byUid.has(child.id) ? child.id : '');
      if (!key) return child;
      matchedUids.add(key);
      const bundle = byUid.get(key)!;
      const prof = bundle.profile;
      const totalAttempts = prof?.quizAttemptsCount ?? child.metrics.totalAttempts;
      const correctCount = prof?.quizCorrectCount ?? child.metrics.correctCount;
      const accuracyRate =
        totalAttempts > 0 ? Math.round((correctCount / totalAttempts) * 100) : child.metrics.accuracyRate;

      const fsAttempts = bundle.quizAttempts.map((a) => ({
        id: a.id,
        skillId: a.skillId,
        attemptType: a.attemptType,
        questionPrompt: a.questionPrompt,
        isCorrect: a.isCorrect,
        timestamp: toIsoString(a.createdAt),
      }));
      const mergedAttempts = fsAttempts.length > 0 ? fsAttempts : child.recentAttempts;

      const fsEvents = bundle.activities.map((act) => ({
        id: act.id,
        eventType: act.eventType,
        skillId: act.skillId,
        timestamp: toIsoString(act.createdAt),
      }));
      const mergedEvents = fsEvents.length > 0 ? fsEvents : child.recentEvents;

      const completedLessons = Math.max(
        child.completedLessonsCount,
        prof?.completedLessonsCount ?? 0
      );
      const learningMins = Math.max(
        child.learningTimeMinutes,
        prof?.studyTimeSeconds ? Math.round(prof.studyTimeSeconds / 60) : 0
      );

      return {
        ...child,
        firebaseUid: key,
        assignedTeacherUid:
          bundle.link.teacherUid || prof?.teacherUid || child.assignedTeacherUid,
        assignedTeacherName:
          bundle.link.teacherName || prof?.teacherName || child.assignedTeacherName,
        grade: prof?.grade || bundle.link.grade || child.grade,
        section: prof?.section || bundle.link.section || child.section,
        creditPoints: Math.max(child.creditPoints, prof?.creditPoints ?? 0),
        completedLessonsCount: completedLessons,
        learningTimeMinutes: learningMins,
        lastActiveAt: toIsoString(prof?.updatedAt) || child.lastActiveAt,
        isActive: child.isActive || Boolean(prof && (completedLessons > 0 || totalAttempts > 0)),
        metrics: {
          totalAttempts: Math.max(totalAttempts, mergedAttempts.length),
          correctCount,
          accuracyRate,
        },
        recentAttempts: mergedAttempts,
        recentEvents: mergedEvents,
      };
    });

    // Include Firestore-only linked children (ensures continuity across cold serverless restarts)
    liveBundles.forEach((bundle) => {
      const sUid = bundle.link.studentUid;
      if (!sUid || matchedUids.has(sUid)) return;
      const prof = bundle.profile;
      const totalAttempts = prof?.quizAttemptsCount ?? bundle.quizAttempts.length;
      const correctCount =
        prof?.quizCorrectCount ?? bundle.quizAttempts.filter((a) => a.isCorrect).length;
      const masteredCount = prof?.masteredSkillCount ?? 0;
      const overallProgress = Math.min(100, Math.round((masteredCount / 17) * 100));

      merged.push({
        id: sUid,
        firebaseUid: sUid,
        name: prof?.name || bundle.link.studentName || 'Student',
        email: '',
        grade: prof?.grade || bundle.link.grade || 'Class 5',
        section: prof?.section || bundle.link.section || '',
        assignedTeacherUid: bundle.link.teacherUid || prof?.teacherUid || '',
        assignedTeacherName: bundle.link.teacherName || prof?.teacherName || '',
        language: prof?.language || 'English',
        creditPoints: prof?.creditPoints ?? 0,
        completedLessonsCount: prof?.completedLessonsCount ?? 0,
        learningTimeMinutes: prof?.studyTimeSeconds ? Math.round(prof.studyTimeSeconds / 60) : 0,
        overallProgress,
        mathProgress: overallProgress,
        englishProgress: 0,
        mathAccuracy: totalAttempts > 0 ? Math.round((correctCount / totalAttempts) * 100) : null,
        englishAccuracy: null,
        masteredSkillIds: [],
        needsSupportSkillIds: [],
        activeSkillId: prof?.activeSkillId || 'num-rec',
        needsSupport: false,
        isActive: Boolean(prof && (prof.completedLessonsCount > 0 || totalAttempts > 0)),
        lastActiveAt: toIsoString(prof?.updatedAt) || '',
        sessionCount: 0,
        metrics: {
          totalAttempts,
          correctCount,
          accuracyRate: totalAttempts > 0 ? Math.round((correctCount / totalAttempts) * 100) : 0,
        },
        recentAttempts: bundle.quizAttempts.map((a) => ({
          id: a.id,
          skillId: a.skillId,
          attemptType: a.attemptType,
          questionPrompt: a.questionPrompt,
          isCorrect: a.isCorrect,
          timestamp: toIsoString(a.createdAt),
        })),
        recentEvents: bundle.activities.map((act) => ({
          id: act.id,
          eventType: act.eventType,
          skillId: act.skillId,
          timestamp: toIsoString(act.createdAt),
        })),
      });
    });

    return merged;
  }, [linkedChildren, liveBundles]);

  useEffect(() => {
    if (!selectedChildId && mergedChildren.length > 0) {
      setSelectedChildId(mergedChildren[0].id);
    }
  }, [mergedChildren, selectedChildId]);

  useEffect(() => {
    const activeId = selectedChildId || mergedChildren[0]?.id || '';
    if (!activeId) {
      setChildCheers([]);
      setChildRank(null);
      return;
    }
    let cancelled = false;
    setIsLoadingCheers(true);
    cheersService
      .getParentChildCheers(activeId)
      .then((list) => {
        if (!cancelled) setChildCheers(list);
      })
      .catch(() => {
        if (!cancelled) setChildCheers([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingCheers(false);
      });
    rankingService
      .getParentChildRank(activeId)
      .then((info) => {
        if (!cancelled) setChildRank(info);
      })
      .catch(() => {
        if (!cancelled) setChildRank(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedChildId, mergedChildren]);

  const handleRequestChildLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = linkIdentifier.trim();
    if (!cleaned) return;
    setIsSubmittingLink(true);
    setLinkNotice(null);
    try {
      const result = await authService.parentLinkChildByEmail(cleaned);
      soundService.playSuccessChime();
      setLinkNotice({ type: 'success', text: result.message });
      setLinkIdentifier('');
      setShowAddChildForm(false);
      await loadParentData();
    } catch (err: any) {
      soundService.playTryAgainSound();
      setLinkNotice({ type: 'error', text: err?.message || 'Could not submit your request.' });
    } finally {
      setIsSubmittingLink(false);
    }
  };

  const selectedChild = mergedChildren.find((c) => c.id === selectedChildId) || mergedChildren[0] || null;
  const pendingRequestsCount = linkRequests.filter((r) => r.status === 'PENDING').length;
  const repliedRequestsCount = portalRequests.filter((r) => r.status === 'REPLIED').length;

  const tabs: Array<{ id: ParentTab; label: string; icon: string; badge?: number }> = [
    { id: 'OVERVIEW', label: 'Overview', icon: 'home' },
    { id: 'PROGRESS', label: "Child's Progress", icon: 'trending_up' },
    { id: 'ACTIVITY', label: 'Learning Activity', icon: 'history' },
    {
      id: 'MESSAGES',
      label: 'Messages & Requests',
      icon: 'forum',
      badge: repliedRequestsCount || undefined,
    },
    { id: 'SUGGESTIONS', label: 'Suggestions for Parents', icon: 'volunteer_activism' },
  ];

  // Dynamic suggestions purely based on the selected child's actual support skills
  const suggestedActivities = selectedChild
    ? selectedChild.needsSupportSkillIds
        .map((skillId) => ({
          skillId,
          skillName: getSkillName(skillId),
          subject: getSkillSubject(skillId),
          activity: HOME_ACTIVITY_BY_SKILL[skillId] || {
            title: `5-Minute ${getSkillName(skillId)} Practice`,
            duration: '5 min',
            steps: [
              `Ask your child to show you one example from ${getSkillName(skillId)}.`,
              'Let them explain it in their own words without rushing.',
              'End with a warm compliment for their effort.',
            ],
          },
        }))
    : [];

  const renderRequestHistory = () => {
    if (linkRequests.length === 0) return null;
    return (
      <div className="bg-white rounded-3xl border border-emerald-100 p-5 shadow-xs space-y-3">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <span className="material-symbols-outlined text-emerald-600 text-lg">mark_email_read</span>
          <span>Child Link Requests</span>
        </h3>
        <div className="space-y-2">
          {linkRequests.map((req) => (
            <div
              key={req.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs"
            >
              <div>
                <p className="font-bold text-slate-800">{req.requestedStudentIdentifier}</p>
                <p className="text-slate-500">Submitted {formatShortDate(req.createdAt)}</p>
              </div>
              <span
                className={`px-3 py-1 rounded-full font-bold self-start sm:self-auto ${
                  req.status === 'PENDING'
                    ? 'bg-amber-100 text-amber-900 border border-amber-200'
                    : req.status === 'APPROVED'
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {req.status === 'PENDING'
                  ? 'Pending Teacher Approval'
                  : req.status === 'APPROVED'
                  ? 'Approved'
                  : 'Declined'}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 w-full max-w-5xl mx-auto px-4 md:px-8 py-6 pb-20 flex flex-col gap-6">
      {/* Calm Emerald Header */}
      <header className="bg-gradient-to-r from-emerald-50 via-teal-50 to-white p-5 rounded-3xl border border-emerald-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <span className="material-symbols-outlined fill text-2xl">family_restroom</span>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Parent Portal
            </p>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Welcome{authUser?.name ? `, ${authUser.name}` : ''}
            </h1>
            <p className="text-xs text-slate-600 font-medium">
              {selectedChild
                ? `Supporting ${selectedChild.name} • ${selectedChild.grade}${
                    selectedChild.section ? ` - ${selectedChild.section}` : ''
                  }${
                    selectedChild.assignedTeacherName
                      ? ` • Class Teacher: ${selectedChild.assignedTeacherName}`
                      : ''
                  }`
                : 'A calm space to stay connected with your child’s learning.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              soundService.playTapSound();
              setShowNotifPanel((prev) => !prev);
            }}
            className="relative px-3 py-2 bg-white hover:bg-emerald-50 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
            aria-label="Notifications"
          >
            <span className="material-symbols-outlined text-base">
              {unreadCount > 0 ? 'notifications_active' : 'notifications'}
            </span>
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black leading-none">
                {unreadCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => void loadParentData()}
            disabled={isLoading}
            className="px-3.5 py-2 bg-white hover:bg-emerald-50 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <span className={`material-symbols-outlined text-base ${isLoading ? 'animate-spin' : ''}`}>
              refresh
            </span>
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundService.playTapSound();
              onLogout();
            }}
            className="px-4 py-2 bg-white hover:bg-red-50 text-red-600 font-bold text-xs rounded-xl border border-red-200 shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">logout</span>
            <span>Log Out</span>
          </button>
        </div>
      </header>

      {/* Live Notification Center */}
      {showNotifPanel && (
        <PortalNotificationsPanel
          notifications={notifications}
          unreadCount={unreadCount}
          accent="emerald"
          title="Teacher Updates & Notifications"
          onMarkRead={async (id) => {
            const target = notifications.find((n) => n.id === id);
            if (target?.source === 'SERVER') {
              setServerNotifications((prev) =>
                prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
              );
              await authService.markServerNotificationRead(id).catch(() => {});
              return;
            }
            await portalNotificationsService.markNotificationRead(id).catch(() => {});
          }}
          onMarkAllRead={async () => {
            const unreadFsIds = firestoreNotifications.filter((n) => !n.isRead).map((n) => n.id);
            const hasUnreadServer = serverNotifications.some((n) => !n.isRead);
            if (unreadFsIds.length > 0) {
              await portalNotificationsService.markAllNotificationsRead(unreadFsIds).catch(() => {});
            }
            if (hasUnreadServer) {
              setServerNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
              await authService.markAllServerNotificationsRead().catch(() => {});
            }
          }}
          onSelectNotification={(n) => {
            if (n.relatedLinkRequestId) {
              void loadParentData();
              setActiveTab('OVERVIEW');
              setShowNotifPanel(false);
              return;
            }
            if (n.relatedRequestId) {
              setActiveTab('MESSAGES');
              setShowNotifPanel(false);
            }
          }}
          onClose={() => setShowNotifPanel(false)}
        />
      )}

      {/* Error or Link Notice */}
      {loadError && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold flex items-center gap-2">
          <span className="material-symbols-outlined text-lg">error</span>
          <span>{loadError}</span>
        </div>
      )}

      {linkNotice && (
        <div
          className={`p-4 rounded-2xl text-sm font-semibold border flex items-start gap-2.5 ${
            linkNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <span className="material-symbols-outlined text-lg shrink-0">
            {linkNotice.type === 'success' ? 'check_circle' : 'error'}
          </span>
          <span>{linkNotice.text}</span>
        </div>
      )}

      {/* Loading State */}
      {isLoading && mergedChildren.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center shadow-xs space-y-3">
          <span className="material-symbols-outlined text-4xl text-emerald-600 animate-spin">
            progress_activity
          </span>
          <p className="text-sm font-semibold text-slate-600">Loading your child’s learning updates...</p>
        </div>
      ) : mergedChildren.length === 0 ? (
        /* Unlinked Empty State (NO demo or localStorage student fallback) */
        <div className="space-y-5">
          <div className="bg-white rounded-3xl border border-emerald-200 p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 text-2xl">
                🌱
              </div>
              <div className="space-y-1.5">
                <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                  Connect to Your Child’s Account
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                  For every student’s privacy, parent accounts can only view progress after the Class Teacher
                  verifies and approves the family link. Enter your child’s student email or ID below to send a request.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleRequestChildLink}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2"
            >
              <input
                type="text"
                required
                value={linkIdentifier}
                onChange={(e) => setLinkIdentifier(e.target.value)}
                placeholder="Enter child's student email or ID"
                className="flex-1 px-4 py-3 rounded-2xl bg-slate-50 border border-slate-300 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={isSubmittingLink}
                className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-60 shrink-0"
              >
                {isSubmittingLink ? 'Sending Request...' : 'Request Child Link'}
              </button>
            </form>

            {pendingRequestsCount > 0 && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2">
                <span className="material-symbols-outlined text-base text-amber-600">schedule</span>
                <span>
                  You have {pendingRequestsCount} request{pendingRequestsCount > 1 ? 's' : ''} waiting for Class Teacher approval.
                  Check back once approved.
                </span>
              </div>
            )}
          </div>

          {renderRequestHistory()}
        </div>
      ) : (
        /* Linked View with 4 Clean Tabs */
        <div className="space-y-6">
          {/* Child Switcher (when multiple verified children are linked) + Add Another Child */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              {mergedChildren.map((child) => (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => {
                    soundService.playTapSound();
                    setSelectedChildId(child.id);
                  }}
                  className={`px-4 py-2 rounded-2xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-2 ${
                    selectedChild?.id === child.id
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50'
                  }`}
                >
                  <span className="material-symbols-outlined text-base">person</span>
                  <span>{child.name}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                      selectedChild?.id === child.id ? 'bg-emerald-500/50 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {child.grade}
                    {child.section ? ` - ${child.section}` : ''}
                  </span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowAddChildForm((prev) => !prev)}
              className="text-xs font-bold text-teal-700 hover:text-teal-900 flex items-center gap-1 cursor-pointer self-start sm:self-auto"
            >
              <span className="material-symbols-outlined text-base">
                {showAddChildForm ? 'close' : 'person_add'}
              </span>
              <span>{showAddChildForm ? 'Cancel' : 'Request to link another child'}</span>
            </button>
          </div>

          {showAddChildForm && (
            <form
              onSubmit={handleRequestChildLink}
              className="bg-teal-50/70 border border-teal-200 rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
            >
              <input
                type="text"
                required
                value={linkIdentifier}
                onChange={(e) => setLinkIdentifier(e.target.value)}
                placeholder="Enter another child's student email or ID"
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-teal-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <button
                type="submit"
                disabled={isSubmittingLink}
                className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60 shrink-0"
              >
                {isSubmittingLink ? 'Sending...' : 'Send Link Request'}
              </button>
            </form>
          )}

          {/* 4 Navigation Tabs */}
          <nav className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundService.playTapSound();
                  setActiveTab(tab.id);
                }}
                className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-emerald-50 hover:text-emerald-800'
                }`}
              >
                <span className="material-symbols-outlined text-lg">{tab.icon}</span>
                <span>{tab.label}</span>
                {tab.badge ? (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                      activeTab === tab.id
                        ? 'bg-white text-emerald-700'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {tab.badge}
                  </span>
                ) : null}
              </button>
            ))}
          </nav>

          {/* Active Tab Content */}
          {selectedChild && activeTab === 'OVERVIEW' && (
            <div className="space-y-5">
              {/* Warm Summary Banner */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-2xl font-black text-slate-900">{selectedChild.name}</h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                      {selectedChild.grade}
                      {selectedChild.section ? ` - Section ${selectedChild.section}` : ''}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold inline-flex items-center gap-1">
                      <span className="material-symbols-outlined text-sm">school</span>
                      <span>
                        {selectedChild.assignedTeacherName
                          ? `Class Teacher: ${selectedChild.assignedTeacherName}`
                          : 'Teacher assignment pending'}
                      </span>
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 font-medium">
                    {selectedChild.isActive
                      ? `Last active ${formatShortDate(selectedChild.lastActiveAt)} • ${selectedChild.masteredSkillIds.length} skill${selectedChild.masteredSkillIds.length === 1 ? '' : 's'} mastered`
                      : 'Just getting started! Encouragement helps build a steady learning habit.'}
                  </p>
                </div>

                <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 self-start sm:self-auto">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      selectedChild.needsSupport
                        ? 'bg-amber-500'
                        : selectedChild.isActive
                        ? 'bg-emerald-500'
                        : 'bg-slate-400'
                    }`}
                  />
                  <span className="text-xs font-bold text-slate-700">
                    {selectedChild.needsSupport
                      ? 'Could use extra support'
                      : selectedChild.isActive
                      ? 'Progressing well'
                      : 'Ready to begin'}
                  </span>
                </div>
              </div>

              {/* 4 Key Friendly Stat Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Overall Progress
                  </p>
                  <p className="text-3xl font-black text-emerald-700">
                    {selectedChild.overallProgress}%
                  </p>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden pt-0">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all"
                      style={{ width: `${selectedChild.overallProgress}%` }}
                    />
                  </div>
                </div>

                <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Lessons Completed
                  </p>
                  <p className="text-3xl font-black text-teal-700">
                    {selectedChild.completedLessonsCount}
                  </p>
                  <p className="text-xs text-slate-500 font-medium">Guided activities done</p>
                </div>

                <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Learning Time
                  </p>
                  <p className="text-3xl font-black text-slate-900">
                    {selectedChild.learningTimeMinutes}
                    <span className="text-base font-bold text-slate-500 ml-1">min</span>
                  </p>
                  <p className="text-xs text-slate-500 font-medium">Recorded practice time</p>
                </div>

                <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Practice Sessions
                  </p>
                  <p className="text-3xl font-black text-slate-900">{selectedChild.sessionCount}</p>
                  <p className="text-xs text-slate-500 font-medium">Successful sign-ins</p>
                </div>
              </div>

              {/* Recent Activity Snapshot */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-black text-slate-900">Recent Highlights</h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('ACTIVITY')}
                    className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    See all activity
                  </button>
                </div>

                {selectedChild.recentEvents.length === 0 && selectedChild.recentAttempts.length === 0 ? (
                  <p className="text-sm text-slate-500 bg-slate-50 rounded-2xl p-5 border border-dashed border-slate-200 text-center">
                    No activity recorded yet. Once {selectedChild.name} starts a lesson or practice quiz, updates will appear here.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {selectedChild.recentEvents.slice(0, 3).map((evt) => (
                      <div key={evt.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                            <span className="material-symbols-outlined text-base">check_circle</span>
                          </span>
                          <div>
                            <p className="font-bold text-slate-800">{formatEventLabel(evt.eventType)}</p>
                            {evt.skillId && (
                              <p className="text-xs text-slate-500">{getSkillName(evt.skillId)}</p>
                            )}
                          </div>
                        </div>
                        <span className="text-xs text-slate-400 whitespace-nowrap">
                          {formatShortDate(evt.timestamp)}
                        </span>
                      </div>
                    ))}
                    {selectedChild.recentEvents.length === 0 &&
                      selectedChild.recentAttempts.slice(0, 3).map((att) => (
                        <div key={att.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                                att.isCorrect
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              <span className="material-symbols-outlined text-base">
                                {att.isCorrect ? 'star' : 'lightbulb'}
                              </span>
                            </span>
                            <div>
                              <p className="font-bold text-slate-800">{getSkillName(att.skillId)}</p>
                              <p className="text-xs text-slate-500">
                                {att.isCorrect ? 'Answered correctly' : 'Practiced a tricky question'}
                              </p>
                            </div>
                          </div>
                          <span className="text-xs text-slate-400 whitespace-nowrap">
                            {formatShortDate(att.timestamp)}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              {childRank && (
                <div className="bg-gradient-to-br from-amber-50 via-yellow-50/60 to-white rounded-3xl border border-amber-200 p-5 sm:p-6 shadow-xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex flex-col items-center justify-center shadow-sm shrink-0">
                        <span className="text-[10px] font-black uppercase tracking-wider text-white/85 leading-none">
                          Rank
                        </span>
                        <span className="text-2xl font-black leading-none mt-0.5">
                          #{childRank.rank}
                        </span>
                      </div>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
                          Class Rank (Read-Only)
                        </p>
                        <h3 className="text-lg sm:text-xl font-black text-slate-900">
                          {childRank.rank === 1 ? '🏆' : childRank.rank === 2 ? '🥈' : childRank.rank === 3 ? '🥉' : '⭐'}{' '}
                          #{childRank.rank} out of {childRank.totalStudentsInClass}{' '}
                          {childRank.totalStudentsInClass === 1 ? 'student' : 'students'} in {childRank.grade}
                        </h3>
                        <p className="text-xs text-slate-600 font-medium mt-0.5">
                          {childRank.points} points earned
                          {childRank.isTied
                            ? ` • Tied with ${childRank.tiedCount - 1} ${
                                childRank.tiedCount - 1 === 1 ? 'classmate' : 'classmates'
                              }`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <div className="text-left sm:text-right shrink-0">
                      <p className="text-xs font-bold text-slate-600">
                        {childRank.isTopRank
                          ? 'Top Rank in Class'
                          : `${childRank.pointsToNextRank} pts to Rank #${childRank.nextRank}`}
                      </p>
                      <p className="text-sm font-black text-amber-800 mt-0.5">
                        {childRank.progressToNextRankPercent}% progress
                      </p>
                    </div>
                  </div>

                  <div className="w-full h-2.5 bg-amber-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-700"
                      style={{ width: `${Math.max(4, childRank.progressToNextRankPercent)}%` }}
                    />
                  </div>
                </div>
              )}

              {childCheers.length > 0 && (
                <div className="bg-emerald-50/70 rounded-3xl border border-emerald-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{childCheers[0].emoji}</span>
                    <div>
                      <p className="text-sm font-black text-slate-900">
                        {childCheers.length} Teacher Cheer{childCheers.length === 1 ? '' : 's'} Received
                      </p>
                      <p className="text-xs text-emerald-900 font-medium">
                        Latest from {childCheers[0].teacherName}: "{childCheers[0].message}"
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('ACTIVITY')}
                    className="text-xs font-bold text-emerald-800 hover:underline whitespace-nowrap cursor-pointer self-start sm:self-auto"
                  >
                    View Cheers →
                  </button>
                </div>
              )}

              {pendingRequestsCount > 0 && renderRequestHistory()}
            </div>
          )}

          {selectedChild && activeTab === 'PROGRESS' && (
            <div className="space-y-5">
              {/* Subject Progress Bars */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">🔢</span>
                      <h3 className="text-lg font-black text-slate-900">Maths</h3>
                    </div>
                    <span className="text-2xl font-black text-teal-700">
                      {selectedChild.mathProgress}%
                    </span>
                  </div>
                  <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-teal-600 rounded-full transition-all"
                      style={{ width: `${selectedChild.mathProgress}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500 font-medium">
                    {selectedChild.mathAccuracy !== null
                      ? `Quiz accuracy: ${selectedChild.mathAccuracy}%`
                      : 'No Maths practice quizzes completed yet.'}
                  </p>
                </div>

                <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">📖</span>
                      <h3 className="text-lg font-black text-slate-900">English</h3>
                    </div>
                    <span className="text-2xl font-black text-emerald-700">
                      {selectedChild.englishProgress}%
                    </span>
                  </div>
                  <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all"
                      style={{ width: `${selectedChild.englishProgress}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500 font-medium">
                    {selectedChild.englishAccuracy !== null
                      ? `Quiz accuracy: ${selectedChild.englishAccuracy}%`
                      : 'No English practice quizzes completed yet.'}
                  </p>
                </div>
              </div>

              {/* Mastered Skills */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-emerald-600">workspace_premium</span>
                  <h3 className="text-base font-black text-slate-900">
                    Mastered Skills ({selectedChild.masteredSkillIds.length})
                  </h3>
                </div>
                {selectedChild.masteredSkillIds.length === 0 ? (
                  <p className="text-sm text-slate-500 bg-slate-50 rounded-2xl p-4 border border-dashed border-slate-200">
                    As {selectedChild.name} finishes lessons and passes checkpoints, mastered skills will be celebrated here.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {selectedChild.masteredSkillIds.map((skillId) => (
                      <span
                        key={skillId}
                        className="px-3.5 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-1.5"
                      >
                        <span className="material-symbols-outlined text-sm text-emerald-600">check_circle</span>
                        <span>{getSkillName(skillId)}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Skills Needing Gentle Support */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-amber-600">support</span>
                  <h3 className="text-base font-black text-slate-900">
                    Areas to Practice Next ({selectedChild.needsSupportSkillIds.length})
                  </h3>
                </div>
                {selectedChild.needsSupportSkillIds.length === 0 ? (
                  <p className="text-sm text-emerald-800 bg-emerald-50 rounded-2xl p-4 border border-emerald-100 font-medium">
                    No problem areas flagged right now. Keep up the steady, encouraging routine!
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {selectedChild.needsSupportSkillIds.map((skillId) => (
                      <div
                        key={skillId}
                        className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-sm font-bold text-slate-900">{getSkillName(skillId)}</p>
                          <p className="text-xs text-slate-600">
                            {getSkillSubject(skillId) === 'ENGLISH' ? 'English' : 'Maths'} • Extra gentle practice can help build confidence here.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('SUGGESTIONS')}
                          className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-bold hover:bg-amber-100 cursor-pointer shrink-0"
                        >
                          Home Tip
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {selectedChild && activeTab === 'ACTIVITY' && (
            <div className="space-y-5">
              {/* Summary Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Total Attempts
                  </p>
                  <p className="text-2xl font-black text-slate-900 mt-1">
                    {selectedChild.metrics.totalAttempts}
                  </p>
                </div>
                <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Quiz Accuracy
                  </p>
                  <p className="text-2xl font-black text-emerald-700 mt-1">
                    {selectedChild.metrics.totalAttempts > 0
                      ? `${selectedChild.metrics.accuracyRate}%`
                      : '—'}
                  </p>
                </div>
                <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Login Sessions
                  </p>
                  <p className="text-2xl font-black text-teal-700 mt-1">
                    {selectedChild.sessionCount}
                  </p>
                </div>
              </div>

              {/* Recent Practice Attempts */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
                <h3 className="text-base font-black text-slate-900">Recent Practice & Quizzes</h3>
                {selectedChild.recentAttempts.length === 0 ? (
                  <p className="text-sm text-slate-500 bg-slate-50 rounded-2xl p-5 border border-dashed border-slate-200 text-center">
                    No practice attempts recorded yet for {selectedChild.name}.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-400 uppercase tracking-wider">
                          <th className="pb-2.5 pr-3">Date</th>
                          <th className="pb-2.5 pr-3">Topic</th>
                          <th className="pb-2.5 pr-3">Subject</th>
                          <th className="pb-2.5">Result</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedChild.recentAttempts.map((att) => (
                          <tr key={att.id}>
                            <td className="py-3 pr-3 text-slate-500 whitespace-nowrap">
                              {formatShortDate(att.timestamp)}
                            </td>
                            <td className="py-3 pr-3 font-bold text-slate-900">
                              {getSkillName(att.skillId)}
                            </td>
                            <td className="py-3 pr-3 text-slate-600">
                              {getSkillSubject(att.skillId) === 'ENGLISH' ? 'English' : 'Maths'}
                            </td>
                            <td className="py-3">
                              <span
                                className={`px-2.5 py-1 rounded-full font-bold ${
                                  att.isCorrect
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                                }`}
                              >
                                {att.isCorrect ? 'Correct' : 'Keep Practicing'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Recent Completed Lessons & Milestones */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
                <h3 className="text-base font-black text-slate-900">Recent Milestones</h3>
                {selectedChild.recentEvents.length === 0 ? (
                  <p className="text-sm text-slate-500 bg-slate-50 rounded-2xl p-5 border border-dashed border-slate-200 text-center">
                    No lesson milestones recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {selectedChild.recentEvents.map((evt) => (
                      <div key={evt.id} className="py-3 flex items-center justify-between text-sm">
                        <div>
                          <p className="font-bold text-slate-800">{formatEventLabel(evt.eventType)}</p>
                          {evt.skillId && (
                            <p className="text-xs text-slate-500">{getSkillName(evt.skillId)}</p>
                          )}
                        </div>
                        <span className="text-xs text-slate-400 whitespace-nowrap">
                          {formatShortDate(evt.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {/* Read-Only Teacher Cheers for Verified Linked Child */}
              <div className="bg-white rounded-3xl border border-emerald-200/80 p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-black text-slate-900">
                      Teacher Cheers for {selectedChild.name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Read-only appreciation notes sent by the Class Teacher.
                    </p>
                  </div>
                </div>

                {isLoadingCheers ? (
                  <p className="text-xs text-slate-500">Loading cheers...</p>
                ) : childCheers.length === 0 ? (
                  <p className="text-sm text-slate-500 bg-slate-50 rounded-2xl p-5 border border-dashed border-slate-200 text-center">
                    No teacher cheers received yet for {selectedChild.name}.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {childCheers.map((cheer) => (
                      <div key={cheer.id} className="py-3 flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <span className="text-2xl leading-none mt-0.5">{cheer.emoji}</span>
                          <div>
                            <p className="text-sm font-bold text-slate-900 break-words">
                              {cheer.message}
                            </p>
                            <p className="text-xs text-emerald-700 font-semibold">
                              From {cheer.teacherName}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs text-slate-400 whitespace-nowrap tabular-nums">
                          {formatShortDate(cheer.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'MESSAGES' && (
            <ParentMessagesPanel
              parentName={authUser?.name || 'Parent'}
              childrenList={mergedChildren.map((c) => ({
                id: c.id,
                firebaseUid: c.firebaseUid,
                name: c.name,
                grade: c.grade,
                section: c.section,
                assignedTeacherUid: c.assignedTeacherUid,
                assignedTeacherName: c.assignedTeacherName,
              }))}
              selectedChildId={selectedChild?.id || ''}
              onSelectChildId={(id) => setSelectedChildId(id)}
              requests={portalRequests}
              error={requestsError}
            />
          )}

          {selectedChild && activeTab === 'SUGGESTIONS' && (
            <div className="space-y-5">
              <div className="bg-gradient-to-r from-teal-600 to-emerald-600 text-white rounded-3xl p-6 shadow-sm space-y-1.5">
                <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                  Simple 5-Minute Ideas for Home
                </h2>
                <p className="text-sm text-emerald-50 font-medium max-w-2xl">
                  Short, calm moments of encouragement make the biggest difference. No worksheets needed!
                </p>
              </div>

              {suggestedActivities.length === 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="bg-white rounded-3xl border border-emerald-200 p-6 shadow-xs space-y-3">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                      Great News
                    </span>
                    <h3 className="text-lg font-black text-slate-900">
                      No urgent learning gaps detected
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {selectedChild.name} has no flagged support areas right now. Keep learning joyful by
                      celebrating effort and asking them to teach you one thing they practiced today.
                    </p>
                  </div>

                  <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-3">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 text-teal-800 text-xs font-bold">
                      Everyday Routine • 5 min
                    </span>
                    <h3 className="text-lg font-black text-slate-900">
                      Keep a Gentle Daily Rhythm
                    </h3>
                    <ul className="space-y-2 text-sm text-slate-700">
                      <li className="flex items-start gap-2">
                        <span className="text-emerald-600 font-black">1.</span>
                        <span>Pick one calm time each day for 10–15 minutes of practice.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-emerald-600 font-black">2.</span>
                        <span>Ask open questions like "Which part felt fun today?"</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-emerald-600 font-black">3.</span>
                        <span>Praise patience and trying again over getting every answer right.</span>
                      </li>
                    </ul>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {suggestedActivities.map(({ skillId, skillName, subject, activity }) => (
                    <div
                      key={skillId}
                      className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold mb-1.5 ${
                              subject === 'ENGLISH'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-teal-100 text-teal-800'
                            }`}
                          >
                            {subject === 'ENGLISH' ? 'English' : 'Maths'} • {skillName}
                          </span>
                          <h3 className="text-lg font-black text-slate-900">{activity.title}</h3>
                        </div>
                        <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold shrink-0">
                          {activity.duration}
                        </span>
                      </div>

                      <ol className="space-y-2.5 text-sm text-slate-700">
                        {activity.steps.map((step, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                              {idx + 1}
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

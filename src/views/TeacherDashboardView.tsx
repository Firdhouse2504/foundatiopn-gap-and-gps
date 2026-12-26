import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Student, SubjectType } from '../types';
import { FOUNDATIONAL_SKILLS } from '../data/skillsData';
import { soundService } from '../services/soundService';
import { authService, AuthUser } from '../services/authService';
import { auth } from '../services/firebase';
import {
  firestoreService,
  FirestoreStudentRecord,
  FirestoreActivityRecord,
  FirestoreQuizAttemptRecord,
  FirestoreParentLinkRecord,
} from '../services/firestoreService';
import {
  portalNotificationsService,
  PortalNotificationRecord,
  PortalRequestRecord,
  mergePortalNotifications,
} from '../services/portalNotificationsService';
import { PortalNotificationsPanel } from '../components/PortalNotificationsPanel';
import { TeacherRequestsPanel } from '../components/TeacherRequestsPanel';
import { TeacherFirestorePanel } from '../components/TeacherFirestorePanel';
import { TeacherAccountApprovalsPanel } from '../components/TeacherAccountApprovalsPanel';
import { TeacherActivityMonitoringPanel } from '../components/TeacherActivityMonitoringPanel';
import { TeacherSendCheersPanel } from '../components/TeacherSendCheersPanel';
import { TeacherStudentParentManagerPanel } from '../components/TeacherStudentParentManagerPanel';

interface TeacherDashboardViewProps {
  student?: Student;
  authUser?: AuthUser | null;
  onLogout: () => void;
}

type TeacherTab =
  | 'OVERVIEW'
  | 'STUDENTS'
  | 'REQUESTS'
  | 'INVITES'
  | 'GAPS'
  | 'CHEERS'
  | 'LOGIN_ACTIVITY'
  | 'ACCOUNTS';

interface StudentSummary {
  id: string;
  firebaseUid?: string | null;
  name: string;
  email: string;
  grade: string;
  section?: string;
  accountStatus?: string;
  authProvider?: string;
  emailVerified?: boolean;
  registrationStatus?: string;
  parentRegistrationStatus?: string;
  lastLoginAt?: string | null;
  assignedTeacherId?: string;
  assignedTeacherName?: string;
  parents?: Array<{ id: string; name: string; email: string; status?: string; emailVerified?: boolean; registrationStatus?: string }>;
  classRank?: {
    rank: number;
    totalStudentsInClass: number;
    points: number;
    isTied?: boolean;
  } | null;
  cheersSentCount?: number;
  recentCheers?: Array<{
    id: string;
    emoji: string;
    message: string;
    createdAt: string;
    isRead?: boolean;
  }>;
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

interface GapItem {
  skillId: string;
  subject: 'MATH' | 'ENGLISH';
  totalAttempts: number;
  correctAttempts: number;
  accuracyPercent: number;
  affectedStudents: Array<{ id: string; name: string; grade: string }>;
  needsAttention: boolean;
}

interface MasteredCountItem {
  skillId: string;
  subject: 'MATH' | 'ENGLISH';
  count: number;
}

interface TeacherDashboardData {
  summary: {
    totalRegisteredStudents: number;
    activeStudents: number;
    studentsNeedingSupport: number;
    overallProgressPercent: number;
    mathPerformancePercent: number;
    englishPerformancePercent: number;
    totalAttempts: number;
    mathAttemptsCount: number;
    englishAttemptsCount: number;
  };
  students: StudentSummary[];
  learningGaps: GapItem[];
  allSkillStats: GapItem[];
  masteredSkillCounts: MasteredCountItem[];
}

const TEACHING_TIPS: Record<string, string> = {
  'num-rec': 'Use flash cards and number lines to anchor two-digit naming.',
  counting: 'Run quick 2-minute skip-counting warmups by 2s, 5s, and 10s.',
  'num-comp': 'Model comparing the tens place first before looking at ones.',
  'place-val': 'Use base-ten blocks or bundles of ten sticks for visual decomposition.',
  addition: 'Revisit regrouping tens and ones with concrete column examples.',
  subtraction: 'Practice borrowing with visual unbundling before abstract steps.',
  multiplication: 'Draw equal-row arrays to connect multiplication to repeated addition.',
  division: 'Use fair-sharing stories with small counters before written division.',
  'nouns-pronouns': 'Sort classroom words into Person, Place, Animal, or Thing before replacing with pronouns.',
  'articles-plurals': 'Contrast vowel and consonant sounds orally for a/an, then practice -s/-es rules.',
  adjectives: 'Ask students to add two describing words to simple starter sentences.',
  'verbs-tenses': 'Pair present and past sentences side-by-side ("Today I walk / Yesterday I walked").',
  prepositions: 'Use physical desk/book placement games to reinforce in, on, under, and between.',
  'sentence-building': 'Have students check every sentence for Subject + Verb + Capital + Full stop.',
  conjunctions: 'Practice combining pairs of short sentences using and, but, because, and so.',
  'adverbs-comparison': 'Contrast adjectives and -ly adverbs in short action sentences.',
  'punctuation-dialogue': 'Read dialogue lines aloud so students hear where commas and quotes belong.',
};

function getSkillName(skillId?: string): string {
  if (!skillId) return 'General Skill';
  return FOUNDATIONAL_SKILLS.find((s) => s.id === skillId)?.name || skillId.replace(/-/g, ' ');
}

function toIsoString(ts: any): string {
  if (!ts) return '';
  if (typeof ts === 'string') return ts;
  if (typeof ts === 'number') return new Date(ts).toISOString();
  if (typeof ts?.toDate === 'function') return ts.toDate().toISOString();
  if (typeof ts?.seconds === 'number') return new Date(ts.seconds * 1000).toISOString();
  return '';
}

function formatDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export const TeacherDashboardView: React.FC<TeacherDashboardViewProps> = ({
  authUser,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<TeacherTab>('OVERVIEW');
  const [dashboard, setDashboard] = useState<TeacherDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [studentSearch, setStudentSearch] = useState('');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [sectionFilter, setSectionFilter] = useState<string>('ALL');
  const [selectedStudent, setSelectedStudent] = useState<StudentSummary | null>(null);
  const [gapSubjectFilter, setGapSubjectFilter] = useState<'ALL' | SubjectType>('ALL');
  const [showFirestoreDrawer, setShowFirestoreDrawer] = useState(false);

  // Real-time Firestore state for notifications, requests, and live classroom updates
  const [fbUid, setFbUid] = useState<string>(() =>
    auth.currentUser?.emailVerified ? auth.currentUser.uid : ''
  );
  const [firestoreNotifications, setFirestoreNotifications] = useState<PortalNotificationRecord[]>([]);
  const [serverNotifications, setServerNotifications] = useState<PortalNotificationRecord[]>([]);
  const [pendingLinkRequestsCount, setPendingLinkRequestsCount] = useState(0);
  const [showNotifPanel, setShowNotifPanel] = useState(false);
  const [portalRequests, setPortalRequests] = useState<PortalRequestRecord[]>([]);
  const [requestsError, setRequestsError] = useState<string | null>(null);
  const [liveClassroom, setLiveClassroom] = useState<{
    students: FirestoreStudentRecord[];
    activities: FirestoreActivityRecord[];
    quizAttempts: FirestoreQuizAttemptRecord[];
    parentLinks: FirestoreParentLinkRecord[];
  }>({
    students: [],
    activities: [],
    quizAttempts: [],
    parentLinks: [],
  });
  const hasSyncedAdminLinksRef = useRef(false);

  const { notifications, unreadCount } = useMemo(
    () => mergePortalNotifications(firestoreNotifications, serverNotifications),
    [firestoreNotifications, serverNotifications]
  );

  const loadServerAlerts = useCallback(async () => {
    try {
      const [notifRes, linkReqs] = await Promise.all([
        authService.getMyNotifications(),
        authService.getTeacherLinkRequests().catch(() => []),
      ]);
      setServerNotifications(notifRes.notifications);
      const pendingCount = Array.isArray(linkReqs)
        ? linkReqs.filter((r: any) => r?.status === 'PENDING').length
        : 0;
      setPendingLinkRequestsCount(pendingCount);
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
    void loadServerAlerts();
    const onFocus = () => void loadServerAlerts();
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
    };
  }, [loadServerAlerts]);

  useEffect(() => {
    if (!fbUid) {
      setFirestoreNotifications([]);
      setPortalRequests([]);
      setLiveClassroom({ students: [], activities: [], quizAttempts: [], parentLinks: [] });
      return;
    }

    const unsubNotifs = portalNotificationsService.subscribeToNotifications(
      fbUid,
      (data) => {
        setFirestoreNotifications(data.notifications);
      }
    );
    const unsubReqs = portalNotificationsService.subscribeToPortalRequests(
      'TEACHER',
      fbUid,
      (list) => {
        setPortalRequests(list);
        setRequestsError(null);
      },
      () => {
        setRequestsError('Could not load live requests right now. Please refresh.');
      }
    );
    const unsubClass = firestoreService.subscribeToClassroomFirestore(
      { teacherUid: fbUid, isAdmin: Boolean(authUser?.isAdmin) },
      (snapshot) => setLiveClassroom(snapshot)
    );

    return () => {
      unsubNotifs();
      unsubReqs();
      unsubClass();
    };
  }, [fbUid, authUser?.isAdmin]);

  // Best-effort one-time admin sync so existing server teacher assignments & parent links
  // are mirrored into Firestore without overwriting any student progress.
  useEffect(() => {
    if (!fbUid || !authUser?.isAdmin || hasSyncedAdminLinksRef.current) return;
    hasSyncedAdminLinksRef.current = true;
    void authService
      .getAdminAssignments()
      .then(async (overview) => {
        const parentEmailByUid = new Map<string, string>();
        (overview.parents || []).forEach((p) => {
          if (p.firebaseUid && p.email) parentEmailByUid.set(p.firebaseUid, p.email);
        });
        await Promise.allSettled(
          (overview.assignments || [])
            .filter((a) => a.studentUid && a.teacherUid)
            .map((a) =>
              firestoreService.syncTeacherAssignment({
                studentUid: a.studentUid!,
                teacherUid: a.teacherUid!,
                studentName: a.studentName,
                teacherName: a.teacherName,
                grade: a.grade,
                section: a.section,
              })
            )
        );
        await Promise.allSettled(
          (overview.parentLinks || [])
            .filter((l) => l.parentUid && l.studentUid)
            .map((l) =>
              firestoreService.syncParentStudentLink({
                parentUid: l.parentUid!,
                studentUid: l.studentUid!,
                teacherUid: l.teacherUid || undefined,
                parentName: l.parentName,
                parentEmail: parentEmailByUid.get(l.parentUid!) || undefined,
                studentName: l.studentName,
                teacherName: l.teacherName || undefined,
                grade: l.grade || 'Class 5',
                section: l.section,
              })
            )
        );
      })
      .catch(() => {
        // Non-blocking best-effort sync
      });
  }, [fbUid, authUser?.isAdmin]);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [data] = await Promise.all([
        authService.getTeacherDashboard(),
        loadServerAlerts(),
      ]);
      setDashboard(data as TeacherDashboardData);
    } catch (err: any) {
      setLoadError(err?.message || 'Unable to load classroom data.');
    } finally {
      setIsLoading(false);
    }
  }, [loadServerAlerts]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  // Merge live Firestore students, parentLinks, activities, and quizAttempts with server dashboard
  const students = useMemo<StudentSummary[]>(() => {
    const serverStudents = dashboard?.students || [];
    const fsStudentByUid = new Map<string, FirestoreStudentRecord>();
    liveClassroom.students.forEach((s) => fsStudentByUid.set(s.id, s));

    const fsLinksByStudentUid = new Map<string, FirestoreParentLinkRecord[]>();
    liveClassroom.parentLinks.forEach((l) => {
      if (!l.studentUid) return;
      const list = fsLinksByStudentUid.get(l.studentUid) || [];
      list.push(l);
      fsLinksByStudentUid.set(l.studentUid, list);
    });

    const fsAttemptsByOwner = new Map<string, FirestoreQuizAttemptRecord[]>();
    liveClassroom.quizAttempts.forEach((a) => {
      if (!a.ownerId) return;
      const list = fsAttemptsByOwner.get(a.ownerId) || [];
      list.push(a);
      fsAttemptsByOwner.set(a.ownerId, list);
    });

    const fsEventsByOwner = new Map<string, FirestoreActivityRecord[]>();
    liveClassroom.activities.forEach((act) => {
      if (!act.ownerId) return;
      const list = fsEventsByOwner.get(act.ownerId) || [];
      list.push(act);
      fsEventsByOwner.set(act.ownerId, list);
    });

    const matchedUids = new Set<string>();
    const merged = serverStudents.map((stu) => {
      const uid = stu.firebaseUid || (fsStudentByUid.has(stu.id) ? stu.id : '');
      if (!uid) return stu;
      matchedUids.add(uid);
      const prof = fsStudentByUid.get(uid);
      const links = fsLinksByStudentUid.get(uid) || [];
      const atts = fsAttemptsByOwner.get(uid) || [];
      const evts = fsEventsByOwner.get(uid) || [];

      const existingParents = stu.parents || [];
      const parentMap = new Map<string, (typeof existingParents)[number]>();
      existingParents.forEach((p) => parentMap.set(p.email || p.id, p));
      links.forEach((l) => {
        const key = l.parentEmail || l.parentUid;
        if (!parentMap.has(key)) {
          parentMap.set(key, {
            id: l.parentUid,
            name: l.parentName || 'Parent',
            email: l.parentEmail || '',
            status: 'ACTIVE',
            emailVerified: true,
            registrationStatus: 'ACTIVE',
          });
        }
      });
      const mergedParents = Array.from(parentMap.values());

      const totalAttempts = Math.max(stu.metrics.totalAttempts, prof?.quizAttemptsCount ?? 0, atts.length);
      const correctCount = Math.max(stu.metrics.correctCount, prof?.quizCorrectCount ?? 0);
      const accuracyRate =
        totalAttempts > 0 ? Math.round((correctCount / totalAttempts) * 100) : stu.metrics.accuracyRate;

      return {
        ...stu,
        firebaseUid: uid,
        parents: mergedParents,
        parentRegistrationStatus:
          mergedParents.length > 0 ? 'LINKED' : stu.parentRegistrationStatus,
        creditPoints: Math.max(stu.creditPoints, prof?.creditPoints ?? 0),
        completedLessonsCount: Math.max(
          stu.completedLessonsCount,
          prof?.completedLessonsCount ?? 0
        ),
        learningTimeMinutes: Math.max(
          stu.learningTimeMinutes,
          prof?.studyTimeSeconds ? Math.round(prof.studyTimeSeconds / 60) : 0
        ),
        lastActiveAt: toIsoString(prof?.updatedAt) || stu.lastActiveAt,
        isActive: stu.isActive || Boolean(prof && (prof.completedLessonsCount > 0 || totalAttempts > 0)),
        metrics: { totalAttempts, correctCount, accuracyRate },
        recentAttempts:
          atts.length > 0
            ? atts.slice(0, 12).map((a) => ({
                id: a.id,
                skillId: a.skillId,
                questionPrompt: a.questionPrompt,
                isCorrect: a.isCorrect,
                timestamp: toIsoString(a.createdAt),
              }))
            : stu.recentAttempts,
        recentEvents:
          evts.length > 0
            ? evts.slice(0, 12).map((e) => ({
                id: e.id,
                eventType: e.eventType,
                skillId: e.skillId,
                timestamp: toIsoString(e.createdAt),
              }))
            : stu.recentEvents,
      };
    });

    // Include Firestore-only assigned students so teachers still see live records on cold serverless starts
    liveClassroom.students.forEach((prof) => {
      if (matchedUids.has(prof.id)) return;
      const links = fsLinksByStudentUid.get(prof.id) || [];
      const atts = fsAttemptsByOwner.get(prof.id) || [];
      const evts = fsEventsByOwner.get(prof.id) || [];
      const totalAttempts = prof.quizAttemptsCount ?? atts.length;
      const correctCount = prof.quizCorrectCount ?? atts.filter((a) => a.isCorrect).length;
      const accuracyRate = totalAttempts > 0 ? Math.round((correctCount / totalAttempts) * 100) : 0;
      const overallProgress = Math.min(100, Math.round(((prof.masteredSkillCount || 0) / 17) * 100));

      merged.push({
        id: prof.id,
        firebaseUid: prof.id,
        name: prof.name || 'Student',
        email: '',
        grade: prof.grade || 'Class 5',
        section: prof.section || '',
        accountStatus: 'ACTIVE',
        emailVerified: true,
        registrationStatus: 'ACTIVE',
        parentRegistrationStatus: links.length > 0 ? 'LINKED' : 'NOT_INVITED',
        assignedTeacherId: prof.teacherUid,
        assignedTeacherName: prof.teacherName,
        parents: links.map((l) => ({
          id: l.parentUid,
          name: l.parentName || 'Parent',
          email: l.parentEmail || '',
          status: 'ACTIVE',
          emailVerified: true,
          registrationStatus: 'ACTIVE',
        })),
        language: prof.language || 'English',
        creditPoints: prof.creditPoints ?? 0,
        completedLessonsCount: prof.completedLessonsCount ?? 0,
        learningTimeMinutes: prof.studyTimeSeconds ? Math.round(prof.studyTimeSeconds / 60) : 0,
        overallProgress,
        mathProgress: overallProgress,
        englishProgress: 0,
        mathAccuracy: totalAttempts > 0 ? accuracyRate : null,
        englishAccuracy: null,
        masteredSkillIds: [],
        needsSupportSkillIds: [],
        activeSkillId: prof.activeSkillId || 'num-rec',
        needsSupport: false,
        isActive: Boolean(prof.completedLessonsCount > 0 || totalAttempts > 0),
        lastActiveAt: toIsoString(prof.updatedAt) || '',
        sessionCount: 0,
        metrics: { totalAttempts, correctCount, accuracyRate },
        recentAttempts: atts.slice(0, 12).map((a) => ({
          id: a.id,
          skillId: a.skillId,
          questionPrompt: a.questionPrompt,
          isCorrect: a.isCorrect,
          timestamp: toIsoString(a.createdAt),
        })),
        recentEvents: evts.slice(0, 12).map((e) => ({
          id: e.id,
          eventType: e.eventType,
          skillId: e.skillId,
          timestamp: toIsoString(e.createdAt),
        })),
      });
    });

    return merged;
  }, [dashboard, liveClassroom]);

  const baseSummary = dashboard?.summary || {
    totalRegisteredStudents: 0,
    activeStudents: 0,
    studentsNeedingSupport: 0,
    overallProgressPercent: 0,
    mathPerformancePercent: 0,
    englishPerformancePercent: 0,
    totalAttempts: 0,
    mathAttemptsCount: 0,
    englishAttemptsCount: 0,
  };

  const summary = useMemo(() => {
    if (students.length === 0) return baseSummary;
    const activeStudents = students.filter((s) => s.isActive).length;
    const studentsNeedingSupport = students.filter((s) => s.needsSupport).length;
    const totalAttempts = students.reduce((acc, s) => acc + s.metrics.totalAttempts, 0);
    return {
      ...baseSummary,
      totalRegisteredStudents: Math.max(baseSummary.totalRegisteredStudents, students.length),
      activeStudents: Math.max(baseSummary.activeStudents, activeStudents),
      studentsNeedingSupport: Math.max(baseSummary.studentsNeedingSupport, studentsNeedingSupport),
      totalAttempts: Math.max(baseSummary.totalAttempts, totalAttempts),
    };
  }, [baseSummary, students]);

  const availableSections = Array.from(
    new Set(students.map((s) => (s.section || '').trim()).filter(Boolean))
  ).sort();

  const filteredStudents = students.filter((s) => {
    if (classFilter !== 'ALL' && s.grade !== classFilter) return false;
    if (sectionFilter !== 'ALL' && (s.section || '').trim() !== sectionFilter) return false;
    const q = studentSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.id.toLowerCase().includes(q) ||
      (s.firebaseUid || '').toLowerCase().includes(q) ||
      s.grade.toLowerCase().includes(q) ||
      (s.section || '').toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q)
    );
  });

  const filteredGaps = (dashboard?.learningGaps || []).filter(
    (g) => gapSubjectFilter === 'ALL' || g.subject === gapSubjectFilter
  );

  const filteredMastered = (dashboard?.masteredSkillCounts || []).filter(
    (m) => gapSubjectFilter === 'ALL' || m.subject === gapSubjectFilter
  );

  const openRequestsCount = portalRequests.filter((r) => r.status === 'OPEN').length;
  const answeredRequestsCount = portalRequests.filter((r) => r.status === 'REPLIED').length;
  const resolvedRequestsCount = portalRequests.filter((r) => r.status === 'RESOLVED').length;

  const tabs: Array<{ id: TeacherTab; label: string; icon: string; badge?: number }> = [
    { id: 'OVERVIEW', label: 'Class Overview', icon: 'dashboard' },
    { id: 'STUDENTS', label: 'Student Management', icon: 'groups' },
    {
      id: 'REQUESTS',
      label: 'Parent & Student Requests',
      icon: 'forum',
      badge: openRequestsCount || undefined,
    },
    { id: 'INVITES', label: 'Student & Parent Account Management', icon: 'badge' },
    { id: 'GAPS', label: 'Learning Gap Analysis', icon: 'analytics' },
    { id: 'CHEERS', label: 'Send Cheers', icon: 'celebration' },
    { id: 'LOGIN_ACTIVITY', label: 'Student Activity Monitoring', icon: 'monitoring' },
    {
      id: 'ACCOUNTS',
      label: 'Account Management',
      icon: 'admin_panel_settings',
      badge: pendingLinkRequestsCount || undefined,
    },
  ];

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-8 py-6 pb-20 flex flex-col gap-6">
      {/* Professional Slate & Indigo Header */}
      <header className="bg-slate-900 text-white p-5 rounded-3xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500 text-white flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined fill text-2xl">school</span>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-300">
              Class Teacher Console{authUser?.isAdmin ? ' • Administrator' : ''}
            </p>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight">
              {authUser?.name ? `${authUser.name}` : 'Class Teacher Dashboard'}
            </h1>
            <p className="text-xs text-slate-300 font-medium">
              Showing only students assigned to you • Progress, gaps, cheers, login logs, and parent details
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
            className="relative px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-xs rounded-xl border border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
            aria-label="Notifications"
          >
            <span className="material-symbols-outlined text-base">
              {unreadCount > 0 ? 'notifications_active' : 'notifications'}
            </span>
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-indigo-500 text-white text-[10px] font-black leading-none">
                {unreadCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            disabled={isLoading}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-xs rounded-xl border border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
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
            className="px-4 py-2 bg-white/10 hover:bg-red-500/20 text-white hover:text-red-200 font-bold text-xs rounded-xl border border-white/15 transition-colors flex items-center gap-1.5 cursor-pointer"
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
          accent="indigo"
          title="Classroom Notifications"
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
              setActiveTab('ACCOUNTS');
              setShowNotifPanel(false);
              return;
            }
            if (n.relatedRequestId) {
              setActiveTab('REQUESTS');
              setShowNotifPanel(false);
            }
          }}
          onClose={() => setShowNotifPanel(false)}
        />
      )}

      {/* Navigation Tabs */}
      <nav className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              soundService.playTapSound();
              setActiveTab(tab.id);
              if (tab.id === 'OVERVIEW' || tab.id === 'STUDENTS' || tab.id === 'GAPS') {
                void loadDashboard();
              }
            }}
            className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <span className="material-symbols-outlined text-lg">{tab.icon}</span>
            <span>{tab.label}</span>
            {tab.badge ? (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                  activeTab === tab.id
                    ? 'bg-white text-indigo-700'
                    : 'bg-amber-500 text-white'
                }`}
              >
                {tab.badge}
              </span>
            ) : null}
          </button>
        ))}
      </nav>

      {loadError && (activeTab === 'OVERVIEW' || activeTab === 'STUDENTS' || activeTab === 'GAPS') && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold flex items-center gap-2">
          <span className="material-symbols-outlined text-lg">error</span>
          <span>{loadError}</span>
        </div>
      )}

      {/* SECTION 1: CLASS OVERVIEW */}
      {activeTab === 'OVERVIEW' && (
        <div className="space-y-6">
          {/* 6 Real KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Total Registered Students
              </p>
              <p className="text-3xl font-black text-slate-900">
                {isLoading ? '—' : summary.totalRegisteredStudents}
              </p>
              <p className="text-xs text-slate-500 font-medium">Verified student accounts</p>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Active Students
              </p>
              <p className="text-3xl font-black text-emerald-700">
                {isLoading ? '—' : summary.activeStudents}
              </p>
              <p className="text-xs text-slate-500 font-medium">With recorded logins or practice</p>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Needs Support
              </p>
              <p className="text-3xl font-black text-amber-600">
                {isLoading ? '—' : summary.studentsNeedingSupport}
              </p>
              <p className="text-xs text-slate-500 font-medium">Flagged from real quiz data</p>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Overall Progress
              </p>
              <p className="text-3xl font-black text-indigo-600">
                {isLoading ? '—' : `${summary.overallProgressPercent}%`}
              </p>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 rounded-full transition-all"
                  style={{ width: `${summary.overallProgressPercent}%` }}
                />
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Maths Performance
              </p>
              <p className="text-3xl font-black text-slate-900">
                {isLoading
                  ? '—'
                  : summary.mathAttemptsCount > 0
                  ? `${summary.mathPerformancePercent}%`
                  : '—'}
              </p>
              <p className="text-xs text-slate-500 font-medium">
                {summary.mathAttemptsCount > 0
                  ? `${summary.mathAttemptsCount} attempt${summary.mathAttemptsCount === 1 ? '' : 's'}`
                  : 'No Maths attempts yet'}
              </p>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                English Performance
              </p>
              <p className="text-3xl font-black text-slate-900">
                {isLoading
                  ? '—'
                  : summary.englishAttemptsCount > 0
                  ? `${summary.englishPerformancePercent}%`
                  : '—'}
              </p>
              <p className="text-xs text-slate-500 font-medium">
                {summary.englishAttemptsCount > 0
                  ? `${summary.englishAttemptsCount} attempt${summary.englishAttemptsCount === 1 ? '' : 's'}`
                  : 'No English attempts yet'}
              </p>
            </div>
          </div>

          {/* Dedicated Parent & Student Requests Summary Card (Separate from Account Approvals) */}
          <div className="bg-white rounded-3xl border border-indigo-200 p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <span className="material-symbols-outlined text-lg">forum</span>
                </span>
                <h3 className="text-base font-black text-slate-900">Parent &amp; Student Requests</h3>
              </div>
              <p className="text-xs text-slate-500">
                Real-time messages and support requests sent to you by assigned students and their linked parents.
                Kept separate from Account Approvals and Parent–Child Link Requests.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div className="px-3 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-center min-w-[74px]">
                <p className="text-lg font-black text-amber-800 leading-none">{openRequestsCount}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 mt-1">Pending</p>
              </div>
              <div className="px-3 py-2 rounded-2xl bg-indigo-50 border border-indigo-200 text-center min-w-[74px]">
                <p className="text-lg font-black text-indigo-800 leading-none">{answeredRequestsCount}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 mt-1">Answered</p>
              </div>
              <div className="px-3 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-center min-w-[74px]">
                <p className="text-lg font-black text-emerald-800 leading-none">{resolvedRequestsCount}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 mt-1">Resolved</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundService.playTapSound();
                  setActiveTab('REQUESTS');
                }}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer flex items-center gap-1.5"
              >
                <span>Open Requests</span>
                <span className="material-symbols-outlined text-base">arrow_forward</span>
              </button>
            </div>
          </div>

          {pendingLinkRequestsCount > 0 && (
            <div className="bg-amber-50 rounded-3xl border border-amber-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-xl">link</span>
                </span>
                <div>
                  <h3 className="text-sm font-black text-amber-950">
                    {pendingLinkRequestsCount} Pending Parent–Child Link Request{pendingLinkRequestsCount === 1 ? '' : 's'}
                  </h3>
                  <p className="text-xs text-amber-900 mt-0.5">
                    A parent asked to connect with an assigned student. Review and approve or decline inside Account Management.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundService.playTapSound();
                  setActiveTab('ACCOUNTS');
                }}
                className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer shrink-0 flex items-center gap-1.5 self-start sm:self-auto"
              >
                <span>Review Link Requests</span>
                <span className="material-symbols-outlined text-base">arrow_forward</span>
              </button>
            </div>
          )}

          {/* Empty State or Quick Actions Row */}
          {!isLoading && students.length === 0 ? (
            <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-8 text-center space-y-2">
              <span className="material-symbols-outlined text-4xl text-slate-400">groups</span>
              <h3 className="text-lg font-black text-slate-900">No students registered yet</h3>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                As soon as students register or you add them under Account Management, live classroom
                progress and learning gaps will appear here.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('ACCOUNTS')}
                className="mt-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
              >
                Open Account Management
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-black text-slate-900">Export Class Reports</h3>
                <p className="text-xs text-slate-500">
                  Download collected learning attempts and events for offline review.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <a
                  href="/api/data/export/csv"
                  download
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-base">download</span>
                  <span>Export CSV</span>
                </a>
                <a
                  href="/api/data/export/json"
                  download
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-base">data_object</span>
                  <span>Export JSON</span>
                </a>
              </div>
            </div>
          )}

          {/* Collapsible Cloud Firestore Monitoring Drawer */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={() => setShowFirestoreDrawer((prev) => !prev)}
              className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <span className="material-symbols-outlined text-xl">cloud_sync</span>
                </span>
                <div>
                  <p className="text-sm font-black text-slate-900">Cloud Firestore Monitoring</p>
                  <p className="text-xs text-slate-500">
                    Optional live view of student records synced to Firebase Firestore
                  </p>
                </div>
              </div>
              <span className="material-symbols-outlined text-slate-500">
                {showFirestoreDrawer ? 'expand_less' : 'expand_more'}
              </span>
            </button>
            {showFirestoreDrawer && (
              <div className="p-5 pt-0 border-t border-slate-100">
                <div className="pt-4">
                  <TeacherFirestorePanel isAdmin={Boolean(authUser?.isAdmin)} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: STUDENT MANAGEMENT */}
      {activeTab === 'STUDENTS' && (
        <div className="space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  Assigned Students ({filteredStudents.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Showing only students assigned to you. Click any row to open their full profile.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={authService.getStudentListCsvExportUrl()}
                  download="my-student-list.csv"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl transition-colors inline-flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-base">download</span>
                  <span>Download Student List</span>
                </a>
                <button
                  type="button"
                  onClick={() => setActiveTab('INVITES')}
                  className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-base">person_add</span>
                  <span>Add Student / Parent</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <span className="material-symbols-outlined text-slate-400 text-lg absolute left-3 top-1/2 -translate-y-1/2">
                  search
                </span>
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Search by student name, UID, or email"
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700"
              >
                <option value="ALL">All Classes</option>
                <option value="Class 3">Class 3</option>
                <option value="Class 4">Class 4</option>
                <option value="Class 5">Class 5</option>
              </select>
              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700"
              >
                <option value="ALL">All Sections</option>
                {availableSections.map((sec) => (
                  <option key={sec} value={sec}>
                    Section {sec}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
            {isLoading ? (
              <div className="p-10 text-center text-sm text-slate-500">Loading students...</div>
            ) : filteredStudents.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                {students.length === 0
                  ? 'No students are assigned to you yet. Open "Student & Parent Account Management" to generate registration codes.'
                  : 'No students matched your search or filter.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[11px] uppercase tracking-wider">
                      <th className="py-3.5 px-4">Student &amp; UID</th>
                      <th className="py-3.5 px-3">Class &amp; Sec</th>
                      <th className="py-3.5 px-3">Parent Details</th>
                      <th className="py-3.5 px-3">Reg. / Verification</th>
                      <th className="py-3.5 px-3">Parent Status</th>
                      <th className="py-3.5 px-3">Last Login</th>
                      <th className="py-3.5 px-3">Rank / Score</th>
                      <th className="py-3.5 px-4 text-right">Profile</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map((stu) => (
                      <tr
                        key={stu.id}
                        onClick={() => {
                          soundService.playTapSound();
                          setSelectedStudent(stu);
                        }}
                        className="hover:bg-indigo-50/40 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-slate-900">{stu.name}</p>
                          <p className="text-[11px] text-slate-500">{stu.email}</p>
                          <p className="text-[10px] font-mono text-slate-400">
                            UID: {stu.firebaseUid || stu.id}
                          </p>
                        </td>
                        <td className="py-3.5 px-3 text-slate-700 font-semibold whitespace-nowrap">
                          {stu.grade}
                          {stu.section ? ` - ${stu.section}` : ''}
                        </td>
                        <td className="py-3.5 px-3 text-slate-700 whitespace-nowrap">
                          {stu.parents && stu.parents.length > 0 ? (
                            <div>
                              <p className="font-bold">{stu.parents[0].name}</p>
                              <p className="text-[11px] text-slate-500">{stu.parents[0].email}</p>
                            </div>
                          ) : (
                            <span className="text-slate-400">Not linked</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap space-y-1">
                          <div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                                stu.accountStatus === 'REJECTED'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : stu.registrationStatus === 'PENDING_VERIFICATION'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {stu.registrationStatus || stu.accountStatus || 'ACTIVE'}
                            </span>
                          </div>
                          <p className="text-[10px] font-bold text-slate-500">
                            {stu.emailVerified ? '✓ Email Verified' : '⏳ Verification Pending'}
                          </p>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                            {(stu.parentRegistrationStatus || 'NOT_INVITED').replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap font-medium">
                          {stu.lastLoginAt ? formatDate(stu.lastLoginAt) : 'Never'}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <p className="font-bold text-amber-700">
                            {stu.classRank ? `#${stu.classRank.rank}` : '—'} • {stu.overallProgress}%
                          </p>
                          <p className="text-[10px] text-slate-500">
                            M: {stu.mathProgress}% • E: {stu.englishProgress}%
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <span className="text-xs font-bold text-indigo-600 hover:underline">
                            View →
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2A: LIVE PARENT & STUDENT REQUESTS */}
      {activeTab === 'REQUESTS' && (
        <TeacherRequestsPanel
          teacherUid={fbUid}
          teacherName={authUser?.name || 'Class Teacher'}
          requests={portalRequests}
          students={students.map((s) => ({
            id: s.id,
            firebaseUid: s.firebaseUid,
            name: s.name,
            grade: s.grade,
            section: s.section,
            parents: s.parents,
          }))}
          error={requestsError}
        />
      )}

      {/* SECTION 2B: STUDENT & PARENT ACCOUNT MANAGEMENT (INVITATION CODES & EXPORTS) */}
      {activeTab === 'INVITES' && (
        <TeacherStudentParentManagerPanel
          assignedStudents={students.map((s) => ({
            id: s.id,
            name: s.name,
            email: s.email,
            grade: s.grade,
            section: s.section,
            registrationStatus: s.registrationStatus,
            emailVerified: s.emailVerified,
            lastLoginAt: s.lastLoginAt,
            parents: s.parents,
          }))}
          onRefreshDashboard={() => void loadDashboard()}
        />
      )}

      {/* SECTION 3: LEARNING GAP ANALYSIS */}
      {activeTab === 'GAPS' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-black text-slate-900">Learning Gap Analysis</h2>
              <p className="text-xs text-slate-500">
                Computed directly from student quiz attempts and skill checkpoints.
              </p>
            </div>
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 self-start sm:self-auto">
              {(['ALL', 'MATH', 'ENGLISH'] as const).map((subj) => (
                <button
                  key={subj}
                  type="button"
                  onClick={() => setGapSubjectFilter(subj)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    gapSubjectFilter === subj
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {subj === 'ALL' ? 'All Subjects' : subj === 'MATH' ? 'Maths' : 'English'}
                </button>
              ))}
            </div>
          </div>

          {/* Identified Gaps */}
          {isLoading ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              Analyzing learning gaps...
            </div>
          ) : filteredGaps.length === 0 ? (
            <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-8 text-center space-y-2">
              <span className="material-symbols-outlined text-4xl text-emerald-500">task_alt</span>
              <h3 className="text-base font-black text-slate-900">No learning gaps flagged</h3>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                {summary.totalAttempts === 0
                  ? 'No student quiz attempts have been recorded yet. Gaps will appear automatically once students answer questions.'
                  : 'All recorded attempts in this subject are currently on track.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredGaps.map((gap) => (
                <div
                  key={gap.skillId}
                  className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                            gap.subject === 'ENGLISH'
                              ? 'bg-indigo-100 text-indigo-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {gap.subject === 'ENGLISH' ? 'English' : 'Maths'}
                        </span>
                        <h3 className="text-lg font-black text-slate-900">
                          {getSkillName(gap.skillId)}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-600 font-medium">
                        {gap.totalAttempts} recorded attempt{gap.totalAttempts === 1 ? '' : 's'} •{' '}
                        <span className="font-bold text-amber-700">{gap.accuracyPercent}% accuracy</span>
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold self-start">
                      {gap.affectedStudents.length} student{gap.affectedStudents.length === 1 ? '' : 's'} need support
                    </span>
                  </div>

                  {gap.affectedStudents.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {gap.affectedStudents.map((stu) => (
                        <button
                          key={stu.id}
                          type="button"
                          onClick={() => {
                            const full = students.find((s) => s.id === stu.id);
                            if (full) setSelectedStudent(full);
                          }}
                          className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-800 text-xs font-semibold cursor-pointer"
                        >
                          {stu.name} ({stu.grade})
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100 text-xs text-indigo-950 flex items-start gap-2">
                    <span className="material-symbols-outlined text-indigo-600 text-base shrink-0">
                      tips_and_updates
                    </span>
                    <span>
                      <strong>Recommended action:</strong>{' '}
                      {TEACHING_TIPS[gap.skillId] ||
                        'Run a short guided small-group review before moving to the next prerequisite skill.'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Mastered Skills Summary */}
          {filteredMastered.length > 0 && (
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
              <h3 className="text-base font-black text-slate-900">Class Strengths (Mastered Skills)</h3>
              <div className="flex flex-wrap gap-2">
                {filteredMastered.map((item) => (
                  <span
                    key={item.skillId}
                    className="px-3.5 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-sm text-emerald-600">check_circle</span>
                    <span>{getSkillName(item.skillId)}</span>
                    <span className="px-1.5 py-0.5 rounded-full bg-emerald-200/70 text-[10px] font-black">
                      {item.count}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECTION 4: SEND CHEERS */}
      {activeTab === 'CHEERS' && <TeacherSendCheersPanel />}

      {/* SECTION 5: STUDENT LOGIN ACTIVITY */}
      {activeTab === 'LOGIN_ACTIVITY' && <TeacherActivityMonitoringPanel />}

      {/* SECTION 5: ACCOUNT MANAGEMENT */}
      {activeTab === 'ACCOUNTS' && (
        <TeacherAccountApprovalsPanel
          isAdmin={Boolean(authUser?.isAdmin)}
          onLinkRequestsChanged={() => void loadServerAlerts()}
        />
      )}

      {/* Individual Student Profile Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 sm:p-7 border border-slate-200 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-2xl font-black text-slate-900">{selectedStudent.name}</h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold">
                    {selectedStudent.grade}
                    {selectedStudent.section ? ` - Section ${selectedStudent.section}` : ''}
                  </span>
                  {selectedStudent.classRank && (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                      Rank #{selectedStudent.classRank.rank} / {selectedStudent.classRank.totalStudentsInClass}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  UID: <span className="font-mono">{selectedStudent.firebaseUid || selectedStudent.id}</span> • {selectedStudent.email}
                </p>
                <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
                  Status: {selectedStudent.registrationStatus || selectedStudent.accountStatus || 'ACTIVE'} •{' '}
                  {selectedStudent.emailVerified ? 'Email Verified' : 'Email Pending Verification'} •{' '}
                  Last Login: {selectedStudent.lastLoginAt ? formatDate(selectedStudent.lastLoginAt) : 'Never'}
                </p>
                {selectedStudent.assignedTeacherName && (
                  <p className="text-xs font-semibold text-indigo-700 mt-1">
                    Assigned Teacher: {selectedStudent.assignedTeacherName}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-[10px] font-bold uppercase text-slate-500">Overall</p>
                <p className="text-xl font-black text-indigo-700">{selectedStudent.overallProgress}%</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-[10px] font-bold uppercase text-slate-500">Maths</p>
                <p className="text-xl font-black text-slate-900">{selectedStudent.mathProgress}%</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-[10px] font-bold uppercase text-slate-500">English</p>
                <p className="text-xl font-black text-slate-900">{selectedStudent.englishProgress}%</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-[10px] font-bold uppercase text-slate-500">Logins</p>
                <p className="text-xl font-black text-emerald-700">{selectedStudent.sessionCount}</p>
              </div>
            </div>

            {/* Linked Parent Details */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Linked Parent Details ({selectedStudent.parents?.length || 0})
              </h4>
              {!selectedStudent.parents || selectedStudent.parents.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-dashed border-slate-200">
                  No parent account linked yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedStudent.parents.map((p) => (
                    <div
                      key={p.id}
                      className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs"
                    >
                      <p className="font-bold text-slate-900">{p.name}</p>
                      <p className="text-slate-600">{p.email}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Mastered Skills ({selectedStudent.masteredSkillIds.length})
                </h4>
                {selectedStudent.masteredSkillIds.length === 0 ? (
                  <p className="text-xs text-slate-400">None yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedStudent.masteredSkillIds.map((id) => (
                      <span
                        key={id}
                        className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold"
                      >
                        {getSkillName(id)}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Needs Support ({selectedStudent.needsSupportSkillIds.length})
                </h4>
                {selectedStudent.needsSupportSkillIds.length === 0 ? (
                  <p className="text-xs text-slate-400">No flagged areas.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedStudent.needsSupportSkillIds.map((id) => (
                      <span
                        key={id}
                        className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold"
                      >
                        {getSkillName(id)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Recent Attempts ({selectedStudent.recentAttempts.length})
              </h4>
              {selectedStudent.recentAttempts.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-dashed border-slate-200">
                  No quiz attempts recorded yet for this student.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                  {selectedStudent.recentAttempts.slice(0, 6).map((att) => (
                    <div key={att.id} className="px-4 py-2.5 flex items-center justify-between text-xs gap-3">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800 truncate">{getSkillName(att.skillId)}</p>
                        <p className="text-slate-400">{formatDate(att.timestamp)}</p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold shrink-0 ${
                          att.isCorrect ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {att.isCorrect ? 'Correct' : 'Incorrect'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Cheers Sent */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Cheers Sent by You ({selectedStudent.cheersSentCount ?? 0})
              </h4>
              {!selectedStudent.recentCheers || selectedStudent.recentCheers.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-dashed border-slate-200">
                  No cheers sent to this student yet.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {selectedStudent.recentCheers.map((c) => (
                    <div
                      key={c.id}
                      className="px-3.5 py-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs flex items-center justify-between gap-2"
                    >
                      <span>
                        <strong className="mr-1.5">{c.emoji}</strong>
                        {c.message}
                      </span>
                      <span className="text-[10px] text-slate-500 whitespace-nowrap">
                        {formatDate(c.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedStudent(null);
                  setActiveTab('LOGIN_ACTIVITY');
                }}
                className="px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold cursor-pointer"
              >
                View Full Login &amp; Activity History →
              </button>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold cursor-pointer"
              >
                Close Profile
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

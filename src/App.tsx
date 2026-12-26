import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { Student, UserRole, NavigationTab, Question, SubjectType } from './types';
import { storageService } from './services/storageService';
import { firestoreService } from './services/firestoreService';
import { activityQueueService } from './services/activityQueueService';
import { soundService } from './services/soundService';
import {
  signOutFirebase,
  getFirebaseUser,
  waitForFirebaseAuth,
  hasPendingGoogleRedirect,
} from './services/firebase';
import {
  authService,
  AuthUser,
  AccountRole,
  ROLE_DASHBOARD_PATH,
  ROLE_DISPLAY_LABEL,
} from './services/authService';
import { OnboardingView } from './views/OnboardingView';

const Header = lazy(() => import('./components/Header').then((m) => ({ default: m.Header })));
const BottomNav = lazy(() => import('./components/BottomNav').then((m) => ({ default: m.BottomNav })));
const AuthView = lazy(() => import('./views/AuthView').then((m) => ({ default: m.AuthView })));
const ProfileSetupView = lazy(() =>
  import('./views/ProfileSetupView').then((m) => ({ default: m.ProfileSetupView }))
);
const SkillCheckView = lazy(() =>
  import('./views/SkillCheckView').then((m) => ({ default: m.SkillCheckView }))
);
const SkillResultView = lazy(() =>
  import('./views/SkillResultView').then((m) => ({ default: m.SkillResultView }))
);
const HomeView = lazy(() => import('./views/HomeView').then((m) => ({ default: m.HomeView })));
const LearnView = lazy(() => import('./views/LearnView').then((m) => ({ default: m.LearnView })));
const PracticeView = lazy(() =>
  import('./views/PracticeView').then((m) => ({ default: m.PracticeView }))
);
const JourneyView = lazy(() =>
  import('./views/JourneyView').then((m) => ({ default: m.JourneyView }))
);
const ProfileView = lazy(() =>
  import('./views/ProfileView').then((m) => ({ default: m.ProfileView }))
);
const MathPuzzlesView = lazy(() =>
  import('./views/MathPuzzlesView').then((m) => ({ default: m.MathPuzzlesView }))
);
const ParentDashboardView = lazy(() =>
  import('./views/ParentDashboardView').then((m) => ({ default: m.ParentDashboardView }))
);
const TeacherDashboardView = lazy(() =>
  import('./views/TeacherDashboardView').then((m) => ({ default: m.TeacherDashboardView }))
);
const AccountProfileView = lazy(() =>
  import('./components/AccountProfileView').then((m) => ({ default: m.AccountProfileView }))
);
const AdaptiveRemediationModal = lazy(() =>
  import('./views/AdaptiveRemediationModal').then((m) => ({ default: m.AdaptiveRemediationModal }))
);
const ReassessmentModal = lazy(() =>
  import('./views/ReassessmentModal').then((m) => ({ default: m.ReassessmentModal }))
);
const MasterySuccessModal = lazy(() =>
  import('./views/MasterySuccessModal').then((m) => ({ default: m.MasterySuccessModal }))
);

function normalizePath(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  return pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
}

function pathToRole(path: string): AccountRole | null {
  if (path === '/student') return 'STUDENT';
  if (path === '/parent') return 'PARENT';
  if (path === '/teacher') return 'TEACHER';
  return null;
}

function parseRoleParam(search: string): AccountRole {
  const params = new URLSearchParams(search);
  const role = params.get('role')?.toUpperCase();
  if (role === 'PARENT' || role === 'TEACHER' || role === 'STUDENT') {
    return role;
  }
  return 'STUDENT';
}

function isProfileQuery(search: string): boolean {
  const params = new URLSearchParams(search);
  return (params.get('tab') || '').toLowerCase() === 'profile';
}

function roleToViewMode(role: AccountRole): UserRole {
  if (role === 'PARENT') return 'PARENT';
  if (role === 'TEACHER') return 'TEACHER';
  return 'CHILD';
}

function bindStudentToAuthUser(base: Student, user: AuthUser): Student {
  return {
    ...base,
    id: user.id,
    name: user.name,
    grade: user.grade || base.grade,
    language: user.language || base.language,
    viewMode: 'CHILD',
  };
}

export default function App() {
  const [student, setStudent] = useState<Student>(() => storageService.getStudent());
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState(true);

  const [currentPath, setCurrentPath] = useState<string>(() =>
    normalizePath(window.location.pathname)
  );
  const [authMode, setAuthMode] = useState<'LOGIN' | 'REGISTER'>(() =>
    normalizePath(window.location.pathname) === '/register' ? 'REGISTER' : 'LOGIN'
  );
  const [authRole, setAuthRole] = useState<AccountRole>(() =>
    parseRoleParam(window.location.search)
  );
  const [accessDeniedNotice, setAccessDeniedNotice] = useState<string | null>(null);

  const [studentFlowView, setStudentFlowView] = useState<
    'MAIN' | 'PROFILE_SETUP' | 'SKILL_CHECK' | 'SKILL_RESULT'
  >('MAIN');
  const [currentTab, setCurrentTab] = useState<NavigationTab>(() =>
    isProfileQuery(window.location.search) ? 'PROFILE' : 'HOME'
  );
  const [showProfile, setShowProfile] = useState<boolean>(() =>
    isProfileQuery(window.location.search)
  );

  // Keep latest authUser inside popstate listener
  const authUserRef = useRef<AuthUser | null>(null);
  authUserRef.current = authUser;

  // Modal states for Adaptive GPS Loop
  const [remediationQuestion, setRemediationQuestion] = useState<Question | null>(null);
  const [showReassessment, setShowReassessment] = useState(false);
  const [showMasteryCelebration, setShowMasteryCelebration] = useState(false);
  const [masteredSkillInfo, setMasteredSkillInfo] = useState<{
    skillName: string;
    nextSkillName: string;
  }>({
    skillName: 'Place Value',
    nextSkillName: 'Addition',
  });

  const navigate = useCallback((path: string, options?: { replace?: boolean }) => {
    const targetUrl = path;
    const cleanPath = normalizePath(path.split('?')[0]);
    const search = path.includes('?') ? `?${path.split('?')[1]}` : '';
    if (options?.replace) {
      window.history.replaceState(null, '', targetUrl);
    } else if (`${window.location.pathname}${window.location.search}` !== targetUrl) {
      window.history.pushState(null, '', targetUrl);
    }
    setCurrentPath(cleanPath);
    if (cleanPath === '/login') {
      setAuthMode('LOGIN');
      setAuthRole(parseRoleParam(search));
    } else if (cleanPath === '/register') {
      setAuthMode('REGISTER');
      setAuthRole(parseRoleParam(search));
    }
  }, []);

  const enforceRoute = useCallback(
    (user: AuthUser | null, rawPath: string, rawSearch: string) => {
      const cleanPath = normalizePath(rawPath);
      const requestedRole = pathToRole(cleanPath);

      if (user) {
        const normalizedRole = String(user.role || '').toUpperCase() as AccountRole;
        const allowedPath = ROLE_DASHBOARD_PATH[normalizedRole];
        if (!allowedPath) {
          setAccessDeniedNotice(null);
          navigate('/login', { replace: true });
          return;
        }
        if (requestedRole && requestedRole !== normalizedRole) {
          setAccessDeniedNotice(
            `Access denied: Your ${ROLE_DISPLAY_LABEL[normalizedRole]} account cannot open the ${ROLE_DISPLAY_LABEL[requestedRole]} dashboard. Redirected to your ${ROLE_DISPLAY_LABEL[normalizedRole]} dashboard.`
          );
          navigate(allowedPath, { replace: true });
          return;
        }
        if (cleanPath !== allowedPath) {
          setAccessDeniedNotice(null);
          navigate(allowedPath, { replace: true });
          return;
        }
        const wantsProfile = isProfileQuery(rawSearch);
        if (normalizedRole === 'STUDENT') {
          setShowProfile(false);
          setCurrentTab((prev) => (wantsProfile ? 'PROFILE' : prev === 'PROFILE' ? 'HOME' : prev));
        } else {
          setShowProfile(wantsProfile);
        }
        setAccessDeniedNotice(null);
        setCurrentPath(cleanPath);
        return;
      }

      // Unauthenticated user
      if (requestedRole) {
        setAccessDeniedNotice(
          `Please sign in with your ${ROLE_DISPLAY_LABEL[requestedRole]} credentials to access the ${ROLE_DISPLAY_LABEL[requestedRole]} dashboard.`
        );
        navigate(`/login?role=${requestedRole}`, { replace: true });
        return;
      }
      if (cleanPath === '/login' || cleanPath === '/register' || cleanPath === '/') {
        setCurrentPath(cleanPath);
        if (cleanPath === '/login') {
          setAuthMode('LOGIN');
          setAuthRole(parseRoleParam(rawSearch));
        } else if (cleanPath === '/register') {
          setAuthMode('REGISTER');
          setAuthRole(parseRoleParam(rawSearch));
        }
        return;
      }
      navigate('/', { replace: true });
    },
    [navigate]
  );

  // Verify session on mount against server, with Firebase Auth fallback so refresh survives serverless cold starts
  useEffect(() => {
    let active = true;
    const verify = async () => {
      try {
        let session = await authService.getCurrentSession();
        if (!active) return;

        // If a fresh login completed while /api/auth/me was in flight, never overwrite it
        if (authUserRef.current) {
          return;
        }

        // If the session cookie is missing or unverifiable (e.g., cold Netlify instance),
        // wait for Firebase Auth IndexedDB hydration and restore the server session transparently
        // (unless returning from an AuthView Google redirect, which needs its saved role/invite context).
        const pendingAuthRedirect = hasPendingGoogleRedirect('auth-view');
        if ((!session.authenticated || !session.user) && !pendingAuthRedirect) {
          const fbUser = await waitForFirebaseAuth(3000);
          if (!active || authUserRef.current) return;
          if (fbUser && fbUser.emailVerified) {
            try {
              const idToken = await fbUser.getIdToken();
              if (idToken && active && !authUserRef.current) {
                session = await authService.restoreSessionFromFirebase(idToken);
              }
            } catch {
              // Fall through cleanly to unauthenticated state
            }
          }
        }

        if (!active || authUserRef.current) return;

        if (session.authenticated && session.user) {
          const restoredRole = String(session.user.role || '').toUpperCase() as AccountRole;
          const normalizedUser: AuthUser = { ...session.user, role: restoredRole };
          setAuthUser(normalizedUser);
          setAccessDeniedNotice(null);
          if (normalizedUser.role === 'STUDENT') {
            setStudent((prev) => bindStudentToAuthUser(prev, normalizedUser));
            if (normalizedUser.assignedTeacherUid) {
              firestoreService.setActiveTeacherUid(
                normalizedUser.assignedTeacherUid,
                normalizedUser.firebaseUid || undefined
              );
            }
          }
          // Non-blocking idempotent sync ensures unique role-specific Firestore profile exists after refresh
          const activeFbUser = getFirebaseUser();
          if (activeFbUser && activeFbUser.emailVerified) {
            void firestoreService.syncAuthenticatedUser(
              activeFbUser,
              {
                name: normalizedUser.name,
                username: normalizedUser.username,
                role: normalizedUser.role,
                status: normalizedUser.status,
                photoURL: normalizedUser.photoURL,
                phone: normalizedUser.phone,
                grade: normalizedUser.grade,
                language: normalizedUser.language,
              },
              normalizedUser.authProvider === 'password' ? 'password' : 'google.com'
            );
          }
          enforceRoute(normalizedUser, window.location.pathname, window.location.search);
        } else {
          setAuthUser(null);
          enforceRoute(null, window.location.pathname, window.location.search);
        }
      } catch {
        if (!active || authUserRef.current) return;
        setAuthUser(null);
        enforceRoute(null, window.location.pathname, window.location.search);
      } finally {
        if (active) setIsAuthChecking(false);
      }
    };
    void verify();
    return () => {
      active = false;
    };
  }, [enforceRoute]);

  // Listen to browser Back / Forward navigation
  useEffect(() => {
    const handlePopState = () => {
      enforceRoute(authUserRef.current, window.location.pathname, window.location.search);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [enforceRoute]);

  // Track active study time in Cloud Firestore for authenticated students (flushes every 60s or on hide)
  const studentRef = useRef<Student>(student);
  studentRef.current = student;
  useEffect(() => {
    if (authUser?.role !== 'STUDENT') return;
    let sessionStartMs = document.visibilityState === 'visible' ? Date.now() : 0;

    const flushStudyTime = () => {
      if (!sessionStartMs) return;
      const elapsedSeconds = Math.floor((Date.now() - sessionStartMs) / 1000);
      sessionStartMs = document.visibilityState === 'visible' ? Date.now() : 0;
      if (elapsedSeconds >= 10) {
        void firestoreService.recordStudySessionTime(studentRef.current, elapsedSeconds);
      }
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        flushStudyTime();
      }
    }, 60000);

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushStudyTime();
      } else {
        sessionStartMs = Date.now();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      flushStudyTime();
    };
  }, [authUser?.id, authUser?.role]);

  // Reliable Student session heartbeat, offline queue activation, and unexpected disconnect beacon
  useEffect(() => {
    if (authUser?.role !== 'STUDENT') {
      activityQueueService.setActiveStudent(null);
      return;
    }

    activityQueueService.setActiveStudent(authUser.id);
    void activityQueueService.sendHeartbeat();

    const heartbeatTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void activityQueueService.sendHeartbeat();
      }
    }, 30000);

    const handlePageHide = () => {
      activityQueueService.sendDisconnectBeacon();
    };

    const handleVisForHeartbeat = () => {
      if (document.visibilityState === 'visible') {
        void activityQueueService.sendHeartbeat();
        void activityQueueService.flushQueue();
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisForHeartbeat);

    return () => {
      window.clearInterval(heartbeatTimer);
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisForHeartbeat);
    };
  }, [authUser?.id, authUser?.role]);

  // Sync student changes ONLY for verified STUDENT role
  const handleUpdateStudent = (updatedStudent: Student) => {
    if (authUser?.role !== 'STUDENT') return;
    const bound = bindStudentToAuthUser(updatedStudent, authUser);
    setStudent(bound);
    storageService.saveStudent(bound);
  };

  // Switch subject (Math <-> English) — Student only
  const handleSwitchSubject = (subject: SubjectType) => {
    if (authUser?.role !== 'STUDENT') return;
    const updated = storageService.switchSubject(student, subject);
    handleUpdateStudent(updated);
  };

  // Reset demo learning progress while keeping the authenticated Student's identity locked
  const handleResetStudentProgress = () => {
    if (authUser?.role !== 'STUDENT') return;
    const demo = storageService.resetToDemoStudent();
    const bound = bindStudentToAuthUser(demo, authUser);
    setStudent(bound);
    storageService.saveStudent(bound);
    setStudentFlowView('MAIN');
    setCurrentTab('HOME');
  };

  // Profile setup completion (Student only)
  const handleProfileComplete = (
    name: string,
    grade: 'Class 3' | 'Class 4' | 'Class 5',
    language: 'English' | 'Hindi'
  ) => {
    if (authUser?.role !== 'STUDENT') return;
    const newStudent = storageService.createStudent(name, grade, language);
    const bound = bindStudentToAuthUser(newStudent, {
      ...authUser,
      name: name.trim() || authUser.name,
      grade,
      language,
    });
    setStudent(bound);
    storageService.saveStudent(bound);
    void authService.updatePreferences({ name: bound.name, grade, language }).then((updated) => {
      if (updated) setAuthUser(updated);
    });
    setStudentFlowView('SKILL_CHECK');
  };

  // Diagnostic completion
  const handleSkillCheckComplete = (answers: Record<string, boolean>) => {
    if (authUser?.role !== 'STUDENT') return;
    const updated = storageService.processDiagnosticResults(student, answers);
    handleUpdateStudent(updated);
    setStudentFlowView('SKILL_RESULT');
  };

  // Reassessment passed
  const handleReassessmentPassed = () => {
    if (authUser?.role !== 'STUDENT') return;
    setShowReassessment(false);
    const activeSub = student.activeSubject || 'MATH';
    const currentSkillId = activeSub === 'ENGLISH' ? 'verbs-tenses' : 'place-val';
    const nextSkillId = activeSub === 'ENGLISH' ? 'sentence-builder' : 'add-100';

    setMasteredSkillInfo({
      skillName: activeSub === 'ENGLISH' ? 'Action Verbs & Tenses' : 'Place Value',
      nextSkillName: activeSub === 'ENGLISH' ? 'Sentence Builder' : 'Addition',
    });

    const updated = storageService.completeSkillMastery(student, currentSkillId, nextSkillId);
    handleUpdateStudent(updated);
    setShowMasteryCelebration(true);
  };

  // Auth success handler (from Sign In, Register, or First-Time Teacher Bootstrap)
  const handleAuthSuccess = (user: AuthUser) => {
    const normalizedRole = String(user.role || '').toUpperCase() as AccountRole;
    const normalizedUser: AuthUser = { ...user, role: normalizedRole };
    authUserRef.current = normalizedUser;
    setAuthUser(normalizedUser);
    setAccessDeniedNotice(null);
    setStudentFlowView('MAIN');
    setCurrentTab('HOME');
    setShowProfile(false);

    if (normalizedUser.role === 'STUDENT') {
      const bound = bindStudentToAuthUser(student, normalizedUser);
      setStudent(bound);
      storageService.saveStudent(bound);
      if (normalizedUser.assignedTeacherUid) {
        firestoreService.setActiveTeacherUid(
          normalizedUser.assignedTeacherUid,
          normalizedUser.firebaseUid || undefined
        );
      }
    }

    // Non-blocking idempotent sync ensures unique role-specific Firestore profile exists on login/registration
    const activeFbUser = getFirebaseUser();
    if (activeFbUser && activeFbUser.emailVerified) {
      void firestoreService.syncAuthenticatedUser(
        activeFbUser,
        {
          name: normalizedUser.name,
          username: normalizedUser.username,
          role: normalizedUser.role,
          status: normalizedUser.status,
          photoURL: normalizedUser.photoURL,
          phone: normalizedUser.phone,
          grade: normalizedUser.grade,
          language: normalizedUser.language,
        },
        normalizedUser.authProvider === 'password' ? 'password' : 'google.com'
      );
    }

    navigate(ROLE_DASHBOARD_PATH[normalizedUser.role], { replace: true });
  };

  const handleLogout = async () => {
    const fbUser = getFirebaseUser();
    if (fbUser) {
      await firestoreService.markUserOffline(fbUser.uid);
      await signOutFirebase().catch(() => {
        // Non-blocking Firebase sign-out cleanup
      });
    }
    firestoreService.clearCachedTeacherAssignments();
    await authService.logout();
    setAuthUser(null);
    setAccessDeniedNotice(null);
    setRemediationQuestion(null);
    setShowReassessment(false);
    setShowMasteryCelebration(false);
    setStudentFlowView('MAIN');
    setCurrentTab('HOME');
    setShowProfile(false);
    navigate('/login?role=STUDENT', { replace: true });
  };

  const handleLanguageChange = (nextLang: 'English' | 'Hindi') => {
    if (!authUser) return;
    setAuthUser({ ...authUser, language: nextLang });
    void authService.updatePreferences({ language: nextLang });

    if (authUser.role === 'STUDENT') {
      const updated = { ...student, language: nextLang };
      handleUpdateStudent(updated);
      const fbUser = getFirebaseUser();
      if (fbUser?.emailVerified && fbUser.uid) {
        void firestoreService.updateOwnStudentProfile(fbUser.uid, {
          name: authUser.name || student.name,
          language: nextLang,
        });
      }
    }
  };

  // Loading state while verifying session cookie on the backend
  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-[#f8f9ff] flex items-center justify-center px-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#005da7] flex items-center justify-center shadow-md animate-pulse">
            <span className="text-white font-black text-2xl">G</span>
          </div>
          <p className="text-sm font-bold text-slate-600">Verifying your session...</p>
        </div>
      </div>
    );
  }

  const effectiveRole: UserRole = authUser ? roleToViewMode(authUser.role) : 'CHILD';
  const headerStudent: Student = authUser
    ? authUser.role === 'STUDENT'
      ? bindStudentToAuthUser(student, authUser)
      : {
          ...student,
          id: authUser.id,
          name: authUser.name,
          language: authUser.language || student.language,
          viewMode: roleToViewMode(authUser.role),
        }
    : student;

  const isOnDashboard = Boolean(
    authUser && currentPath === ROLE_DASHBOARD_PATH[authUser.role]
  );

  return (
    <div className="min-h-screen bg-[#f8f9ff] text-[#061d32] flex flex-col font-body selection:bg-[#d1e4ff] selection:text-[#005da7]">
        {/* Top Universal App Bar (only shown on authenticated dashboard views) */}
        {authUser && isOnDashboard && studentFlowView === 'MAIN' && (
          <Suspense fallback={null}>
            <Header
              student={headerStudent}
              userRole={effectiveRole}
              photoURL={authUser.photoURL || getFirebaseUser()?.photoURL || undefined}
              language={headerStudent.language}
              onToggleLanguage={handleLanguageChange}
              activeSubject={authUser.role === 'STUDENT' ? student.activeSubject : undefined}
              onSwitchSubject={authUser.role === 'STUDENT' ? handleSwitchSubject : undefined}
              onLogout={handleLogout}
              isProfileOpen={authUser.role === 'STUDENT' ? currentTab === 'PROFILE' : showProfile}
              onOpenProfile={() => {
                if (authUser.role === 'STUDENT') {
                  setShowProfile(false);
                  setCurrentTab('PROFILE');
                  navigate('/student?tab=profile');
                } else {
                  setShowProfile(true);
                  navigate(`${ROLE_DASHBOARD_PATH[authUser.role]}?tab=profile`);
                }
              }}
              onNavigateHome={() => {
                setShowProfile(false);
                if (authUser.role === 'STUDENT') {
                  setCurrentTab('HOME');
                }
                navigate(ROLE_DASHBOARD_PATH[authUser.role]);
              }}
            />
          </Suspense>
        )}

        {/* Access Denied Redirect Banner inside authenticated dashboards */}
        {authUser && isOnDashboard && accessDeniedNotice && (
          <div className="max-w-5xl w-full mx-auto px-4 md:px-8 pt-4">
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs sm:text-sm font-semibold flex items-center justify-between gap-3 shadow-xs">
              <div className="flex items-start gap-2.5">
                <span className="material-symbols-outlined text-amber-600 text-lg shrink-0">
                  shield
                </span>
                <span>{accessDeniedNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setAccessDeniedNotice(null)}
                className="p-1 rounded-lg hover:bg-amber-100 text-amber-800 cursor-pointer shrink-0"
                aria-label="Dismiss notice"
              >
                <span className="material-symbols-outlined text-base">close</span>
              </button>
            </div>
          </div>
        )}

        {/* Main Viewport Container */}
        <main className="flex-1 flex flex-col">
          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center p-10 text-sm font-semibold text-slate-500">
                Loading…
              </div>
            }
          >
          {/* UNAUTHENTICATED: WELCOME / ONBOARDING */}
          {!authUser && currentPath === '/' && (
            <OnboardingView
              onStartJourney={() => {
                setAccessDeniedNotice(null);
                navigate('/register?role=STUDENT');
              }}
              onTryDemo={() => {
                setAccessDeniedNotice(null);
                navigate('/login?role=STUDENT');
              }}
              onParentLogin={() => {
                setAccessDeniedNotice(null);
                navigate('/login?role=PARENT');
              }}
              onTeacherLogin={() => {
                setAccessDeniedNotice(null);
                navigate('/login?role=TEACHER');
              }}
            />
          )}

          {/* UNAUTHENTICATED: LOGIN / REGISTER */}
          {!authUser && (currentPath === '/login' || currentPath === '/register') && (
            <AuthView
              initialMode={authMode}
              initialRole={authRole}
              accessDeniedNotice={accessDeniedNotice}
              onAuthSuccess={(user) => handleAuthSuccess(user)}
              onBackToWelcome={() => {
                setAccessDeniedNotice(null);
                navigate('/');
              }}
            />
          )}

          {/* AUTHENTICATED: PARENT DASHBOARD / PROFILE (STRICTLY PARENT ROLE ONLY) */}
          {authUser?.role === 'PARENT' && currentPath === '/parent' && (
            showProfile ? (
              <AccountProfileView
                authUser={authUser}
                onBackToDashboard={() => {
                  setShowProfile(false);
                  navigate('/parent');
                }}
                onUserUpdated={(updated) => setAuthUser(updated)}
              />
            ) : (
              <ParentDashboardView
                student={headerStudent}
                authUser={authUser}
                onLogout={handleLogout}
              />
            )
          )}

          {/* AUTHENTICATED: CLASS TEACHER DASHBOARD / PROFILE (STRICTLY TEACHER ROLE ONLY) */}
          {authUser?.role === 'TEACHER' && currentPath === '/teacher' && (
            showProfile ? (
              <AccountProfileView
                authUser={authUser}
                onBackToDashboard={() => {
                  setShowProfile(false);
                  navigate('/teacher');
                }}
                onUserUpdated={(updated) => setAuthUser(updated)}
              />
            ) : (
              <TeacherDashboardView
                student={headerStudent}
                authUser={authUser}
                onLogout={handleLogout}
              />
            )
          )}

          {/* AUTHENTICATED: STUDENT EXPERIENCE (STRICTLY STUDENT ROLE ONLY) */}
          {authUser?.role === 'STUDENT' && currentPath === '/student' && (
            <>
              {studentFlowView === 'PROFILE_SETUP' && (
                <ProfileSetupView
                  onComplete={handleProfileComplete}
                  onBack={() => setStudentFlowView('MAIN')}
                />
              )}

              {studentFlowView === 'SKILL_CHECK' && (
                <SkillCheckView
                  language={student.language}
                  onComplete={handleSkillCheckComplete}
                  onExit={() => setStudentFlowView('MAIN')}
                />
              )}

              {studentFlowView === 'SKILL_RESULT' && (
                <SkillResultView
                  student={student}
                  onStartLearning={() => {
                    setStudentFlowView('MAIN');
                    setCurrentTab('LEARN');
                  }}
                />
              )}

              {studentFlowView === 'MAIN' && (
                <>
                  {currentTab === 'HOME' && (
                    <HomeView
                      student={student}
                      authUser={authUser}
                      onNavigateTab={(tab) => setCurrentTab(tab)}
                      onStartSkillLesson={(skillId) => {
                        handleUpdateStudent({ ...student, activeSkillId: skillId });
                        setCurrentTab('LEARN');
                      }}
                      onStartQuickPractice={() => {
                        setCurrentTab('PRACTICE');
                      }}
                      onSwitchSubject={handleSwitchSubject}
                    />
                  )}

                  {currentTab === 'LEARN' && (
                    <LearnView
                      student={student}
                      onNavigateToPractice={() => setCurrentTab('PRACTICE')}
                      onStudentUpdated={handleUpdateStudent}
                    />
                  )}

                  {currentTab === 'PRACTICE' && (
                    <PracticeView
                      student={student}
                      onStudentUpdated={handleUpdateStudent}
                      onTriggerAdaptiveRemediation={(q) => setRemediationQuestion(q)}
                      onTriggerReassessment={() => setShowReassessment(true)}
                      onBackToLearn={() => setCurrentTab('LEARN')}
                    />
                  )}

                  {currentTab === 'PUZZLES' && (
                    <MathPuzzlesView
                      student={student}
                      onStudentUpdated={handleUpdateStudent}
                      onNavigateTab={(tab) => setCurrentTab(tab)}
                    />
                  )}

                  {currentTab === 'JOURNEY' && (
                    <JourneyView
                      student={student}
                      onSelectSkill={(skillId) => {
                        handleUpdateStudent({ ...student, activeSkillId: skillId });
                        setCurrentTab('LEARN');
                      }}
                      onSwitchSubject={handleSwitchSubject}
                    />
                  )}

                  {currentTab === 'PROFILE' && (
                    <ProfileView
                      student={student}
                      authUser={authUser}
                      onResetDemo={handleResetStudentProgress}
                      onLogout={handleLogout}
                      onToggleLanguage={handleLanguageChange}
                      onBackToDashboard={() => {
                        setCurrentTab('HOME');
                        navigate('/student');
                      }}
                      onUserUpdated={(updated) => {
                        setAuthUser(updated);
                        setStudent((prev) => bindStudentToAuthUser(prev, updated));
                      }}
                    />
                  )}
                </>
              )}
            </>
          )}
          </Suspense>
        </main>

        {/* Floating Bottom Navigation Bar (Strictly Student view only) */}
        {authUser?.role === 'STUDENT' && currentPath === '/student' && studentFlowView === 'MAIN' && (
          <Suspense fallback={null}>
            <BottomNav
              currentTab={currentTab}
              onSelectTab={(tab) => {
                setCurrentTab(tab);
                navigate(tab === 'PROFILE' ? '/student?tab=profile' : '/student');
              }}
            />
          </Suspense>
        )}

        {/* MODAL 1: ADAPTIVE REMEDIATION ("Let's Try It Another Way") */}
        {authUser?.role === 'STUDENT' && remediationQuestion && (
          <Suspense fallback={null}>
            <AdaptiveRemediationModal
              question={remediationQuestion}
              language={student.language}
              onCloseAndRetry={() => setRemediationQuestion(null)}
            />
          </Suspense>
        )}

        {/* MODAL 2: REASSESSMENT CHALLENGE */}
        {authUser?.role === 'STUDENT' && showReassessment && (
          <Suspense fallback={null}>
            <ReassessmentModal
              student={student}
              onStudentUpdated={handleUpdateStudent}
              onPassed={handleReassessmentPassed}
              onClose={() => setShowReassessment(false)}
            />
          </Suspense>
        )}

        {/* MODAL 3: MASTERY SUCCESS CELEBRATION */}
        {authUser?.role === 'STUDENT' && showMasteryCelebration && (
          <Suspense fallback={null}>
            <MasterySuccessModal
              skillName={masteredSkillInfo.skillName}
              nextSkillName={masteredSkillInfo.nextSkillName}
              onContinueLearning={() => {
                setShowMasteryCelebration(false);
                setCurrentTab('LEARN');
              }}
              onViewJourney={() => {
                setShowMasteryCelebration(false);
                setCurrentTab('JOURNEY');
              }}
            />
          </Suspense>
        )}

    </div>
  );
}

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  authService,
  AccountRole,
  AuthUser,
  SetupStatus,
  ValidatedInviteMeta,
  ROLE_DISPLAY_LABEL,
} from '../services/authService';
import { soundService } from '../services/soundService';
import {
  signInWithFirebaseGoogleWithFallback,
  signInWithFirebaseGoogleRedirect,
  consumeFirebaseGoogleRedirectResult,
  getGoogleAuthErrorMessage,
  isEmbeddedFrame,
  PendingGoogleRedirectContext,
  registerWithFirebaseEmail,
  signInWithFirebaseEmail,
  resendFirebaseVerification,
  reloadFirebaseUser,
  sendFirebasePasswordReset,
  getFirebaseUser,
} from '../services/firebase';
import { firestoreService } from '../services/firestoreService';
import { getClientDeviceInfo } from '../services/deviceInfo';

interface AuthViewProps {
  initialMode: 'LOGIN' | 'REGISTER';
  initialRole: AccountRole;
  accessDeniedNotice?: string | null;
  onAuthSuccess: (user: AuthUser, redirectTo: string) => void;
  onBackToWelcome: () => void;
}

const ROLE_META: Record<
  AccountRole,
  { icon: string; badge: string; accent: string; ring: string; description: string }
> = {
  STUDENT: {
    icon: '👦',
    badge: 'bg-blue-100 text-blue-800 border-blue-200',
    accent: 'bg-[#005da7] hover:bg-[#004883] border-[#003460]',
    ring: 'focus:border-[#005da7]',
    description: 'Open your fun learning path, practice quizzes, and Maths puzzles.',
  },
  PARENT: {
    icon: '👨‍👩‍👧',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    accent: 'bg-emerald-600 hover:bg-emerald-700 border-emerald-800',
    ring: 'focus:border-emerald-600',
    description: 'Check your child’s progress, activity, and simple home support tips.',
  },
  TEACHER: {
    icon: '👩‍🏫',
    badge: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    accent: 'bg-indigo-600 hover:bg-indigo-700 border-indigo-900',
    ring: 'focus:border-indigo-600',
    description: 'Manage your assigned students, registration codes, gaps, and monitoring.',
  },
};

function friendlyFirebaseAuthError(err: any, fallback: string): string {
  const code = err?.code || '';
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not yet enabled in your Firebase project. Please enable it in Firebase Console → Authentication → Sign-in method → Email/Password, or use Continue with Google.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Please switch to Sign In or use Forgot Password.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (code === 'auth/weak-password') {
    return 'Please choose a stronger password (at least 8 characters).';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a few minutes before trying again.';
  }
  return err?.message || fallback;
}

export const AuthView: React.FC<AuthViewProps> = ({
  initialMode,
  initialRole,
  accessDeniedNotice,
  onAuthSuccess,
  onBackToWelcome,
}) => {
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER' | 'BOOTSTRAP' | 'FORGOT'>(initialMode);
  const [selectedRole, setSelectedRole] = useState<AccountRole>(initialRole);
  const [setupStatus, setSetupStatus] = useState<SetupStatus | null>(null);

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [grade, setGrade] = useState<'Class 3' | 'Class 4' | 'Class 5'>('Class 5');
  const [language, setLanguage] = useState<'English' | 'Hindi'>('English');
  const [inviteCode, setInviteCode] = useState('');
  const [validatedInvite, setValidatedInvite] = useState<ValidatedInviteMeta | null>(null);
  const [isValidatingCode, setIsValidatingCode] = useState(false);
  const [studentEmail, setStudentEmail] = useState('');
  const [setupCode, setSetupCode] = useState('');

  const [verificationPendingEmail, setVerificationPendingEmail] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);
  const [isCheckingVerified, setIsCheckingVerified] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [showRedirectFallback, setShowRedirectFallback] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [needsProfileAction, setNeedsProfileAction] = useState<boolean>(false);
  const googleAuthInFlightRef = useRef(false);

  useEffect(() => {
    setMode(initialMode);
    setSelectedRole(initialRole);
  }, [initialMode, initialRole]);

  useEffect(() => {
    authService.getSetupStatus().then((status) => {
      setSetupStatus(status);
    });
  }, []);

  const meta = ROLE_META[selectedRole];
  const requiresInviteCode = mode === 'REGISTER' && (selectedRole === 'STUDENT' || selectedRole === 'PARENT');

  const resetMessagesAndInvite = (nextRole?: AccountRole) => {
    setErrorMsg(null);
    setInfoMsg(null);
    setNeedsProfileAction(false);
    setShowRedirectFallback(false);
    setVerificationPendingEmail(null);
    if (nextRole && nextRole !== selectedRole) {
      setValidatedInvite(null);
      setInviteCode('');
    }
  };

  const handleValidateInvite = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    const cleaned = inviteCode.trim();
    if (!cleaned) {
      setErrorMsg('Please enter the registration code provided by your Class Teacher.');
      return;
    }
    setIsValidatingCode(true);
    try {
      const invite = await authService.validateInviteCode(
        cleaned,
        selectedRole === 'STUDENT' || selectedRole === 'PARENT' ? selectedRole : undefined
      );
      soundService.playSuccessChime();
      setValidatedInvite(invite);
      setGrade(invite.grade);
      if (invite.intendedName && !name.trim()) {
        setName(invite.intendedName);
      }
      setInfoMsg(
        `Code verified! ${invite.teacherName} • ${invite.grade} • Section ${invite.section}`
      );
    } catch (err: any) {
      soundService.playTryAgainSound();
      setValidatedInvite(null);
      setErrorMsg(err?.message || 'Could not validate this registration code.');
    } finally {
      setIsValidatingCode(false);
    }
  };

  const handleResendVerification = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setIsResending(true);
    try {
      await resendFirebaseVerification();
      soundService.playTapSound();
      setInfoMsg('Verification email sent again! Please check your inbox and spam folder.');
    } catch (err: any) {
      setErrorMsg(friendlyFirebaseAuthError(err, 'Could not resend verification email.'));
    } finally {
      setIsResending(false);
    }
  };

  const handleCheckVerifiedAndSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setIsCheckingVerified(true);
    try {
      const current = await reloadFirebaseUser(getFirebaseUser());
      if (!current) {
        setVerificationPendingEmail(null);
        setMode('LOGIN');
        setInfoMsg('Please sign in with your email and password to continue.');
        return;
      }
      if (!current.emailVerified) {
        setErrorMsg('Your email is still not verified yet. Please click the link we emailed you, then try again.');
        return;
      }
      const idToken = await current.getIdToken(true);
      let res: { user?: AuthUser; redirectTo?: string };
      try {
        res = await authService.loginWithFirebase({
          idToken,
          expectedRole: selectedRole,
        });
      } catch (loginErr: any) {
        if (
          loginErr?.needsProfileSetup &&
          name.trim().length >= 2 &&
          (selectedRole === 'TEACHER' || inviteCode.trim().length > 0)
        ) {
          const regRes = await authService.registerWithFirebase({
            idToken,
            name: name.trim(),
            username: username.trim() || undefined,
            role: selectedRole,
            language,
            inviteCode:
              selectedRole === 'STUDENT' || selectedRole === 'PARENT'
                ? inviteCode.trim() || undefined
                : undefined,
            childIdentifier:
              selectedRole === 'PARENT' ? studentEmail.trim() || undefined : undefined,
          });
          if (regRes.pendingApproval) {
            setInfoMsg(
              regRes.message ||
                'Your account request has been submitted and is awaiting Class Teacher approval.'
            );
            return;
          }
          res = { user: regRes.user, redirectTo: regRes.redirectTo };
        } else {
          throw loginErr;
        }
      }
      if (res.user && res.redirectTo) {
        await firestoreService.syncAuthenticatedUser(
          current,
          {
            name: res.user.name,
            role: res.user.role,
            status: res.user.status,
            photoURL: res.user.photoURL,
          },
          'password'
        );
        soundService.playSuccessChime();
        onAuthSuccess(res.user, res.redirectTo);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not complete sign-in yet.');
    } finally {
      setIsCheckingVerified(false);
    }
  };

  const buildGoogleRedirectContext = useCallback((): Omit<PendingGoogleRedirectContext, 'createdAt'> => {
    const authModeForGoogle = mode === 'REGISTER' ? 'REGISTER' : 'LOGIN';
    return {
      source: 'auth-view',
      expectedRole: selectedRole,
      mode: authModeForGoogle,
      grade: selectedRole === 'STUDENT' ? grade : undefined,
      language,
      inviteCode: authModeForGoogle === 'REGISTER' ? inviteCode.trim() || undefined : undefined,
      studentEmail:
        authModeForGoogle === 'REGISTER' && selectedRole === 'PARENT'
          ? studentEmail.trim() || undefined
          : undefined,
    };
  }, [mode, selectedRole, grade, language, inviteCode, studentEmail]);

  const completeGoogleSignIn = useCallback(
    async (
      fbUser: NonNullable<ReturnType<typeof getFirebaseUser>>,
      params: {
        expectedRole: AccountRole;
        mode: 'LOGIN' | 'REGISTER';
        grade?: 'Class 3' | 'Class 4' | 'Class 5';
        language: 'English' | 'Hindi';
        inviteCode?: string;
        studentEmail?: string;
      }
    ) => {
      const idToken = await fbUser.getIdToken();
      const res = await authService.loginWithGoogle({
        idToken,
        expectedRole: params.expectedRole,
        mode: params.mode,
        grade: params.grade,
        language: params.language,
        inviteCode: params.mode === 'REGISTER' ? params.inviteCode : undefined,
        studentEmail:
          params.mode === 'REGISTER' && params.expectedRole === 'PARENT'
            ? params.studentEmail
            : undefined,
        childIdentifier:
          params.mode === 'REGISTER' && params.expectedRole === 'PARENT'
            ? params.studentEmail
            : undefined,
      });

      if (res.user) {
        await firestoreService.syncAuthenticatedUser(
          fbUser,
          {
            name: res.user.name,
            role: res.user.role,
            status: res.user.status,
            photoURL: res.user.photoURL,
          },
          'google.com'
        );
      }

      if (res.pendingApproval) {
        soundService.playTapSound();
        setInfoMsg(
          res.message ||
            'Your account request has been submitted via Google and is awaiting Class Teacher approval.'
        );
        setInviteCode('');
        setValidatedInvite(null);
        return;
      }

      if (res.user && res.redirectTo) {
        const device = getClientDeviceInfo();
        void firestoreService.logLoginActivity({
          fbUser,
          role: res.user.role,
          name: res.user.name,
          deviceType: device.deviceType,
          browser: device.browser,
          authProvider: 'google.com',
        });
        soundService.playSuccessChime();
        onAuthSuccess(res.user, res.redirectTo);
      }
    },
    [onAuthSuccess]
  );

  const handleGoogleError = useCallback(
    (err: any, roleForMessage: AccountRole) => {
      const info = getGoogleAuthErrorMessage(err);
      if (info.isCancelled) {
        setNeedsProfileAction(false);
        setErrorMsg(null);
        setShowRedirectFallback(!isEmbeddedFrame());
        setInfoMsg(info.message);
        return;
      }
      if (info.isBlocked) {
        soundService.playTapSound();
        setNeedsProfileAction(false);
        setErrorMsg(null);
        setShowRedirectFallback(!isEmbeddedFrame());
        setInfoMsg(info.message);
        return;
      }
      soundService.playTryAgainSound();
      if (err?.needsProfileSetup) {
        // Stay on Sign In mode and show a clear message with an explicit button instead of auto-switching
        setNeedsProfileAction(true);
        setShowRedirectFallback(false);
        setErrorMsg(
          err?.message ||
            (roleForMessage === 'TEACHER'
              ? 'No saved Class Teacher profile was found for this Google account. Click "Save Class Teacher Profile" to finish saving it permanently.'
              : `No Foundation Gap ${ROLE_DISPLAY_LABEL[roleForMessage]} account was found for this Google account. Please switch to Register to create your account.`)
        );
        return;
      }
      setNeedsProfileAction(false);
      setShowRedirectFallback(false);
      setErrorMsg(info.message);
    },
    []
  );

  // Complete Google Sign-In automatically when returning from signInWithRedirect
  useEffect(() => {
    let active = true;
    const finishRedirect = async () => {
      const outcome = await consumeFirebaseGoogleRedirectResult('auth-view');
      if (!active || outcome.status === 'none') return;

      if (outcome.status === 'cancelled') {
        setInfoMsg('Google Sign-In was cancelled before finishing. You can try again anytime.');
        return;
      }
      if (outcome.status === 'error') {
        handleGoogleError(outcome.error, outcome.context?.expectedRole || initialRole);
        return;
      }
      if (outcome.status === 'success' && outcome.user) {
        if (googleAuthInFlightRef.current) return;
        googleAuthInFlightRef.current = true;
        setIsGoogleLoading(true);
        setErrorMsg(null);
        setInfoMsg(null);

        const ctx = outcome.context;
        const resolvedRole = (ctx?.expectedRole || initialRole) as AccountRole;
        const resolvedMode = ctx?.mode === 'REGISTER' ? 'REGISTER' : 'LOGIN';
        const resolvedLanguage = ctx?.language || 'English';
        const resolvedGrade =
          resolvedRole === 'STUDENT' ? ctx?.grade || 'Class 5' : undefined;

        setSelectedRole(resolvedRole);
        setMode(resolvedMode);
        if (ctx?.language) setLanguage(ctx.language);
        if (ctx?.grade) setGrade(ctx.grade);
        if (ctx?.inviteCode) setInviteCode(ctx.inviteCode);
        if (ctx?.studentEmail) setStudentEmail(ctx.studentEmail);

        try {
          await completeGoogleSignIn(outcome.user, {
            expectedRole: resolvedRole,
            mode: resolvedMode,
            grade: resolvedGrade,
            language: resolvedLanguage,
            inviteCode: ctx?.inviteCode,
            studentEmail: ctx?.studentEmail,
          });
        } catch (err: any) {
          if (active) handleGoogleError(err, resolvedRole);
        } finally {
          googleAuthInFlightRef.current = false;
          if (active) setIsGoogleLoading(false);
        }
      }
    };
    void finishRedirect();
    return () => {
      active = false;
    };
  }, [completeGoogleSignIn, handleGoogleError, initialRole]);

  const handleGoogleAuth = async () => {
    if (googleAuthInFlightRef.current || isGoogleLoading || isSubmitting) {
      return;
    }
    googleAuthInFlightRef.current = true;
    setErrorMsg(null);
    setInfoMsg(null);
    setNeedsProfileAction(false);
    setShowRedirectFallback(false);
    setVerificationPendingEmail(null);
    setIsGoogleLoading(true);

    const redirectContext = buildGoogleRedirectContext();
    let keepLoadingForRedirect = false;

    try {
      const outcome = await signInWithFirebaseGoogleWithFallback({
        allowRedirectFallback: true,
        redirectContext,
      });

      if (outcome.status === 'redirecting') {
        keepLoadingForRedirect = true;
        setInfoMsg('Redirecting to Google Sign-In...');
        return;
      }

      if (outcome.status === 'cancelled') {
        setShowRedirectFallback(!isEmbeddedFrame());
        setInfoMsg('Google Sign-In was closed before finishing. You can try again anytime.');
        return;
      }

      if (outcome.status === 'blocked') {
        setShowRedirectFallback(!outcome.isEmbedded);
        setInfoMsg(
          outcome.isEmbedded
            ? 'Your browser blocked the Google Sign-In pop-up. Please allow pop-ups for this site and try again.'
            : 'Your browser blocked the Google Sign-In pop-up. Click "Use Redirect Sign-In" below to continue.'
        );
        return;
      }

      await completeGoogleSignIn(outcome.user, {
        expectedRole: selectedRole,
        mode: mode === 'REGISTER' ? 'REGISTER' : 'LOGIN',
        grade: selectedRole === 'STUDENT' ? grade : undefined,
        language,
        inviteCode: redirectContext.inviteCode,
        studentEmail: redirectContext.studentEmail,
      });
    } catch (err: any) {
      handleGoogleError(err, selectedRole);
    } finally {
      if (!keepLoadingForRedirect) {
        googleAuthInFlightRef.current = false;
        setIsGoogleLoading(false);
      }
    }
  };

  const handleGoogleRedirectFallback = async () => {
    if (googleAuthInFlightRef.current || isGoogleLoading || isSubmitting) {
      return;
    }
    googleAuthInFlightRef.current = true;
    setErrorMsg(null);
    setInfoMsg('Redirecting to Google Sign-In...');
    setShowRedirectFallback(false);
    setIsGoogleLoading(true);
    try {
      await signInWithFirebaseGoogleRedirect(buildGoogleRedirectContext());
    } catch (err: any) {
      googleAuthInFlightRef.current = false;
      setIsGoogleLoading(false);
      handleGoogleError(err, selectedRole);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setNeedsProfileAction(false);
    setIsSubmitting(true);

    try {
      if (mode === 'FORGOT') {
        await sendFirebasePasswordReset(email);
        soundService.playSuccessChime();
        setInfoMsg('Password reset link sent! Please check your email inbox.');
        return;
      }

      if (mode === 'BOOTSTRAP') {
        if (password !== confirmPassword) {
          setErrorMsg('Passwords do not match.');
          setIsSubmitting(false);
          return;
        }
        const res = await authService.bootstrapTeacher({
          name,
          email,
          password,
          language,
          setupCode: setupCode.trim() || undefined,
        });
        soundService.playSuccessChime();
        onAuthSuccess(res.user, res.redirectTo);
        return;
      }

      if (mode === 'LOGIN') {
        const identifier = email.trim();
        const looksLikeEmail = identifier.includes('@');

        // Username login (no @): verify directly via backend (supports both local and Firebase-backed accounts)
        if (!looksLikeEmail) {
          try {
            const res = await authService.login({
              identifier,
              password,
              expectedRole: selectedRole,
            });
            soundService.playSuccessChime();
            onAuthSuccess(res.user, res.redirectTo);
            return;
          } catch (uErr: any) {
            if (uErr?.emailVerificationRequired) {
              soundService.playTapSound();
              setVerificationPendingEmail(identifier);
              setErrorMsg('Please check your email to verify your account');
              return;
            }
            throw uErr;
          }
        }

        // Email login: try Firebase Email/Password first, falling back cleanly for legacy accounts
        try {
          const fbUser = await signInWithFirebaseEmail(identifier, password);
          const idToken = await fbUser.getIdToken(true);
          const res = await authService.loginWithFirebase({
            idToken,
            expectedRole: selectedRole,
          });
          if (res.user && res.redirectTo) {
            await firestoreService.syncAuthenticatedUser(
              fbUser,
              {
                name: res.user.name,
                role: res.user.role,
                status: res.user.status,
                photoURL: res.user.photoURL,
              },
              'password'
            );
            soundService.playSuccessChime();
            onAuthSuccess(res.user, res.redirectTo);
          }
          return;
        } catch (fbErr: any) {
          if (fbErr?.emailVerificationRequired) {
            soundService.playTapSound();
            setVerificationPendingEmail(identifier);
            setErrorMsg('Please check your email to verify your account');
            return;
          }
          const code = fbErr?.code || '';
          if (fbErr?.needsProfileSetup) {
            // Stay on Sign In mode and offer an explicit action button instead of auto-opening Register Teacher
            soundService.playTryAgainSound();
            setNeedsProfileAction(true);
            setErrorMsg(
              fbErr?.message ||
                (selectedRole === 'TEACHER'
                  ? 'No saved Class Teacher profile was found for this email. Click "Save Class Teacher Profile" below to link your verified email to your Teacher Dashboard.'
                  : 'No Foundation Gap account was found for this email. Click below to finish setup with your teacher-provided class code.')
            );
            setInfoMsg(null);
            return;
          }
          if (
            code === 'auth/user-not-found' ||
            code === 'auth/invalid-credential' ||
            code === 'auth/operation-not-allowed' ||
            fbErr?.status === 404
          ) {
            try {
              const legacyRes = await authService.login({
                identifier,
                email: identifier,
                password,
                expectedRole: selectedRole,
              });
              soundService.playSuccessChime();
              onAuthSuccess(legacyRes.user, legacyRes.redirectTo);
              return;
            } catch (legacyErr: any) {
              if (code === 'auth/operation-not-allowed') {
                throw legacyErr;
              }
              // Fall through to show the clearer error message
            }
          }
          throw fbErr;
        }
      }

      // REGISTER flow
      if (password.length < 8) {
        setErrorMsg('Password must be at least 8 characters long.');
        setIsSubmitting(false);
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match. Please re-enter carefully.');
        setIsSubmitting(false);
        return;
      }

      if (requiresInviteCode && !validatedInvite) {
        setErrorMsg('Please enter and verify your teacher-provided registration code first.');
        setIsSubmitting(false);
        return;
      }

      let fbUser;
      try {
        fbUser = await registerWithFirebaseEmail(email, password, name);
      } catch (fbRegErr: any) {
        if (fbRegErr?.code === 'auth/email-already-in-use') {
          // Prove ownership of the existing Firebase account with the entered password, then complete profile registration
          fbUser = await signInWithFirebaseEmail(email, password);
        } else if (fbRegErr?.code === 'auth/operation-not-allowed') {
          // Email/Password isn't enabled in Firebase Console yet — register securely via the app's backend auth store
          const fallbackRes = await authService.register({
            name: name.trim(),
            username: username.trim() || undefined,
            email: email.trim(),
            password,
            role: selectedRole,
            grade: selectedRole === 'STUDENT' ? grade : undefined,
            language,
            inviteCode: requiresInviteCode ? inviteCode.trim() || undefined : undefined,
            childIdentifier:
              requiresInviteCode && selectedRole === 'PARENT'
                ? studentEmail.trim() || undefined
                : undefined,
          });
          if (fallbackRes.pendingApproval) {
            soundService.playTapSound();
            setInfoMsg(
              fallbackRes.message ||
                'Your account request has been submitted and is awaiting administrator approval.'
            );
            setPassword('');
            setConfirmPassword('');
            setInviteCode('');
            return;
          }
          if (fallbackRes.user && fallbackRes.redirectTo) {
            soundService.playSuccessChime();
            onAuthSuccess(fallbackRes.user, fallbackRes.redirectTo);
          }
          return;
        } else {
          throw fbRegErr;
        }
      }

      const idToken = await fbUser.getIdToken(true);
      const res = await authService.registerWithFirebase({
        idToken,
        name: name.trim(),
        username: username.trim() || undefined,
        role: selectedRole,
        language,
        inviteCode: requiresInviteCode ? inviteCode.trim() || undefined : undefined,
        childIdentifier:
          requiresInviteCode && selectedRole === 'PARENT'
            ? studentEmail.trim() || undefined
            : undefined,
      });

      if (res.emailVerificationRequired) {
        soundService.playSuccessChime();
        setVerificationPendingEmail(email.trim());
        setInfoMsg('Please check your email to verify your account');
        setPassword('');
        setConfirmPassword('');
        return;
      }

      if (res.pendingApproval) {
        soundService.playTapSound();
        setInfoMsg(
          res.message ||
            'Your account request has been submitted and is awaiting administrator approval.'
        );
        setPassword('');
        setConfirmPassword('');
        setInviteCode('');
        return;
      }

      if (res.user && res.redirectTo) {
        await firestoreService.syncAuthenticatedUser(
          fbUser,
          {
            name: res.user.name,
            role: res.user.role,
            status: res.user.status,
            photoURL: res.user.photoURL,
          },
          'password'
        );
        soundService.playSuccessChime();
        onAuthSuccess(res.user, res.redirectTo);
      }
    } catch (err: any) {
      soundService.playTryAgainSound();
      setErrorMsg(friendlyFirebaseAuthError(err, 'Authentication failed. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[90vh] flex flex-col items-center justify-center px-4 py-8 relative overflow-hidden">
      <div className="absolute -top-24 -left-24 w-96 h-96 bg-[#d4e3ff] rounded-full mix-blend-multiply filter blur-3xl opacity-45 pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-[#96f89f] rounded-full mix-blend-multiply filter blur-3xl opacity-25 pointer-events-none" />

      <div className="w-full max-w-lg relative z-10 space-y-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              soundService.playTapSound();
              onBackToWelcome();
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-slate-200 shadow-xs text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <span className="material-symbols-outlined text-lg">arrow_back</span>
            <span>Back</span>
          </button>

          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Personal Learning GPS
          </span>
        </div>

        {accessDeniedNotice && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs sm:text-sm font-semibold flex items-start gap-2.5 shadow-xs">
            <span className="material-symbols-outlined text-amber-600 text-lg shrink-0">shield</span>
            <span>{accessDeniedNotice}</span>
          </div>
        )}

        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#e5eeff] shadow-xl space-y-5">
          {/* Header */}
          <div className="text-center space-y-1.5">
            <div className="w-14 h-14 rounded-2xl bg-[#dbe9ff] flex items-center justify-center text-3xl mx-auto shadow-xs">
              {mode === 'BOOTSTRAP' ? '🔑' : mode === 'FORGOT' ? '📧' : meta.icon}
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#005da7] tracking-tight">
              {mode === 'BOOTSTRAP'
                ? 'First-Time Class Teacher Setup'
                : mode === 'FORGOT'
                ? 'Reset Your Password'
                : mode === 'LOGIN'
                ? `${ROLE_DISPLAY_LABEL[selectedRole]} Sign In`
                : `Create ${ROLE_DISPLAY_LABEL[selectedRole]} Account`}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 font-medium">
              {mode === 'FORGOT'
                ? 'Enter your email address to receive a password reset link.'
                : mode === 'BOOTSTRAP'
                ? 'Claim the first authorized Class Teacher account.'
                : meta.description}
            </p>
          </div>

          {/* Role Selector Tabs */}
          {mode !== 'BOOTSTRAP' && mode !== 'FORGOT' && (
            <div className="grid grid-cols-3 gap-2 bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
              {(['STUDENT', 'PARENT', 'TEACHER'] as AccountRole[]).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => {
                    soundService.playTapSound();
                    setSelectedRole(role);
                    resetMessagesAndInvite(role);
                  }}
                  className={`py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex flex-col items-center gap-0.5 ${
                    selectedRole === role
                      ? 'bg-white text-slate-900 shadow-sm scale-[1.01]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="text-base leading-none">{ROLE_META[role].icon}</span>
                  <span>{role === 'TEACHER' ? 'Teacher' : ROLE_DISPLAY_LABEL[role]}</span>
                </button>
              ))}
            </div>
          )}

          {/* Mode Switcher */}
          {mode !== 'BOOTSTRAP' && mode !== 'FORGOT' && (
            <div className="flex border-b border-slate-200 text-xs sm:text-sm font-bold">
              <button
                type="button"
                onClick={() => {
                  soundService.playTapSound();
                  setMode('LOGIN');
                  resetMessagesAndInvite();
                }}
                className={`flex-1 pb-2.5 border-b-2 transition-colors cursor-pointer ${
                  mode === 'LOGIN'
                    ? 'border-[#005da7] text-[#005da7]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  soundService.playTapSound();
                  setMode('REGISTER');
                  resetMessagesAndInvite();
                }}
                className={`flex-1 pb-2.5 border-b-2 transition-colors cursor-pointer ${
                  mode === 'REGISTER'
                    ? 'border-[#005da7] text-[#005da7]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {selectedRole === 'TEACHER' ? 'Register Teacher' : `Register ${ROLE_DISPLAY_LABEL[selectedRole]}`}
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm font-semibold space-y-2.5">
              <div className="flex items-start gap-2">
                <span className="material-symbols-outlined text-lg shrink-0">error</span>
                <span>{errorMsg}</span>
              </div>
              {needsProfileAction && mode === 'LOGIN' && (
                <div className="space-y-2 pt-1 border-t border-red-200/70">
                  <p className="text-[11px] font-medium text-red-800/90 leading-relaxed">
                    {selectedRole === 'TEACHER'
                      ? 'Before saving, Foundation Gap searches all existing profiles by your verified Firebase UID and normalized email (local store, Cloud Firestore /users and /teachers). If an existing Class Teacher profile is found, it restores and links that account without creating a duplicate or overwriting your data. If no profile exists anywhere, continuing creates a new Class Teacher account.'
                      : 'Before saving, Foundation Gap checks existing profiles by your verified Firebase UID and normalized email. If found, it restores your existing account without creating a duplicate.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      soundService.playTapSound();
                      setMode('REGISTER');
                      setNeedsProfileAction(false);
                      setErrorMsg(null);
                      setInfoMsg(
                        selectedRole === 'TEACHER'
                          ? 'Enter your full name and existing password below. If an existing Teacher profile matches your verified UID or email, we restore it without overwriting; otherwise, this creates a new Class Teacher account saved to Cloud Firestore.'
                          : 'Enter your full name, password, and teacher-provided class code below to finish setting up your profile.'
                      );
                    }}
                    className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black cursor-pointer transition-colors"
                  >
                    {selectedRole === 'TEACHER'
                      ? 'Save Class Teacher Profile'
                      : `Finish ${ROLE_DISPLAY_LABEL[selectedRole]} Registration`}
                  </button>
                </div>
              )}
            </div>
          )}

          {infoMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-semibold flex items-start gap-2">
              <span className="material-symbols-outlined text-lg shrink-0">check_circle</span>
              <span>{infoMsg}</span>
            </div>
          )}

          {/* Compact Email Verification Notice */}
          {verificationPendingEmail && (
            <div className="px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
              <span className="font-bold">Please check your email to verify your account</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isResending}
                  onClick={() => void handleResendVerification()}
                  className="font-black text-[#005da7] hover:underline cursor-pointer disabled:opacity-60"
                >
                  {isResending ? 'Sending...' : 'Resend Verification Email'}
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  disabled={isCheckingVerified}
                  onClick={() => void handleCheckVerifiedAndSignIn()}
                  className="font-bold text-emerald-700 hover:underline cursor-pointer disabled:opacity-60"
                >
                  {isCheckingVerified ? 'Checking...' : 'Sign In'}
                </button>
              </div>
            </div>
          )}

          {/* Continue with Google */}
          {mode !== 'BOOTSTRAP' && mode !== 'FORGOT' && !verificationPendingEmail && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={handleGoogleAuth}
                disabled={isGoogleLoading || isSubmitting}
                className="w-full py-3 px-4 rounded-2xl bg-white hover:bg-slate-50 active:scale-[0.99] border-2 border-slate-200 hover:border-slate-300 shadow-xs text-slate-800 font-bold text-sm sm:text-base flex items-center justify-center gap-3 transition-all cursor-pointer disabled:opacity-60"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                <span>{isGoogleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
              </button>

              {showRedirectFallback && (
                <button
                  type="button"
                  onClick={() => void handleGoogleRedirectFallback()}
                  disabled={isGoogleLoading || isSubmitting}
                  className="w-full py-2 px-4 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#005da7] text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                >
                  Having pop-up trouble? Use Redirect Sign-In instead
                </button>
              )}

              <div className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <div className="flex-1 h-px bg-slate-200" />
                <span>or continue with email</span>
                <div className="flex-1 h-px bg-slate-200" />
              </div>
            </div>
          )}

          {/* Main Form */}
          {!verificationPendingEmail && (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Step 1: Required Common Class Registration Code for Students & Parents */}
              {requiresInviteCode && (
                <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200 space-y-2.5">
                  <label className="block text-xs font-black text-indigo-900 uppercase tracking-wider">
                    Class Registration Code *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={inviteCode}
                      onChange={(e) => {
                        setInviteCode(e.target.value.toUpperCase());
                        if (validatedInvite) setValidatedInvite(null);
                      }}
                      placeholder="e.g., CLASS5A-2026"
                      className="flex-1 px-3.5 py-2.5 bg-white border-2 border-indigo-200 rounded-xl font-mono text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      type="button"
                      disabled={isValidatingCode || !inviteCode.trim()}
                      onClick={() => void handleValidateInvite()}
                      className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-xl cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      {isValidatingCode ? 'Checking...' : 'Verify Code'}
                    </button>
                  </div>

                  {validatedInvite ? (
                    <div className="p-3 rounded-xl bg-white border border-emerald-200 text-xs space-y-1">
                      <p className="font-black text-emerald-700">✓ Class Code Verified</p>
                      <p className="text-slate-700">
                        Class Teacher: <strong>{validatedInvite.teacherName}</strong>
                      </p>
                      <p className="text-slate-700">
                        Class &amp; Section: <strong>{validatedInvite.grade} • Section {validatedInvite.section}</strong>
                      </p>
                    </div>
                  ) : (
                    <p className="text-[11px] text-indigo-800/80 font-medium">
                      Enter the common class registration code shared by your Class Teacher.
                    </p>
                  )}

                  {selectedRole === 'PARENT' && (
                    <div className="pt-2 border-t border-indigo-200/70">
                      <label className="block text-[11px] font-black text-indigo-900 uppercase tracking-wider mb-1">
                        Child&apos;s Email or Username <span className="normal-case font-semibold text-indigo-700">(to link automatically)</span>
                      </label>
                      <input
                        type="text"
                        value={studentEmail}
                        onChange={(e) => setStudentEmail(e.target.value)}
                        placeholder="Enter your child’s email or username"
                        className="w-full px-3.5 py-2.5 bg-white border-2 border-indigo-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  )}
                </div>
              )}

              {(mode === 'REGISTER' || mode === 'BOOTSTRAP') && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter full name"
                      className={`w-full px-4 py-3 bg-[#f8f9ff] border-2 border-[#dbe9ff] rounded-2xl text-sm font-semibold text-slate-900 focus:outline-none ${meta.ring}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Username <span className="text-slate-400 normal-case">(optional)</span>
                    </label>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g., aarav5a"
                      className={`w-full px-4 py-3 bg-[#f8f9ff] border-2 border-[#dbe9ff] rounded-2xl text-sm font-semibold text-slate-900 focus:outline-none ${meta.ring}`}
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  {mode === 'LOGIN' ? 'Email Address or Username' : 'Email Address'}
                </label>
                <input
                  type={mode === 'LOGIN' ? 'text' : 'email'}
                  required
                  autoComplete={mode === 'LOGIN' ? 'username' : 'email'}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={mode === 'LOGIN' ? 'Enter email address or username' : 'you@example.com'}
                  className={`w-full px-4 py-3 bg-[#f8f9ff] border-2 border-[#dbe9ff] rounded-2xl text-sm font-semibold text-slate-900 focus:outline-none ${meta.ring}`}
                />
              </div>

              {mode !== 'FORGOT' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Password {mode !== 'LOGIN' && <span className="text-slate-400 normal-case">(min 8 chars)</span>}
                    </label>
                    {mode === 'LOGIN' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('FORGOT');
                          setErrorMsg(null);
                          setInfoMsg(null);
                        }}
                        className="text-xs font-bold text-[#005da7] hover:underline cursor-pointer"
                      >
                        Forgot Password?
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    required
                    minLength={mode === 'LOGIN' ? 1 : 8}
                    autoComplete={mode === 'LOGIN' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className={`w-full px-4 py-3 bg-[#f8f9ff] border-2 border-[#dbe9ff] rounded-2xl text-sm font-semibold text-slate-900 focus:outline-none ${meta.ring}`}
                  />
                </div>
              )}

              {(mode === 'REGISTER' || mode === 'BOOTSTRAP') && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className={`w-full px-4 py-3 bg-[#f8f9ff] border-2 border-[#dbe9ff] rounded-2xl text-sm font-semibold text-slate-900 focus:outline-none ${meta.ring}`}
                  />
                </div>
              )}

              {mode === 'REGISTER' && selectedRole === 'STUDENT' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Class &amp; Section (from code)
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={
                        validatedInvite
                          ? `${validatedInvite.grade} • Section ${validatedInvite.section}`
                          : 'Verify code above'
                      }
                      className="w-full px-3.5 py-3 bg-slate-100 border-2 border-slate-200 rounded-2xl text-sm font-bold text-slate-600 cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Language
                    </label>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as 'English' | 'Hindi')}
                      className="w-full px-3.5 py-3 bg-[#f8f9ff] border-2 border-[#dbe9ff] rounded-2xl text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#005da7]"
                    >
                      <option value="English">English</option>
                      <option value="Hindi">हिंदी (Hindi)</option>
                    </select>
                  </div>
                </div>
              )}

              {mode === 'BOOTSTRAP' && setupStatus?.requiresSetupCode && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Admin Setup Code
                  </label>
                  <input
                    type="password"
                    required
                    value={setupCode}
                    onChange={(e) => setSetupCode(e.target.value)}
                    placeholder="Enter configured setup code"
                    className="w-full px-4 py-3 bg-[#f8f9ff] border-2 border-amber-200 rounded-2xl text-sm font-semibold text-slate-900 focus:outline-none focus:border-amber-600"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || (requiresInviteCode && !validatedInvite)}
                className={`w-full py-3.5 text-white font-bold text-base rounded-2xl shadow-md border-b-4 transition-all cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2 ${
                  mode === 'BOOTSTRAP'
                    ? 'bg-amber-600 hover:bg-amber-700 border-amber-900'
                    : meta.accent
                }`}
              >
                <span>
                  {isSubmitting
                    ? 'Please wait...'
                    : mode === 'FORGOT'
                    ? 'Send Reset Link'
                    : mode === 'BOOTSTRAP'
                    ? 'Create First Class Teacher Account'
                    : mode === 'LOGIN'
                    ? `Sign In as ${ROLE_DISPLAY_LABEL[selectedRole]}`
                    : `Create ${ROLE_DISPLAY_LABEL[selectedRole]} Account`}
                </span>
                <span className="material-symbols-outlined text-xl">arrow_forward</span>
              </button>
            </form>
          )}

          {mode === 'FORGOT' && (
            <button
              type="button"
              onClick={() => {
                setMode('LOGIN');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className="w-full text-center text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              ← Back to Sign In
            </button>
          )}

          {setupStatus?.needsTeacherBootstrap && mode !== 'BOOTSTRAP' && mode !== 'FORGOT' && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs text-amber-950">
                <p className="font-bold">Setting up for the first time?</p>
                <p className="text-amber-800">No Class Teacher account exists yet.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMode('BOOTSTRAP');
                  setSelectedRole('TEACHER');
                  resetMessagesAndInvite();
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                First-Time Teacher Setup
              </button>
            </div>
          )}

          {mode === 'BOOTSTRAP' && (
            <button
              type="button"
              onClick={() => {
                setMode('LOGIN');
                setSelectedRole('TEACHER');
                resetMessagesAndInvite();
              }}
              className="w-full text-center text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              ← Back to Sign In
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

import { getClientDeviceInfo } from './deviceInfo';
import { getFirebaseIdTokenHeader } from './firebase';

export type AccountRole = 'STUDENT' | 'PARENT' | 'TEACHER';
export type AccountStatus = 'ACTIVE' | 'PENDING' | 'REJECTED';

export interface ParentChildTeacherMapping {
  studentId: string;
  studentUid?: string;
  studentName: string;
  grade?: 'Class 3' | 'Class 4' | 'Class 5';
  section?: string;
  teacherId: string | null;
  teacherUid?: string;
  teacherName?: string;
  linkedAt: string;
  updatedAt: string;
}

export interface AuthUser {
  id: string;
  firebaseUid?: string;
  username?: string;
  name: string;
  email: string;
  phone?: string;
  photoURL?: string;
  authProvider?: 'password' | 'google.com';
  emailVerified?: boolean;
  registrationStatus?: 'INVITED' | 'PENDING_VERIFICATION' | 'ACTIVE' | 'REVOKED';
  inviteId?: string;
  role: AccountRole;
  status: AccountStatus;
  isAdmin?: boolean;
  grade?: 'Class 3' | 'Class 4' | 'Class 5';
  section?: string;
  language?: 'English' | 'Hindi';
  assignedTeacherId?: string;
  assignedTeacherUid?: string;
  assignedTeacherName?: string;
  assignedTeacherAssignedAt?: string;
  assignedTeacherAssignedBy?: string;
  linkedParentIds?: string[];
  linkedTeacherIds?: string[];
  childTeacherMappings?: ParentChildTeacherMapping[];
  linkedStudentIds: string[];
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
}

export interface AdminAssignmentsOverview {
  teachers: AuthUser[];
  students: AuthUser[];
  parents: AuthUser[];
  assignments: Array<{
    studentId: string;
    studentUid?: string;
    studentName: string;
    grade: 'Class 3' | 'Class 4' | 'Class 5';
    section?: string;
    teacherId: string;
    teacherUid?: string;
    teacherName: string;
    assignedAt: string;
    assignedBy: string;
    updatedAt: string;
  }>;
  parentLinks: Array<{
    id: string;
    parentId: string;
    parentUid?: string;
    parentName: string;
    studentId: string;
    studentUid?: string;
    studentName: string;
    teacherId: string | null;
    teacherUid?: string;
    teacherName?: string;
    grade?: 'Class 3' | 'Class 4' | 'Class 5';
    section?: string;
    linkedAt: string;
    linkedBy: string;
    updatedAt: string;
  }>;
}

export interface SetupStatus {
  needsTeacherBootstrap: boolean;
  inviteCodesConfigured: {
    teacher: boolean;
    parent: boolean;
  };
  requiresSetupCode: boolean;
}

export type InviteRole = 'STUDENT' | 'PARENT';
export type InviteStatus = 'UNUSED' | 'PENDING_VERIFICATION' | 'ACTIVE' | 'EXPIRED' | 'REVOKED';

export interface RegistrationInvite {
  id: string;
  slotGroupId: string;
  code: string;
  codePreview: string;
  role: InviteRole;
  teacherId: string;
  teacherUid?: string;
  teacherName: string;
  studentName: string;
  grade: 'Class 3' | 'Class 4' | 'Class 5';
  section: string;
  intendedName: string;
  intendedEmail?: string;
  linkedStudentId?: string;
  status: InviteStatus;
  expiresAt: string;
  claimedByEmail?: string;
  activatedAt?: string;
  revokedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherClassCode {
  id: string;
  teacherId: string;
  teacherUid?: string;
  teacherName: string;
  code: string;
  grade: 'Class 3' | 'Class 4' | 'Class 5';
  section: string;
  isActive: boolean;
  isLocked?: boolean;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
  deactivatedAt?: string;
}

export interface ValidatedInviteMeta {
  id: string;
  role: InviteRole;
  isCommonCode?: boolean;
  studentName: string;
  intendedName: string;
  grade: 'Class 3' | 'Class 4' | 'Class 5';
  section: string;
  teacherName: string;
  expiresAt: string;
  emailHint?: string;
}

export const ROLE_DASHBOARD_PATH: Record<AccountRole, string> = {
  STUDENT: '/student',
  PARENT: '/parent',
  TEACHER: '/teacher',
};

export const ROLE_DISPLAY_LABEL: Record<AccountRole, string> = {
  STUDENT: 'Student',
  PARENT: 'Parent',
  TEACHER: 'Class Teacher',
};

const CSRF_HEADER = { 'X-Requested-With': 'LearningGPS' };

async function authFetch(url: string, init?: RequestInit) {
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

class AuthService {
  public async getSetupStatus(): Promise<SetupStatus> {
    const res = await authFetch('/api/auth/setup-status');
    if (res.ok) return res.data as SetupStatus;
    return {
      needsTeacherBootstrap: false,
      inviteCodesConfigured: { teacher: false, parent: false },
      requiresSetupCode: false,
    };
  }

  public async getCurrentSession(): Promise<{ authenticated: boolean; user: AuthUser | null }> {
    const res = await authFetch('/api/auth/me');
    if (res.ok && res.data?.authenticated && res.data?.user) {
      return { authenticated: true, user: res.data.user as AuthUser };
    }
    return { authenticated: false, user: null };
  }

  public async restoreSessionFromFirebase(
    idToken: string
  ): Promise<{ authenticated: boolean; user: AuthUser | null }> {
    const res = await authFetch('/api/auth/firebase-restore-session', {
      method: 'POST',
      headers: {
        'X-Firebase-Id-Token': idToken,
      },
      body: JSON.stringify({ idToken }),
    });
    if (res.ok && res.data?.authenticated && res.data?.user) {
      return { authenticated: true, user: res.data.user as AuthUser };
    }
    return { authenticated: false, user: null };
  }

  public async login(params: {
    identifier?: string;
    email?: string;
    username?: string;
    password: string;
    expectedRole: AccountRole;
  }): Promise<{ user: AuthUser; redirectTo: string; emailVerificationRequired?: boolean }> {
    const device = getClientDeviceInfo();
    const res = await authFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        ...params,
        identifier: params.identifier || params.email || params.username || '',
        deviceType: device.deviceType,
        browser: device.browser,
      }),
    });
    if (!res.ok) {
      const err: any = new Error(res.data?.error || 'Login failed. Please check your credentials.');
      err.status = res.status;
      err.emailVerificationRequired = Boolean(res.data?.emailVerificationRequired);
      throw err;
    }
    return {
      user: res.data.user as AuthUser,
      redirectTo: res.data.redirectTo || ROLE_DASHBOARD_PATH[res.data.user.role as AccountRole],
    };
  }

  public async loginWithGoogle(params: {
    idToken: string;
    expectedRole: AccountRole;
    mode?: 'LOGIN' | 'REGISTER';
    grade?: 'Class 3' | 'Class 4' | 'Class 5';
    language?: 'English' | 'Hindi';
    inviteCode?: string;
    studentEmail?: string;
    childIdentifier?: string;
  }): Promise<{
    pendingApproval: boolean;
    isNewAccount?: boolean;
    message?: string;
    user?: AuthUser;
    redirectTo?: string;
  }> {
    const device = getClientDeviceInfo();
    const res = await authFetch('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({
        ...params,
        deviceType: device.deviceType,
        browser: device.browser,
      }),
    });
    if (!res.ok) {
      const err: any = new Error(res.data?.error || 'Google sign-in failed. Please try again.');
      err.status = res.status;
      err.needsProfileSetup = Boolean(res.data?.needsProfileSetup);
      err.actualRole = res.data?.actualRole;
      throw err;
    }
    return {
      pendingApproval: Boolean(res.data?.pendingApproval),
      isNewAccount: Boolean(res.data?.isNewAccount),
      message: res.data?.message,
      user: res.data?.user as AuthUser | undefined,
      redirectTo:
        res.data?.redirectTo ||
        (res.data?.user?.role ? ROLE_DASHBOARD_PATH[res.data.user.role as AccountRole] : undefined),
    };
  }

  public async register(params: {
    name: string;
    username?: string;
    email: string;
    password: string;
    role: AccountRole;
    grade?: 'Class 3' | 'Class 4' | 'Class 5';
    language?: 'English' | 'Hindi';
    inviteCode?: string;
    studentEmail?: string;
    childIdentifier?: string;
  }): Promise<{
    pendingApproval: boolean;
    message?: string;
    user?: AuthUser;
    redirectTo?: string;
  }> {
    const res = await authFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      throw new Error(res.data?.error || 'Registration failed.');
    }
    return {
      pendingApproval: Boolean(res.data?.pendingApproval),
      message: res.data?.message,
      user: res.data?.user as AuthUser | undefined,
      redirectTo: res.data?.redirectTo,
    };
  }

  public async bootstrapTeacher(params: {
    name: string;
    email: string;
    password: string;
    language?: 'English' | 'Hindi';
    setupCode?: string;
  }): Promise<{ user: AuthUser; redirectTo: string }> {
    const res = await authFetch('/api/auth/bootstrap-teacher', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      throw new Error(res.data?.error || 'Could not create initial Class Teacher account.');
    }
    return {
      user: res.data.user as AuthUser,
      redirectTo: res.data.redirectTo || '/teacher',
    };
  }

  public async logout(): Promise<void> {
    await authFetch('/api/auth/logout', { method: 'POST' });
  }

  public async updatePreferences(updates: {
    language?: 'English' | 'Hindi';
    grade?: 'Class 3' | 'Class 4' | 'Class 5';
    name?: string;
    phone?: string;
  }): Promise<AuthUser | null> {
    const res = await authFetch('/api/auth/preferences', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    if (res.ok && res.data?.user) {
      return res.data.user as AuthUser;
    }
    return null;
  }

  // Class Teacher Admin endpoints
  public async getAllUsers(): Promise<AuthUser[]> {
    const res = await authFetch('/api/auth/admin/users');
    if (!res.ok) throw new Error(res.data?.error || 'Access denied.');
    return (res.data?.users || []) as AuthUser[];
  }

  public async getPendingUsers(): Promise<AuthUser[]> {
    const res = await authFetch('/api/auth/admin/pending');
    if (!res.ok) throw new Error(res.data?.error || 'Access denied.');
    return (res.data?.pending || []) as AuthUser[];
  }

  public async approveUser(userId: string): Promise<AuthUser> {
    const res = await authFetch('/api/auth/admin/approve', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
    if (!res.ok) throw new Error(res.data?.error || 'Could not approve user.');
    return res.data.user as AuthUser;
  }

  public async rejectUser(userId: string, reason?: string): Promise<AuthUser> {
    const res = await authFetch('/api/auth/admin/reject', {
      method: 'POST',
      body: JSON.stringify({ userId, reason }),
    });
    if (!res.ok) throw new Error(res.data?.error || 'Could not reject user.');
    return res.data.user as AuthUser;
  }

  public async createAuthorizedUser(params: {
    name: string;
    email: string;
    password: string;
    role: AccountRole;
    grade?: 'Class 3' | 'Class 4' | 'Class 5';
    section?: string;
    assignedTeacherId?: string;
    language?: 'English' | 'Hindi';
  }): Promise<AuthUser> {
    const res = await authFetch('/api/auth/admin/create-user', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (!res.ok) throw new Error(res.data?.error || 'Could not create account.');
    return res.data.user as AuthUser;
  }

  public async getAdminUsersWithMeta(): Promise<{ users: AuthUser[]; isAdmin: boolean }> {
    const res = await authFetch('/api/auth/admin/users');
    if (!res.ok) throw new Error(res.data?.error || 'Access denied.');
    return {
      users: (res.data?.users || []) as AuthUser[],
      isAdmin: Boolean(res.data?.isAdmin),
    };
  }

  public async getAdminAssignments(): Promise<AdminAssignmentsOverview> {
    const res = await authFetch('/api/admin/assignments');
    if (!res.ok) throw new Error(res.data?.error || 'Administrator access required.');
    return res.data as AdminAssignmentsOverview;
  }

  public async assignStudentToTeacher(params: {
    studentId: string;
    teacherId: string;
    section?: string;
  }): Promise<{ student: AuthUser; assignment: any; updatedParentsCount: number }> {
    const res = await authFetch('/api/admin/assign-student', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (!res.ok) throw new Error(res.data?.error || 'Could not assign student to teacher.');
    return res.data;
  }

  public async transferStudentToTeacher(params: {
    studentId: string;
    teacherId: string;
    section?: string;
  }): Promise<{ student: AuthUser; assignment: any; updatedParentsCount: number }> {
    const res = await authFetch('/api/admin/transfer-student', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (!res.ok) throw new Error(res.data?.error || 'Could not transfer student.');
    return res.data;
  }

  public async getStudentMyTeacher(): Promise<{
    assigned: boolean;
    teacherName: string | null;
    teacherUid: string | null;
    grade: 'Class 3' | 'Class 4' | 'Class 5';
    section: string | null;
  }> {
    const res = await authFetch('/api/student/my-teacher');
    if (!res.ok) throw new Error(res.data?.error || 'Could not load assigned teacher.');
    return res.data;
  }

  public async getStudentMyProfileDetails(): Promise<{
    studentId: string;
    firebaseUid: string | null;
    username: string | null;
    grade: 'Class 3' | 'Class 4' | 'Class 5';
    section: string | null;
    assignedTeacher: { id: string | null; uid: string | null; name: string } | null;
    linkedParents: Array<{ id: string; username?: string | null; name: string; email: string; status: string }>;
  }> {
    const res = await authFetch('/api/student/my-profile-details');
    if (!res.ok) throw new Error(res.data?.error || 'Could not load student profile details.');
    return res.data;
  }

  public async getParentMyProfileDetails(): Promise<{
    parentId: string;
    firebaseUid: string | null;
    username: string | null;
    phone: string | null;
    photoURL: string | null;
    section: string | null;
    assignedTeacher: { id: string | null; uid: string | null; name: string } | null;
    linkedChildren: Array<{
      id: string;
      uid: string | null;
      username?: string | null;
      name: string;
      email: string;
      grade: string | null;
      section: string | null;
      status: string;
      assignedTeacherName: string | null;
      assignedTeacherUid: string | null;
    }>;
    pendingLinkRequestsCount: number;
  }> {
    const res = await authFetch('/api/parent/my-profile-details');
    if (!res.ok) throw new Error(res.data?.error || 'Could not load parent profile details.');
    return res.data;
  }

  public async getTeacherMyProfileDetails(): Promise<{
    teacherId: string;
    firebaseUid: string | null;
    username: string | null;
    phone: string | null;
    photoURL: string | null;
    isAdmin: boolean;
    grade: string | null;
    section: string | null;
    classCode: { code: string; grade: string; section: string; isActive: boolean; isLocked?: boolean } | null;
    assignedStudents: Array<{
      id: string;
      uid: string | null;
      username?: string | null;
      name: string;
      email: string;
      grade: string | null;
      section: string | null;
      status: string;
      parents: Array<{ id: string; username?: string | null; name: string; email: string }>;
    }>;
    linkedParentsCount: number;
  }> {
    const res = await authFetch('/api/teacher/my-profile-details');
    if (!res.ok) throw new Error(res.data?.error || 'Could not load teacher profile details.');
    return res.data;
  }

  public async linkParentToStudent(parentId: string, studentEmailOrId: string): Promise<any> {
    const res = await authFetch('/api/auth/admin/link-parent', {
      method: 'POST',
      body: JSON.stringify({ parentId, studentEmailOrId }),
    });
    if (!res.ok) throw new Error(res.data?.error || 'Could not link parent to student.');
    return res.data;
  }

  public async unlinkParentFromStudent(parentId: string, studentId: string): Promise<void> {
    const res = await authFetch('/api/auth/admin/unlink-parent', {
      method: 'POST',
      body: JSON.stringify({ parentId, studentId }),
    });
    if (!res.ok) throw new Error(res.data?.error || 'Could not unlink student.');
  }

  public async getTeacherLinkRequests(): Promise<any[]> {
    const res = await authFetch('/api/teacher/link-requests');
    if (!res.ok) throw new Error(res.data?.error || 'Could not load link requests.');
    return res.data?.requests || [];
  }

  public async approveLinkRequest(requestId: string): Promise<any> {
    const res = await authFetch(`/api/teacher/link-requests/${encodeURIComponent(requestId)}/approve`, {
      method: 'POST',
    });
    if (!res.ok) throw new Error(res.data?.error || 'Could not approve link request.');
    return res.data;
  }

  public async declineLinkRequest(requestId: string): Promise<any> {
    const res = await authFetch(`/api/teacher/link-requests/${encodeURIComponent(requestId)}/decline`, {
      method: 'POST',
    });
    if (!res.ok) throw new Error(res.data?.error || 'Could not decline link request.');
    return res.data;
  }

  public async getMyNotifications(): Promise<{
    notifications: Array<{
      id: string;
      notificationId: string;
      recipientUid: string;
      recipientRole: 'TEACHER' | 'PARENT' | 'STUDENT';
      senderUid: string;
      senderName: string;
      senderRole: 'TEACHER' | 'PARENT' | 'STUDENT';
      type: 'NEW_REQUEST' | 'REQUEST_REPLY' | 'REQUEST_RESOLVED' | 'TEACHER_UPDATE' | 'STUDENT_ALERT' | 'SYSTEM_LINK';
      title: string;
      body: string;
      relatedRequestId?: string;
      relatedLinkRequestId?: string;
      relatedStudentUid?: string;
      relatedStudentName?: string;
      isRead: boolean;
      createdAt: string;
      readAt?: string;
    }>;
    unreadCount: number;
  }> {
    const res = await authFetch('/api/notifications/me');
    if (!res.ok) {
      return { notifications: [], unreadCount: 0 };
    }
    return {
      notifications: Array.isArray(res.data?.notifications) ? res.data.notifications : [],
      unreadCount: Number(res.data?.unreadCount) || 0,
    };
  }

  public async markServerNotificationRead(notificationId: string): Promise<void> {
    await authFetch(`/api/notifications/${encodeURIComponent(notificationId)}/read`, {
      method: 'POST',
    });
  }

  public async markAllServerNotificationsRead(): Promise<void> {
    await authFetch('/api/notifications/read-all', {
      method: 'POST',
    });
  }

  public async getTeacherDashboard(): Promise<any> {
    const res = await authFetch('/api/teacher/dashboard');
    if (!res.ok) throw new Error(res.data?.error || 'Could not load classroom data.');
    return res.data;
  }

  // Parent endpoints
  public async getParentChildren(): Promise<any[]> {
    const res = await authFetch('/api/parent/children');
    if (!res.ok) throw new Error(res.data?.error || 'Could not load linked student data.');
    return res.data?.children || [];
  }

  public async getParentLinkRequests(): Promise<any[]> {
    const res = await authFetch('/api/parent/link-requests');
    if (!res.ok) throw new Error(res.data?.error || 'Could not load your link requests.');
    return res.data?.requests || [];
  }

  public async parentLinkChildByEmail(studentEmail: string): Promise<{ message: string; pendingApproval: boolean }> {
    const res = await authFetch('/api/parent/link-child', {
      method: 'POST',
      body: JSON.stringify({ studentEmail }),
    });
    if (!res.ok) throw new Error(res.data?.error || 'Could not submit link request.');
    return {
      pendingApproval: Boolean(res.data?.pendingApproval),
      message:
        res.data?.message ||
        'Your request has been submitted for Class Teacher verification and approval.',
    };
  }

  // Teacher-controlled registration invitations & Firebase email/password auth
  public async validateInviteCode(
    code: string,
    expectedRole?: InviteRole
  ): Promise<ValidatedInviteMeta> {
    const res = await authFetch('/api/auth/invitations/validate', {
      method: 'POST',
      body: JSON.stringify({ code, expectedRole }),
    });
    if (!res.ok || !res.data?.valid || !res.data?.invite) {
      throw new Error(res.data?.error || 'Invalid registration code.');
    }
    return res.data.invite as ValidatedInviteMeta;
  }

  public async registerWithFirebase(params: {
    idToken: string;
    name: string;
    username?: string;
    role: AccountRole;
    language?: 'English' | 'Hindi';
    inviteCode?: string;
    childIdentifier?: string;
  }): Promise<{
    emailVerificationRequired: boolean;
    pendingApproval: boolean;
    isNewAccount?: boolean;
    restoredExisting?: boolean;
    message?: string;
    user?: AuthUser;
    redirectTo?: string;
  }> {
    const res = await authFetch('/api/auth/firebase-register', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      throw new Error(res.data?.error || 'Could not complete registration.');
    }
    return {
      emailVerificationRequired: Boolean(res.data?.emailVerificationRequired),
      pendingApproval: Boolean(res.data?.pendingApproval),
      isNewAccount: Boolean(res.data?.isNewAccount),
      restoredExisting: Boolean(res.data?.restoredExisting),
      message: res.data?.message,
      user: res.data?.user as AuthUser | undefined,
      redirectTo: res.data?.redirectTo,
    };
  }

  public async loginWithFirebase(params: {
    idToken: string;
    expectedRole: AccountRole;
  }): Promise<{
    user?: AuthUser;
    redirectTo?: string;
    emailVerificationRequired?: boolean;
  }> {
    const device = getClientDeviceInfo();
    const res = await authFetch('/api/auth/firebase-login', {
      method: 'POST',
      body: JSON.stringify({
        ...params,
        deviceType: device.deviceType,
        browser: device.browser,
      }),
    });
    if (!res.ok) {
      const err: any = new Error(res.data?.error || 'Sign-in failed.');
      err.status = res.status;
      err.emailVerificationRequired = Boolean(res.data?.emailVerificationRequired);
      err.needsProfileSetup = Boolean(res.data?.needsProfileSetup);
      throw err;
    }
    return {
      user: res.data.user as AuthUser,
      redirectTo: res.data.redirectTo || ROLE_DASHBOARD_PATH[res.data.user.role as AccountRole],
    };
  }

  public async listTeacherInvitations(): Promise<RegistrationInvite[]> {
    const res = await authFetch('/api/teacher/invitations');
    if (!res.ok) throw new Error(res.data?.error || 'Could not load invitations.');
    return (res.data?.invitations || []) as RegistrationInvite[];
  }

  public async createTeacherInvitations(params: {
    studentName?: string;
    grade?: 'Class 3' | 'Class 4' | 'Class 5';
    section?: string;
    studentEmail?: string;
    studentCustomCode?: string;
    parentName?: string;
    parentEmail?: string;
    parentCustomCode?: string;
    existingStudentId?: string;
    customCode?: string;
    ttlDays?: number;
  }): Promise<{
    studentInvite?: RegistrationInvite;
    parentInvite?: RegistrationInvite | null;
  }> {
    const res = await authFetch('/api/teacher/invitations', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (!res.ok) throw new Error(res.data?.error || 'Could not generate registration code.');
    return {
      studentInvite: res.data?.studentInvite,
      parentInvite: res.data?.parentInvite || null,
    };
  }

  public async regenerateTeacherInvite(
    inviteId: string,
    ttlDays = 7
  ): Promise<RegistrationInvite> {
    const res = await authFetch(`/api/teacher/invitations/${encodeURIComponent(inviteId)}/regenerate`, {
      method: 'POST',
      body: JSON.stringify({ ttlDays }),
    });
    if (!res.ok) throw new Error(res.data?.error || 'Could not regenerate code.');
    return res.data.invite as RegistrationInvite;
  }

  public async revokeTeacherInvite(inviteId: string): Promise<RegistrationInvite> {
    const res = await authFetch(`/api/teacher/invitations/${encodeURIComponent(inviteId)}/revoke`, {
      method: 'POST',
    });
    if (!res.ok) throw new Error(res.data?.error || 'Could not revoke code.');
    return res.data.invite as RegistrationInvite;
  }

  public async getTeacherClassCode(): Promise<{
    classCode: TeacherClassCode | null;
    registeredStudentsCount: number;
    registeredParentsCount: number;
  }> {
    const res = await authFetch('/api/teacher/class-code');
    if (!res.ok) throw new Error(res.data?.error || 'Could not load class registration code.');
    return {
      classCode: (res.data?.classCode as TeacherClassCode) || null,
      registeredStudentsCount: Number(res.data?.registeredStudentsCount) || 0,
      registeredParentsCount: Number(res.data?.registeredParentsCount) || 0,
    };
  }

  public async saveTeacherClassCode(params: {
    grade: 'Class 3' | 'Class 4' | 'Class 5';
    section: string;
    customCode?: string;
    regenerate?: boolean;
  }): Promise<TeacherClassCode> {
    const res = await authFetch('/api/teacher/class-code', {
      method: 'PUT',
      body: JSON.stringify(params),
    });
    if (!res.ok || !res.data?.classCode) {
      throw new Error(res.data?.error || 'Could not save class registration code.');
    }
    return res.data.classCode as TeacherClassCode;
  }

  public async setTeacherClassCodeActive(isActive: boolean): Promise<TeacherClassCode> {
    const res = await authFetch('/api/teacher/class-code/status', {
      method: 'POST',
      body: JSON.stringify({ isActive }),
    });
    if (!res.ok || !res.data?.classCode) {
      throw new Error(res.data?.error || 'Could not update class code status.');
    }
    return res.data.classCode as TeacherClassCode;
  }

  public getStudentListCsvExportUrl(): string {
    return '/api/teacher/students/export/csv';
  }

  public async exportStudentListToGoogleSheet(accessToken: string): Promise<{
    success: boolean;
    exportedCount: number;
    tabName: string;
    spreadsheetUrl?: string;
    message: string;
  }> {
    const fbHeader = await getFirebaseIdTokenHeader();
    const response = await fetch('/api/teacher/students/export/google-sheet', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...CSRF_HEADER,
        ...fbHeader,
        Authorization: `Bearer ${accessToken}`,
      },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const err: any = new Error(data?.error || 'Could not export to Google Sheets.');
      err.requiresGoogleAuth = Boolean(data?.requiresGoogleAuth);
      err.connected = data?.connected;
      throw err;
    }
    return data;
  }
}

export const authService = new AuthService();

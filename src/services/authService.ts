export type AccountRole = 'STUDENT' | 'PARENT' | 'TEACHER';
export type AccountStatus = 'ACTIVE' | 'PENDING' | 'REJECTED';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: AccountRole;
  status: AccountStatus;
  grade?: 'Class 3' | 'Class 4' | 'Class 5';
  language?: 'English' | 'Hindi';
  linkedStudentIds: string[];
  createdAt: string;
  updatedAt: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
}

export interface SetupStatus {
  needsTeacherBootstrap: boolean;
  inviteCodesConfigured: {
    teacher: boolean;
    parent: boolean;
  };
  requiresSetupCode: boolean;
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
  const response = await fetch(url, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...CSRF_HEADER,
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

  public async login(params: {
    email: string;
    password: string;
    expectedRole: AccountRole;
  }): Promise<{ user: AuthUser; redirectTo: string }> {
    const res = await authFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      throw new Error(res.data?.error || 'Login failed. Please check your credentials.');
    }
    return {
      user: res.data.user as AuthUser,
      redirectTo: res.data.redirectTo || ROLE_DASHBOARD_PATH[res.data.user.role as AccountRole],
    };
  }

  public async register(params: {
    name: string;
    email: string;
    password: string;
    role: AccountRole;
    grade?: 'Class 3' | 'Class 4' | 'Class 5';
    language?: 'English' | 'Hindi';
    inviteCode?: string;
    studentEmail?: string;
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
    language?: 'English' | 'Hindi';
  }): Promise<AuthUser> {
    const res = await authFetch('/api/auth/admin/create-user', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (!res.ok) throw new Error(res.data?.error || 'Could not create account.');
    return res.data.user as AuthUser;
  }

  public async linkParentToStudent(parentId: string, studentEmailOrId: string): Promise<void> {
    const res = await authFetch('/api/auth/admin/link-parent', {
      method: 'POST',
      body: JSON.stringify({ parentId, studentEmailOrId }),
    });
    if (!res.ok) throw new Error(res.data?.error || 'Could not link parent to student.');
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
}

export const authService = new AuthService();

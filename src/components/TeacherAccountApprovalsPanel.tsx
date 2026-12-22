import React, { useState, useEffect, useCallback } from 'react';
import { authService, AuthUser, AccountRole, ROLE_DISPLAY_LABEL } from '../services/authService';
import { soundService } from '../services/soundService';

interface LinkRequestRow {
  id: string;
  parentId: string;
  parentName: string;
  parentEmail: string;
  requestedStudentIdentifier: string;
  matchedStudentId?: string;
  matchedStudentName?: string;
  matchedStudentGrade?: string;
  status: 'PENDING' | 'APPROVED' | 'DECLINED';
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export const TeacherAccountApprovalsPanel: React.FC = () => {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [pendingAccounts, setPendingAccounts] = useState<AuthUser[]>([]);
  const [linkRequests, setLinkRequests] = useState<LinkRequestRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Create authorized user form
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<AccountRole>('PARENT');
  const [newGrade, setNewGrade] = useState<'Class 3' | 'Class 4' | 'Class 5'>('Class 5');
  const [isCreating, setIsCreating] = useState(false);

  // Manual parent -> student link input
  const [linkEmailMap, setLinkEmailMap] = useState<Record<string, string>>({});

  const loadAccounts = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [allUsers, pendingUsers, allLinkReqs] = await Promise.all([
        authService.getAllUsers(),
        authService.getPendingUsers(),
        authService.getTeacherLinkRequests(),
      ]);
      setUsers(allUsers);
      setPendingAccounts(pendingUsers);
      setLinkRequests(allLinkReqs as LinkRequestRow[]);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not load account management data.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const handleApproveAccount = async (userId: string) => {
    soundService.playSuccessChime();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const approved = await authService.approveUser(userId);
      setSuccessMsg(`Approved ${approved.name} as ${ROLE_DISPLAY_LABEL[approved.role]}.`);
      await loadAccounts();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Approval failed.');
    }
  };

  const handleRejectAccount = async (userId: string) => {
    soundService.playTapSound();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const rejected = await authService.rejectUser(userId);
      setSuccessMsg(`Declined request for ${rejected.name}.`);
      await loadAccounts();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not decline request.');
    }
  };

  const handleApproveLink = async (requestId: string) => {
    soundService.playSuccessChime();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const result = await authService.approveLinkRequest(requestId);
      setSuccessMsg(
        `Linked parent ${result?.parent?.name || ''} to student ${result?.student?.name || ''}.`
      );
      await loadAccounts();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not approve link request.');
    }
  };

  const handleDeclineLink = async (requestId: string) => {
    soundService.playTapSound();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await authService.declineLinkRequest(requestId);
      setSuccessMsg('Declined parent-child link request.');
      await loadAccounts();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not decline link request.');
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const created = await authService.createAuthorizedUser({
        name: newName,
        email: newEmail,
        password: newPassword,
        role: newRole,
        grade: newRole === 'STUDENT' ? newGrade : undefined,
      });
      soundService.playSuccessChime();
      setSuccessMsg(`Created active ${ROLE_DISPLAY_LABEL[created.role]} account for ${created.email}.`);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      await loadAccounts();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not create user.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleManualLink = async (parentId: string) => {
    const email = (linkEmailMap[parentId] || '').trim();
    if (!email) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await authService.linkParentToStudent(parentId, email);
      soundService.playSuccessChime();
      setSuccessMsg(`Linked parent account to "${email}".`);
      setLinkEmailMap((prev) => ({ ...prev, [parentId]: '' }));
      await loadAccounts();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not link student.');
    }
  };

  const handleUnlink = async (parentId: string, studentId: string, studentName: string) => {
    soundService.playTapSound();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await authService.unlinkParentFromStudent(parentId, studentId);
      setSuccessMsg(`Unlinked ${studentName} from parent account.`);
      await loadAccounts();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not unlink student.');
    }
  };

  const studentLookup = new Map<string, AuthUser>();
  users.forEach((u) => {
    if (u.role === 'STUDENT') studentLookup.set(u.id, u);
  });

  const pendingLinkRequests = linkRequests.filter((r) => r.status === 'PENDING');

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
          <span className="material-symbols-outlined text-base">error</span>
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <span className="material-symbols-outlined text-base">check_circle</span>
          <span>{successMsg}</span>
        </div>
      )}

      {/* Pending Account Approvals */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-black text-slate-900">
              Pending Account Requests ({pendingAccounts.length})
            </h3>
            <p className="text-xs text-slate-500">
              Parent and Class Teacher registrations cannot sign in until verified and approved here.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadAccounts()}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer flex items-center gap-1.5"
          >
            <span className={`material-symbols-outlined text-base ${isLoading ? 'animate-spin' : ''}`}>
              refresh
            </span>
            <span>Refresh</span>
          </button>
        </div>

        {pendingAccounts.length === 0 ? (
          <div className="p-5 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-500">
            No pending Parent or Teacher account requests.
          </div>
        ) : (
          <div className="space-y-2.5">
            {pendingAccounts.map((u) => (
              <div
                key={u.id}
                className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm">{u.name}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-200 text-amber-950 uppercase">
                      {ROLE_DISPLAY_LABEL[u.role]}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{u.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleRejectAccount(u.id)}
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-red-50 border border-red-200 text-red-600 text-xs font-bold cursor-pointer"
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleApproveAccount(u.id)}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Approve Account
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pending Parent-Child Link Requests */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div>
          <h3 className="text-lg font-black text-slate-900">
            Parent–Child Link Requests ({pendingLinkRequests.length})
          </h3>
          <p className="text-xs text-slate-500">
            Verify each family relationship before granting a Parent access to a student’s progress.
          </p>
        </div>

        {pendingLinkRequests.length === 0 ? (
          <div className="p-5 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-500">
            No pending parent–child link requests right now.
          </div>
        ) : (
          <div className="space-y-2.5">
            {pendingLinkRequests.map((req) => (
              <div
                key={req.id}
                className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-slate-900">
                    {req.parentName}{' '}
                    <span className="text-xs font-normal text-slate-500">({req.parentEmail})</span>
                  </p>
                  <p className="text-xs text-slate-600">
                    Requested student: <strong className="text-slate-800">{req.requestedStudentIdentifier}</strong>
                  </p>
                  {req.matchedStudentId ? (
                    <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                      <span className="material-symbols-outlined text-sm">verified</span>
                      <span>
                        Matched: {req.matchedStudentName} ({req.matchedStudentGrade || 'Class 5'})
                      </span>
                    </p>
                  ) : (
                    <p className="text-xs font-semibold text-amber-800 flex items-center gap-1">
                      <span className="material-symbols-outlined text-sm">warning</span>
                      <span>No matching student account found for this identifier</span>
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleDeclineLink(req.id)}
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-red-50 border border-red-200 text-red-600 text-xs font-bold cursor-pointer"
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    disabled={!req.matchedStudentId}
                    onClick={() => void handleApproveLink(req.id)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Approve Link
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Authorized Account */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div>
          <h3 className="text-lg font-black text-slate-900">Create Authorized Account</h3>
          <p className="text-xs text-slate-500">
            Directly add an active Student, Parent, or Class Teacher account with a locked role.
          </p>
        </div>

        <form onSubmit={handleCreateAccount} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Full Name"
            className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <input
            type="email"
            required
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="Email Address"
            className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Password (min 8 characters)"
            className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <div className="flex gap-2">
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as AccountRole)}
              className="flex-1 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold focus:outline-none"
            >
              <option value="PARENT">Parent</option>
              <option value="TEACHER">Class Teacher</option>
              <option value="STUDENT">Student</option>
            </select>
            {newRole === 'STUDENT' && (
              <select
                value={newGrade}
                onChange={(e) => setNewGrade(e.target.value as 'Class 3' | 'Class 4' | 'Class 5')}
                className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold"
              >
                <option value="Class 3">Class 3</option>
                <option value="Class 4">Class 4</option>
                <option value="Class 5">Class 5</option>
              </select>
            )}
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={isCreating}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {isCreating ? 'Creating...' : 'Create Active Account'}
            </button>
          </div>
        </form>
      </div>

      {/* All Registered Accounts */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
        <h3 className="text-lg font-black text-slate-900">Registered Accounts ({users.length})</h3>
        {users.length === 0 ? (
          <div className="p-5 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-500">
            No registered accounts found yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider">
                  <th className="pb-2.5 pr-3">Name</th>
                  <th className="pb-2.5 pr-3">Email</th>
                  <th className="pb-2.5 pr-3">Role</th>
                  <th className="pb-2.5 pr-3">Status</th>
                  <th className="pb-2.5">Linked Students (Parents)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-3 font-bold text-slate-900 whitespace-nowrap">{u.name}</td>
                    <td className="py-3 pr-3 text-slate-600">{u.email}</td>
                    <td className="py-3 pr-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                          u.role === 'TEACHER'
                            ? 'bg-indigo-100 text-indigo-800'
                            : u.role === 'PARENT'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {ROLE_DISPLAY_LABEL[u.role]}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`font-bold ${
                          u.status === 'ACTIVE'
                            ? 'text-emerald-600'
                            : u.status === 'PENDING'
                            ? 'text-amber-600'
                            : 'text-red-600'
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3">
                      {u.role === 'PARENT' ? (
                        <div className="space-y-2">
                          {u.linkedStudentIds && u.linkedStudentIds.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {u.linkedStudentIds.map((stuId) => {
                                const stu = studentLookup.get(stuId);
                                const label = stu ? stu.name : stuId;
                                return (
                                  <span
                                    key={stuId}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold"
                                  >
                                    <span>{label}</span>
                                    <button
                                      type="button"
                                      onClick={() => void handleUnlink(u.id, stuId, label)}
                                      className="text-emerald-700 hover:text-red-600 cursor-pointer font-black leading-none"
                                      title={`Unlink ${label}`}
                                    >
                                      ×
                                    </button>
                                  </span>
                                );
                              })}
                            </div>
                          )}
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={linkEmailMap[u.id] || ''}
                              onChange={(e) =>
                                setLinkEmailMap((prev) => ({ ...prev, [u.id]: e.target.value }))
                              }
                              placeholder="student email or ID"
                              className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px]"
                            />
                            <button
                              type="button"
                              onClick={() => void handleManualLink(u.id)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Link
                            </button>
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

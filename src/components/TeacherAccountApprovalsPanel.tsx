import React, { useState, useEffect } from 'react';
import { authService, AuthUser, AccountRole, ROLE_DISPLAY_LABEL } from '../services/authService';
import { soundService } from '../services/soundService';

export const TeacherAccountApprovalsPanel: React.FC = () => {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [pending, setPending] = useState<AuthUser[]>([]);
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

  // Parent -> Student link form
  const [linkEmailMap, setLinkEmailMap] = useState<Record<string, string>>({});

  const loadAccounts = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [allUsers, pendingUsers] = await Promise.all([
        authService.getAllUsers(),
        authService.getPendingUsers(),
      ]);
      setUsers(allUsers);
      setPending(pendingUsers);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not load accounts.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadAccounts();
  }, []);

  const handleApprove = async (userId: string) => {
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

  const handleReject = async (userId: string) => {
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
      setSuccessMsg(`Created authorized ${ROLE_DISPLAY_LABEL[created.role]} account for ${created.email}.`);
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

  const handleLinkStudent = async (parentId: string) => {
    const email = (linkEmailMap[parentId] || '').trim();
    if (!email) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await authService.linkParentToStudent(parentId, email);
      soundService.playSuccessChime();
      setSuccessMsg(`Linked parent account to student "${email}".`);
      setLinkEmailMap((prev) => ({ ...prev, [parentId]: '' }));
      await loadAccounts();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not link student.');
    }
  };

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
          {successMsg}
        </div>
      )}

      {/* Pending Approvals */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-black text-slate-900">
              Pending Parent & Teacher Approvals
            </h3>
            <p className="text-xs text-slate-500">
              Accounts requesting Parent or Class Teacher access cannot sign in until approved here.
            </p>
          </div>
          <button
            onClick={() => void loadAccounts()}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer flex items-center gap-1"
          >
            <span className={`material-symbols-outlined text-base ${isLoading ? 'animate-spin' : ''}`}>
              refresh
            </span>
            <span>Refresh</span>
          </button>
        </div>

        {pending.length === 0 ? (
          <div className="p-5 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-500">
            No pending account approval requests right now.
          </div>
        ) : (
          <div className="space-y-2.5">
            {pending.map((u) => (
              <div
                key={u.id}
                className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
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
                    onClick={() => void handleReject(u.id)}
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-red-50 border border-red-200 text-red-600 text-xs font-bold cursor-pointer"
                  >
                    Decline
                  </button>
                  <button
                    onClick={() => void handleApprove(u.id)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Approve Account
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Authorized Account */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div>
          <h3 className="text-lg font-black text-slate-900">Create Authorized Account</h3>
          <p className="text-xs text-slate-500">
            Directly create an active Student, Parent, or Class Teacher account with a locked role.
          </p>
        </div>

        <form onSubmit={handleCreateAccount} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Full Name"
            className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="email"
            required
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="Email Address"
            className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Password (min 8 characters)"
            className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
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
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {isCreating ? 'Creating...' : 'Create Active Account'}
            </button>
          </div>
        </form>
      </div>

      {/* All Registered Accounts */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h3 className="text-lg font-black text-slate-900">Registered Accounts ({users.length})</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider">
                <th className="pb-2.5 pr-3">Name</th>
                <th className="pb-2.5 pr-3">Email</th>
                <th className="pb-2.5 pr-3">Role</th>
                <th className="pb-2.5 pr-3">Status</th>
                <th className="pb-2.5">Link Student (Parents)</th>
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
                          ? 'bg-amber-100 text-amber-900'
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
                      <div className="flex items-center gap-1.5">
                        <input
                          type="email"
                          value={linkEmailMap[u.id] || ''}
                          onChange={(e) =>
                            setLinkEmailMap((prev) => ({ ...prev, [u.id]: e.target.value }))
                          }
                          placeholder="student@email.com"
                          className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px]"
                        />
                        <button
                          onClick={() => void handleLinkStudent(u.id)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Link
                        </button>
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
      </div>
    </div>
  );
};

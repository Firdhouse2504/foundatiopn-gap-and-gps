import React, { useState, useEffect, useCallback } from 'react';
import { authService, TeacherClassCode } from '../services/authService';
import { soundService } from '../services/soundService';
import {
  getTeacherSheetsToken,
  signInTeacherForSheets,
} from '../services/teacherGoogleSheetsAuth';
import { getGoogleAuthErrorMessage, getFirebaseUser } from '../services/firebase';
import { firestoreService } from '../services/firestoreService';

interface AssignedStudentRef {
  id: string;
  username?: string | null;
  name: string;
  email?: string;
  grade: string;
  section?: string;
  registrationStatus?: string;
  emailVerified?: boolean;
  lastLoginAt?: string | null;
  parents?: Array<{ id: string; username?: string | null; name: string; email?: string }>;
}

interface TeacherStudentParentManagerPanelProps {
  assignedStudents: AssignedStudentRef[];
  onRefreshDashboard: () => void;
}

function formatShortDate(iso?: string | null): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Never';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export const TeacherStudentParentManagerPanel: React.FC<TeacherStudentParentManagerPanelProps> = ({
  assignedStudents,
  onRefreshDashboard,
}) => {
  const [classCode, setClassCode] = useState<TeacherClassCode | null>(null);
  const [studentsCount, setStudentsCount] = useState(0);
  const [parentsCount, setParentsCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  const [grade, setGrade] = useState<'Class 3' | 'Class 4' | 'Class 5'>('Class 5');
  const [section, setSection] = useState('A');
  const [isEditing, setIsEditing] = useState(false);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [isExportingSheet, setIsExportingSheet] = useState(false);
  const [exportStatus, setExportStatus] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
    url?: string;
  } | null>(null);

  const loadClassCode = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const data = await authService.getTeacherClassCode();
      setClassCode(data.classCode);
      setStudentsCount(data.registeredStudentsCount);
      setParentsCount(data.registeredParentsCount);
      if (data.classCode) {
        setGrade(data.classCode.grade);
        setSection(data.classCode.section);
        void firestoreService.syncTeacherClassCode(getFirebaseUser(), data.classCode);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load your class registration code.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadClassCode();
  }, [loadClassCode]);

  const handleCopy = async (key: string, text: string, label?: string) => {
    try {
      await navigator.clipboard.writeText(text);
      soundService.playTapSound();
      setCopiedKey(key);
      if (label) setSuccessMsg(label);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2200);
    } catch {
      setErrorMsg('Could not copy to clipboard. Please copy the code manually.');
    }
  };

  const handleShareClassCode = async () => {
    if (!classCode) return;
    const appUrl = window.location.origin;
    const message = `Join ${classCode.teacherName}'s ${classCode.grade} (Section ${classCode.section}) on Foundation Gap!\n\nPermanent Class Registration Code: ${classCode.code}\nRegister at: ${appUrl}/register\n\nBoth Students and Parents use this same code. Parents can enter their child's email or username during signup to request teacher-approved linking.`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Foundation Gap — ${classCode.grade} Section ${classCode.section}`,
          text: message,
        });
        return;
      } catch {
        // User cancelled or Web Share unavailable — fall back to copy
      }
    }
    await handleCopy(
      'share-code',
      message,
      'Share message copied! You can paste it into WhatsApp, SMS, or email.'
    );
  };

  const handleSaveClassMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSaving(true);
    try {
      const saved = await authService.saveTeacherClassCode({
        grade,
        section: section.trim() || 'A',
      });
      soundService.playSuccessChime();
      setClassCode(saved);
      setIsEditing(false);
      void firestoreService.syncTeacherClassCode(getFirebaseUser(), saved);
      setSuccessMsg(
        `Updated class details (${saved.grade} • Section ${saved.section}). Your permanent class code ${saved.code} remains locked and unchanged.`
      );
      onRefreshDashboard();
    } catch (err: any) {
      soundService.playTryAgainSound();
      setErrorMsg(err?.message || 'Could not update class details.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async () => {
    if (!classCode) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsTogglingStatus(true);
    try {
      const updated = await authService.setTeacherClassCodeActive(!classCode.isActive);
      soundService.playTapSound();
      setClassCode(updated);
      void firestoreService.syncTeacherClassCode(getFirebaseUser(), updated);
      setSuccessMsg(
        updated.isActive
          ? `Signups resumed for permanent class code ${updated.code}.`
          : `New signups paused for permanent class code ${updated.code}. Your code stays locked and existing families stay linked.`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not update code status.');
    } finally {
      setIsTogglingStatus(false);
    }
  };

  const handleDownloadCsv = () => {
    soundService.playTapSound();
    const link = document.createElement('a');
    link.href = authService.getStudentListCsvExportUrl();
    link.download = 'my-student-list.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setExportStatus({
      type: 'success',
      message:
        'Downloaded your assigned student list as a CSV/Excel-compatible file (zero passwords or secret codes included).',
    });
  };

  const handleExportToGoogleSheet = async () => {
    setExportStatus(null);
    setIsExportingSheet(true);
    try {
      let token = getTeacherSheetsToken();
      if (!token) {
        const authResult = await signInTeacherForSheets();
        token = authResult.accessToken;
      }
      const res = await authService.exportStudentListToGoogleSheet(token);
      soundService.playSuccessChime();
      setExportStatus({
        type: 'success',
        message: res.message,
        url: res.spreadsheetUrl,
      });
    } catch (err: any) {
      const info = getGoogleAuthErrorMessage(err);
      if (info.isCancelled) {
        setExportStatus({
          type: 'info',
          message: info.message,
        });
      } else {
        soundService.playTryAgainSound();
        setExportStatus({
          type: 'error',
          message:
            info.message ||
            'Google Sheet export is not available right now. Use "CSV / Excel" instead.',
        });
      }
    } finally {
      setIsExportingSheet(false);
    }
  };

  const filteredStudents = assignedStudents.filter((s) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    const parentText = (s.parents || [])
      .map((p) => `${p.name} ${p.username || ''} ${p.email || ''}`)
      .join(' ')
      .toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      (s.username || '').toLowerCase().includes(q) ||
      (s.email || '').toLowerCase().includes(q) ||
      s.grade.toLowerCase().includes(q) ||
      (s.section || '').toLowerCase().includes(q) ||
      parentText.includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header & Student List Export Bar */}
      <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <span className="material-symbols-outlined text-indigo-600">badge</span>
            <span>Class Registration Code &amp; Student List</span>
          </h2>
          <p className="text-xs font-medium text-slate-500 mt-1">
            Each Class Teacher has one unique, permanently locked class code for students and parents. Parent–child links always require your approval.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleExportToGoogleSheet()}
            disabled={isExportingSheet}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <span className={`material-symbols-outlined text-base ${isExportingSheet ? 'animate-spin' : ''}`}>
              {isExportingSheet ? 'progress_activity' : 'table_chart'}
            </span>
            <span>Google Sheets</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl border border-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">download</span>
            <span>Download CSV</span>
          </button>
        </div>
      </div>

      {exportStatus && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
            exportStatus.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : exportStatus.type === 'info'
              ? 'bg-blue-50 border-blue-200 text-[#005da7]'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <span>{exportStatus.message}</span>
          {exportStatus.url && (
            <a
              href={exportStatus.url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-black text-emerald-700 whitespace-nowrap"
            >
              Open Google Sheet ↗
            </a>
          )}
        </div>
      )}

      {/* Single Common Class Registration Code Card */}
      <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-5">
        {isLoading ? (
          <div className="py-8 text-center text-xs font-bold text-slate-500">
            Loading your class registration code...
          </div>
        ) : (
          <>
            {classCode && (
              <div
                className={`p-5 rounded-2xl border-2 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  classCode.isActive
                    ? 'bg-indigo-50/70 border-indigo-200'
                    : 'bg-slate-50 border-slate-300'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-indigo-900">
                      {classCode.grade} • Section {classCode.section}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                        classCode.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {classCode.isActive ? 'Active' : 'Signups Paused'}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-indigo-100 text-indigo-800 border border-indigo-200">
                      <span className="material-symbols-outlined text-[12px]">lock</span>
                      <span>Permanent &amp; Locked</span>
                    </span>
                  </div>
                  <p className="font-mono text-2xl sm:text-3xl font-black tracking-wider text-slate-900 select-all">
                    {classCode.code}
                  </p>
                  <p className="text-xs font-semibold text-slate-600">
                    Used by both <strong>Students</strong> and <strong>Parents</strong> •{' '}
                    <span>{studentsCount} student{studentsCount === 1 ? '' : 's'}</span> &amp;{' '}
                    <span>{parentsCount} parent{parentsCount === 1 ? '' : 's'}</span> registered
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(
                        'main-code',
                        classCode.code,
                        `Copied permanent class code ${classCode.code} to clipboard.`
                      )
                    }
                    className="px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs font-black rounded-xl cursor-pointer flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-base">
                      {copiedKey === 'main-code' ? 'check' : 'content_copy'}
                    </span>
                    <span>{copiedKey === 'main-code' ? 'Copied!' : 'Copy Code'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShareClassCode()}
                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-xl cursor-pointer flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-base">share</span>
                    <span>{copiedKey === 'share-code' ? 'Copied!' : 'Share'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditing((prev) => !prev);
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl cursor-pointer"
                  >
                    {isEditing ? 'Cancel' : 'Edit Class / Section'}
                  </button>
                  <button
                    type="button"
                    disabled={isTogglingStatus}
                    onClick={() => void handleToggleActive()}
                    className={`px-4 py-2.5 text-xs font-bold rounded-xl border cursor-pointer disabled:opacity-50 ${
                      classCode.isActive
                        ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                        : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {isTogglingStatus
                      ? 'Updating...'
                      : classCode.isActive
                      ? 'Pause Signups'
                      : 'Resume Signups'}
                  </button>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700">
                {successMsg}
              </div>
            )}

            {/* Update Class / Section Metadata (Code itself is permanently locked) */}
            {classCode && isEditing && (
              <form onSubmit={handleSaveClassMetadata} className="space-y-4 pt-1">
                <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                  Update Class / Section Details
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      Class *
                    </label>
                    <select
                      value={grade}
                      onChange={(e) => setGrade(e.target.value as 'Class 3' | 'Class 4' | 'Class 5')}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:border-indigo-500"
                    >
                      <option value="Class 3">Class 3</option>
                      <option value="Class 4">Class 4</option>
                      <option value="Class 5">Class 5</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      Section *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={12}
                      value={section}
                      onChange={(e) => setSection(e.target.value.toUpperCase())}
                      placeholder="A"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      Permanent Class Code (Locked)
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={classCode.code}
                      className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl font-mono text-sm font-bold text-slate-500 cursor-not-allowed"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-xl cursor-pointer disabled:opacity-60"
                  >
                    {isSaving ? 'Saving...' : 'Save Class Details'}
                  </button>
                </div>
                <p className="text-[11px] font-medium text-slate-500">
                  Your permanent code <strong>{classCode.code}</strong> is locked so students and parents always stay linked to the right class. You can pause or resume new signups at any time.
                </p>
              </form>
            )}
          </>
        )}
      </div>

      {/* Registered Students List */}
      <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
            Registered Students ({filteredStudents.length})
          </h3>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search student, parent, class..."
            className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-indigo-500 w-full sm:w-64"
          />
        </div>

        {filteredStudents.length === 0 ? (
          <div className="py-10 text-center text-xs font-semibold text-slate-500 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            No students registered yet. Share your common class code above with students and parents to get started.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 pr-3">Student</th>
                  <th className="py-2.5 pr-3">Class &amp; Section</th>
                  <th className="py-2.5 pr-3">Linked Parent(s)</th>
                  <th className="py-2.5 pr-3">Email Status</th>
                  <th className="py-2.5 text-right">Last Login</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredStudents.map((stu) => {
                  const verified = Boolean(stu.emailVerified);
                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/80">
                      <td className="py-3 pr-3">
                        <p className="font-bold text-slate-900">
                          {stu.name}
                          {stu.username ? (
                            <span className="ml-1.5 text-[11px] font-semibold text-indigo-600">
                              @{stu.username}
                            </span>
                          ) : null}
                        </p>
                        <p className="text-[11px] text-slate-500">{stu.email || '—'}</p>
                      </td>
                      <td className="py-3 pr-3 font-semibold text-slate-700">
                        {stu.grade}
                        {stu.section ? ` • Section ${stu.section}` : ''}
                      </td>
                      <td className="py-3 pr-3">
                        {stu.parents && stu.parents.length > 0 ? (
                          <div className="space-y-0.5">
                            {stu.parents.map((p) => (
                              <p key={p.id} className="font-semibold text-slate-800">
                                {p.name}
                                {p.username ? (
                                  <span className="ml-1 text-[11px] text-emerald-700 font-semibold">
                                    @{p.username}
                                  </span>
                                ) : null}
                                {p.email ? <span className="text-[11px] text-slate-500 font-normal"> ({p.email})</span> : null}
                              </p>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400 font-medium">Not linked yet</span>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                            verified
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {verified ? 'Verified' : 'Pending'}
                        </span>
                      </td>
                      <td className="py-3 text-right font-semibold text-slate-600 whitespace-nowrap">
                        {formatShortDate(stu.lastLoginAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

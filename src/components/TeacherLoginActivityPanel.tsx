import React, { useState, useEffect, useCallback } from 'react';
import {
  signInTeacherForSheets,
  getTeacherSheetsToken,
  clearTeacherSheetsToken,
} from '../services/teacherGoogleSheetsAuth';
import { soundService } from '../services/soundService';
import { getFirebaseIdTokenHeader, getGoogleAuthErrorMessage } from '../services/firebase';

interface StudentLoginRecord {
  id: string;
  studentId: string;
  firebaseUid?: string;
  role?: 'STUDENT' | 'PARENT' | 'TEACHER';
  studentName: string;
  grade: string;
  email: string;
  deviceType?: 'mobile' | 'tablet' | 'desktop';
  browser?: string;
  authProvider?: 'password' | 'google.com';
  loginDate: string;
  loginTime: string;
  timestamp: string;
  status: 'Successful';
  sheetSyncStatus: 'PENDING' | 'SYNCED' | 'FAILED';
  sheetSyncError?: string;
}

interface LoginSheetConfig {
  spreadsheetId: string;
  spreadsheetUrl: string;
  tabName: string;
  webhookConfigured: boolean;
  webhookHost: string;
  webhookSecretConfigured: boolean;
  envWebhookActive: boolean;
  envSheetActive: boolean;
}

const CSRF_HEADER = { 'X-Requested-With': 'LearningGPS' };

async function teacherFetch(url: string, init?: RequestInit) {
  const fbHeader = await getFirebaseIdTokenHeader();
  const res = await fetch(url, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...CSRF_HEADER,
      ...fbHeader,
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

export const TeacherLoginActivityPanel: React.FC = () => {
  const [records, setRecords] = useState<StudentLoginRecord[]>([]);
  const [stats, setStats] = useState({ total: 0, synced: 0, pending: 0, failed: 0 });
  const [config, setConfig] = useState<LoginSheetConfig | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Google Sheets configuration form state (Teacher-only)
  const [showConfig, setShowConfig] = useState(false);
  const [sheetUrlInput, setSheetUrlInput] = useState('');
  const [tabNameInput, setTabNameInput] = useState('Student Logins');
  const [webhookUrlInput, setWebhookUrlInput] = useState('');
  const [webhookSecretInput, setWebhookSecretInput] = useState('');
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isTestingWebhook, setIsTestingWebhook] = useState(false);
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);

  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [scriptModalOpen, setScriptModalOpen] = useState(false);
  const [scriptCode, setScriptCode] = useState('');
  const [copiedScript, setCopiedScript] = useState(false);

  const fetchActivity = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      if (dateFilter) params.set('date', dateFilter);
      const res = await teacherFetch(`/api/teacher/login-activity?${params.toString()}`);
      if (res.ok) {
        setRecords(res.data?.records || []);
        if (res.data?.stats) setStats(res.data.stats);
      } else {
        setNotice({ type: 'error', text: res.data?.error || 'Could not load login activity.' });
      }
    } catch {
      setNotice({ type: 'error', text: 'Network error loading student login activity.' });
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, dateFilter]);

  const fetchConfig = useCallback(async () => {
    const res = await teacherFetch('/api/teacher/login-activity/config');
    if (res.ok && res.data?.config) {
      const cfg = res.data.config as LoginSheetConfig;
      setConfig(cfg);
      setSheetUrlInput(cfg.spreadsheetUrl || '');
      setTabNameInput(cfg.tabName || 'Student Logins');
    }
  }, []);

  useEffect(() => {
    void fetchConfig();
  }, [fetchConfig]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchActivity();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchActivity]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setIsSavingConfig(true);
    try {
      const res = await teacherFetch('/api/teacher/login-activity/config', {
        method: 'POST',
        body: JSON.stringify({
          sheetUrlOrId: sheetUrlInput.trim() || undefined,
          tabName: tabNameInput.trim() || 'Student Logins',
          webhookUrl: webhookUrlInput.trim() || undefined,
          webhookSecret: webhookSecretInput.trim() || undefined,
        }),
      });
      if (!res.ok) {
        setNotice({ type: 'error', text: res.data?.error || 'Could not save Google Sheets settings.' });
        return;
      }
      soundService.playSuccessChime();
      setConfig(res.data.config);
      setWebhookUrlInput('');
      setWebhookSecretInput('');
      setNotice({ type: 'success', text: 'Google Sheets settings saved securely on the server.' });
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleGoogleConnect = async () => {
    setNotice(null);
    try {
      const { user } = await signInTeacherForSheets();
      setGoogleEmail(user.email || user.displayName || 'Connected');
      soundService.playSuccessChime();
      setNotice({
        type: 'success',
        text: `Connected Google account (${user.email || user.displayName}) for Teacher-only Google Sheets sync.`,
      });
    } catch (err: any) {
      const info = getGoogleAuthErrorMessage(err);
      setNotice({
        type: info.isCancelled ? 'info' : 'error',
        text: info.message,
      });
    }
  };

  const handleSyncToSheet = async () => {
    setNotice(null);
    let token = getTeacherSheetsToken();
    if (!token) {
      try {
        const res = await signInTeacherForSheets();
        token = res.accessToken;
        setGoogleEmail(res.user.email || res.user.displayName || 'Connected');
      } catch (err: any) {
        const info = getGoogleAuthErrorMessage(err);
        setNotice({
          type: info.isCancelled ? 'info' : 'error',
          text: info.isCancelled ? info.message : info.message || 'Please sign in with Google to sync records.',
        });
        return;
      }
    }

    setIsSyncing(true);
    try {
      const res = await teacherFetch('/api/teacher/login-activity/sync-sheet', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.status === 401) {
        clearTeacherSheetsToken();
        setGoogleEmail(null);
      }
      if (!res.ok) {
        setNotice({ type: 'error', text: res.data?.error || 'Google Sheets sync failed.' });
      } else {
        soundService.playSuccessChime();
        setNotice({ type: 'success', text: res.data?.message || 'Synced to Google Sheets.' });
      }
      await fetchActivity();
    } finally {
      setIsSyncing(false);
    }
  };

  const [isRetrying, setIsRetrying] = useState(false);

  const handleRetryWebhook = async () => {
    setNotice(null);
    setIsRetrying(true);
    try {
      const res = await teacherFetch('/api/teacher/login-activity/retry-failed', {
        method: 'POST',
      });
      if (!res.ok) {
        setNotice({ type: 'error', text: res.data?.error || 'Could not retry failed syncs.' });
      } else {
        soundService.playSuccessChime();
        setNotice({ type: 'success', text: res.data?.message || 'Retried pending login records.' });
      }
      await fetchActivity();
    } finally {
      setIsRetrying(false);
    }
  };

  const handleTestWebhook = async () => {
    setNotice(null);
    setIsTestingWebhook(true);
    try {
      const res = await teacherFetch('/api/teacher/login-activity/test-webhook', {
        method: 'POST',
      });
      if (!res.ok) {
        setNotice({ type: 'error', text: res.data?.error || 'Webhook test failed.' });
      } else {
        soundService.playSuccessChime();
        setNotice({ type: 'success', text: res.data?.message || 'Webhook verified!' });
      }
    } finally {
      setIsTestingWebhook(false);
    }
  };

  const handleOpenScriptModal = async () => {
    const res = await teacherFetch('/api/teacher/login-activity/apps-script-template');
    if (res.ok && res.data?.script) {
      setScriptCode(res.data.script);
      setCopiedScript(false);
      setScriptModalOpen(true);
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(scriptCode);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2500);
    } catch {
      // Fallback ignored
    }
  };

  const isAutoSyncConfigured = Boolean(config?.webhookConfigured);
  const isSheetLinkConfigured = Boolean(config?.spreadsheetUrl);
  const unsyncedCount = stats.pending + stats.failed;

  return (
    <div className="space-y-5">
      {/* Header & Actions */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-2xl">fact_check</span>
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  Student Login Activity
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    isAutoSyncConfigured
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : isSheetLinkConfigured
                      ? 'bg-blue-50 text-blue-800 border-blue-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {isAutoSyncConfigured
                    ? 'Auto-Sync Active'
                    : isSheetLinkConfigured
                    ? 'Manual Sync Only'
                    : 'Sheets Not Connected'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 font-medium">
                Successful student logins recorded newest-first. Visible only to Class Teachers.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={() => {
                soundService.playTapSound();
                setShowConfig((prev) => !prev);
              }}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">settings</span>
              <span>Google Sheets Setup</span>
            </button>

            {isAutoSyncConfigured && unsyncedCount > 0 && (
              <button
                type="button"
                onClick={handleRetryWebhook}
                disabled={isRetrying}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-xs"
              >
                <span className={`material-symbols-outlined text-base ${isRetrying ? 'animate-spin' : ''}`}>
                  sync
                </span>
                <span>{isRetrying ? 'Retrying...' : `Retry Sync (${unsyncedCount})`}</span>
              </button>
            )}

            {!isAutoSyncConfigured && isSheetLinkConfigured && (
              <button
                type="button"
                onClick={handleSyncToSheet}
                disabled={isSyncing}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-xs"
              >
                <span className={`material-symbols-outlined text-base ${isSyncing ? 'animate-spin' : ''}`}>
                  sync
                </span>
                <span>{isSyncing ? 'Syncing...' : `Sync Pending (${unsyncedCount})`}</span>
              </button>
            )}

            {isSheetLinkConfigured && (
              <a
                href={config!.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-base">open_in_new</span>
                <span>Open Sheet</span>
              </a>
            )}

            <a
              href="/api/teacher/login-activity/export/csv"
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-base">download</span>
              <span>CSV</span>
            </a>
          </div>
        </div>

        {/* Clear honest setup status banner when Google Sheets is not configured yet */}
        {!isAutoSyncConfigured && !isSheetLinkConfigured && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <span className="material-symbols-outlined text-amber-700 text-xl shrink-0">info</span>
              <div>
                <p className="text-sm font-bold text-amber-950">Google Sheets is not connected yet</p>
                <p className="text-xs text-amber-800">
                  Student logins are still safely saved here. Click <strong>Google Sheets Setup</strong> to link your existing spreadsheet for automatic syncing.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowConfig(true)}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer shrink-0 self-start sm:self-auto"
            >
              Set Up Now
            </button>
          </div>
        )}

        {/* Notice Banner */}
        {notice && (
          <div
            className={`p-3.5 rounded-2xl text-xs sm:text-sm font-semibold border flex items-center justify-between gap-2 ${
              notice.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : notice.type === 'info'
                ? 'bg-blue-50 border-blue-200 text-[#005da7]'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="p-0.5 rounded-lg hover:bg-black/5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">close</span>
            </button>
          </div>
        )}

        {/* KPI Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-center">
            <p className="text-2xl font-black text-slate-900">{stats.total}</p>
            <p className="text-[11px] font-bold text-slate-500 uppercase">Total Logins</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
            <p className="text-2xl font-black text-emerald-700">{stats.synced}</p>
            <p className="text-[11px] font-bold text-emerald-700 uppercase">Synced to Sheet</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-center">
            <p className="text-2xl font-black text-amber-700">{stats.pending}</p>
            <p className="text-[11px] font-bold text-amber-700 uppercase">Pending Sync</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-center">
            <p className="text-2xl font-black text-red-700">{stats.failed}</p>
            <p className="text-[11px] font-bold text-red-700 uppercase">Sync Failed</p>
          </div>
        </div>

        {/* Teacher-only Google Sheets Configuration Drawer */}
        {showConfig && (
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Existing Google Sheet & Automatic Backend Sync
                </h3>
                <p className="text-xs text-slate-500">
                  All settings are stored exclusively on the backend. Students and Parents can never access these settings or your spreadsheet.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={handleGoogleConnect}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-sm text-emerald-600">
                    account_circle
                  </span>
                  <span>{googleEmail ? `Google: ${googleEmail}` : 'Sign in with Google'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenScriptModal}
                  className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs font-bold cursor-pointer"
                >
                  Apps Script Setup Code
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveConfig} className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Existing Google Sheet URL or ID
                </label>
                <input
                  type="text"
                  value={sheetUrlInput}
                  onChange={(e) => setSheetUrlInput(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Worksheet Tab Name
                </label>
                <input
                  type="text"
                  value={tabNameInput}
                  onChange={(e) => setTabNameInput(e.target.value)}
                  placeholder="Student Logins"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Automatic Push Webhook URL (Google Apps Script){' '}
                  {config?.webhookConfigured && (
                    <span className="text-emerald-700 normal-case">• Connected</span>
                  )}
                </label>
                <input
                  type="url"
                  value={webhookUrlInput}
                  onChange={(e) => setWebhookUrlInput(e.target.value)}
                  placeholder={
                    config?.webhookConfigured
                      ? 'Already configured (paste new URL to replace)'
                      : 'https://script.google.com/macros/s/.../exec'
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Webhook Secret (Optional){' '}
                  {config?.webhookSecretConfigured && (
                    <span className="text-emerald-700 normal-case">• Protected</span>
                  )}
                </label>
                <input
                  type="password"
                  value={webhookSecretInput}
                  onChange={(e) => setWebhookSecretInput(e.target.value)}
                  placeholder={
                    config?.webhookSecretConfigured
                      ? 'Saved securely (enter new value to rotate)'
                      : 'Optional shared secret'
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="md:col-span-2 flex items-center gap-2 flex-wrap pt-1">
                <button
                  type="submit"
                  disabled={isSavingConfig}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {isSavingConfig ? 'Saving...' : 'Save Settings'}
                </button>
                {config?.webhookConfigured && (
                  <button
                    type="button"
                    onClick={handleTestWebhook}
                    disabled={isTestingWebhook}
                    className="px-4 py-2 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {isTestingWebhook ? 'Testing...' : 'Test Webhook'}
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        {/* Search & Date Filter Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1">
            <span className="material-symbols-outlined text-slate-400 text-lg absolute left-3 top-1/2 -translate-y-1/2">
              search
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by student name or ID..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
            />
          </div>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter logins by date"
            className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
          />

          {(searchQuery || dateFilter) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setDateFilter('');
              }}
              className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer shrink-0"
            >
              Clear Filters
            </button>
          )}

          <button
            type="button"
            onClick={() => void fetchActivity()}
            disabled={isLoading}
            className="px-3.5 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <span className={`material-symbols-outlined text-base ${isLoading ? 'animate-spin' : ''}`}>
              refresh
            </span>
            <span>Refresh</span>
          </button>
        </div>

        {/* Clean Table (Latest Logins First) */}
        <div className="overflow-x-auto border border-slate-200 rounded-2xl">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-4">User / ID</th>
                <th className="py-3 px-4">Name & Email</th>
                <th className="py-3 px-4">Role / Class</th>
                <th className="py-3 px-4">Device & Browser</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Time</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Sheet Sync</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400 text-xs sm:text-sm font-medium">
                    No login records found{searchQuery || dateFilter ? ' matching your filters' : ' yet'}. Records appear automatically whenever a user logs in successfully.
                  </td>
                </tr>
              ) : (
                records.map((rec) => {
                  const recRole = rec.role || 'STUDENT';
                  const deviceLabel =
                    rec.deviceType === 'mobile'
                      ? 'Mobile'
                      : rec.deviceType === 'tablet'
                      ? 'Tablet'
                      : 'Desktop';
                  const deviceIcon =
                    rec.deviceType === 'mobile'
                      ? 'smartphone'
                      : rec.deviceType === 'tablet'
                      ? 'tablet'
                      : 'computer';
                  return (
                  <tr key={rec.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      <p>{rec.studentId}</p>
                      {rec.firebaseUid && (
                        <p className="text-[10px] text-slate-400" title={rec.firebaseUid}>
                          UID: {rec.firebaseUid.slice(0, 10)}…
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{rec.studentName}</p>
                      <p className="text-[11px] text-slate-500">{rec.email}</p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          recRole === 'TEACHER'
                            ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                            : recRole === 'PARENT'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-blue-50 text-blue-800 border-blue-200'
                        }`}
                      >
                        {recRole === 'TEACHER' ? 'Teacher' : recRole === 'PARENT' ? 'Parent' : rec.grade}
                      </span>
                      <p className="text-[10px] text-slate-400 mt-0.5 font-semibold">
                        {rec.authProvider === 'google.com' ? 'Google Sign-In' : 'Email Login'}
                      </p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                        <span className="material-symbols-outlined text-sm text-slate-500">
                          {deviceIcon}
                        </span>
                        <span>{deviceLabel}</span>
                      </div>
                      <p className="text-[11px] text-slate-500">{rec.browser || 'Browser'}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {rec.loginDate}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {rec.loginTime}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                        {rec.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {recRole !== 'STUDENT' ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border bg-slate-50 text-slate-500 border-slate-200">
                          N/A
                        </span>
                      ) : (
                      <span
                        title={rec.sheetSyncError || undefined}
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          rec.sheetSyncStatus === 'SYNCED'
                            ? 'bg-blue-50 text-blue-800 border-blue-200'
                            : rec.sheetSyncStatus === 'FAILED'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {rec.sheetSyncStatus === 'SYNCED'
                          ? 'Synced'
                          : rec.sheetSyncStatus === 'FAILED'
                          ? 'Retry Needed'
                          : 'Pending'}
                      </span>
                      )}
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Apps Script Template Modal */}
      {scriptModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900">
                Google Apps Script Setup (24/7 Automatic Push)
              </h3>
              <button
                type="button"
                onClick={() => setScriptModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Open your existing Google Sheet, go to <strong>Extensions → Apps Script</strong>, paste this code, click <strong>Deploy → New deployment → Web app</strong> (Execute as <em>Me</em>, Access: <em>Anyone</em>), then paste the resulting <code>/exec</code> URL into <strong>Google Sheets Setup</strong> above (or set <code>GOOGLE_SHEETS_WEBHOOK_URL</code> in server secrets).
            </p>
            <pre className="flex-1 overflow-auto bg-slate-900 text-slate-100 rounded-2xl p-4 text-[11px] leading-relaxed font-mono">
              {scriptCode}
            </pre>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handleCopyScript}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
              >
                {copiedScript ? 'Copied!' : 'Copy Script'}
              </button>
              <button
                type="button"
                onClick={() => setScriptModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

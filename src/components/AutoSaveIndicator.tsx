import React, { useEffect, useState } from 'react';
import { activityQueueService, SaveStatusSnapshot } from '../services/activityQueueService';

export const AutoSaveIndicator: React.FC = () => {
  const [snap, setSnap] = useState<SaveStatusSnapshot>(() => activityQueueService.getSnapshot());

  useEffect(() => {
    return activityQueueService.subscribe(setSnap);
  }, []);

  if (snap.status === 'SAVING') {
    return (
      <div
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-bold shrink-0"
        title="Saving your progress automatically..."
        aria-live="polite"
      >
        <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
        <span className="hidden sm:inline">Saving...</span>
      </div>
    );
  }

  if (snap.status === 'OFFLINE_PENDING') {
    return (
      <div
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold shrink-0"
        title="You are offline. Progress is saved safely on this device and will sync automatically when you reconnect."
        aria-live="polite"
      >
        <span className="w-2 h-2 rounded-full bg-amber-500" />
        <span className="hidden sm:inline">
          {snap.pendingCount > 0 ? `Offline · ${snap.pendingCount} pending` : 'Offline'}
        </span>
      </div>
    );
  }

  if (snap.status === 'SYNC_ERROR') {
    return (
      <div
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold shrink-0"
        title="Will retry saving your progress automatically."
        aria-live="polite"
      >
        <span className="w-2 h-2 rounded-full bg-amber-600 animate-pulse" />
        <span className="hidden sm:inline">Retrying save</span>
      </div>
    );
  }

  return (
    <div
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold shrink-0"
      title={
        snap.lastSavedAt
          ? `Progress saved automatically at ${new Date(snap.lastSavedAt).toLocaleTimeString()}`
          : 'Your progress saves automatically'
      }
      aria-live="polite"
    >
      <span className="w-2 h-2 rounded-full bg-emerald-500" />
      <span className="hidden sm:inline">Saved</span>
    </div>
  );
};

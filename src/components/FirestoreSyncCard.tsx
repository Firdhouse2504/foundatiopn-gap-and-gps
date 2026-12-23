import React, { useEffect, useState, useRef } from 'react';
import { onFirebaseAuthChange } from '../services/firebase';
import { firestoreService } from '../services/firestoreService';
import { activityQueueService, SaveStatusSnapshot } from '../services/activityQueueService';
import { Student } from '../types';

interface FirestoreSyncCardProps {
  student?: Student;
}

/**
 * Automatic Progress Backup Status Card.
 * The manual "Save My Progress" button has been removed — all progress saves automatically.
 */
export const FirestoreSyncCard: React.FC<FirestoreSyncCardProps> = ({ student }) => {
  const [snap, setSnap] = useState<SaveStatusSnapshot>(() => activityQueueService.getSnapshot());
  const syncedUidRef = useRef<string | null>(null);

  useEffect(() => {
    return activityQueueService.subscribe(setSnap);
  }, []);

  // Silently keep Cloud Firestore synced whenever an active Firebase user session is present
  useEffect(() => {
    return onFirebaseAuthChange((user) => {
      if (!user) {
        syncedUidRef.current = null;
        return;
      }
      if (student && syncedUidRef.current !== user.uid) {
        syncedUidRef.current = user.uid;
        void firestoreService.syncStudentProfile(student).catch(() => {
          syncedUidRef.current = null;
        });
      }
    });
  }, [student]);

  const statusMeta =
    snap.status === 'SAVING'
      ? {
          icon: 'sync',
          label: 'Saving automatically...',
          badge: 'bg-blue-50 text-blue-700 border-blue-200',
          desc: 'Your lessons, quizzes, and stars are being saved right now.',
        }
      : snap.status === 'OFFLINE_PENDING'
      ? {
          icon: 'cloud_off',
          label: snap.pendingCount > 0 ? `${snap.pendingCount} saved offline` : 'Offline mode',
          badge: 'bg-amber-50 text-amber-800 border-amber-200',
          desc: 'Your progress is safely kept on this device and will sync automatically when you reconnect.',
        }
      : snap.status === 'SYNC_ERROR'
      ? {
          icon: 'schedule',
          label: 'Auto-retrying',
          badge: 'bg-amber-50 text-amber-900 border-amber-200',
          desc: 'No action needed — your progress will finish saving automatically.',
        }
      : {
          icon: 'cloud_done',
          label: 'Auto-saved',
          badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
          desc: snap.lastSavedAt
            ? `Last saved automatically at ${new Date(snap.lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`
            : 'Every lesson, quiz, and star is saved automatically as you learn.',
        };

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-emerald-100 shadow-xs">
      <div className="flex items-center gap-3.5">
        <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
          <span
            className={`material-symbols-outlined text-2xl ${
              snap.status === 'SAVING' ? 'animate-spin' : ''
            }`}
          >
            {statusMeta.icon}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-bold text-base text-slate-900 leading-tight">
              Automatic Progress Saving
            </h3>
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusMeta.badge}`}>
              {statusMeta.label}
            </span>
          </div>
          <p className="text-xs text-slate-500 font-medium mt-0.5">{statusMeta.desc}</p>
        </div>
      </div>
    </div>
  );
};

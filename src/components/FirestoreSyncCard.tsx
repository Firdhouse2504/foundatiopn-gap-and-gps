import React, { useState, useEffect, useRef } from 'react';
import { User } from 'firebase/auth';
import {
  onFirebaseAuthChange,
  signInWithFirebaseGoogle,
  signOutFirebase,
} from '../services/firebase';
import { firestoreService } from '../services/firestoreService';
import { Student } from '../types';
import { soundService } from '../services/soundService';

interface FirestoreSyncCardProps {
  student?: Student;
}

export const FirestoreSyncCard: React.FC<FirestoreSyncCardProps> = ({ student }) => {
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const syncedUidRef = useRef<string | null>(null);

  useEffect(() => {
    return onFirebaseAuthChange((user) => {
      setFbUser(user);
      if (!user) {
        syncedUidRef.current = null;
        return;
      }
      if (student && syncedUidRef.current !== user.uid) {
        syncedUidRef.current = user.uid;
        void firestoreService.syncStudentProfile(student).catch((err: any) => {
          syncedUidRef.current = null;
          setErrorMsg(
            err?.message?.includes('permission')
              ? 'Could not sync profile to Cloud Firestore. Please sign out and sign in again.'
              : 'Could not sync profile to Cloud Firestore.'
          );
        });
      }
    });
  }, [student]);

  const handleConnect = async () => {
    setErrorMsg(null);
    setIsConnecting(true);
    try {
      const user = await signInWithFirebaseGoogle();
      setFbUser(user);
      if (student && syncedUidRef.current !== user.uid) {
        syncedUidRef.current = user.uid;
        await firestoreService.syncStudentProfile(student);
      }
      soundService.playSuccessChime();
    } catch (err: any) {
      syncedUidRef.current = null;
      setErrorMsg(err?.message || 'Could not complete Google Sign-In. Please allow pop-ups and try again.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleSignOut = async () => {
    soundService.playTapSound();
    syncedUidRef.current = null;
    await signOutFirebase();
    setFbUser(null);
  };

  return (
    <div className="bg-white rounded-3xl p-6 border border-blue-100 shadow-sm space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center shrink-0">
            <span className="text-2xl">{fbUser ? '☁️' : '💾'}</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-base text-slate-900 leading-tight">
                Save My Progress Online
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  fbUser
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {fbUser ? 'Saved' : 'Optional'}
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              {fbUser
                ? `Your stars and lessons are safely saved (${fbUser.email || fbUser.displayName}).`
                : 'Sign in with Google to keep your stars, lessons, and streaks safe online.'}
            </p>
          </div>
        </div>

        {fbUser ? (
          <button
            type="button"
            onClick={handleSignOut}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
          >
            Disconnect
          </button>
        ) : (
          <button
            type="button"
            onClick={handleConnect}
            disabled={isConnecting}
            className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-bold shadow-xs transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60 shrink-0 self-start sm:self-auto"
          >
            <svg viewBox="0 0 48 48" className="w-4 h-4 shrink-0">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
            </svg>
            <span>{isConnecting ? 'Connecting...' : 'Sign in with Google'}</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          {errorMsg}
        </div>
      )}
    </div>
  );
};

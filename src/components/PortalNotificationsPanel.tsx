import React from 'react';
import {
  PortalNotificationRecord,
  NotificationType,
  formatFirestoreTime,
} from '../services/portalNotificationsService';

interface PortalNotificationsPanelProps {
  notifications: PortalNotificationRecord[];
  unreadCount: number;
  onMarkRead: (notificationId: string) => void | Promise<void>;
  onMarkAllRead: () => void | Promise<void>;
  onClose?: () => void;
  onSelectNotification?: (notification: PortalNotificationRecord) => void;
  accent?: 'indigo' | 'emerald' | 'blue';
  title?: string;
  emptyText?: string;
  maxHeightClass?: string;
}

const ACCENT_STYLES = {
  indigo: {
    badge: 'bg-indigo-600 text-white',
    unreadBg: 'bg-indigo-50/70 border-indigo-200',
    iconBg: 'bg-indigo-100 text-indigo-700',
    actionText: 'text-indigo-700 hover:text-indigo-900',
    dot: 'bg-indigo-600',
  },
  emerald: {
    badge: 'bg-emerald-600 text-white',
    unreadBg: 'bg-emerald-50/70 border-emerald-200',
    iconBg: 'bg-emerald-100 text-emerald-700',
    actionText: 'text-emerald-700 hover:text-emerald-900',
    dot: 'bg-emerald-600',
  },
  blue: {
    badge: 'bg-blue-600 text-white',
    unreadBg: 'bg-blue-50/70 border-blue-200',
    iconBg: 'bg-blue-100 text-blue-700',
    actionText: 'text-blue-700 hover:text-blue-900',
    dot: 'bg-blue-600',
  },
};

function getNotificationIcon(type: NotificationType): string {
  switch (type) {
    case 'NEW_REQUEST':
      return 'mail';
    case 'REQUEST_REPLY':
      return 'reply';
    case 'REQUEST_RESOLVED':
      return 'task_alt';
    case 'TEACHER_UPDATE':
      return 'campaign';
    case 'STUDENT_ALERT':
      return 'notifications_active';
    case 'SYSTEM_LINK':
      return 'link';
    default:
      return 'notifications';
  }
}

export const PortalNotificationsPanel: React.FC<PortalNotificationsPanelProps> = ({
  notifications,
  unreadCount,
  onMarkRead,
  onMarkAllRead,
  onClose,
  onSelectNotification,
  accent = 'indigo',
  title = 'Notifications',
  emptyText = 'You are all caught up. New updates and replies will appear here automatically.',
  maxHeightClass = 'max-h-[420px]',
}) => {
  const styles = ACCENT_STYLES[accent];

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-lg text-slate-700">notifications</span>
          <h3 className="text-sm font-black text-slate-900">{title}</h3>
          {unreadCount > 0 && (
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-black ${styles.badge}`}>
              {unreadCount} new
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void onMarkAllRead()}
              className={`text-xs font-bold ${styles.actionText} hover:underline cursor-pointer`}
            >
              Mark all read
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              aria-label="Close notifications"
            >
              <span className="material-symbols-outlined text-base">close</span>
            </button>
          )}
        </div>
      </div>

      <div className={`${maxHeightClass} overflow-y-auto divide-y divide-slate-100`}>
        {notifications.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <span className="material-symbols-outlined text-3xl text-slate-300">
              notifications_none
            </span>
            <p className="text-xs font-medium text-slate-500 max-w-xs mx-auto">{emptyText}</p>
          </div>
        ) : (
          notifications.map((notif) => (
            <div
              key={notif.id}
              className={`p-4 transition-colors flex items-start gap-3 ${
                notif.isRead ? 'bg-white' : `${styles.unreadBg} border-l-4`
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  notif.isRead ? 'bg-slate-100 text-slate-500' : styles.iconBg
                }`}
              >
                <span className="material-symbols-outlined text-lg">
                  {getNotificationIcon(notif.type)}
                </span>
              </div>

              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!notif.isRead) void onMarkRead(notif.id);
                      onSelectNotification?.(notif);
                    }}
                    className="text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <p className="text-xs font-black text-slate-900 leading-snug flex items-center gap-1.5">
                      {!notif.isRead && (
                        <span className={`w-2 h-2 rounded-full shrink-0 ${styles.dot}`} />
                      )}
                      <span className="truncate">{notif.title}</span>
                    </p>
                  </button>
                  <span className="text-[10px] font-semibold text-slate-400 whitespace-nowrap shrink-0">
                    {formatFirestoreTime(notif.createdAt)}
                  </span>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed break-words">{notif.body}</p>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <p className="text-[10px] font-semibold text-slate-500">
                    From {notif.senderName} ({notif.senderRole.toLowerCase()})
                    {notif.relatedStudentName ? ` • ${notif.relatedStudentName}` : ''}
                  </p>
                  {!notif.isRead && (
                    <button
                      type="button"
                      onClick={() => void onMarkRead(notif.id)}
                      className={`text-[11px] font-bold ${styles.actionText} hover:underline cursor-pointer shrink-0`}
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

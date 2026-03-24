import { useState, useRef, useEffect } from 'react';
import { 
  Bell, 
  CheckCheck, 
  ClipboardCheck, 
  MessageSquare, 
  Clock, 
  AlertCircle,
  X
} from 'lucide-react';
import { useNotificationStore } from '../../store/notificationStore';
import { formatDistanceToNow } from 'date-fns';

const ICON_MAP: Record<string, React.ReactNode> = {
  ASSIGNMENT: <ClipboardCheck className="w-4 h-4 text-blue-500" />,
  STATUS_CHANGE: <CheckCheck className="w-4 h-4 text-emerald-500" />,
  MENTION: <MessageSquare className="w-4 h-4 text-indigo-500" />,
  DUE_SOON: <Clock className="w-4 h-4 text-amber-500" />,
  DEPENDENCY_BLOCKED: <AlertCircle className="w-4 h-4 text-red-500" />,
};

export const NotificationDropdown = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { notifications, unreadCount, markAsRead, clearAll } = useNotificationStore();
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={dropdownRef}>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className={`relative p-2 rounded-xl transition-all ${
          isOpen ? "bg-input text-main" : "text-muted hover:bg-input hover:text-main"
        }`}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-red-500 text-white text-[9px] font-bold flex items-center justify-center rounded-full border-2 border-[var(--bg-card)] shadow-sm">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-[380px] bg-card rounded-xl shadow-xl border border-main overflow-hidden z-50">
          
          <div className="px-5 py-3.5 border-b border-main flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-main">Notifications</h3>
              <p className="text-[10px] text-muted mt-0.5">{unreadCount} unread</p>
            </div>
            <div className="flex gap-3">
               {unreadCount > 0 && (
                 <button onClick={() => clearAll()} className="text-[11px] font-medium text-[var(--accent)] hover:opacity-80 transition-colors">Mark all read</button>
               )}
               <button onClick={() => setIsOpen(false)} className="text-muted hover:text-main transition-colors">
                  <X className="w-4 h-4" />
               </button>
            </div>
          </div>

          <div className="max-h-[400px] overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="py-14 px-8 text-center space-y-2">
                <div className="w-10 h-10 bg-input rounded-xl flex items-center justify-center mx-auto mb-3">
                  <Bell className="w-5 h-5 text-muted" />
                </div>
                <p className="text-sm font-medium text-muted">No notifications yet</p>
                <p className="text-xs text-muted opacity-60">You're all caught up!</p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-main)]">
                {notifications.map((n) => (
                  <div 
                    key={n._id}
                    onClick={() => markAsRead(n._id)}
                    className={`group p-4 flex gap-3 cursor-pointer transition-all hover:bg-input ${!n.isRead ? "bg-[var(--accent)]/5" : ""}`}
                  >
                    <div className="w-8 h-8 rounded-lg border border-main flex items-center justify-center shrink-0 bg-input">
                      {ICON_MAP[n.type] || <MessageSquare className="w-4 h-4 text-muted" />}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex justify-between items-start">
                        <span className={`text-[10px] font-semibold uppercase tracking-wide ${!n.isRead ? "text-[var(--accent)]" : "text-muted"}`}>
                          {n.type.replace('_', ' ')}
                        </span>
                        <span className="text-[10px] text-muted whitespace-nowrap ml-3">
                          {formatDistanceToNow(new Date(n.createdAt))}
                        </span>
                      </div>
                      <p className={`text-xs leading-relaxed ${!n.isRead ? "text-main font-medium" : "text-muted"}`}>
                        {n.message}
                      </p>
                      {!n.isRead && (
                        <div className="flex items-center gap-1.5 pt-0.5">
                           <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
                           <span className="text-[9px] font-medium text-[var(--accent)]">New</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-2.5 border-t border-main">
            <button className="w-full py-2 rounded-lg bg-input border border-main text-xs font-medium text-muted hover:text-main transition-all">
              View all notifications
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

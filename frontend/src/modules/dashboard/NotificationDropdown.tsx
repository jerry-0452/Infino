import { useState, useRef, useEffect } from 'react';
import { 
  Bell, 
  CheckCheck, 
  ClipboardCheck, 
  MessageSquare, 
  Clock, 
  AlertCircle,
  X,
  Trash2,
  Eye,
  ShieldCheck,
  ArrowRight,
  Zap
} from 'lucide-react';
import { useNotificationStore } from '../../store/notificationStore';
import { formatDistanceToNow, differenceInDays } from 'date-fns';

const ICON_MAP: Record<string, { icon: React.ElementType; color: string; bg: string; border: string }> = {
  ASSIGNMENT: { icon: ClipboardCheck, color: 'text-blue-500', bg: 'bg-blue-500/10', border: 'border-blue-500/20' },
  STATUS_CHANGE: { icon: CheckCheck, color: 'text-emerald-500', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' },
  MENTION: { icon: MessageSquare, color: 'text-indigo-500', bg: 'bg-indigo-500/10', border: 'border-indigo-500/20' },
  DUE_SOON: { icon: Clock, color: 'text-amber-500', bg: 'bg-amber-500/10', border: 'border-amber-500/20' },
  DEPENDENCY_BLOCKED: { icon: AlertCircle, color: 'text-red-500', bg: 'bg-red-500/10', border: 'border-red-500/20' },
  COMMENT: { icon: MessageSquare, color: 'text-cyan-500', bg: 'bg-cyan-500/10', border: 'border-cyan-500/20' },
  SPRINT_STARTED: { icon: Zap, color: 'text-violet-500', bg: 'bg-violet-500/10', border: 'border-violet-500/20' },
  SPRINT_COMPLETED: { icon: ShieldCheck, color: 'text-green-500', bg: 'bg-green-500/10', border: 'border-green-500/20' },
  TICKET_ADDED_TO_SPRINT: { icon: ArrowRight, color: 'text-sky-500', bg: 'bg-sky-500/10', border: 'border-sky-500/20' },
  TICKET_REMOVED_FROM_SPRINT: { icon: ArrowRight, color: 'text-orange-500', bg: 'bg-orange-500/10', border: 'border-orange-500/20' },
  DEFAULT: { icon: Bell, color: 'text-slate-500', bg: 'bg-slate-500/10', border: 'border-slate-500/20' },
};

export const NotificationDropdown = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [showAllModal, setShowAllModal] = useState(false);
  const { notifications, unreadCount, markAsRead, clearAll, deleteNotification } = useNotificationStore();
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

  const getDaysRemaining = (createdAt: string) => {
    const daysOld = differenceInDays(new Date(), new Date(createdAt));
    const remaining = 7 - daysOld;
    return remaining > 0 ? remaining : 0;
  };

  const previewNotifications = notifications.slice(0, 5);

  return (
    <>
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

            <div className="max-h-[350px] overflow-y-auto">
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
                  {previewNotifications.map((n) => {
                    const config = ICON_MAP[n.type] || ICON_MAP.DEFAULT;
                    const IconComp = config.icon;
                    return (
                      <div 
                        key={n._id}
                        onClick={() => markAsRead(n._id)}
                        className={`group p-4 flex gap-3 cursor-pointer transition-all hover:bg-input ${!n.isRead ? "bg-[var(--accent)]/5" : ""}`}
                      >
                        <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${config.bg} ${config.border}`}>
                          <IconComp className={`w-4 h-4 ${config.color}`} />
                        </div>
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex justify-between items-start">
                            <span className={`text-[10px] font-semibold uppercase tracking-wide ${!n.isRead ? "text-[var(--accent)]" : "text-muted"}`}>
                              {n.type.replace(/_/g, ' ')}
                            </span>
                            <span className="text-[10px] text-muted whitespace-nowrap ml-3">
                              {formatDistanceToNow(new Date(n.createdAt))}
                            </span>
                          </div>
                          <p className={`text-xs leading-relaxed line-clamp-2 ${!n.isRead ? "text-main font-medium" : "text-muted"}`}>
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
                    );
                  })}
                </div>
              )}
            </div>

            <div className="p-2.5 border-t border-main">
              <button 
                onClick={() => { setIsOpen(false); setShowAllModal(true); }}
                className="w-full py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold hover:shadow-lg hover:shadow-blue-500/20 transition-all flex items-center justify-center gap-2"
              >
                <Eye className="w-3.5 h-3.5" />
                View All Notifications
              </button>
            </div>
          </div>
        )}
      </div>

      {/* View All Notifications Modal — Command Center Style */}
      {showAllModal && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={() => setShowAllModal(false)} />
          <div className="relative w-full max-w-5xl h-[90vh] bg-[#131317] border border-white/10 rounded-3xl shadow-[0_40px_120px_rgba(0,0,0,0.7)] flex flex-col overflow-hidden animate-in zoom-in-95 fade-in duration-300">
            
            {/* Header */}
            <div className="px-10 pt-8 pb-6 border-b border-white/10 shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-600/20">
                    <Bell className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-white tracking-tight">Notification Center</h2>
                    <p className="text-sm text-white/40 mt-1 font-medium">
                      {notifications.length} total · {unreadCount} unread · Auto-expires in 7 days
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {unreadCount > 0 && (
                    <button
                      onClick={() => clearAll()}
                      className="h-9 px-4 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-white/60 hover:bg-white/10 hover:text-white transition-all"
                    >
                      <CheckCheck className="w-3.5 h-3.5 inline mr-1.5" />
                      Mark All Read
                    </button>
                  )}
                  <button 
                    onClick={() => setShowAllModal(false)} 
                    className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/60 hover:text-white transition-all"
                  >
                    ✕
                  </button>
                </div>
              </div>
            </div>

            {/* Notification List */}
            <div className="flex-1 overflow-y-auto custom-scrollbar">
              {notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center px-6">
                  <div className="w-20 h-20 rounded-3xl bg-white/5 flex items-center justify-center mb-6">
                    <Bell className="w-10 h-10 text-white/10" />
                  </div>
                  <h3 className="text-xl font-bold text-white/80">All Clear</h3>
                  <p className="text-sm text-white/30 mt-2 max-w-sm">No notifications at the moment. They'll appear here when you get mentions, assignments, or status updates.</p>
                </div>
              ) : (
                <div className="divide-y divide-white/5">
                  {notifications.map((n) => {
                    const config = ICON_MAP[n.type] || ICON_MAP.DEFAULT;
                    const IconComp = config.icon;
                    const daysRemaining = getDaysRemaining(n.createdAt);
                    return (
                      <div 
                        key={n._id}
                        className={`px-10 py-5 flex items-start gap-4 transition-all hover:bg-white/[0.02] group relative ${!n.isRead ? 'bg-blue-600/[0.03]' : ''}`}
                      >
                        {/* Icon */}
                        <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${config.bg} ${config.border}`}>
                          <IconComp className={`w-5 h-5 ${config.color}`} />
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-3 mb-1">
                            <span className={`text-[10px] font-black uppercase tracking-widest ${!n.isRead ? 'text-blue-400' : 'text-white/30'}`}>
                              {n.title || n.type.replace(/_/g, ' ')}
                            </span>
                            {!n.isRead && (
                              <span className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
                            )}
                          </div>
                          <p className={`text-sm leading-relaxed ${!n.isRead ? 'text-white font-medium' : 'text-white/50'}`}>
                            {n.message}
                          </p>
                          <div className="flex items-center gap-4 mt-2">
                            <span className="text-[10px] font-bold text-white/20">
                              {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                            </span>
                            <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border ${
                              daysRemaining <= 1 ? 'bg-red-500/10 border-red-500/20 text-red-400' :
                              daysRemaining <= 3 ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' :
                              'bg-white/5 border-white/10 text-white/30'
                            }`}>
                              {daysRemaining}d left
                            </span>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                          {!n.isRead && (
                            <button
                              onClick={() => markAsRead(n._id)}
                              className="h-8 px-3 rounded-lg bg-white/5 border border-white/10 text-[10px] font-bold text-white/60 hover:bg-blue-600 hover:text-white hover:border-blue-500 transition-all flex items-center gap-1.5"
                            >
                              <Eye className="w-3 h-3" />
                              Read
                            </button>
                          )}
                          <button
                            onClick={() => deleteNotification(n._id)}
                            className="h-8 w-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:bg-red-500/20 hover:text-red-400 hover:border-red-500/30 transition-all"
                            title="Delete notification"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-10 py-4 border-t border-white/10 flex items-center justify-between shrink-0 bg-[#131317]">
              <p className="text-[10px] font-bold text-white/20 uppercase tracking-widest">
                Notifications expire automatically after 7 days
              </p>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-white/30">
                  {notifications.filter(n => !n.isRead).length} unread
                </span>
                <span className="text-white/10">·</span>
                <span className="text-[10px] font-bold text-white/30">
                  {notifications.length} total
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

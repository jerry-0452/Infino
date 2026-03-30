import React, { useState } from 'react';
import { useNotificationStore } from '../../store/notificationStore';
import { formatDistanceToNow, differenceInDays } from 'date-fns';
import { Bell, ShieldCheck, MessageCircle, ArrowRight, AlertCircle, X, Trash2, Eye, CheckCheck, Clock, ClipboardCheck, Zap } from 'lucide-react';
import { cn } from '../../utils/cn';

const TYPE_CONFIG: Record<string, { icon: React.ElementType; color: string; bg: string; border: string }> = {
  'ASSIGNMENT': { icon: ClipboardCheck, color: 'text-blue-500', bg: 'bg-blue-500/10', border: 'border-blue-500/20' },
  'COMMENT': { icon: MessageCircle, color: 'text-emerald-500', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' },
  'STATUS_CHANGE': { icon: ArrowRight, color: 'text-amber-500', bg: 'bg-amber-500/10', border: 'border-amber-500/20' },
  'MENTION': { icon: MessageCircle, color: 'text-indigo-500', bg: 'bg-indigo-500/10', border: 'border-indigo-500/20' },
  'DUE_SOON': { icon: Clock, color: 'text-orange-500', bg: 'bg-orange-500/10', border: 'border-orange-500/20' },
  'URGENT': { icon: AlertCircle, color: 'text-red-500', bg: 'bg-red-500/10', border: 'border-red-500/20' },
  'OVERDUE': { icon: AlertCircle, color: 'text-red-600', bg: 'bg-red-600/10', border: 'border-red-600/20' },
  'REOPEN': { icon: ArrowRight, color: 'text-indigo-500', bg: 'bg-indigo-500/10', border: 'border-indigo-500/20' },
  'SPRINT_STARTED': { icon: Zap, color: 'text-violet-500', bg: 'bg-violet-500/10', border: 'border-violet-500/20' },
  'SPRINT_COMPLETED': { icon: ShieldCheck, color: 'text-green-500', bg: 'bg-green-500/10', border: 'border-green-500/20' },
  'TICKET_ADDED_TO_SPRINT': { icon: ArrowRight, color: 'text-sky-500', bg: 'bg-sky-500/10', border: 'border-sky-500/20' },
  'TICKET_REMOVED_FROM_SPRINT': { icon: ArrowRight, color: 'text-orange-500', bg: 'bg-orange-500/10', border: 'border-orange-500/20' },
  'DEFAULT': { icon: Bell, color: 'text-slate-500', bg: 'bg-slate-500/10', border: 'border-slate-500/20' }
};

const getDaysRemaining = (createdAt: string) => {
  const daysOld = differenceInDays(new Date(), new Date(createdAt));
  const remaining = 7 - daysOld;
  return remaining > 0 ? remaining : 0;
};

export const NotificationList: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { notifications, unreadCount, markAsRead, clearAll, deleteNotification, loading } = useNotificationStore();
  const [showAllModal, setShowAllModal] = useState(false);

  const previewNotifications = notifications.slice(0, 5);

  return (
    <>
      <div className="flex flex-col h-full max-h-[500px] w-80 bg-card border border-main rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
        <div className="px-4 py-3 border-b border-main flex items-center justify-between bg-input/20">
          <h3 className="text-xs font-black uppercase tracking-widest text-main flex items-center gap-2">
            <Bell className="w-3.5 h-3.5 text-blue-500" />
            Inbox
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.5 bg-red-500 text-white text-[8px] font-black rounded-full min-w-[16px] text-center">
                {unreadCount}
              </span>
            )}
          </h3>
          <div className="flex items-center gap-2">
             <button 
               onClick={() => clearAll()}
               className="text-[10px] font-bold text-blue-600 hover:underline px-2 py-1"
             >
               Mark all read
             </button>
             <button onClick={onClose} className="p-1 hover:bg-input rounded-lg transition-colors">
                <X className="w-4 h-4 text-muted" />
             </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {loading ? (
            <div className="p-10 flex justify-center">
              <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-10 flex flex-col items-center text-center">
              <div className="w-12 h-12 bg-input rounded-2xl flex items-center justify-center text-muted mb-3">
                <Bell className="w-6 h-6 opacity-20" />
              </div>
              <p className="text-xs font-bold text-muted">All caught up!</p>
              <p className="text-[10px] text-muted/60 mt-1">No new notifications.</p>
            </div>
          ) : (
            <div className="divide-y divide-main">
              {previewNotifications.map((n) => {
                const config = TYPE_CONFIG[n.type] || TYPE_CONFIG['DEFAULT'];
                const Icon = config.icon;
                return (
                  <div 
                    key={n._id} 
                    className={cn(
                      "p-4 flex gap-3 transition-colors hover:bg-input/50 relative group",
                      !n.isRead && "bg-blue-50/30"
                    )}
                    onClick={() => !n.isRead && markAsRead(n._id)}
                  >
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border", config.bg, config.border, config.color)}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] font-black uppercase tracking-wider text-muted truncate">
                          {n.title || 'Nexus Alert'}
                        </p>
                        <div className="flex items-center gap-2">
                          <span className="text-[9px] font-bold text-muted/40 whitespace-nowrap">
                            {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                          </span>
                          <button 
                            onClick={(e) => { e.stopPropagation(); deleteNotification(n._id); }}
                            className="p-1 opacity-10 group-hover:opacity-100 hover:bg-red-500/10 hover:text-red-500 rounded transition-all"
                          >
                             <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <p className={cn("text-[11px] mt-1 line-clamp-2 leading-relaxed font-semibold", n.isRead ? "text-muted" : "text-main")}>
                        {n.message}
                      </p>
                      
                      {!n.isRead && (
                        <div className="absolute top-4 right-4 w-1.5 h-1.5 bg-blue-500 rounded-full" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        
        <div className="px-3 py-2.5 bg-input/10 border-t border-main">
           <button 
             onClick={() => { onClose(); setShowAllModal(true); }}
             className="w-full py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-[10px] font-bold uppercase tracking-widest hover:shadow-lg hover:shadow-blue-500/20 transition-all flex items-center justify-center gap-2"
           >
             <Eye className="w-3.5 h-3.5" />
             View All Notifications
           </button>
        </div>
      </div>

      {/* View All Notifications — Command Center Modal */}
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
                    const config = TYPE_CONFIG[n.type] || TYPE_CONFIG['DEFAULT'];
                    const Icon = config.icon;
                    const daysRemaining = getDaysRemaining(n.createdAt);
                    return (
                      <div 
                        key={n._id}
                        className={cn(
                          "px-10 py-5 flex items-start gap-4 transition-all hover:bg-white/[0.02] group relative",
                          !n.isRead && 'bg-blue-600/[0.03]'
                        )}
                      >
                        {/* Icon */}
                        <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border", config.bg, config.border)}>
                          <Icon className={cn("w-5 h-5", config.color)} />
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-3 mb-1">
                            <span className={cn("text-[10px] font-black uppercase tracking-widest", !n.isRead ? 'text-blue-400' : 'text-white/30')}>
                              {n.title || n.type.replace(/_/g, ' ')}
                            </span>
                            {!n.isRead && (
                              <span className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
                            )}
                          </div>
                          <p className={cn("text-sm leading-relaxed", !n.isRead ? 'text-white font-medium' : 'text-white/50')}>
                            {n.message}
                          </p>
                          <div className="flex items-center gap-4 mt-2">
                            <span className="text-[10px] font-bold text-white/20">
                              {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                            </span>
                            <span className={cn(
                              "text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border",
                              daysRemaining <= 1 ? 'bg-red-500/10 border-red-500/20 text-red-400' :
                              daysRemaining <= 3 ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' :
                              'bg-white/5 border-white/10 text-white/30'
                            )}>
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

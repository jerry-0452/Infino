import React from 'react';
import { useNotificationStore } from '../../store/notificationStore';
import { formatDistanceToNow } from 'date-fns';
import { Bell, ShieldCheck, MessageCircle, ArrowRight, AlertCircle, X, Trash2 } from 'lucide-react';
import { cn } from '../../utils/cn';

const TYPE_CONFIG: Record<string, { icon: any, color: string, bg: string, border: string }> = {
  'ASSIGNMENT': { icon: ShieldCheck, color: 'text-blue-500', bg: 'bg-blue-500/10', border: 'border-blue-500/20' },
  'COMMENT': { icon: MessageCircle, color: 'text-emerald-500', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' },
  'STATUS_CHANGE': { icon: ArrowRight, color: 'text-amber-500', bg: 'bg-amber-500/10', border: 'border-amber-500/20' },
  'URGENT': { icon: AlertCircle, color: 'text-red-500', bg: 'bg-red-500/10', border: 'border-red-500/20' },
  'OVERDUE': { icon: AlertCircle, color: 'text-red-600', bg: 'bg-red-600/10', border: 'border-red-600/20' },
  'REOPEN': { icon: ArrowRight, color: 'text-indigo-500', bg: 'bg-indigo-500/10', border: 'border-indigo-500/20' },
  'DEFAULT': { icon: Bell, color: 'text-slate-500', bg: 'bg-slate-500/10', border: 'border-slate-500/20' }
};

export const NotificationList: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { notifications, markAsRead, clearAll, deleteNotification, loading } = useNotificationStore();

  return (
    <div className="flex flex-col h-full max-h-[500px] w-80 bg-card border border-main rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
      <div className="px-4 py-3 border-b border-main flex items-center justify-between bg-input/20">
        <h3 className="text-xs font-black uppercase tracking-widest text-main flex items-center gap-2">
          <Bell className="w-3.5 h-3.5 text-blue-500" />
          Inbox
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
            {notifications.map((n) => {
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
      
      <div className="px-4 py-2 bg-input/10 border-t border-main text-center">
         <button className="text-[10px] font-bold text-muted hover:text-main transition-colors">
            View All Activity
         </button>
      </div>
    </div>
  );
};

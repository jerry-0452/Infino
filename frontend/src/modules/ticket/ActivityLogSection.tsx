import React, { useState } from 'react';
import { History, Activity, Loader2, 
  FileEdit, CheckSquare, MessageSquare, UserPlus, ArrowRightLeft, 
  RotateCcw, XCircle, Trash2, Plus, RefreshCw
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface ActivityLogSectionProps {
  activities: any[];
  loadingActivity: boolean;
}

// Map action types to readable descriptions and icons
const ACTION_MAP: Record<string, { label: string; icon: any; color: string; getBadge: (meta: any) => string }> = {
  TICKET_CREATED: { label: 'Created ticket', icon: Plus, color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20', getBadge: (meta) => meta?.title ? `Title: "${meta.title}"` : '' },
  TICKET_UPDATED: { label: 'Updated details', icon: FileEdit, color: 'text-blue-500 bg-blue-500/10 border-blue-500/20', getBadge: (meta) => meta?.fields ? `Changed: ${meta.fields.join(', ')}` : '' },
  TICKET_CLOSED: { label: 'Closed ticket', icon: XCircle, color: 'text-red-500 bg-red-500/10 border-red-500/20', getBadge: (meta) => meta?.status || 'DONE' },
  TICKET_DELETED: { label: 'Deleted ticket', icon: Trash2, color: 'text-red-600 bg-red-600/10 border-red-600/20', getBadge: (meta) => meta?.title || '' },
  TICKET_RESTORED: { label: 'Restored ticket', icon: RefreshCw, color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20', getBadge: (meta) => meta?.title || '' },
  STATUS_UPDATED: { label: 'Changed status', icon: ArrowRightLeft, color: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20', getBadge: (meta) => meta?.from && meta?.to ? `${meta.to} from ${meta.from}` : '' },
  USERS_ASSIGNED: { label: 'Assigned users', icon: UserPlus, color: 'text-cyan-500 bg-cyan-500/10 border-cyan-500/20', getBadge: (meta) => meta?.assigned || '' },
  ASSIGNEES_CHANGED: { label: 'Changed assignees', icon: UserPlus, color: 'text-cyan-500 bg-cyan-500/10 border-cyan-500/20', getBadge: (meta) => meta?.newUserIds ? `Added ${meta.newUserIds.length} user(s)` : '' },
  CHECKLIST_ITEM_ADDED: { label: 'Added checklist item', icon: Plus, color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20', getBadge: (meta) => meta?.item || '' },
  CHECKLIST_ITEM_UPDATED: { label: 'Updated checklist item', icon: CheckSquare, color: 'text-blue-500 bg-blue-500/10 border-blue-500/20', getBadge: (meta) => meta?.update?.title || '' },
  CHECKLIST_ITEM_TOGGLED: { label: 'Toggled item', icon: CheckSquare, color: 'text-amber-500 bg-amber-500/10 border-amber-500/20', getBadge: (meta) => meta?.isDone ? '✅ Completed' : '⬜ Unchecked' },
  CHECKLIST_ITEM_DELETED: { label: 'Deleted checklist item', icon: Trash2, color: 'text-red-500 bg-red-500/10 border-red-500/20', getBadge: () => '' },
  CHECKLIST_REORDERED: { label: 'Reordered checklist', icon: ArrowRightLeft, color: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20', getBadge: () => '' },
  COMMENT_ADDED: { label: 'Added comment', icon: MessageSquare, color: 'text-purple-500 bg-purple-500/10 border-purple-500/20', getBadge: (meta) => meta?.text || '' },
  COMMENT_DELETED: { label: 'Deleted comment', icon: Trash2, color: 'text-red-500 bg-red-500/10 border-red-500/20', getBadge: () => '' },
  TICKET_REOPENED: { label: 'Reopened ticket', icon: RotateCcw, color: 'text-amber-500 bg-amber-500/10 border-amber-500/20', getBadge: (meta) => meta?.reason || '' },
};

const DEFAULT_ACTION = { label: 'Performed action', icon: Activity, color: 'text-slate-500 bg-slate-500/10 border-slate-500/20', getBadge: () => '' };

export const ActivityLogSection: React.FC<ActivityLogSectionProps> = ({ activities, loadingActivity }) => {
  const [hoveredActivity, setHoveredActivity] = useState<string | null>(null);

  return (
    <div className="space-y-4 pt-6 border-t border-main">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-indigo-600/10 border border-indigo-600/20 flex items-center justify-center">
            <History className="w-4 h-4 text-indigo-600" />
          </div>
          <h4 className="text-[10px] font-black uppercase tracking-widest text-indigo-600/80">Activity Log</h4>
        </div>
        <span className="text-[9px] font-black text-muted uppercase tracking-widest bg-input border border-main px-2 py-0.5 rounded-full">Real-time Feed</span>
      </div>

      <div className="space-y-1 max-h-[400px] overflow-y-auto custom-scrollbar pr-2 leading-tight">
        {loadingActivity ? (
          <div className="py-10 text-center"><Loader2 className="w-6 h-6 animate-spin text-muted/20 mx-auto" /></div>
        ) : activities.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <Activity className="w-8 h-8 text-muted/20 mx-auto" />
            <p className="text-[10px] font-bold text-muted uppercase tracking-widest">No Activity Recorded</p>
          </div>
        ) : (
          activities.map((act, i) => {
            const actionInfo = ACTION_MAP[act.action] || DEFAULT_ACTION;
            const ActionIcon = actionInfo.icon;
            const badge = actionInfo.getBadge(act.metadata);
            const userName = `${act.userId?.firstName || ''} ${act.userId?.lastName || ''}`.trim() || 'System';
            const isHovered = hoveredActivity === act._id;

            return (
              <div key={act._id} className="relative pl-12 pb-5 last:pb-0 group">
                {/* Timeline line */}
                {i !== activities.length - 1 && (
                  <div className="absolute left-[19px] top-9 bottom-[-4px] w-[2px] bg-indigo-500/20 dark:bg-indigo-500/10" />
                )}
                
                {/* Icon circle */}
                <div className={`absolute left-0 top-1 w-10 h-10 rounded-2xl border flex items-center justify-center shadow-sm ${actionInfo.color}`}>
                  <ActionIcon className="w-4 h-4" />
                </div>

                <div className="space-y-1.5 pt-0.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5 flex-wrap relative">
                      {/* User name with hover tooltip */}
                      <span 
                        className="text-[11px] font-black text-blue-600 cursor-pointer hover:underline relative"
                        onMouseEnter={() => setHoveredActivity(act._id)}
                        onMouseLeave={() => setHoveredActivity(null)}
                      >
                        {userName}
                        
                        {/* Simple Hint Tooltip */}
                        {isHovered && act.metadata && Object.keys(act.metadata).length > 0 && (
                          <div 
                            className={`absolute left-0 z-[100] w-max max-w-[200px] bg-slate-900 border border-slate-800 rounded-xl shadow-xl p-2.5 space-y-1.5 animate-in fade-in duration-200 cursor-default ${i >= Math.max(0, activities.length - 2) ? 'bottom-full mb-1 slide-in-from-bottom-1' : 'top-full mt-1 slide-in-from-top-1'}`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <p className="text-[10px] font-bold text-white mb-1.5 border-b border-white/10 pb-1.5 flex items-center gap-1.5">
                              {userName} <span className="font-normal text-slate-400 truncate">{actionInfo.label}</span>
                            </p>
                            {Object.entries(act.metadata).map(([key, value]) => {
                              let valStr = Array.isArray(value) ? value.join(', ') : String(value);
                              return (
                                <p key={key} className="text-[9px] text-slate-300 leading-tight">
                                  <span className="font-bold text-slate-500 capitalize">{key.replace(/([A-Z])/g, ' $1')}:</span> {valStr.length > 40 ? valStr.substring(0, 40) + '...' : valStr}
                                </p>
                              );
                            })}
                          </div>
                        )}
                      </span>

                      <span className="text-[11px] font-bold text-main">{actionInfo.label}</span>
                    </div>
                    
                    <span className="text-[9px] font-medium text-muted/40 whitespace-nowrap">
                      {formatDistanceToNow(new Date(act.createdAt), { addSuffix: true })}
                    </span>
                  </div>

                  {/* Action badge */}
                  {badge && (
                    <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-bold ${actionInfo.color}`}>
                      <ActionIcon className="w-3 h-3" />
                      <span className="truncate max-w-[300px]">{badge}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

import React from 'react';
import { History, Activity, Loader2 } from 'lucide-react';
import { format } from 'date-fns';

interface ActivityLogSectionProps {
  activities: any[];
  loadingActivity: boolean;
}

export const ActivityLogSection: React.FC<ActivityLogSectionProps> = ({ activities, loadingActivity }) => {
  return (
    <div className="space-y-4 pt-6 border-t border-main">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-indigo-600/10 border border-indigo-600/20 flex items-center justify-center">
            <History className="w-4 h-4 text-indigo-600" />
          </div>
          <h4 className="text-[10px] font-black uppercase tracking-widest text-indigo-600/80">Mission Telemetry</h4>
        </div>
        <span className="text-[9px] font-black text-muted uppercase tracking-widest bg-input border border-main px-2 py-0.5 rounded-full">Real-time Feed</span>
      </div>

      <div className="space-y-3 max-h-[300px] overflow-y-auto custom-scrollbar pr-2 leading-tight">
        {loadingActivity ? (
          <div className="py-10 text-center"><Loader2 className="w-6 h-6 animate-spin text-muted/20 mx-auto" /></div>
        ) : activities.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <Activity className="w-8 h-8 text-muted/20 mx-auto" />
            <p className="text-[10px] font-bold text-muted uppercase tracking-widest">No Telemetry Recorded</p>
          </div>
        ) : (
          activities.map((act, i) => (
            <div key={act._id} className="relative pl-8 pb-4 last:pb-0">
              {i !== activities.length - 1 && (
                <div className="absolute left-[11px] top-6 bottom-0 w-[2px] bg-border-main" />
              )}
              <div className="absolute left-0 top-1 w-6 h-6 rounded-lg bg-input border border-main flex items-center justify-center overflow-hidden">
                {act.userId?.avatarUrl ? (
                  <img src={act.userId.avatarUrl} className="w-full h-full object-cover" alt="User avatar" />
                ) : (
                  <span className="text-[8px] font-black">{act.userId?.firstName?.[0] || 'S'}</span>
                )}
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-4">
                  <p className="text-[11px] font-bold text-main leading-none">
                    <span className="text-blue-600">{act.userId?.firstName} {act.userId?.lastName}</span>
                    <span className="text-muted/60 mx-1 font-medium lowercase">initiated</span>
                    <span className="uppercase text-[10px] tracking-tight">{act.action.replace(/_/g, ' ')}</span>
                  </p>
                  <span className="text-[9px] font-medium text-muted/40 whitespace-nowrap">
                    {format(new Date(act.createdAt), 'HH:mm')}
                  </span>
                </div>
                {act.metadata && (Object.keys(act.metadata).length > 0) && (
                  <p className="text-[9px] text-muted italic line-clamp-1 opacity-60">
                    {JSON.stringify(act.metadata).replace(/[{}"]/g, '')}
                  </p>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

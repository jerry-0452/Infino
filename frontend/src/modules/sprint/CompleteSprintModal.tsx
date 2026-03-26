import { useState, useEffect } from 'react';
import { X, CheckCircle2, AlertTriangle, Inbox, Zap, Loader2, Target } from 'lucide-react';
import { getSprintCompletionSummary, completeSprintWithAction, getProjectSprints } from '../../services/sprint.service';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  sprintId: string;
  projectId: string;
  onComplete: () => void;
}

export const CompleteSprintModal = ({ isOpen, onClose, sprintId, projectId, onComplete }: Props) => {
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [summary, setSummary] = useState<any>(null);
  const [nextSprints, setNextSprints] = useState<any[]>([]);
  const [incompleteAction, setIncompleteAction] = useState<'MOVE_TO_BACKLOG' | 'MOVE_TO_NEXT_SPRINT'>('MOVE_TO_BACKLOG');
  const [selectedNextSprintId, setSelectedNextSprintId] = useState<string>('');

  useEffect(() => {
    if (isOpen && sprintId) {
      loadData();
    }
  }, [isOpen, sprintId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [summaryRes, sprintsRes] = await Promise.all([
        getSprintCompletionSummary(sprintId),
        getProjectSprints(projectId)
      ]);

      if (summaryRes.success) setSummary(summaryRes.data);
      if (sprintsRes.success) {
        // Filter out current sprint and completed sprints
        const available = (sprintsRes.data || []).filter((s: any) => s._id !== sprintId && s.status === 'PLANNED');
        setNextSprints(available);
        if (available.length > 0) {
          setSelectedNextSprintId(available[0]._id);
          setIncompleteAction('MOVE_TO_NEXT_SPRINT');
        }
      }
    } catch (error) {
      console.error('Failed to load sprint summary:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleComplete = async () => {
    setCompleting(true);
    try {
      const res = await completeSprintWithAction(sprintId, {
        incompleteAction,
        nextSprintId: incompleteAction === 'MOVE_TO_NEXT_SPRINT' ? selectedNextSprintId : null
      });
      if (res.success) {
        onComplete();
        onClose();
      }
    } catch (error) {
      console.error('Failed to complete sprint:', error);
    } finally {
      setCompleting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 md:p-10">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-in fade-in duration-300" onClick={onClose} />
      
      <div className="relative w-full max-w-2xl bg-card border border-main rounded-[2.5rem] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
        
        {/* Header */}
        <div className="px-8 py-6 border-b border-main flex items-center justify-between bg-input/10">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-emerald-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-emerald-600/20">
               <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-black text-main uppercase tracking-tight">Complete Mission</h2>
              <p className="text-[10px] font-black text-muted uppercase tracking-widest mt-0.5 opacity-60">Finalizing execution & offboarding assets</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-input rounded-xl transition-all text-muted hover:text-main">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-8 space-y-8">
          {loading ? (
            <div className="py-20 flex flex-col items-center gap-4">
               <Loader2 className="w-10 h-10 animate-spin text-emerald-600" />
               <p className="text-[10px] font-black uppercase tracking-widest text-muted">Analyzing Mission Results...</p>
            </div>
          ) : (
            <>
              {/* Stats Overview */}
              <div className="grid grid-cols-2 gap-4">
                 <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-3xl p-6 flex flex-col gap-1">
                    <p className="text-[10px] font-black text-emerald-600/60 uppercase tracking-widest">Completed</p>
                    <div className="flex items-center gap-2">
                       <Zap className="w-5 h-5 text-emerald-600 fill-current" />
                       <span className="text-3xl font-black text-main">{summary?.completedCount || 0}</span>
                       <span className="text-xs font-bold text-muted mt-2 ml-1">Tickets</span>
                    </div>
                 </div>
                 <div className="bg-amber-500/5 border border-amber-500/20 rounded-3xl p-6 flex flex-col gap-1">
                    <p className="text-[10px] font-black text-amber-600/60 uppercase tracking-widest">Incomplete</p>
                    <div className="flex items-center gap-2">
                       <AlertTriangle className="w-5 h-5 text-amber-500" />
                       <span className="text-3xl font-black text-main">{summary?.incompleteCount || 0}</span>
                       <span className="text-xs font-bold text-muted mt-2 ml-1">Pending</span>
                    </div>
                 </div>
              </div>

              {/* Action Selection */}
              {summary?.incompleteCount > 0 && (
                <div className="space-y-4 pt-2">
                   <div className="flex items-center gap-3">
                      <span className="text-[11px] font-black text-main uppercase tracking-widest">Incomplete Mission Protocol</span>
                      <div className="h-px flex-1 bg-border-main" />
                   </div>
                   
                   <div className="grid grid-cols-1 gap-3">
                      <button 
                        onClick={() => setIncompleteAction('MOVE_TO_BACKLOG')}
                        className={cn("p-5 rounded-3xl border text-left transition-all flex items-center justify-between group", 
                          incompleteAction === 'MOVE_TO_BACKLOG' ? "bg-blue-600/5 border-blue-600/50 shadow-lg shadow-blue-500/5" : "bg-input/30 border-main hover:border-blue-500/30"
                        )}
                      >
                         <div className="flex items-center gap-4">
                            <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center transition-colors", 
                               incompleteAction === 'MOVE_TO_BACKLOG' ? "bg-blue-600 text-white" : "bg-card border border-main text-muted"
                            )}>
                               <Inbox className="w-5 h-5" />
                            </div>
                            <div>
                               <p className="text-sm font-black text-main uppercase tracking-tight">Move to Backlog</p>
                               <p className="text-[10px] font-bold text-muted uppercase tracking-widest">Assets will be off-mission until reassigned</p>
                            </div>
                         </div>
                         <div className={cn("w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all", 
                            incompleteAction === 'MOVE_TO_BACKLOG' ? "border-blue-600 bg-blue-600 text-white" : "border-main"
                         )}>
                            {incompleteAction === 'MOVE_TO_BACKLOG' && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                         </div>
                      </button>

                      <button 
                        onClick={() => setIncompleteAction('MOVE_TO_NEXT_SPRINT')}
                        className={cn("p-5 rounded-3xl border text-left transition-all flex items-center justify-between group", 
                          incompleteAction === 'MOVE_TO_NEXT_SPRINT' ? "bg-amber-600/5 border-amber-600/50 shadow-lg shadow-amber-500/5" : "bg-input/30 border-main hover:border-amber-500/30",
                          nextSprints.length === 0 && "opacity-50 cursor-not-allowed"
                        )}
                        disabled={nextSprints.length === 0}
                      >
                         <div className="flex items-center gap-4">
                            <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center transition-colors", 
                               incompleteAction === 'MOVE_TO_NEXT_SPRINT' ? "bg-amber-600 text-white" : "bg-card border border-main text-muted"
                            )}>
                               <Target className="w-5 h-5" />
                            </div>
                            <div className="space-y-1">
                               <p className="text-sm font-black text-main uppercase tracking-tight">Move to Future Mission</p>
                               {nextSprints.length > 0 ? (
                                  <select 
                                    className="bg-transparent text-[10px] font-black text-amber-600 uppercase tracking-widest outline-none cursor-pointer"
                                    value={selectedNextSprintId}
                                    onChange={(e) => { e.stopPropagation(); setSelectedNextSprintId(e.target.value); }}
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                     {nextSprints.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
                                  </select>
                               ) : (
                                  <p className="text-[10px] font-bold text-muted uppercase tracking-widest italic">No planned missions available</p>
                               )}
                            </div>
                         </div>
                         <div className={cn("w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all", 
                            incompleteAction === 'MOVE_TO_NEXT_SPRINT' ? "border-amber-600 bg-amber-600 text-white" : "border-main"
                         )}>
                            {incompleteAction === 'MOVE_TO_NEXT_SPRINT' && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                         </div>
                      </button>
                   </div>
                </div>
              )}

              {summary?.incompleteCount === 0 && (
                <div className="py-10 flex flex-col items-center text-center space-y-4">
                   <div className="w-16 h-16 bg-emerald-600/10 rounded-full flex items-center justify-center text-emerald-600">
                      <Zap className="w-10 h-10 fill-current" />
                   </div>
                   <div className="space-y-1">
                      <h3 className="text-lg font-black text-main uppercase italic">Perfect Execution</h3>
                      <p className="text-xs font-bold text-muted uppercase tracking-widest">All objectives reached. No assets to redeploy.</p>
                   </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-8 py-6 border-t border-main bg-input/10 flex justify-end gap-4">
          <button 
            onClick={onClose}
            className="h-11 px-6 bg-card border border-main rounded-xl text-xs font-black uppercase tracking-widest text-muted hover:text-main transition-all active:scale-95"
          >
            Cancel
          </button>
          <button 
            onClick={handleComplete}
            disabled={completing || loading}
            className="h-11 px-8 bg-emerald-600 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-emerald-500/20 active:scale-95 flex items-center gap-2 disabled:opacity-50"
          >
            {completing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            Confirm Mission End
          </button>
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { ChevronDown, Activity } from 'lucide-react';
import { cn } from '../../utils/cn';
import { CustomDatePicker } from '../../components/ui/CustomCalendar';

interface TicketMetadataSectionProps {
  ticket: any;
  columns: any[];
  priorities: any[];
  scopes: any[];
  allSprints: any[];
  prioTheme: any;
  ICON_MAP: Record<string, any>;
  showStatusPicker: boolean;
  setShowStatusPicker: (v: boolean) => void;
  showPriorityPicker: boolean;
  setShowPriorityPicker: (v: boolean) => void;
  showScopePicker: boolean;
  setShowScopePicker: (v: boolean) => void;
  showSprintPicker: boolean;
  setShowSprintPicker: (v: boolean) => void;
  handleQuickUpdate: (update: any) => void;
  isAddingPriority: boolean;
  setIsAddingPriority: (v: boolean) => void;
  newPriorityName: string;
  setNewPriorityName: (v: string) => void;
  isAddingScope: boolean;
  setIsAddingScope: (v: boolean) => void;
  newScopeName: string;
  setNewScopeName: (v: string) => void;
  createMetadata: (data: any) => Promise<void>;
  onNoActiveSprint?: () => void;
}

export const TicketMetadataSection: React.FC<TicketMetadataSectionProps> = ({
  ticket, columns, priorities, scopes, allSprints,
  prioTheme, ICON_MAP,
  showStatusPicker, setShowStatusPicker,
  showPriorityPicker, setShowPriorityPicker,
  showScopePicker, setShowScopePicker,
  showSprintPicker, setShowSprintPicker,
  handleQuickUpdate,
  isAddingPriority, setIsAddingPriority,
  newPriorityName, setNewPriorityName,
  isAddingScope, setIsAddingScope,
  newScopeName, setNewScopeName,
  createMetadata,
  onNoActiveSprint
}) => {
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="space-y-2 relative" data-picker-dropdown="status">
          <label className="text-[10px] font-black uppercase tracking-widest text-muted ml-1">Status</label>
          <button 
            data-picker-trigger
            onClick={(e) => { e.stopPropagation(); setShowStatusPicker(!showStatusPicker); }}
            className="w-full h-12 bg-input border border-main rounded-2xl px-4 flex items-center justify-between hover:border-blue-500/50 transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
              <span className="text-xs font-black uppercase">{ticket.status || 'To Do'}</span>
            </div>
            <ChevronDown className={cn("w-4 h-4 text-muted transition-transform", showStatusPicker && "rotate-180")} />
          </button>
          {showStatusPicker && (
            <div data-picker-dropdown="status" className="absolute top-full left-0 w-full mt-2 bg-card border border-main rounded-2xl shadow-2xl z-[60] py-2 animate-in fade-in slide-in-from-top-2">
              {columns.map(col => (
                <button key={col._id} onClick={() => handleQuickUpdate({ status: col.name.toUpperCase() })} className="w-full px-4 py-2.5 text-left hover:bg-input flex items-center gap-3 transition-colors">
                  <div className={cn("w-1.5 h-1.5 rounded-full", (ticket.status || 'TO DO') === col.name.toUpperCase() ? "bg-blue-600" : "bg-slate-300")} />
                  <span className="text-xs font-bold uppercase">{col.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2 relative" data-picker-dropdown="priority">
          <label className="text-[10px] font-black uppercase tracking-widest text-muted ml-1">Priority</label>
          <button 
            data-picker-trigger
            onClick={(e) => { e.stopPropagation(); setShowPriorityPicker(!showPriorityPicker); }}
            className="w-full h-12 bg-input border border-main rounded-2xl px-4 flex items-center justify-between hover:border-blue-500/50 transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <div className={cn("w-2 h-2 rounded-full", prioTheme.dot)} />
              <span className="text-xs font-black uppercase">{prioTheme.label}</span>
            </div>
            <ChevronDown className={cn("w-4 h-4 text-muted transition-transform", showPriorityPicker && "rotate-180")} />
          </button>
          {showPriorityPicker && (
            <div data-picker-dropdown="priority" className="absolute top-full left-0 w-full mt-2 bg-card border border-main rounded-2xl shadow-2xl z-[60] py-2 animate-in fade-in slide-in-from-top-2">
              {priorities.map(p => (
                <button key={p._id} onClick={() => handleQuickUpdate({ priority: p.name as any })} className="w-full px-4 py-2.5 text-left hover:bg-input flex items-center gap-3 transition-colors">
                  <div className={cn("w-2 h-2 rounded-full", p.color)} />
                  <span className="text-xs font-bold uppercase">{p.label}</span>
                </button>
              ))}
              <div className="border-t border-main mt-1 pt-1">
                {isAddingPriority ? (
                  <div className="px-3 py-2 flex gap-2">
                    <input className="flex-1 bg-input border border-main rounded-lg px-2 py-1 text-xs outline-none" autoFocus placeholder="Name..." value={newPriorityName} onChange={e => setNewPriorityName(e.target.value)} onKeyDown={e => e.key === 'Enter' && createMetadata({ name: newPriorityName.toUpperCase(), label: newPriorityName, type: 'PRIORITY' }).then(() => { setNewPriorityName(''); setIsAddingPriority(false); })} />
                  </div>
                ) : (
                  <button onClick={() => setIsAddingPriority(true)} className="w-full px-4 py-2 text-xs font-bold text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/10 text-left">+ Add Custom</button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-2 relative" data-picker-dropdown="scope">
          <label className="text-[10px] font-black uppercase tracking-widest text-muted ml-1">Scope</label>
          <button 
            data-picker-trigger
            onClick={(e) => { e.stopPropagation(); setShowScopePicker(!showScopePicker); }}
            className="w-full h-12 bg-input border border-main rounded-2xl px-4 flex items-center justify-between hover:border-blue-500/50 transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2">
              {(() => {
                const scopeItem = scopes.find(s => s.name === ticket.scope);
                const IconComp = ICON_MAP[scopeItem?.icon as string || 'Activity'] || Activity;
                return <IconComp className="w-3.5 h-3.5 text-slate-500" />;
              })()}
              <span className="text-xs font-black uppercase">{scopes.find(s => s.name === ticket.scope)?.label || 'General'}</span>
            </div>
            <ChevronDown className={cn("w-4 h-4 text-muted transition-transform", showScopePicker && "rotate-180")} />
          </button>
          {showScopePicker && (
            <div data-picker-dropdown="scope" className="absolute top-full left-0 w-full mt-2 bg-card border border-main rounded-2xl shadow-2xl z-[60] py-2 animate-in fade-in slide-in-from-top-2">
              {scopes.map(s => {
                const IconComp = ICON_MAP[s.icon || 'Activity'] || Activity;
                return (
                  <button key={s._id} onClick={() => handleQuickUpdate({ scope: s.name as any })} className="w-full px-4 py-2.5 text-left hover:bg-input flex items-center gap-3 transition-colors">
                    <IconComp className="w-3.5 h-3.5 text-slate-400" />
                    <span className="text-xs font-bold uppercase">{s.label}</span>
                  </button>
                );
              })}
              <div className="border-t border-main mt-1 pt-1">
                {isAddingScope ? (
                  <div className="px-3 py-2">
                    <input className="w-full bg-input border border-main rounded-lg px-2 py-1 text-xs outline-none" autoFocus placeholder="Scope Name..." value={newScopeName} onChange={e => setNewScopeName(e.target.value)} onKeyDown={e => e.key === 'Enter' && createMetadata({ name: newScopeName.toUpperCase(), label: newScopeName, type: 'SCOPE', icon: 'Activity' }).then(() => { setNewScopeName(''); setIsAddingScope(false); })} />
                  </div>
                ) : (
                  <button onClick={() => setIsAddingScope(true)} className="w-full px-4 py-2 text-xs font-bold text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/10 text-left">+ Add Scope</button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-2 relative" data-picker-dropdown="date">
          <CustomDatePicker label="Due Date" value={ticket.dueDate || ''} onChange={(date: string) => handleQuickUpdate({ dueDate: date })} className="w-full min-h-[74px]" placeholder="Not set" />
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-3 text-muted/50 mb-1">
          <span className="text-[9px] font-black uppercase tracking-[0.25em]">Mission Protocol (Sprint)</span>
          <div className="h-[1px] flex-1 bg-border-main" />
        </div>
        
        <div className="flex flex-wrap gap-4 items-center">
          <div className="flex-1 min-w-[240px] relative" data-picker-dropdown="sprint">
            <button 
              data-picker-trigger
              onClick={(e) => { e.stopPropagation(); setShowSprintPicker(!showSprintPicker); }}
              className="w-full h-12 bg-input border border-main rounded-2xl px-4 flex items-center justify-between hover:border-blue-500/50 transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Activity className={cn("w-3.5 h-3.5", ticket.sprintId ? "text-blue-600 fill-current" : "text-muted")} />
                <span className="text-xs font-black uppercase">
                  {allSprints.find((s: any) => s._id === ticket.sprintId)?.name || 'NO MISSION ASSIGNED'}
                </span>
              </div>
              <ChevronDown className={cn("w-4 h-4 text-muted transition-transform", showSprintPicker && "rotate-180")} />
            </button>
            {showSprintPicker && (
              <div data-picker-dropdown="sprint" className="absolute bottom-full left-0 w-full mb-2 bg-card border border-main rounded-2xl shadow-2xl z-[60] py-2 animate-in fade-in slide-in-from-bottom-2 overflow-hidden flex flex-col">
                <button 
                  onClick={() => handleQuickUpdate({ sprintId: null })}
                  className="w-full px-4 py-2.5 text-left hover:bg-input flex items-center gap-3 transition-colors"
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                  <span className="text-xs font-bold uppercase text-muted">NONE (Move to Backlog)</span>
                </button>
                <div className="max-h-[200px] overflow-y-auto custom-scrollbar">
                  {allSprints.filter((s: any) => s.status !== 'COMPLETED').map((s: any) => (
                    <button key={s._id} onClick={() => handleQuickUpdate({ sprintId: s._id })} className="w-full px-4 py-2.5 text-left hover:bg-input flex items-center gap-3 transition-colors">
                      <div className={cn("w-1.5 h-1.5 rounded-full", ticket.sprintId === s._id ? "bg-blue-600 shadow-[0_0_8px_rgba(37,99,235,0.5)]" : "bg-slate-300")} />
                      <span className="text-xs font-bold uppercase">{s.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 px-6 h-12 bg-input/40 border border-main rounded-2xl">
            <span className="text-[10px] font-black uppercase tracking-widest text-muted">Active Launch</span>
            <button 
              type="button"
              onClick={() => {
                const activeSprint = allSprints.find((s: any) => s.status === 'ACTIVE');
                if (activeSprint) {
                  handleQuickUpdate({ sprintId: ticket.sprintId === activeSprint._id ? null : activeSprint._id });
                } else {
                  onNoActiveSprint?.();
                }
              }}
              className={cn("w-12 h-6 rounded-full p-1 transition-all flex items-center shrink-0", 
                ticket.sprintId && allSprints.find((s: any) => s._id === ticket.sprintId)?.status === 'ACTIVE' ? "bg-blue-600 justify-end" : "bg-slate-500/20 justify-start"
              )}
            >
              <div className="w-4 h-4 rounded-full bg-white shadow-sm" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

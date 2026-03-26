import React from 'react';
import { CheckCircle2, Trash2, Plus } from 'lucide-react';
import { cn } from '../../utils/cn';

interface ChecklistSectionProps {
  ticket: any;
  progress: number;
  editingChecklistItem: string | null;
  setEditingChecklistItem: (id: string | null) => void;
  editChecklistValue: string;
  setEditChecklistValue: (v: string) => void;
  isAddingItem: boolean;
  setIsAddingItem: (v: boolean) => void;
  newChecklistItem: string;
  setNewChecklistItem: (v: string) => void;
  handleToggleChecklist: (id: string, done: boolean) => void;
  handleRenameChecklistItem: (id: string) => void;
  handleDeleteChecklistItem: (id: string) => void;
  handleAddChecklistItem: (e: React.FormEvent) => void;
  appendChecklistSubpoint: (val: string) => string;
}

export const ChecklistSection: React.FC<ChecklistSectionProps> = ({
  ticket, progress,
  editingChecklistItem, setEditingChecklistItem,
  editChecklistValue, setEditChecklistValue,
  isAddingItem, setIsAddingItem,
  newChecklistItem, setNewChecklistItem,
  handleToggleChecklist,
  handleRenameChecklistItem,
  handleDeleteChecklistItem,
  handleAddChecklistItem,
  appendChecklistSubpoint
}) => {
  return (
    <div className="flex-1 space-y-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-input border border-main flex items-center justify-center">
            <CheckCircle2 className="w-4 h-4 text-blue-600" />
          </div>
          <h4 className="text-[10px] font-black uppercase tracking-widest text-muted/50">Objectives</h4>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-black text-muted uppercase">{progress}% Complete</span>
          <div className="w-24 h-1.5 bg-input border border-main rounded-full overflow-hidden">
            <div className="h-full bg-blue-600 transition-all duration-500 shadow-[0_0_8px_rgba(37,99,235,0.4)]" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {(ticket?.checklist || []).map((item: any) => (
          <div key={item._id} className="group relative flex items-start gap-3 p-4 bg-input/20 border border-main rounded-2xl hover:bg-input/40 transition-all">
            <button onClick={() => handleToggleChecklist(item._id, item.isDone)} className={cn("mt-0.5 w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all shadow-sm", item.isDone ? "bg-blue-600 border-blue-600 scale-110" : "bg-input border-main hover:border-blue-500/50")}>
              {item.isDone && <CheckCircle2 className="w-4 h-4 text-white" />}
            </button>

            {editingChecklistItem === item._id ? (
              <input
                className="flex-1 bg-transparent border-none outline-none text-sm font-bold text-main"
                autoFocus
                value={editChecklistValue}
                onChange={e => setEditChecklistValue(e.target.value)}
                onBlur={() => handleRenameChecklistItem(item._id)}
                onKeyDown={e => e.key === 'Enter' && handleRenameChecklistItem(item._id)}
              />
            ) : (
              <span
                onClick={() => { setEditingChecklistItem(item._id); setEditChecklistValue(item.title); }}
                className={cn("flex-1 text-sm font-bold cursor-text transition-all", item.isDone ? "text-muted line-through opacity-50" : "text-main")}
              >
                {item.title}
              </span>
            )}

            <button onClick={(e) => { e.stopPropagation(); handleDeleteChecklistItem(item._id); }} className="opacity-0 group-hover:opacity-100 p-1.5 text-muted hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all active:scale-90">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}

        {isAddingItem ? (
          <div className="p-4 bg-input/40 border border-blue-500/30 rounded-2xl animate-in slide-in-from-bottom-2 duration-300">
            <form onSubmit={handleAddChecklistItem} className="flex gap-3">
              <input
                className="flex-1 bg-transparent border-none outline-none text-sm font-bold text-main placeholder:text-muted/40"
                autoFocus
                placeholder="Add objective..."
                value={newChecklistItem}
                onChange={e => setNewChecklistItem(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Tab') {
                    e.preventDefault();
                    setNewChecklistItem(appendChecklistSubpoint(newChecklistItem));
                  }
                }}
              />
              <div className="flex gap-2">
                <button type="button" onClick={() => setIsAddingItem(false)} className="px-3 py-1.5 text-[10px] font-black uppercase text-muted hover:text-main">Cancel</button>
                <button type="submit" className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-[10px] font-black uppercase shadow-lg shadow-blue-500/20">Add Task</button>
              </div>
            </form>
          </div>
        ) : (
          <button onClick={() => setIsAddingItem(true)} className="w-full p-4 border border-dashed border-main rounded-2xl text-[11px] font-black uppercase tracking-widest text-muted hover:text-blue-600 hover:border-blue-600/50 hover:bg-blue-500/5 transition-all text-left flex items-center gap-3">
            <Plus className="w-4 h-4" /> Add Objective
          </button>
        )}
      </div>
    </div>
  );
};

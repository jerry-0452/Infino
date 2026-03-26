import React from 'react';
import { Flame, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '../../utils/cn';

interface ReopenModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticket: any;
  reopenSummary: string;
  setReopenSummary: (s: string) => void;
  reopenReason: string;
  setReopenReason: (r: string) => void;
  reopenType: 'BUG' | 'ISSUE' | 'IMPROVEMENT';
  setReopenType: (t: 'BUG' | 'ISSUE' | 'IMPROVEMENT') => void;
  handleReopenTicket: () => void;
  saving: boolean;
}

export const ReopenModal: React.FC<ReopenModalProps> = ({
  isOpen, onClose, ticket,
  reopenSummary, setReopenSummary,
  reopenReason, setReopenReason,
  reopenType, setReopenType,
  handleReopenTicket, saving
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center p-6 animate-in fade-in zoom-in duration-300">
      <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-md" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-card border border-main rounded-[2.5rem] shadow-2xl p-10 space-y-8 animate-in slide-in-from-bottom-4 duration-500">
        <div className="space-y-2">
          <div className="w-16 h-16 bg-orange-600/10 border border-orange-600/20 rounded-2xl flex items-center justify-center text-orange-600 mb-6">
            <Flame className="w-8 h-8 animate-pulse" />
          </div>
          <h3 className="text-2xl font-black text-main uppercase tracking-tight">Reopen Deployment Node</h3>
          <p className="text-muted font-bold text-xs uppercase tracking-widest">Specify re-initialization parameters</p>
        </div>

        {ticket?.lastReopenedAt && (
          <div className="bg-orange-600/5 border border-orange-600/20 rounded-[2rem] p-8 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-orange-600/10 border border-orange-600/20 rounded-xl flex items-center justify-center text-orange-600">
                  <Flame className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-orange-600 uppercase tracking-widest leading-none">Node Re-initialized</h4>
                  <p className="text-[10px] font-bold text-orange-600/50 uppercase tracking-widest mt-1">
                    {format(new Date(ticket.lastReopenedAt), 'MMM d, yyyy · HH:mm')}
                  </p>
                </div>
              </div>
              <div className="px-3 py-1 bg-orange-600 text-white text-[9px] font-black uppercase tracking-widest rounded-lg">
                {ticket.lastReopenedReason?.replace('_', ' ') || 'RE-INITIALIZED'}
              </div>
            </div>
            {ticket.lastReopenedSummary && (
              <p className="text-sm font-bold text-orange-600/80 leading-relaxed italic border-l-2 border-orange-600/30 pl-4 py-1">
                "{ticket.lastReopenedSummary}"
              </p>
            )}
          </div>
        )}

        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-muted uppercase tracking-widest px-1">Failure Reason Category</label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'CODE_DEFECT', label: 'Code Defect' },
                { id: 'REGRESSION', label: 'Regression' },
                { id: 'MISSING_SCOPE', label: 'Missing Scope' },
                { id: 'DESIGN_MISMATCH', label: 'Design Mismatch' }
              ].map(cat => (
                <button
                  type="button"
                  key={cat.id}
                  onClick={() => setReopenReason(cat.id)}
                  className={cn(
                    "py-2.5 rounded-xl text-[9px] font-bold uppercase tracking-widest border transition-all",
                    reopenReason === cat.id ? "bg-indigo-600 text-white border-indigo-700 shadow-md shadow-indigo-600/20" : "bg-input border-main text-muted hover:border-indigo-500/50"
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-muted uppercase tracking-widest px-1">Failure Summary</label>
            <textarea
              value={reopenSummary}
              onChange={e => setReopenSummary(e.target.value)}
              placeholder="What specifically failed? (e.g., API returning 500 when saving)"
              className="w-full h-24 bg-input border border-main rounded-2xl p-4 text-sm font-medium outline-none focus:border-orange-500 transition-all placeholder:text-muted/30"
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-muted uppercase tracking-widest px-1">Node Type Re-mapping</label>
            <div className="grid grid-cols-3 gap-2">
              {['BUG', 'ISSUE', 'IMPROVEMENT'].map((type: any) => (
                <button
                  type="button"
                  key={type}
                  onClick={() => setReopenType(type)}
                  className={cn(
                    "py-2.5 rounded-xl text-[9px] font-bold uppercase tracking-widest border transition-all",
                    reopenType === type ? "bg-orange-600 text-white border-orange-700 shadow-md shadow-orange-600/20" : "bg-input border-main text-muted hover:border-orange-500/50"
                  )}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex gap-4 pt-4">
          <button
            onClick={onClose}
            className="flex-1 h-12 rounded-xl text-[10px] font-black uppercase tracking-widest border border-main text-muted hover:bg-input transition-all"
          >
            Cancel
          </button>
          <button
            disabled={saving || !reopenSummary.trim()}
            onClick={handleReopenTicket}
            className="flex-2 h-12 bg-orange-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-orange-600/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Re-Initialize Node'}
          </button>
        </div>
      </div>
    </div>
  );
};

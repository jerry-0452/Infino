import { useState } from 'react';
import type { IChecklistItem } from '../../types';
import { 
    addChecklistItem, 
    updateChecklistItem, 
    deleteChecklistItem 
} from '../../services/ticket.service';
import { useTicketStore } from '../../store/ticketStore';

interface Props {
  ticketId: string | null;
  isOpen: boolean;
  onClose: () => void;
}

const PRIORITY_COLORS: Record<string, string> = {
  LOW: 'bg-emerald-50 text-emerald-700',
  MEDIUM: 'bg-blue-50 text-blue-700',
  HIGH: 'bg-amber-50 text-amber-700',
  CRITICAL: 'bg-red-50 text-red-700',
};

export const TicketDetailsModal = ({ ticketId, isOpen, onClose }: Props) => {
  const { tickets, updateTicketLocal } = useTicketStore();
  const ticket = tickets.find(t => t._id === ticketId);

  const [newChecklistItem, setNewChecklistItem] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen || !ticket) return null;

  const handleAddChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChecklistItem.trim() || loading) return;
    setLoading(true);
    try {
      const res = await addChecklistItem(ticket._id, newChecklistItem.trim());
      if (res.success) updateTicketLocal(ticket._id, { checklist: res.data });
      setNewChecklistItem('');
    } finally {
      setLoading(false);
    }
  };

  const toggleChecklist = async (item: IChecklistItem) => {
    try {
      const res = await updateChecklistItem(ticket._id, item._id, { isDone: !item.isDone });
      if (res.success) updateTicketLocal(ticket._id, { checklist: res.data });
    } catch { }
  };

  const removeChecklist = async (itemId: string) => {
    try {
      const res = await deleteChecklistItem(ticket._id, itemId);
      if (res.success) updateTicketLocal(ticket._id, { checklist: res.data });
    } catch { }
  };

  const completedCount = ticket.checklist?.filter(c => c.isDone).length || 0;
  const totalCount = ticket.checklist?.length || 0;
  const percent = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      
      <div className="relative bg-white dark:bg-[#161b22] w-full max-w-xl rounded-2xl shadow-2xl border border-[#eaeff2] dark:border-slate-700 overflow-hidden flex flex-col font-inter">
        <div className="p-5 border-b border-[#eaeff2] dark:border-slate-800 flex items-start justify-between bg-[#f7f9fb] dark:bg-[#0f1419]">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${PRIORITY_COLORS[ticket.priority] || ''}`}>
                  {ticket.priority}
              </span>
              <span className="text-xs text-[#acb3b7] font-medium">#{ticket._id.slice(-6).toUpperCase()}</span>
            </div>
            <h2 className="text-lg font-bold text-[#2c3437] dark:text-white leading-tight">{ticket.title}</h2>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-[#eaeff2] dark:hover:bg-slate-700 rounded-lg text-[#acb3b7] transition-colors">✕</button>
        </div>

        <div className="flex-1 p-5 overflow-y-auto space-y-6">
          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-[#acb3b7] uppercase tracking-wider">Description</h3>
            <p className="text-sm text-[#596064] dark:text-slate-400 whitespace-pre-wrap leading-relaxed">
              {ticket.description || 'No description provided.'}
            </p>
          </section>

          <section className="space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="text-xs font-semibold text-[#acb3b7] uppercase tracking-wider">Checklist</h3>
              <span className="text-xs font-semibold text-[#596064] bg-[#eaeff2] dark:bg-slate-800 px-2 py-0.5 rounded-full">
                {completedCount}/{totalCount}
              </span>
            </div>

            {totalCount > 0 && (
              <div className="h-1.5 w-full bg-[#eaeff2] dark:bg-slate-800 rounded-full overflow-hidden">
                <div className={`h-full rounded-full transition-all duration-500 ${percent === 100 ? 'bg-emerald-500' : 'bg-[#005bc4]'}`} style={{ width: `${percent}%` }} />
              </div>
            )}

            <div className="space-y-1">
              {ticket.checklist?.map((item) => (
                <div key={item._id} className="group flex items-center gap-3 p-2.5 hover:bg-[#f7f9fb] dark:hover:bg-[#0f1419] rounded-xl transition-all">
                  <button 
                    onClick={() => toggleChecklist(item)}
                    className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all shrink-0 ${
                      item.isDone ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-[#dce4e8] dark:border-slate-600 hover:border-[#005bc4]'
                    }`}
                  >
                    {item.isDone && <span className="text-[10px] font-bold">✓</span>}
                  </button>
                  <span className={`flex-1 text-sm ${item.isDone ? 'text-[#acb3b7] line-through' : 'text-[#2c3437] dark:text-slate-300'}`}>
                    {item.title}
                  </span>
                  <button 
                    onClick={() => removeChecklist(item._id)}
                    className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-red-50 dark:hover:bg-red-950/20 text-[#acb3b7] hover:text-red-500 rounded-lg transition-all"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddChecklist} className="flex gap-2">
              <input 
                type="text" 
                className="flex-1 bg-[#f7f9fb] dark:bg-[#0f1419] border border-[#dce4e8] dark:border-slate-700 rounded-xl px-4 py-2 text-sm focus:border-[#005bc4] focus:ring-2 focus:ring-[#4388fd]/20 outline-none transition-all placeholder:text-[#acb3b7] text-[#2c3437] dark:text-white"
                placeholder="Add a checklist item..."
                value={newChecklistItem}
                onChange={e => setNewChecklistItem(e.target.value)}
                disabled={loading}
              />
              <button 
                type="submit" 
                className="px-4 py-2 bg-[#005bc4] text-white text-xs font-semibold rounded-xl hover:bg-[#004fad] transition-colors disabled:opacity-50" 
                disabled={loading || !newChecklistItem.trim()}
              >
                Add
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
};

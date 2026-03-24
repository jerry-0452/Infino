import { 
  Clock, 
  LayoutList, 
  Plus,
  ShieldCheck,
} from 'lucide-react';
import type { Ticket } from '../../types';

interface Props {
  tickets: Ticket[];
  onTicketClick: (id: string) => void;
}

export const ListView = ({ tickets, onTicketClick }: Props) => {
  const priorityColors: Record<string, string> = {
    LOW: 'text-zinc-500 bg-zinc-500/10 border-zinc-500/20',
    MEDIUM: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
    HIGH: 'text-orange-500 bg-orange-500/10 border-orange-500/20',
    CRITICAL: 'text-red-500 bg-red-500/10 border-red-500/20',
  };

  const statusColors: Record<string, string> = {
    'TO DO': 'text-zinc-400 dark:text-zinc-500 border-zinc-200 dark:border-zinc-800',
    'IN PROGRESS': 'text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-900/10',
    'QA': 'text-fuchsia-600 dark:text-fuchsia-400 border-fuchsia-200 dark:border-fuchsia-900/50 bg-fuchsia-50 dark:bg-fuchsia-900/10',
    'DONE': 'text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-900/10',
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-card border border-main rounded-xl overflow-hidden shadow-sm transition-all font-inter relative">
      <div className="px-6 py-5 border-b border-main bg-input flex justify-between items-center shrink-0">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-[#005bc4] rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-500/15">
            <LayoutList className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-main leading-tight">All Tasks</h2>
            <p className="text-[11px] font-semibold text-muted mt-0.5">
               {tickets.length} operational items detected
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 z-10 bg-[var(--input-bg)]/90 backdrop-blur-md border-b border-main">
            <tr className="text-[10px] font-bold text-muted uppercase tracking-wider">
              <th className="px-8 py-4">Title</th>
              <th className="px-4 py-4 text-center">Status</th>
              <th className="px-4 py-4 text-center">Priority</th>
              <th className="px-4 py-4">Due Date</th>
              <th className="px-8 py-4 text-right">Assignees</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-main)]">
            {tickets.filter(Boolean).map((ticket) => (
              <tr 
                key={ticket._id}
                onClick={() => onTicketClick(ticket._id)}
                className="group hover:bg-input transition-all cursor-pointer"
              >
                <td className="px-8 py-5">
                  <div className="flex flex-col gap-1">
                    <span className="text-sm font-semibold text-main group-hover:text-[var(--accent)] transition-colors truncate max-w-[400px]">
                      {ticket.title}
                    </span>
                    <span className="text-[10px] font-bold text-muted uppercase tracking-wider">
                       INF-{ticket._id.substring(0, 6).toUpperCase()}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-5 text-center">
                  <span className={`inline-flex px-2 py-1 rounded-lg text-[10px] font-bold transition-all border ${statusColors[ticket.status?.toUpperCase() || 'TO DO'] || 'text-muted border-main'}`}>
                    {ticket.status || 'TO DO'}
                  </span>
                </td>
                <td className="px-4 py-5 text-center">
                   <div className="inline-flex items-center gap-1.5 px-2 py-1 bg-card border border-main rounded-lg shadow-sm">
                      <div className={`w-1.5 h-1.5 rounded-full ${priorityColors[ticket.priority as any]?.split(' ')[0].replace('text-', 'bg-') || 'bg-slate-400'}`} />
                      <span className="text-[10px] font-bold text-muted uppercase tracking-tight">{ticket.priority}</span>
                   </div>
                </td>
                <td className="px-4 py-5">
                   <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-muted" />
                      <span className="text-[11px] font-semibold text-muted">
                        {ticket.dueDate ? new Date(ticket.dueDate).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : 'No date'}
                      </span>
                   </div>
                </td>
                <td className="px-8 py-5 text-right">
                  <div className="flex justify-end -space-x-1.5">
                    {ticket.assignedUsers?.length ? ticket.assignedUsers.slice(0, 3).map((u, i) => (
                      <div key={i} className="w-6 h-6 rounded-full border border-white dark:border-[#161b22] bg-[#005bc4] flex items-center justify-center text-[9px] font-bold text-white shadow-sm ring-1 ring-black/5" title={`${u.firstName} ${u.lastName}`}>
                         {u.firstName?.[0] || 'U'}
                      </div>
                    )) : (
                      <div className="w-6 h-6 rounded-full border border-dashed border-main flex items-center justify-center text-muted">
                         <Plus className="w-3 h-3" />
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {tickets.length === 0 && (
          <div className="p-32 flex flex-col items-center justify-center gap-4">
             <div className="w-16 h-16 bg-input rounded-2xl flex items-center justify-center border border-dashed border-main text-[var(--border-main)]">
                <ShieldCheck className="w-8 h-8" />
             </div>
             <div className="text-center">
                <h3 className="text-sm font-bold text-main">List Empty</h3>
                <p className="text-[11px] font-semibold text-muted mt-1 uppercase tracking-widest">No nodes found in scope.</p>
             </div>
          </div>
        )}
      </div>
    </div>
  );
};

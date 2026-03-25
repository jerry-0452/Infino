import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { format, isPast, isToday } from 'date-fns';
import { CheckSquare, Clock, AlertTriangle } from 'lucide-react';
import type { Ticket } from '../../types';

interface Props {
  ticket: Ticket;
  onClick?: () => void;
}

const PRIORITY_STYLES: Record<string, string> = {
  LOW: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400',
  MEDIUM: 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400',
  HIGH: 'bg-orange-50 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400',
  CRITICAL: 'bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400',
};

export const TicketCard = ({ ticket, onClick }: Props) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: ticket._id,
    data: { type: 'Ticket', ticket }
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    zIndex: isDragging ? 999 : 1
  };

  const totalChecklist = ticket.checklist?.length || 0;
  const completedChecklist = ticket.checklist?.filter(c => c.isDone).length || 0;

  const dueDate = ticket.dueDate ? new Date(ticket.dueDate) : null;
  const isOverdue = dueDate && isPast(dueDate) && !isToday(dueDate) && ticket.status !== 'DONE';

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={`group relative bg-card p-2.5 rounded-lg shadow-sm border hover:border-[var(--accent)] transition-all cursor-grab active:cursor-grabbing select-none outline-none ${
        isDragging ? 'shadow-lg ring-2 ring-[var(--accent)]/20 border-[var(--accent)]' : 'border-main'
      } ${isOverdue ? '!border-red-400' : ''}`}
    >
      {ticket.color && (
        <div
          className="absolute inset-x-0 top-0 h-1 rounded-t-lg"
          style={{ backgroundColor: ticket.color }}
        />
      )}
      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between items-start gap-2">
          {/* Priority */}
          <div className="flex gap-1.5 flex-wrap">
            <div className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${PRIORITY_STYLES[ticket.priority] || PRIORITY_STYLES.MEDIUM}`}>
              {ticket.priority}
            </div>
            <div className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
              {ticket.status}
            </div>
          </div>
          <span className="text-[10px] font-medium text-muted">
            #{ticket._id.substring(ticket._id.length - 4).toUpperCase()}
          </span>
        </div>

        <h4 className="text-[13px] font-semibold text-main leading-snug group-hover:text-[var(--accent)] transition-colors">
          {ticket.title}
        </h4>
        
        {ticket.description && (
          <p className="text-[11px] text-muted line-clamp-2 leading-relaxed font-medium">
            {ticket.description}
          </p>
        )}
        
        <div className="flex justify-between items-end mt-0.5 pt-2 border-t border-main">
          <div className="flex items-center gap-3">
             {dueDate && (
               <div className={`flex items-center gap-1 text-[10px] font-semibold ${isOverdue ? 'text-red-500' : 'text-muted'}`}>
                 {isOverdue ? <AlertTriangle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                 {format(dueDate, 'MMM d')}
               </div>
             )}
             
             {totalChecklist > 0 && (
                <div className="flex items-center gap-1 text-[10px] font-semibold text-muted">
                  <CheckSquare className="w-3 h-3" />
                  {completedChecklist}/{totalChecklist}
                </div>
             )}
          </div>
          
          <div className="flex -space-x-1 justify-end">
            {(ticket.assignedUsers || []).slice(0, 3).map((u, i) => (
              <div 
                key={i} 
                className="w-5 h-5 rounded-full bg-input border-2 border-[var(--bg-card)] flex items-center justify-center text-[9px] font-bold text-muted uppercase shadow-sm"
              >
                 {u.firstName?.[0]}
              </div>
            ))}
            {(ticket.assignedUsers?.length || 0) > 3 && (
              <div className="w-5 h-5 rounded-full bg-input border border-main flex items-center justify-center text-[8px] font-bold text-muted">
                 +{(ticket.assignedUsers?.length || 0) - 3}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

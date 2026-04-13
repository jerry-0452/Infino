import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { format, isPast, isToday, differenceInDays } from 'date-fns';
import { CheckSquare, Clock, AlertTriangle, Activity, CheckCircle2, Timer, MessageSquare } from 'lucide-react';
import type { Ticket } from '../../types';

interface Props {
  ticket: Ticket;
  onClick?: (tab?: 'DETAILS' | 'TELEMETRY' | 'COMMENTS') => void;
}

const PRIORITY_STYLES: Record<string, string> = {
  LOW: 'bg-secondary text-muted border border-main',
  MEDIUM: 'bg-blue-600/10 text-blue-500 border border-blue-500/20',
  HIGH: 'bg-orange-600/10 text-orange-500 border border-orange-500/20',
  CRITICAL: 'bg-red-600/10 text-red-500 border border-red-500/20',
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

  const expectedDate = ticket.expectedDate ? new Date(ticket.expectedDate) : null;
  const isExpectedOverdue = expectedDate && isPast(expectedDate) && !isToday(expectedDate) && ticket.status !== 'DONE';

  const isAnyOverdue = isOverdue || isExpectedOverdue;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onClick?.()}
      className={`group relative bg-card p-2.5 rounded-lg shadow-sm border hover:border-[var(--accent)] transition-all cursor-grab active:cursor-grabbing select-none outline-none ${
        isDragging ? 'shadow-lg ring-2 ring-[var(--accent)]/20 border-[var(--accent)]' : 'border-main'
      } ${isAnyOverdue ? '!border-red-400 ring-1 ring-red-400/20' : ''}`}
    >
      {ticket.color && (
        <div
          className="absolute inset-x-0 top-0 h-1 rounded-t-lg"
          style={{ backgroundColor: ticket.color }}
        />
      )}
      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between items-start gap-2">
          {/* Labels */}
          <div className="flex gap-1.5 flex-wrap">
            <div className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${PRIORITY_STYLES[ticket.priority] || PRIORITY_STYLES.MEDIUM}`}>
              {ticket.priority}
            </div>

            {ticket.backlogReason && (
              <div className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                {ticket.backlogReason.toUpperCase()}
              </div>
            )}
            
            {ticket.status === 'DONE' ? (
              <div className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-slate-100 text-slate-500 border border-slate-200 flex items-center gap-1">
                <CheckCircle2 className="w-2.5 h-2.5" />
                DONE
              </div>
            ) : (
              <>
                {isAnyOverdue ? (
                  <div className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-red-600 text-white shadow-lg shadow-red-500/20 animate-pulse border border-red-700 flex items-center gap-1">
                    <Clock className="w-2.5 h-2.5" />
                    DUE
                  </div>
                ) : (dueDate && differenceInDays(dueDate, new Date()) <= 1) || (expectedDate && differenceInDays(expectedDate, new Date()) <= 1) ? (
                  <div className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-amber-500 text-white border border-amber-600 shadow-[0_0_8px_rgba(245,158,11,0.4)] flex items-center gap-1">
                    <Timer className="w-2.5 h-2.5" />
                    SOON
                  </div>
                ) : (
                  <div className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider border flex items-center gap-1 ${
                    ['LIVE', 'DEPLOYED'].includes((ticket.status || '').toUpperCase())
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-[0_0_8px_rgba(16,185,129,0.4)]' 
                    : ['IN PROGRESS', 'ACTIVE', 'DOING'].includes((ticket.status || '').toUpperCase())
                      ? 'bg-blue-600/10 text-blue-600 border-blue-500/20'
                      : 'bg-slate-500/10 text-slate-500 border-slate-500/20'
                  }`}>
                    <Activity className="w-2.5 h-2.5" />
                    {(ticket.status || 'TO DO').toUpperCase().replace('_', ' ')}
                  </div>
                )}
              </>
            )}
          </div>
          <span className="text-[10px] font-medium text-muted">
            #{ticket._id.substring(ticket._id.length - 4).toUpperCase()}
          </span>
        </div>

        <h4 className="text-[16px] font-black tracking-tight text-main leading-snug group-hover:text-[var(--accent)] transition-colors py-1">
          {ticket.title}
        </h4>
        
        {ticket.backlogSummary ? (
          <p className="text-[11px] text-indigo-500 font-bold bg-indigo-500/5 p-1.5 rounded-md border border-indigo-500/10 leading-relaxed italic">
             "{ticket.backlogSummary}"
          </p>
        ) : ticket.description && (
          <p className="text-[11px] text-muted line-clamp-2 leading-relaxed font-medium">
            {ticket.description}
          </p>
        )}

        
        <div className="flex justify-between items-end mt-0.5 pt-2 border-t border-main">
          <div className="flex items-center gap-3">
             {(expectedDate || dueDate) ? (
               <div className={`flex items-center gap-1 text-[10px] font-semibold ${isAnyOverdue ? 'text-red-500' : 'text-muted'}`}>
                 {isAnyOverdue ? (
                   <div className="flex items-center gap-1.5 px-2 py-0.5 bg-red-600 text-white rounded shadow-sm border border-red-700">
                     <AlertTriangle className="w-3 h-3 animate-pulse" />
                     <span className="font-bold tracking-wider">{format(isExpectedOverdue ? expectedDate! : dueDate!, 'dd MMM')}</span>
                   </div>
                 ) : (
                   <div className="flex items-center gap-1 px-1.5 py-0.5 bg-blue-500/10 border border-blue-500/20 rounded text-blue-400 font-bold tracking-wide">
                     <Clock className="w-3 h-3 text-blue-400" />
                     {format(new Date(ticket.createdAt || new Date()), 'dd MMM')} - {format((expectedDate || dueDate)!, 'dd MMM')}
                   </div>
                 )}
               </div>
             ) : null}
             
             {totalChecklist > 0 && (
                <div 
                  className="flex items-center gap-1 text-[10px] font-bold text-muted bg-input/30 px-1.5 py-0.5 rounded border border-main hover:border-emerald-500/50 hover:text-emerald-500 transition-colors cursor-pointer"
                  onClick={(e) => { e.stopPropagation(); onClick?.('DETAILS'); }}
                >
                  <CheckSquare className="w-3 h-3 text-emerald-500" />
                  {completedChecklist}/{totalChecklist}
                </div>
             )}
             
             <div 
                className="flex items-center gap-1 text-[10px] font-bold text-muted bg-input/30 px-1.5 py-0.5 rounded border border-main hover:border-indigo-500/50 hover:text-indigo-500 transition-colors cursor-pointer"
                onClick={(e) => { e.stopPropagation(); onClick?.('COMMENTS'); }}
             >
                <MessageSquare className="w-3 h-3 text-indigo-500" />
                {ticket.comments?.length || 0}
             </div>
          </div>
          
          <div className="flex -space-x-2.5 justify-end items-center">
            {(ticket.assignedUsers || []).slice(0, 3).map((u, i) => (
              <div 
                key={u._id || i}
                className="relative"
                style={{ zIndex: 10 - i }}
                title={`${u.firstName} ${u.lastName}`}
              >
                <div className="w-[26px] h-[26px] rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 border-2 border-card flex items-center justify-center text-[9px] font-black text-white uppercase shadow-md overflow-hidden transition-transform hover:-translate-y-1 hover:scale-110">
                   {u.avatarUrl ? (
                     <img src={u.avatarUrl} alt={u.firstName} className="w-full h-full object-cover" />
                   ) : (
                     u.firstName?.[0] || '?'
                   )}
                </div>
              </div>
            ))}
            {(ticket.assignedUsers?.length || 0) > 3 && (
              <div className="relative z-0">
                <div className="w-[26px] h-[26px] rounded-full bg-input border-2 border-card flex items-center justify-center text-[8px] font-black text-muted uppercase shadow-sm">
                   +{(ticket.assignedUsers?.length || 0) - 3}
                </div>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
};


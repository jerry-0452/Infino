import { useState, useRef, useEffect } from 'react';
import { format, isPast, isToday, differenceInDays } from 'date-fns';
import { Clock, MessageSquare, CheckCircle2, Edit2, Loader2, Layers, AlertTriangle } from 'lucide-react';
import type { Ticket } from '../types';
import { useTicketStore } from '../store/ticketStore';
import { updateTicket } from '../services/ticket.service';

const PRIORITY_META: Record<string, { dot: string; bg: string; text: string; border: string }> = {
  LOW: { dot: 'bg-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-950/20', text: 'text-emerald-700 dark:text-emerald-400', border: 'border-emerald-200 dark:border-emerald-900' },
  MEDIUM: { dot: 'bg-blue-500', bg: 'bg-blue-50 dark:bg-blue-950/20', text: 'text-blue-700 dark:text-blue-400', border: 'border-blue-200 dark:border-blue-900' },
  HIGH: { dot: 'bg-amber-500', bg: 'bg-amber-50 dark:bg-amber-950/20', text: 'text-amber-700 dark:text-amber-400', border: 'border-amber-200 dark:border-amber-900' },
  CRITICAL: { dot: 'bg-red-500', bg: 'bg-red-50 dark:bg-red-950/20', text: 'text-red-700 dark:text-red-400', border: 'border-red-200 dark:border-red-900' },
};
const CountdownTimer = ({ deadline }: { deadline: Date }) => {
  const [timeLeft, setTimeLeft] = useState<{ h: number; m: number; s: number } | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      const remaining = deadline.getTime() - Date.now();
      if (remaining <= 0) {
        setTimeLeft({ h: 0, m: 0, s: 0 });
        clearInterval(timer);
        return;
      }
      setTimeLeft({
        h: Math.floor(remaining / (1000 * 60 * 60)),
        m: Math.floor((remaining / (1000 * 60)) % 60),
        s: Math.floor((remaining / 1000) % 60),
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  if (!timeLeft) return null;

  return (
    <div className="flex items-center gap-1.5 px-2 py-1 bg-blue-600/10 border border-blue-600/20 rounded-md mb-2 ml-2 animate-pulse">
      <Clock className="w-3 h-3 text-blue-600 shadow-[0_0_8px_rgba(37,99,235,0.4)]" />
      <span className="text-[10px] font-black text-blue-700 tracking-tighter tabular-nums font-mono">
        {timeLeft.h.toString().padStart(2, '0')}:{timeLeft.m.toString().padStart(2, '0')}:{timeLeft.s.toString().padStart(2, '0')} RE-STRIKE
      </span>
    </div>
  );
};

export const TicketCard = ({ ticket, onClick }: { ticket: Ticket; onClick?: () => void }) => {
  const { updateTicketLocal } = useTicketStore();
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editTitle, setEditTitle] = useState(ticket.title);
  const [savingTitle, setSavingTitle] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditingTitle && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditingTitle]);

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('ticketId', ticket._id);
  };

  const handleTitleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!editTitle.trim() || editTitle === ticket.title) {
      setIsEditingTitle(false);
      setEditTitle(ticket.title);
      return;
    }
    setSavingTitle(true);
    try {
      const res = await updateTicket(ticket._id, { title: editTitle.trim() });
      if (res.success) {
        updateTicketLocal(ticket._id, { title: editTitle.trim() });
        setIsEditingTitle(false);
      }
    } catch {
      setEditTitle(ticket.title);
      setIsEditingTitle(false);
    } finally {
      setSavingTitle(false);
    }
  };

  const meta = PRIORITY_META[ticket.priority] || PRIORITY_META.MEDIUM;
  const totalItems = ticket.checklist?.length || 0;
  const doneItems = ticket.checklist?.filter(i => i.isDone).length || 0;
  const percent = totalItems > 0 ? (doneItems / totalItems) * 100 : 0;
  const dueDateObj = ticket.dueDate ? new Date(ticket.dueDate) : null;
  const expectedDateObj = ticket.expectedDate ? new Date(ticket.expectedDate) : null;
  const isOverdue = (dueDateObj && isPast(dueDateObj) && !isToday(dueDateObj) && ticket.status !== 'DONE') || 
                    (expectedDateObj && isPast(expectedDateObj) && !isToday(expectedDateObj) && ticket.status !== 'DONE');
  const overdueDays = isOverdue && dueDateObj ? differenceInDays(new Date(), dueDateObj) : 0;

  return (
    <div 
      draggable={!isEditingTitle}
      onDragStart={handleDragStart}
      onClick={() => !isEditingTitle && onClick?.()}
      className={`group bg-white dark:bg-[#1c2128] rounded-xl border p-4 hover:shadow-lg transition-all cursor-grab active:scale-[0.98] active:cursor-grabbing relative overflow-hidden ${
        isOverdue 
          ? 'border-red-200 dark:border-red-900/50 shadow-sm shadow-red-100 dark:shadow-none' 
          : 'border-[#eaeff2] dark:border-slate-800 hover:border-[#dce4e8] dark:hover:border-slate-700'
      }`}
    >
      {/* Left Priority Bar */}
      <div className={`absolute top-0 left-0 w-1 h-full ${meta.dot}`} />

      {/* Header Row */}
      <div className="flex justify-between items-start mb-2.5 pl-2">
        <div className="flex flex-wrap gap-1.5">
          <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${meta.bg} ${meta.text} ${meta.border}`}>
            {ticket.priority}
          </span>
          {(ticket as any).scope && (ticket as any).scope !== 'OTHER' && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#f0f4f7] dark:bg-slate-800 text-[#596064] dark:text-slate-400 border border-[#eaeff2] dark:border-slate-700 flex items-center gap-1">
              <Layers className="w-2.5 h-2.5" />
              {(ticket as any).scope}
            </span>
          )}
        </div>
        <button 
          onClick={(e) => { e.stopPropagation(); setIsEditingTitle(true); }}
          className="text-[#dce4e8] dark:text-slate-600 hover:text-[#005bc4] transition-colors opacity-0 group-hover:opacity-100 p-1 rounded"
        >
          <Edit2 className="w-3 h-3" />
        </button>
      </div>

      {/* Title */}
      {isEditingTitle ? (
        <form className="mb-2 pl-2 relative" onSubmit={handleTitleSubmit} onClick={(e) => e.stopPropagation()}>
          <input
            ref={inputRef}
            className="w-full text-sm font-semibold text-[#2c3437] dark:text-white bg-[#f7f9fb] dark:bg-[#0f1419] border border-[#005bc4] rounded-lg px-3 py-1.5 focus:outline-none"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setIsEditingTitle(false)}
            onBlur={() => !savingTitle && handleTitleSubmit()}
          />
          {savingTitle && <Loader2 className="absolute right-2.5 top-2.5 w-3 h-3 text-[#005bc4] animate-spin" />}
        </form>
      ) : (
        <h3 className="text-[13px] font-semibold text-[#2c3437] dark:text-slate-200 mb-2 leading-snug pl-2 group-hover:text-[#005bc4] transition-colors">
          {ticket.title}
        </h3>
      )}
      
      {/* Description preview */}
      {ticket.description && (
        <p className="text-[11px] text-[#596064] dark:text-slate-500 line-clamp-2 leading-relaxed mb-3 pl-2">
          {ticket.description}
        </p>
      )}

      {/* Checklist Progress */}
      {totalItems > 0 && (
        <div className="mb-3 pl-2">
          <div className="flex justify-between items-center text-[10px] text-[#acb3b7] mb-1.5">
            <span className="flex items-center gap-1.5 font-medium">
              <CheckCircle2 className={`w-3 h-3 ${percent === 100 ? 'text-emerald-500' : 'text-[#acb3b7]'}`} />
              {doneItems}/{totalItems}
            </span>
            <span>{Math.round(percent)}%</span>
          </div>
          <div className="w-full bg-[#eaeff2] dark:bg-slate-800 rounded-full h-1.5">
            <div 
              className={`h-full rounded-full transition-all duration-700 ${percent === 100 ? 'bg-emerald-500' : 'bg-gradient-to-r from-[#005bc4] to-[#4388fd]'}`} 
              style={{ width: `${percent}%` }} 
            />
          </div>
        </div>
      )}

      {/* Overdue Badge or Sprint Timer */}
      {ticket.sprintId && dueDateObj && !isOverdue && ticket.status !== 'DONE' ? (
        <CountdownTimer deadline={dueDateObj} />
      ) : isOverdue && (
        <div className="flex items-center gap-1.5 px-2 py-1 bg-red-50 dark:bg-red-950/20 rounded-md mb-2 ml-2">
          {ticket.sprintId ? (
             <AlertTriangle className="w-3 h-3 text-red-500" />
          ) : (
             <AlertTriangle className="w-3 h-3 text-red-500" />
          )}
          <span className="text-[10px] font-semibold text-red-600 dark:text-red-400">
            {ticket.sprintId ? 'DEPLOYMENT EXPIRED' : `${overdueDays} day${overdueDays !== 1 ? 's' : ''} overdue`}
          </span>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between pt-3 border-t border-[#f0f4f7] dark:border-slate-800 pl-2">
        <div className="flex items-center gap-3">
          {ticket.dueDate && (
            <div className={`flex items-center gap-1 text-[10px] font-medium ${
              isOverdue ? 'text-red-600 dark:text-red-400' : 'text-[#acb3b7]'
            }`}>
              <Clock className="w-3 h-3" />
              <span>{format(new Date(ticket.dueDate), 'MMM d')}</span>
            </div>
          )}
          
          {ticket.activityCount > 0 && (
            <div className="flex items-center gap-1 text-[10px] font-medium text-[#acb3b7]">
              <MessageSquare className="w-3 h-3" />
              <span>{ticket.activityCount}</span>
            </div>
          )}
        </div>

        {/* Assigned Users */}
        <div className="flex -space-x-1.5">
          {ticket.assignedUsers?.slice(0, 3).map((u: any, i: number) => (
            <div 
              key={u._id || i} 
              className="w-6 h-6 rounded-full border-2 border-white dark:border-[#1c2128] bg-gradient-to-br from-[#005bc4] to-[#4388fd] flex items-center justify-center text-[8px] font-bold text-white"
              title={`${u.firstName} ${u.lastName}`}
            >
              {u.firstName?.[0]}
            </div>
          ))}
          {(ticket.assignedUsers?.length || 0) > 3 && (
            <div className="w-6 h-6 rounded-full border-2 border-white dark:border-[#1c2128] bg-[#eaeff2] dark:bg-slate-800 flex items-center justify-center text-[8px] font-bold text-[#596064]">
              +{ticket.assignedUsers.length - 3}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

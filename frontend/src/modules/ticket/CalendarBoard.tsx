import { useState, useMemo } from 'react';
import { 
  format, 
  addMonths, 
  subMonths, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  isSameMonth, 
  eachDayOfInterval,
  isToday,
  startOfDay,
  isPast,
  isSameDay,
  addWeeks,
  subWeeks
} from 'date-fns';
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon
} from 'lucide-react';

import type { Ticket } from '../../types';

interface CalendarBoardProps {
  tickets: Ticket[];
  onTicketClick?: (ticket: Ticket) => void;
}

const PRIORITY_DOT: Record<string, string> = {
  LOW: 'bg-emerald-500',
  MEDIUM: 'bg-blue-500',
  HIGH: 'bg-amber-500',
  CRITICAL: 'bg-red-500',
};

export const CalendarBoard = ({ tickets, onTicketClick }: CalendarBoardProps) => {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(monthStart);
  const calStartDate = startOfWeek(monthStart);
  const calEndDate = endOfWeek(monthEnd);

  const weekStart = startOfWeek(currentMonth);
  const weekEnd = endOfWeek(currentMonth);

  const calendarDays = useMemo(() => {
    if (viewMode === 'week') {
      return eachDayOfInterval({ start: weekStart, end: weekEnd });
    }
    return eachDayOfInterval({ start: calStartDate, end: calEndDate });
  }, [viewMode, calStartDate, calEndDate, weekStart, weekEnd]);

  const ticketsByDay = useMemo(() => {
    const map: Record<string, Ticket[]> = {};
    tickets.filter(Boolean).forEach(ticket => {
      const dates = [ticket.dueDate, ticket.expectedDate].filter(Boolean);
      dates.forEach(d => {
        if (d) {
          try {
            const dayKey = format(startOfDay(new Date(d)), 'yyyy-MM-dd');
            if (!map[dayKey]) map[dayKey] = [];
            // Avoid duplicates
            if (!map[dayKey].find(t => t._id === ticket._id)) {
              map[dayKey].push(ticket);
            }
          } catch (e) {
            console.error('Invalid date for ticket calendar:', d);
          }
        }
      });
    });
    return map;
  }, [tickets]);

  const goNext = () => {
    if (viewMode === 'week') setCurrentMonth(addWeeks(currentMonth, 1));
    else setCurrentMonth(addMonths(currentMonth, 1));
  };
  const goPrev = () => {
    if (viewMode === 'week') setCurrentMonth(subWeeks(currentMonth, 1));
    else setCurrentMonth(subMonths(currentMonth, 1));
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-[#0f1419] rounded-2xl overflow-hidden font-inter transition-colors duration-300">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between px-8 py-6 bg-[#f0f4f7] dark:bg-[#161b22] transition-colors">
        <div className="flex items-center gap-5">
          <div className="w-12 h-12 bg-gradient-to-br from-[#005bc4] to-[#4388fd] rounded-xl flex items-center justify-center text-white shadow-lg">
            <CalendarIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-[#2c3437] dark:text-white tracking-tight">
              {viewMode === 'week' 
                ? `${format(weekStart, 'MMM d')} – ${format(weekEnd, 'MMM d, yyyy')}`
                : format(currentMonth, 'MMMM yyyy')
              }
            </h2>
            <p className="text-xs text-[#596064] dark:text-slate-500 mt-0.5">
              {tickets.length} tickets scheduled
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 mt-4 sm:mt-0">
          {/* View Toggle */}
          <div className="flex bg-white dark:bg-[#1c2128] p-1 rounded-lg border border-[#e3e9ed] dark:border-slate-700">
            <button 
              onClick={() => setViewMode('month')}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-all ${viewMode === 'month' ? 'bg-[#005bc4] text-white shadow-sm' : 'text-[#596064] dark:text-slate-400 hover:text-[#2c3437]'}`}
            >
              Month
            </button>
            <button 
              onClick={() => setViewMode('week')}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-all ${viewMode === 'week' ? 'bg-[#005bc4] text-white shadow-sm' : 'text-[#596064] dark:text-slate-400 hover:text-[#2c3437]'}`}
            >
              Week
            </button>
          </div>

          <button 
            onClick={() => setCurrentMonth(new Date())}
            className="px-4 py-2 text-xs font-semibold text-[#005bc4] hover:bg-[#005bc4]/5 rounded-lg transition-all"
          >
            Today
          </button>
          
          <div className="flex items-center bg-white dark:bg-[#1c2128] rounded-lg border border-[#e3e9ed] dark:border-slate-700">
            <button onClick={goPrev} className="p-2.5 hover:bg-[#f0f4f7] dark:hover:bg-slate-700 rounded-l-lg transition-colors text-[#596064] hover:text-[#2c3437]">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="w-px h-6 bg-[#e3e9ed] dark:bg-slate-700" />
            <button onClick={goNext} className="p-2.5 hover:bg-[#f0f4f7] dark:hover:bg-slate-700 rounded-r-lg transition-colors text-[#596064] hover:text-[#2c3437]">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Day Headers */}
      <div className="grid grid-cols-7 bg-white dark:bg-[#161b22] border-b border-[#e3e9ed] dark:border-slate-800">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
          <div key={day} className="py-3 text-center text-[11px] font-semibold text-[#596064] dark:text-slate-500 uppercase tracking-wider">
            {day}
          </div>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="flex-1 overflow-y-auto">
        <div className={`grid grid-cols-7 ${viewMode === 'week' ? 'min-h-[400px]' : 'min-h-[600px]'}`}>
          {calendarDays.map((day) => {
            const dayKey = format(day, 'yyyy-MM-dd');
            const dayTickets = ticketsByDay[dayKey] || [];
            const isTodayDay = isToday(day);
            const isCurrentMonth = viewMode === 'week' || isSameMonth(day, monthStart);

            return (
              <div 
                key={dayKey}
                className={`min-h-[120px] border-r border-b border-[#eaeff2] dark:border-slate-800 p-3 flex flex-col transition-colors hover:bg-[#f0f4f7]/50 dark:hover:bg-slate-800/30 ${
                  !isCurrentMonth ? 'opacity-30' : ''
                } ${isTodayDay ? 'bg-blue-50/40 dark:bg-blue-950/20' : 'bg-white dark:bg-[#0f1419]'}`}
              >
                {/* Day Number */}
                <div className="flex justify-between items-center mb-2">
                  <span className={`text-sm font-semibold w-8 h-8 flex items-center justify-center rounded-full ${
                    isTodayDay 
                      ? 'bg-[#005bc4] text-white' 
                      : 'text-[#2c3437] dark:text-slate-300'
                  }`}>
                    {format(day, 'd')}
                  </span>
                  {dayTickets.length > 0 && isCurrentMonth && (
                    <span className="text-[10px] font-medium text-[#596064] dark:text-slate-500 bg-[#eaeff2] dark:bg-slate-800 px-1.5 py-0.5 rounded">
                      {dayTickets.length}
                    </span>
                  )}
                </div>

                {/* Tickets */}
                <div className="flex-1 overflow-y-auto flex flex-col gap-1.5 custom-scrollbar">
                  {dayTickets.slice(0, viewMode === 'week' ? 10 : 3).map(ticket => {
                    const dotColor = PRIORITY_DOT[ticket.priority] || PRIORITY_DOT.MEDIUM;
                    const isOverdue = ticket.dueDate && isPast(new Date(ticket.dueDate)) && !isSameDay(new Date(ticket.dueDate), new Date()) && ticket.status !== 'DONE';
                    
                    return (
                      <div 
                        key={ticket._id}
                        onClick={() => onTicketClick?.(ticket)}
                        className={`px-2.5 py-2 rounded-lg cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center gap-2 group ${
                          isOverdue
                            ? 'bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50'
                            : 'bg-[#f0f4f7] dark:bg-slate-800/60 border border-transparent hover:border-[#dce4e8] dark:hover:border-slate-700'
                        }`}
                      >
                        <div className={`w-2 h-2 rounded-full ${dotColor} shrink-0`} />
                        <span className={`text-[11px] font-medium truncate ${
                          isOverdue ? 'text-red-700 dark:text-red-400' : 'text-[#2c3437] dark:text-slate-300'
                        }`}>
                          {ticket.title}
                        </span>
                      </div>
                    );
                  })}
                  {dayTickets.length > (viewMode === 'week' ? 10 : 3) && (
                    <span className="text-[10px] text-[#005bc4] font-medium pl-2">
                      +{dayTickets.length - (viewMode === 'week' ? 10 : 3)} more
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="px-8 py-4 border-t border-[#eaeff2] dark:border-slate-800 bg-[#f7f9fb] dark:bg-[#161b22] flex flex-wrap gap-6 text-[11px] text-[#596064] dark:text-slate-500 font-medium">
        {[
          { color: 'bg-red-500', label: 'Critical' },
          { color: 'bg-amber-500', label: 'High' },
          { color: 'bg-blue-500', label: 'Medium' },
          { color: 'bg-emerald-500', label: 'Low' },
        ].map(item => (
          <div key={item.label} className="flex items-center gap-2">
            <div className={`w-2.5 h-2.5 rounded-full ${item.color}`} />
            {item.label}
          </div>
        ))}
      </div>
    </div>
  );
};

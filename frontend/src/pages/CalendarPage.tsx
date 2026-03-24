import { useEffect, useState, useMemo } from 'react';
import { Sidebar } from '../modules/dashboard/Sidebar';
import { Navbar } from '../modules/dashboard/Navbar';
import { TicketDetailModal } from '../modules/ticket/TicketDetailModal';
import { useTicketStore } from '../store/ticketStore';
import { useProjectStore } from '../store/projectStore';
import { 
  format, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  isSameMonth, 
  isToday, 
  addMonths, 
  addWeeks,
  isSameDay,
  isPast
} from 'date-fns';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  LayoutGrid,
  Columns,
  Zap
} from 'lucide-react';


export default function CalendarPage() {
  const { tickets, fetchTickets } = useTicketStore();
  const { fetchProjects } = useProjectStore();
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<'month' | 'week'>('month');

  useEffect(() => {
    fetchTickets();
    fetchProjects();
  }, []);

  const calendarDays = useMemo(() => {
    if (view === 'month') {
      const start = startOfWeek(startOfMonth(currentDate));
      const end = endOfWeek(endOfMonth(currentDate));
      return eachDayOfInterval({ start, end });
    } else {
      const start = startOfWeek(currentDate);
      const end = endOfWeek(currentDate);
      return eachDayOfInterval({ start, end });
    }
  }, [currentDate, view]);

  const ticketsByDay = useMemo(() => {
    const map: Record<string, typeof tickets> = {};
    tickets.forEach((t) => {
      if (t.dueDate) {
        const key = format(new Date(t.dueDate), 'yyyy-MM-dd');
        if (!map[key]) map[key] = [];
        map[key].push(t);
      }
    });
    return map;
  }, [tickets]);

  const navigate = (dir: number) => {
    if (view === 'month') setCurrentDate(addMonths(currentDate, dir));
    else setCurrentDate(addWeeks(currentDate, dir));
  };

  const PRIORITY_DOT: Record<string, string> = {
    LOW: 'bg-slate-400',
    MEDIUM: 'bg-blue-500',
    HIGH: 'bg-orange-500',
    CRITICAL: 'bg-red-500',
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-main text-main transition-colors">
      <Sidebar />
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <Navbar />

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 lg:p-10 space-y-8 bg-main shadow-inner">
          
          {/* Enhanced Calendar Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-card p-8 rounded-[2.5rem] border border-main shadow-sm">
            <div className="flex items-center gap-6">
              <div className="w-14 h-14 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/20 text-white">
                <CalendarIcon className="w-6 h-6 stroke-[2.5]" />
              </div>
              <div>
                <h1 className="text-3xl font-black text-main tracking-tighter uppercase leading-none">Agile Calendar</h1>
                <p className="text-[10px] font-black text-muted uppercase tracking-widest mt-2 flex items-center gap-2">
                   <Zap className="w-3 h-3 text-blue-500" /> Lifecycle Tracking Matrix
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              {/* View Switcher */}
              <div className="flex bg-input p-1.5 rounded-2xl border border-main">
                <button
                  onClick={() => setView('month')}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${view === 'month' ? 'bg-card text-blue-600 shadow-sm' : 'text-muted hover:text-main'}`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" /> Month
                </button>
                <button
                  onClick={() => setView('week')}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${view === 'week' ? 'bg-card text-blue-600 shadow-sm' : 'text-muted hover:text-main'}`}
                >
                  <Columns className="w-3.5 h-3.5" /> Week
                </button>
              </div>

              {/* Navigation Controls */}
              <div className="flex items-center gap-4 bg-card border border-main rounded-2xl px-5 py-2.5">
                <button onClick={() => navigate(-1)} className="p-1.5 hover:bg-input rounded-xl transition-all text-muted">
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <div className="w-px h-6 bg-[var(--border-main)]" />
                <span className="text-xs font-black text-main min-w-[140px] text-center uppercase tracking-widest">
                  {format(currentDate, view === 'month' ? 'MMMM yyyy' : "'Week' d MMM")}
                </span>
                <div className="w-px h-6 bg-[var(--border-main)]" />
                <button onClick={() => navigate(1)} className="p-1.5 hover:bg-input rounded-xl transition-all text-muted">
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>

              <button
                onClick={() => setCurrentDate(new Date())}
                className="px-6 h-12 bg-blue-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-lg"
              >
                Today
              </button>
            </div>
          </div>

          {/* Premium Calendar Surface */}
          <div className="bg-card border border-main rounded-[3rem] overflow-hidden shadow-2xl transition-colors">
            {/* Day Headers */}
            <div className="grid grid-cols-7 border-b border-main bg-input/40">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                <div key={day} className="py-5 text-center text-[10px] font-black uppercase tracking-[0.3em] text-muted">
                  {day}
                </div>
              ))}
            </div>

            {/* Matrix Grid */}
            <div className={`grid grid-cols-7 ${view === 'week' ? 'min-h-[500px]' : ''}`}>
              {calendarDays.map((day) => {
                const dayKey = format(day, 'yyyy-MM-dd');
                const dayTickets = ticketsByDay[dayKey] || [];
                const isCurrentDate = isToday(day);
                const isSelectedMonth = isSameMonth(day, currentDate);

                return (
                  <div
                    key={dayKey}
                    className={`min-h-[160px] p-4 border-b border-r last:border-r-0 border-main relative transition-all duration-300 group ${
                      !isSelectedMonth && view === 'month' ? 'bg-input/30 opacity-40' : 'hover:bg-blue-500/5'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div className={`text-[11px] font-black w-8 h-8 flex items-center justify-center rounded-xl transition-all ${
                        isCurrentDate 
                          ? 'bg-blue-600 text-white shadow-lg' 
                          : 'text-muted group-hover:text-main'
                      }`}>
                        {format(day, 'd')}
                      </div>
                      {dayTickets.length > 0 && (
                         <div className="px-1.5 py-0.5 rounded-lg bg-blue-500/10 text-[8px] font-black text-blue-600 uppercase">
                            {dayTickets.length} Unit{dayTickets.length > 1 ? 's' : ''}
                         </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      {dayTickets.slice(0, 4).map((t) => {
                        const isOverdue = t.dueDate && isPast(new Date(t.dueDate)) && !isSameDay(new Date(t.dueDate), new Date()) && t.status !== 'DONE';
                        return (
                          <div
                            key={t._id}
                            onClick={() => setSelectedTicketId(t._id)}
                            className={`px-3 py-2 rounded-xl text-[11px] font-black px-2.5 py-2 cursor-pointer transition-all border shadow-sm flex flex-col gap-1 uppercase tracking-tight ${
                              isOverdue
                                ? 'bg-red-50 text-red-600 border-red-100'
                                : 'bg-card text-main border-main hover:border-blue-500'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 truncate">
                               <div className={`w-1.5 h-1.5 rounded-full ${PRIORITY_DOT[t.priority]}`} />
                               {t.title}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </main>

      <TicketDetailModal ticketId={selectedTicketId} onClose={() => setSelectedTicketId(null)} />
    </div>
  );
}

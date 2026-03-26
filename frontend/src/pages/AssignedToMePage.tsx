import { useEffect, useState, useMemo } from 'react';
import { Sidebar } from '../modules/dashboard/Sidebar';
import { Navbar } from '../modules/dashboard/Navbar';
import { TicketDetailModal } from '../modules/ticket/TicketDetailModal';
import { useTicketStore } from '../store/ticketStore';
import { useAuthStore } from '../store/authStore';
import { useUIStore } from '../store/uiStore';
import {
  User,
  AlertTriangle,
  Plus,
  LayoutGrid,
  List,
  Target,
  Search,
  CheckCircle2
} from 'lucide-react';
import { isPast, isToday } from 'date-fns';
import { TicketCard } from '../modules/ticket/TicketCard';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function AssignedToMePage() {
  const { tickets, fetchTickets } = useTicketStore();
  const { user } = useAuthStore();
  const { setTicketModal } = useUIStore();

  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  useEffect(() => {
    if (user) {
      fetchTickets({ assignedUsers: user._id });
    }
  }, [user, fetchTickets]);

  const assignedTickets = useMemo(() => {
    if (!user) return [];
    return tickets.filter(t => t.assignedUsers?.some(u => (u._id || u) === user._id));
  }, [tickets, user]);

  const filteredTickets = useMemo(() => {
    if (!searchQuery.trim()) return assignedTickets;
    const q = searchQuery.toLowerCase();
    return assignedTickets.filter(t => t.title.toLowerCase().includes(q) || t.description?.toLowerCase().includes(q));
  }, [assignedTickets, searchQuery]);

  const stats = useMemo(() => {
     return {
       total: filteredTickets.length,
       overdue: filteredTickets.filter(t => t.dueDate && isPast(new Date(t.dueDate)) && !isToday(new Date(t.dueDate)) && t.status !== 'DONE').length,
       completed: filteredTickets.filter(t => t.status === 'DONE').length
     };
  }, [filteredTickets]);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-main text-main transition-colors font-inter">
      <Sidebar />
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <Navbar onNewTicket={() => setTicketModal(true)} />

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
          <section className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
               <h1 className="text-2xl font-bold text-main flex items-center gap-2">
                 <div className="w-10 h-10 rounded-2xl bg-blue-600/10 flex items-center justify-center">
                    <User className="w-6 h-6 text-blue-600" />
                 </div>
                 Assigned to me
               </h1>
               <p className="text-sm text-muted mt-1">Focus on your personal missions and objectives.</p>
            </div>
            <button
               onClick={() => setTicketModal(true)}
               className="h-9 px-4 bg-blue-600 text-white rounded-md text-sm font-semibold hover:bg-blue-700 transition flex items-center gap-2"
            >
               <Plus className="w-4 h-4" /> 
               New Ticket
            </button>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-card border border-main p-6 rounded-3xl flex items-center gap-5 hover:border-blue-500/50 transition-all group">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-blue-500/10 text-blue-500 border border-blue-500/20 group-hover:scale-110 transition-transform">
                    <Target className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-2xl font-black text-main">{stats.total}</p>
                    <p className="text-xs font-bold text-muted uppercase tracking-widest">Active Missions</p>
                  </div>
              </div>
              <div className="bg-card border border-main p-6 rounded-3xl flex items-center gap-5 hover:border-red-500/50 transition-all group">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-red-500/10 text-red-500 border border-red-500/20 group-hover:scale-110 transition-transform">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-2xl font-black text-main">{stats.overdue}</p>
                    <p className="text-xs font-bold text-muted uppercase tracking-widest">Immediate Attention</p>
                  </div>
              </div>
              <div className="bg-card border border-main p-6 rounded-3xl flex items-center gap-5 hover:border-emerald-500/50 transition-all group">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 group-hover:scale-110 transition-transform">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-2xl font-black text-main">{stats.completed}</p>
                    <p className="text-xs font-bold text-muted uppercase tracking-widest">Objectives Achieved</p>
                  </div>
              </div>
          </section>

          <section className="bg-card border border-main rounded-2xl p-3 flex items-center justify-between gap-4">
              <div className="relative flex-1 max-w-sm ml-2">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    className="w-full pl-9 pr-4 h-10 bg-input border border-main rounded-xl text-sm text-main focus:outline-none focus:border-blue-500 transition-all placeholder:text-muted/50"
                    placeholder="Search your tasks..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
              </div>
              <div className="flex bg-input p-1.5 rounded-xl border border-main">
                <button onClick={() => setViewMode('grid')} className={cn("p-1.5 rounded-lg transition-all", viewMode === 'grid' ? "bg-card text-blue-600 shadow-sm" : "text-muted hover:text-main")}>
                    <LayoutGrid className="w-4 h-4" />
                </button>
                <button onClick={() => setViewMode('list')} className={cn("p-1.5 rounded-lg transition-all", viewMode === 'list' ? "bg-card text-blue-600 shadow-sm" : "text-muted hover:text-main")}>
                    <List className="w-4 h-4" />
                </button>
              </div>
          </section>

          <section className="pb-10 min-h-[400px]">
             {filteredTickets.length > 0 ? (
               viewMode === 'grid' ? (
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-in slide-in-from-bottom-4 duration-500">
                   {filteredTickets.map((ticket) => (
                     <TicketCard
                       key={ticket._id}
                       ticket={ticket}
                       onClick={() => setSelectedTicketId(ticket._id)}
                     />
                   ))}
                 </div>
               ) : (
                  <div className="bg-card border border-main rounded-3xl overflow-hidden animate-in slide-in-from-bottom-4 duration-500 text-main">
                    <table className="w-full text-left">
                      <thead className="bg-input/50 border-b border-main text-[11px] font-black uppercase tracking-widest text-muted">
                        <tr>
                          <th className="px-8 py-5">Title</th>
                          <th className="px-8 py-5">Status</th>
                          <th className="px-8 py-5">Priority</th>
                          <th className="px-8 py-5 text-right">Deadline</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-main">
                        {filteredTickets.map((ticket) => (
                           <tr key={ticket._id} className="hover:bg-input/30 cursor-pointer transition-all border-b border-main last:border-0" onClick={() => setSelectedTicketId(ticket._id)}>
                              <td className="px-8 py-5">
                                <span className="text-sm font-bold text-main">{ticket.title}</span>
                              </td>
                              <td className="px-8 py-5">
                                <div className="flex items-center gap-2">
                                  <div className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
                                  <span className="text-[10px] font-black uppercase tracking-tight text-main">{ticket.status}</span>
                                </div>
                              </td>
                              <td className="px-8 py-5">
                                <span className={cn("text-[10px] font-black uppercase px-2.5 py-1 rounded-full border shadow-sm", ticket.priority === 'CRITICAL' ? "text-red-500 border-red-500/20 bg-red-500/5" : "text-blue-500 border-blue-500/20 bg-blue-500/5")}>
                                  {ticket.priority}
                                </span>
                              </td>
                              <td className="px-8 py-5 text-right">
                                <span className="text-xs font-bold text-muted">
                                  {ticket.dueDate ? new Date(ticket.dueDate).toLocaleDateString() : 'No date'}
                                </span>
                              </td>
                           </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
               )
             ) : (
               <div className="flex flex-col items-center justify-center py-24 bg-card border border-dashed border-main rounded-[3rem] animate-in fade-in duration-700">
                  <div className="w-20 h-20 bg-blue-600/5 rounded-[2rem] flex items-center justify-center mb-6 text-blue-600/30">
                    <User className="w-10 h-10 opacity-20" />
                  </div>
                  <h3 className="text-lg font-black text-main uppercase tracking-widest">Squad Status: All Clear</h3>
                  <p className="text-xs text-muted font-bold mt-2 uppercase tracking-wide opacity-50">No tickets currently assigned to you</p>
               </div>
             )}
          </section>
        </div>
      </main>

      <TicketDetailModal
        ticketId={selectedTicketId}
        onClose={() => setSelectedTicketId(null)}
      />
    </div>
  );
}

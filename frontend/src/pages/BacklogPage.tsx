import { useEffect, useState, useMemo } from 'react';
import { Sidebar } from '../modules/dashboard/Sidebar';
import { Navbar } from '../modules/dashboard/Navbar';
import { TicketDetailModal } from '../modules/ticket/TicketDetailModal';
import { useTicketStore } from '../store/ticketStore';
import { useProjectStore } from '../store/projectStore';
import { useMetadataStore } from '../store/metadataStore';
import { useUIStore } from '../store/uiStore';
import { deleteTicket as apiDeleteTicket } from '../services/ticket.service';
import {
  Inbox,
  AlertTriangle,
  Flame,
  LayoutGrid,
  List,
  Target,
  Trash2,
  Layers,
  Search
} from 'lucide-react';
import { isPast, isToday } from 'date-fns';
import { TicketCard } from '../modules/ticket/TicketCard';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function BacklogPage() {
  const { tickets, fetchTickets, deleteTicketAction } = useTicketStore();
  const { fetchProjects } = useProjectStore();
  const { fetchMetadata } = useMetadataStore();
  const { setTicketModal } = useUIStore();

  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [isDeletingTicket, setIsDeletingTicket] = useState(false);

  useEffect(() => {
    fetchProjects();
    fetchMetadata();
    fetchTickets({}); 
  }, [fetchProjects, fetchMetadata, fetchTickets]);

  const backlogTickets = useMemo(() => {
    return tickets.filter(t => {
      const isOverdue = t.dueDate && isPast(new Date(t.dueDate)) && !isToday(new Date(t.dueDate)) && t.status !== 'DONE';
      const isExpectedOverdue = t.expectedDate && isPast(new Date(t.expectedDate)) && !isToday(new Date(t.expectedDate)) && t.status !== 'DONE';
      const isReopenedBug = t.status === 'REOPENED' && (t.ticketType === 'BUG' || t.reopenedCount > 0);
      const isPending = t.status === 'PENDING' || t.status === 'BACKLOG';
      const hasBacklogReason = !!t.backlogReason;
      
      // Only show if it matches specific backlog criteria defined by user
      return isOverdue || isExpectedOverdue || isReopenedBug || isPending || hasBacklogReason;
    });
  }, [tickets]);

  const getBacklogReason = (t: any) => {
    if (t.backlogReason) return { label: t.backlogReason.toUpperCase(), color: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20' };
    if (t.status === 'REOPENED') return { label: 'REOPENED BUG', color: 'text-red-500 bg-red-500/10 border-red-500/20' };
    if ((t.dueDate && isPast(new Date(t.dueDate)) && !isToday(new Date(t.dueDate)) && t.status !== 'DONE') || (t.expectedDate && isPast(new Date(t.expectedDate)) && !isToday(new Date(t.expectedDate)) && t.status !== 'DONE')) return { label: 'MISSION OVERDUE', color: 'text-orange-500 bg-orange-500/10 border-orange-500/20' };
    if (t.status === 'PENDING' || t.status === 'BACKLOG') return { label: 'PENDING MISSION', color: 'text-slate-500 bg-slate-500/10 border-slate-500/20' };
    if (t.ticketType === 'BUG' || t.scope === 'Bug' || t.scope === 'QA') return { label: 'SYSTEM BUG', color: 'text-rose-500 bg-rose-500/10 border-rose-500/20' };
    if (t.priority === 'CRITICAL') return { label: 'CRITICAL MISSION', color: 'text-purple-500 bg-purple-500/10 border-purple-500/20' };
    return null;
  };

  const filteredTickets = useMemo(() => {
    if (!searchQuery.trim()) return backlogTickets;
    const q = searchQuery.toLowerCase();
    return backlogTickets.filter(t => 
      t.title.toLowerCase().includes(q) || 
      t.description?.toLowerCase().includes(q) ||
      t.backlogSummary?.toLowerCase().includes(q)
    );
  }, [backlogTickets, searchQuery]);


  const stats = useMemo(() => {
    return {
      total: filteredTickets.length,
      overdue: filteredTickets.filter(t => (t.dueDate && isPast(new Date(t.dueDate)) && !isToday(new Date(t.dueDate)) && t.status !== 'DONE') || (t.expectedDate && isPast(new Date(t.expectedDate)) && !isToday(new Date(t.expectedDate)) && t.status !== 'DONE')).length,
      critical: filteredTickets.filter(t => t.priority === 'CRITICAL' || t.priority === 'HIGH').length
    };
  }, [filteredTickets]);

  const handleDeleteTicket = async () => {
    if (!deleteTargetId || isDeletingTicket) return;
    setIsDeletingTicket(true);
    try {
      await apiDeleteTicket(deleteTargetId);
      deleteTicketAction(deleteTargetId);
      setDeleteTargetId(null);
    } catch (error) {}
    setIsDeletingTicket(false);
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-main text-main transition-colors font-inter">
      <Sidebar />
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <Navbar onNewTicket={() => setTicketModal(true)} />

        <div className="flex-1 overflow-y-auto custom-scrollbar p-10 space-y-10 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.03)_0%,transparent_50%)]">
          <section className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
            <div className="space-y-1">
                <h1 className="text-4xl font-black text-main flex items-center gap-4 tracking-tight">
                  <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-indigo-600/20">
                    <Inbox className="w-6 h-6" />
                  </div>
                  BACKLOG
                </h1>
                <p className="text-sm text-muted font-bold uppercase tracking-[0.2em] ml-16 opacity-60">Critical missions, overdue tasks & detected bugs</p>
            </div>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-card border border-main p-6 rounded-[2rem] flex items-center gap-5 hover:border-indigo-500/50 hover:shadow-2xl hover:shadow-indigo-500/5 transition-all group">
                  <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-indigo-600 text-white shadow-lg shadow-indigo-600/20 group-hover:scale-110 transition-transform">
                    <Target className="w-7 h-7" />
                  </div>
                  <div>
                    <p className="text-3xl font-black text-main tracking-tight">{stats.total}</p>
                    <p className="text-[10px] font-black text-muted uppercase tracking-[0.2em]">Total Backlog</p>
                  </div>
              </div>
              <div className="bg-card border border-main p-6 rounded-[2rem] flex items-center gap-5 hover:border-red-500/50 hover:shadow-2xl hover:shadow-red-500/5 transition-all group">
                  <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-red-600 text-white shadow-lg shadow-red-600/20 group-hover:scale-110 transition-transform">
                    <AlertTriangle className="w-7 h-7" />
                  </div>
                  <div>
                    <p className="text-3xl font-black text-main tracking-tight">{stats.overdue}</p>
                    <p className="text-[10px] font-black text-muted uppercase tracking-[0.2em]">Overdue Missions</p>
                  </div>
              </div>
              <div className="bg-card border border-main p-6 rounded-[2rem] flex items-center gap-5 hover:border-orange-500/50 hover:shadow-2xl hover:shadow-orange-500/5 transition-all group">
                  <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-orange-600 text-white shadow-lg shadow-orange-600/20 group-hover:scale-110 transition-transform">
                    <Flame className="w-7 h-7" />
                  </div>
                  <div>
                    <p className="text-3xl font-black text-main tracking-tight">{stats.critical}</p>
                    <p className="text-[10px] font-black text-muted uppercase tracking-[0.2em]">Critical Priority</p>
                  </div>
              </div>
          </section>

          <section className="bg-card border border-main rounded-lg p-2.5 flex items-center justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    className="w-full pl-9 pr-4 h-9 bg-input border border-main rounded-md text-sm text-main focus:outline-none focus:border-indigo-500 transition-colors placeholder:text-muted"
                    placeholder="Search backlog..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
              </div>

              <div className="flex items-center gap-2">
                 <div className="w-px h-6 bg-border-main mx-1" />
                 <div className="flex bg-input p-1 rounded-md border border-main">
                    <button onClick={() => setViewMode('grid')} className={cn("p-1.5 rounded transition-all", viewMode === 'grid' ? "bg-card text-indigo-500 shadow-sm" : "text-muted hover:text-main")}>
                        <LayoutGrid className="w-4 h-4" />
                    </button>
                    <button onClick={() => setViewMode('list')} className={cn("p-1.5 rounded transition-all", viewMode === 'list' ? "bg-card text-indigo-500 shadow-sm" : "text-muted hover:text-main")}>
                        <List className="w-4 h-4" />
                    </button>
                 </div>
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
                  <div className="bg-card border border-main rounded-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-500 text-main">
                    <table className="w-full text-left">
                      <thead className="bg-input/50 border-b border-main text-[11px] font-black uppercase tracking-widest text-muted">
                        <tr>
                          <th className="px-6 py-4">Title</th>
                          <th className="px-6 py-4">Status</th>
                          <th className="px-6 py-4">Priority</th>
                          <th className="px-6 py-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-main">
                        {filteredTickets.map((ticket) => (
                           <tr key={ticket._id} className="hover:bg-input/30 cursor-pointer transition-all border-b border-main last:border-0" onClick={() => setSelectedTicketId(ticket._id)}>
                              <td className="px-6 py-4">
                                <div className="space-y-1">
                                  <span className="text-sm font-bold text-main block">{ticket.title}</span>
                                  {getBacklogReason(ticket) && (
                                    <span className={cn("text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border inline-block", getBacklogReason(ticket)?.color)}>
                                      {getBacklogReason(ticket)?.label}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-6 py-4 text-xs font-black uppercase text-muted">
                                {ticket.status}
                              </td>
                              <td className="px-6 py-4">
                                <span className={cn("text-[10px] font-black uppercase px-2 py-0.5 rounded-full border", ticket.priority === 'CRITICAL' ? "text-red-500 border-red-500/20 bg-red-500/5" : "text-slate-500 border-slate-500/20 bg-slate-500/5")}>
                                  {ticket.priority}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-right">
                                <button onClick={(e) => { e.stopPropagation(); setDeleteTargetId(ticket._id); }} className="p-2 text-muted hover:text-red-500 transition-colors">
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                           </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
               )
             ) : (
               <div className="flex flex-col items-center justify-center py-32 bg-slate-900 shadow-3xl border-2 border-dashed border-white/5 rounded-[4rem] group transition-all">
                  <div className="w-20 h-20 bg-indigo-600/10 border border-indigo-500/20 rounded-[2.5rem] flex items-center justify-center mb-8 text-indigo-500 group-hover:scale-110 transition-transform shadow-3xl">
                    <Layers className="w-10 h-10 animate-pulse" />
                  </div>
                  <h2 className="text-white text-3xl font-black uppercase tracking-[0.4em] mb-3">Backlog is Empty</h2>
                  <p className="text-white/30 text-[11px] font-black uppercase tracking-[0.2em] max-w-[300px] text-center leading-relaxed">No critical missions or overdue tasks detected in this sector.</p>
               </div>
             )}
          </section>
        </div>
      </main>

      <TicketDetailModal
        ticketId={selectedTicketId}
        onClose={() => setSelectedTicketId(null)}
      />

      {deleteTargetId && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setDeleteTargetId(null)} />
          <div className="relative w-full max-w-md rounded-2xl bg-card border border-main shadow-2xl p-6">
            <h3 className="text-lg font-bold text-main">Delete Ticket?</h3>
            <p className="text-sm text-muted mt-2">Are you sure you want to delete this ticket from the backlog?</p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setDeleteTargetId(null)}
                className="h-10 px-4 rounded-lg border border-main text-sm font-semibold text-main"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteTicket}
                className="h-10 px-4 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

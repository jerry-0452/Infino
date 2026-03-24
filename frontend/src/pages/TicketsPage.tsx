import { useEffect, useState, useMemo } from 'react';
import { Sidebar } from '../modules/dashboard/Sidebar';
import { Navbar } from '../modules/dashboard/Navbar';
import { TicketDetailModal } from '../modules/ticket/TicketDetailModal';
import { CreateTicketModal } from '../modules/ticket/CreateTicketModal';
import { useTicketStore } from '../store/ticketStore';
import { useProjectStore } from '../store/projectStore';
import { deleteTicket as apiDeleteTicket } from '../services/ticket.service';
import {
  Search,
  AlertTriangle,
  Flame,
  Plus,
  LayoutGrid,
  List,
  X,
  Target,
  Layers,
  Activity,
  Filter as FilterIcon,
  ShieldCheck,
  Clock,
  CheckSquare,
  Trash2
} from 'lucide-react';
import { isPast, isToday, format } from 'date-fns';
import type { Priority } from '../types';

const PRIORITY_THEME: Record<string, { bg: string; text: string; dot: string }> = {
  LOW: { bg: 'bg-slate-100 dark:bg-slate-800', text: 'text-slate-600 dark:text-slate-400', dot: 'bg-slate-500' },
  MEDIUM: { bg: 'bg-blue-50 dark:bg-blue-900/20', text: 'text-blue-600 dark:text-blue-400', dot: 'bg-blue-500' },
  HIGH: { bg: 'bg-orange-50 dark:bg-orange-900/20', text: 'text-orange-600 dark:text-orange-400', dot: 'bg-orange-500' },
  CRITICAL: { bg: 'bg-red-50 dark:bg-red-900/20', text: 'text-red-600 dark:text-red-400', dot: 'bg-red-500' },
};

export default function TicketsPage() {
  const { tickets, fetchTickets, deleteTicketAction } = useTicketStore();
  const { projects, fetchProjects } = useProjectStore();

  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPriority, setFilterPriority] = useState<Priority | ''>('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterProject, setFilterProject] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [isDeletingTicket, setIsDeletingTicket] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    fetchTickets();
    fetchProjects();
  }, []);

  const filteredTickets = useMemo(() => {
    let results = [...tickets];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      results = results.filter(t => t.title.toLowerCase().includes(q) || t.description?.toLowerCase().includes(q));
    }
    if (filterPriority) results = results.filter(t => t.priority === filterPriority);
    if (filterStatus) results = results.filter(t => (t.status || 'TO DO').toUpperCase() === filterStatus.toUpperCase());
    if (filterProject) results = results.filter(t => t.projectId === filterProject);
    return results;
  }, [tickets, searchQuery, filterPriority, filterStatus, filterProject]);

  const stats = useMemo(() => {
    return {
      total: tickets.length,
      ongoing: tickets.filter(t => (t.status || '').toUpperCase() === 'IN PROGRESS').length,
      overdue: tickets.filter(t => t.dueDate && isPast(new Date(t.dueDate)) && !isToday(new Date(t.dueDate)) && t.status !== 'DONE').length,
      critical: tickets.filter(t => t.priority === 'CRITICAL' || t.priority === 'HIGH').length,
      done: tickets.filter(t => (t.status || '').toUpperCase() === 'DONE').length,
    };
  }, [tickets]);

  const clearFilters = () => {
    setFilterPriority('');
    setFilterStatus('');
    setFilterProject('');
    setSearchQuery('');
  };

  const activeFiltersCount = [filterPriority, filterStatus, filterProject].filter(Boolean).length;

  const handleDeleteTicket = async () => {
    if (!deleteTargetId || isDeletingTicket) return;
    setIsDeletingTicket(true);
    setDeleteError('');
    try {
      await apiDeleteTicket(deleteTargetId);
      deleteTicketAction(deleteTargetId);
      await fetchTickets();
      setDeleteTargetId(null);
    } catch (error: any) {
      setDeleteError(error?.message || 'Unable to delete this ticket right now.');
    }
    finally {
      setIsDeletingTicket(false);
    }
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-main text-main transition-colors font-inter">
      <Sidebar />
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <Navbar onNewTicket={() => setIsCreateModalOpen(true)} />

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
          
          {/* Header */}
          <section className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
               <h1 className="text-2xl font-bold text-main flex items-center gap-2">
                 <Layers className="w-6 h-6 text-blue-600" />
                 All Tickets
               </h1>
               <p className="text-sm text-muted mt-1">Manage and track your tasks across all projects.</p>
            </div>
            <button
               onClick={() => setIsCreateModalOpen(true)}
               className="h-9 px-4 bg-blue-600 text-white rounded-md text-sm font-semibold hover:bg-blue-700 transition flex items-center gap-2"
            >
               <Plus className="w-4 h-4" /> 
               New Ticket
            </button>
          </section>

          {/* Stats Bar */}
          <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
             {[
               { label: 'Total Tasks', val: stats.total, icon: Target, color: 'text-slate-600 dark:text-slate-400' },
               { label: 'In Progress', val: stats.ongoing, icon: Activity, color: 'text-blue-600' },
               { label: 'Overdue', val: stats.overdue, icon: AlertTriangle, color: 'text-red-600' },
               { label: 'Critical / High', val: stats.critical, icon: Flame, color: 'text-orange-600' },
               { label: 'Completed', val: stats.done, icon: ShieldCheck, color: 'text-emerald-600' },
             ].map((s, i) => (
                <div key={i} className="bg-card border border-main p-4 rounded-lg flex items-center gap-4">
                   <div className={`w-10 h-10 rounded-full flex items-center justify-center bg-input border border-main ${s.color}`}>
                      <s.icon className="w-5 h-5" />
                   </div>
                   <div>
                      <p className="text-xl font-bold text-main">{s.val}</p>
                      <p className="text-xs font-semibold text-muted uppercase tracking-widest">{s.label}</p>
                   </div>
                </div>
             ))}
          </section>

          {/* Filters Bar */}
          <section className="bg-card border border-main rounded-lg p-2.5 flex flex-col lg:flex-row items-center gap-4">
             <div className="relative flex-1 w-full shrink-0">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  className="w-full pl-9 pr-4 h-9 bg-input border border-main rounded-md text-sm text-main focus:outline-none focus:border-blue-500 transition-colors placeholder:text-muted"
                  placeholder="Search tickets..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
             </div>

             <div className="flex items-center gap-2 shrink-0">
                <select 
                  className="h-9 px-3 bg-input border border-main rounded-md text-sm text-main outline-none focus:border-blue-500 cursor-pointer max-w-[140px]"
                  value={filterProject}
                  onChange={(e) => setFilterProject(e.target.value)}
                >
                  <option value="">All Projects</option>
                  {projects.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
                </select>

                <select 
                  className="h-9 px-3 bg-input border border-main rounded-md text-sm text-main outline-none focus:border-blue-500 cursor-pointer w-[120px]"
                  value={filterPriority}
                  onChange={(e) => setFilterPriority(e.target.value as Priority)}
                >
                  <option value="">Any Priority</option>
                  <option value="CRITICAL">Critical</option>
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                </select>

                <select 
                  className="h-9 px-3 bg-input border border-main rounded-md text-sm text-main outline-none focus:border-blue-500 cursor-pointer w-[120px]"
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                >
                  <option value="">Any Status</option>
                  <option value="TO DO">To Do</option>
                  <option value="IN PROGRESS">In Progress</option>
                  <option value="QA">QA</option>
                  <option value="DONE">Done</option>
                </select>

                <div className="w-px h-6 bg-[var(--border-main)] mx-1" />

                <div className="flex bg-input p-1 rounded-md border border-main">
                   <button onClick={() => setViewMode('grid')} className={`p-1.5 rounded transition-all ${viewMode === 'grid' ? 'bg-card text-blue-600 shadow-sm' : 'text-muted hover:text-main'}`}>
                      <LayoutGrid className="w-4 h-4" />
                   </button>
                   <button onClick={() => setViewMode('list')} className={`p-1.5 rounded transition-all ${viewMode === 'list' ? 'bg-card text-blue-600 shadow-sm' : 'text-muted hover:text-main'}`}>
                      <List className="w-4 h-4" />
                   </button>
                 </div>

                 {activeFiltersCount > 0 && (
                    <button onClick={clearFilters} className="p-2 text-slate-400 hover:text-red-500 transition-colors" title="Clear Filters">
                       <X className="w-4 h-4" />
                    </button>
                 )}
              </div>
           </section>

          {/* Ticket List / Grid */}
          <section className="pb-10 min-h-[400px]">
            {viewMode === 'grid' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredTickets.map((ticket) => {
                  const theme = PRIORITY_THEME[ticket.priority] || PRIORITY_THEME.MEDIUM;
                  const doneCount = ticket.checklist?.filter(c => c.isDone).length || 0;
                  const totalCount = ticket.checklist?.length || 0;
                  const isOverdue = ticket.dueDate && isPast(new Date(ticket.dueDate)) && !isToday(new Date(ticket.dueDate)) && ticket.status !== 'DONE';

                  return (
                    <div
                      key={ticket._id}
                      onClick={() => setSelectedTicketId(ticket._id)}
                      className={`bg-white dark:bg-[#161b22] border rounded-lg p-4 hover:shadow-md cursor-pointer flex flex-col gap-3 transition-shadow ${
                        isOverdue ? 'border-red-300 dark:border-red-900/50' : 'border-[#e1e4e8] dark:border-slate-800'
                      }`}
                    >
                      <div className="flex justify-between items-start gap-2">
                         <span className="text-xs font-medium text-slate-500">#{ticket._id.substring(ticket._id.length - 6).toUpperCase()}</span>
                         <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${theme.bg} ${theme.text}`}>
                           {ticket.priority}
                         </span>
                      </div>

                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-2 leading-tight">
                        {ticket.title}
                      </h3>

                      <div className="flex items-center gap-2 mt-auto pt-2">
                         <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 py-1 px-2 rounded-md">
                            {isOverdue ? <AlertTriangle className="w-3.5 h-3.5 text-red-500" /> : <Clock className="w-3.5 h-3.5" />}
                            <span className={isOverdue ? 'text-red-500 font-semibold' : ''}>
                               {ticket.dueDate ? format(new Date(ticket.dueDate), 'MMM dd') : 'No Date'}
                            </span>
                         </div>
                         {totalCount > 0 && (
                            <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                               <CheckSquare className="w-3.5 h-3.5" />
                               <span>{doneCount}/{totalCount}</span>
                            </div>
                         )}
                         <div className="ml-auto flex -space-x-1.5">
                            {(ticket.assignedUsers || []).slice(0, 3).map((u, i) => (
                              <div key={i} className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900 border border-white dark:border-slate-900 flex items-center justify-center text-[10px] font-bold text-blue-700 dark:text-blue-300 uppercase">
                                 {u.firstName?.[0]}
                              </div>
                            ))}
                         </div>
                         <button
                           onClick={(e) => {
                             e.stopPropagation();
                             setDeleteTargetId(ticket._id);
                           }}
                           className="p-1.5 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20"
                         >
                           <Trash2 className="w-4 h-4" />
                         </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white dark:bg-[#161b22] border border-[#e1e4e8] dark:border-slate-800 rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse">
                   <thead className="bg-[#f6f8fa] dark:bg-[#0d1117] border-b border-[#e1e4e8] dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-semibold">
                      <tr>
                         <th className="px-4 py-3 font-medium">Ticket</th>
                         <th className="px-4 py-3 font-medium">Status</th>
                         <th className="px-4 py-3 font-medium">Priority</th>
                         <th className="px-4 py-3 font-medium">Due Date</th>
                         <th className="px-4 py-3 font-medium text-right">Project</th>
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-[#e1e4e8] dark:divide-slate-800">
                      {filteredTickets.map((ticket) => {
                        const theme = PRIORITY_THEME[ticket.priority] || PRIORITY_THEME.MEDIUM;
                        const isOverdue = ticket.dueDate && isPast(new Date(ticket.dueDate)) && !isToday(new Date(ticket.dueDate)) && ticket.status !== 'DONE';

                        return (
                          <tr
                            key={ticket._id}
                            onClick={() => setSelectedTicketId(ticket._id)}
                            className="hover:bg-slate-50 dark:hover:bg-[#1c2128]/50 cursor-pointer transition-colors group"
                          >
                             <td className="px-4 py-3">
                               <div className="flex flex-col gap-0.5 max-w-md">
                                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-200 group-hover:text-blue-600 truncate">{ticket.title}</span>
                                  <span className="text-xs text-slate-500">#{ticket._id.substring(ticket._id.length - 6).toUpperCase()}</span>
                               </div>
                             </td>
                             <td className="px-4 py-3">
                                <span className={`text-xs font-semibold px-2 py-0.5 rounded ${ticket.status === 'DONE' ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
                                  {ticket.status || 'TO DO'}
                                </span>
                             </td>
                             <td className="px-4 py-3">
                                 <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider inline-flex items-center gap-1.5 ${theme.bg} ${theme.text}`}>
                                    <span className={`w-1.5 h-1.5 rounded-full ${theme.dot}`} />
                                    {ticket.priority}
                                 </span>
                             </td>
                             <td className="px-4 py-3">
                               <div className={`flex items-center gap-1.5 text-xs ${isOverdue ? 'text-red-500 font-semibold' : 'text-slate-600 dark:text-slate-400'}`}>
                                  {isOverdue ? <AlertTriangle className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                                  {ticket.dueDate ? format(new Date(ticket.dueDate), 'MMM dd') : '--'}
                               </div>
                             </td>
                             <td className="px-4 py-3 text-right">
                                <div className="flex items-center justify-end gap-3">
                                  <span className="text-xs text-slate-500 dark:text-slate-400">
                                     {projects.find(p => p._id === ticket.projectId)?.name || 'Unknown'}
                                  </span>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setDeleteTargetId(ticket._id);
                                    }}
                                    className="p-1 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                             </td>
                          </tr>
                        );
                      })}
                   </tbody>
                </table>
              </div>
            )}

            {filteredTickets.length === 0 && (
              <div className="text-center py-20 bg-white dark:bg-[#161b22] border border-dashed border-[#e1e4e8] dark:border-slate-800 rounded-lg flex flex-col items-center">
                <FilterIcon className="w-10 h-10 text-slate-300 dark:text-slate-600 mb-4" />
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-1">No tasks found</h3>
                <p className="text-sm text-slate-500 mb-6">Create a new task or adjust your search filters.</p>
                <button
                  onClick={() => setIsCreateModalOpen(true)}
                  className="h-9 px-4 bg-blue-600 text-white rounded-md text-sm font-semibold hover:bg-blue-700 transition flex items-center gap-2"
                >
                   <Plus className="w-4 h-4" /> 
                   Create Target
                </button>
              </div>
            )}
          </section>
        </div>
      </main>

      <CreateTicketModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />
      <TicketDetailModal
        ticketId={selectedTicketId}
        onClose={() => setSelectedTicketId(null)}
      />

      {deleteTargetId && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setDeleteTargetId(null)} />
          <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-[#161b22] border border-[#e1e4e8] dark:border-slate-800 shadow-2xl p-6">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Delete Ticket?</h3>
            <p className="text-sm text-slate-500 mt-2">
              Are you sure you want to delete this ticket? It will be removed from active views and moved to history, where it can still be restored.
            </p>
            {deleteError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600 dark:border-red-900/50 dark:bg-red-950/20 dark:text-red-400">
                {deleteError}
              </div>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => { setDeleteTargetId(null); setDeleteError(''); }}
                className="h-10 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteTicket}
                disabled={isDeletingTicket}
                className="h-10 px-4 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-60"
              >
                {isDeletingTicket ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

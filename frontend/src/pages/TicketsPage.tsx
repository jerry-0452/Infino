import { useEffect, useState, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Sidebar } from '../modules/dashboard/Sidebar';
import { Navbar } from '../modules/dashboard/Navbar';
import { TicketDetailModal } from '../modules/ticket/TicketDetailModal';
import { useTicketStore } from '../store/ticketStore';
import { useProjectStore } from '../store/projectStore';
import { useMetadataStore } from '../store/metadataStore';
import { useUIStore } from '../store/uiStore';
import { CustomDatePicker } from '../components/ui/CustomCalendar';
import { deleteTicket as apiDeleteTicket } from '../services/ticket.service';
import { getProjectSprints } from '../services/sprint.service';
import api from '../services/api';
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
  ShieldCheck,
  CheckSquare,
  Trash2,
  UserPlus,
  Check
} from 'lucide-react';
import { isPast, isToday } from 'date-fns';
import type { Priority } from '../types';
import { TicketCard } from '../modules/ticket/TicketCard';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Helper to get priority theme for listing
const getPriorityTheme = (p: string, priorities: any[]) => {
  const meta = priorities.find(m => m.name === p);
  if (!meta) return { bg: 'bg-slate-100 dark:bg-slate-800', text: 'text-slate-600 dark:text-slate-400', dot: 'bg-slate-500' };
  
  const color = meta.color || 'bg-blue-500';
  const base = color.split('-')[1] || 'blue';
  return {
    bg: `bg-${base}-50 dark:bg-${base}-900/20`,
    text: `text-${base}-600 dark:text-${base}-400`,
    dot: color
  };
};

export default function TicketsPage() {
  const { tickets, fetchTickets, deleteTicketAction } = useTicketStore();
  const { projects, boards, columns, fetchProjects, fetchBoards, fetchColumns } = useProjectStore();
  const { priorities, scopes, fetchMetadata } = useMetadataStore();
  const { setTicketModal } = useUIStore();

  const [searchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') || '';

  const [selectedTicketId, setSelectedTicketId] = useState<{id: string, tab?: 'DETAILS' | 'TELEMETRY' | 'COMMENTS'} | null>(null);
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [filterPriority, setFilterPriority] = useState<Priority | ''>('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterProject, setFilterProject] = useState(() => localStorage.getItem('infino-last-project') || '');
  const [filterBoard, setFilterBoard] = useState(() => localStorage.getItem('infino-last-board') || '');
  const [filterScope, setFilterScope] = useState('');
  const [filterUsers, setFilterUsers] = useState<string[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const userDropdownRef = useRef<HTMLDivElement>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [isDeletingTicket, setIsDeletingTicket] = useState(false);
  const [filterSprint, setFilterSprint] = useState('');
  const [projectSprints, setProjectSprints] = useState<any[]>([]);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    const init = async () => {
      await fetchProjects();
      fetchMetadata();
    };
    init();
  }, [fetchProjects, fetchMetadata]);

  // Auto-select first project only if literally null (first time ever)
  useEffect(() => {
    if (projects.length > 0 && localStorage.getItem('infino-last-project') === null) {
      const firstProject = projects[0]._id;
      setFilterProject(firstProject);
      fetchBoards(firstProject);
      localStorage.setItem('infino-last-project', firstProject);
    }
  }, [projects, fetchBoards]);

  // Auto-select first board when project is selected or boards are loaded
  useEffect(() => {
    if (filterProject && boards.length > 0 && !filterBoard) {
      const projectBoards = boards.filter(b => b.projectId === filterProject);
      if (projectBoards.length > 0) {
        setFilterBoard(projectBoards[0]._id);
      }
    }
  }, [filterProject, boards, filterBoard]);

  // Fetch boards when project changes
  useEffect(() => {
    if (filterProject) {
      fetchBoards(filterProject);
    } else {
      setFilterBoard('');
    }
  }, [filterProject, fetchBoards]);

  // Fetch columns and sprints when board/project changes
  useEffect(() => {
    if (filterProject && filterBoard) {
      fetchColumns(filterProject, filterBoard);
    }
    if (filterProject) {
      getProjectSprints(filterProject).then(res => {
        if (res.success) setProjectSprints(res.data);
      });
    } else {
      setProjectSprints([]);
      setFilterSprint('');
    }
  }, [filterProject, filterBoard, fetchColumns]);

  useEffect(() => {
    const fetchOrgMembers = async () => {
       try {
         const res: any = await api.get('/organizations/members');
         if (res.success) setMembers(res.data);
       } catch {}
    };
    fetchOrgMembers();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userDropdownRef.current && !userDropdownRef.current.contains(e.target as Node)) {
        setShowUserDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    // Save to localStorage, using string 'null' equivalent handling if needed
    localStorage.setItem('infino-last-project', filterProject || '');
    localStorage.setItem('infino-last-board', filterBoard || '');

    const timer = setTimeout(() => {
      fetchTickets({
        search: searchQuery || undefined,
        priority: filterPriority || undefined,
        status: filterStatus || undefined,
        projectId: filterProject || undefined,
        boardId: filterBoard || undefined,
        scope: filterScope || undefined,
        fromDate: dateFrom || undefined,
        assignedUsers: filterUsers.length > 0 ? filterUsers : undefined,
        sprintId: filterSprint || undefined
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, filterPriority, filterStatus, filterProject, filterBoard, filterScope, filterUsers, dateFrom, dateTo, filterSprint, fetchTickets]);

  const enrichedTickets = useMemo(() => {
    return tickets.map(t => ({
      ...t,
      projectName: projects.find(p => p._id === t.projectId)?.name || t.projectName,
      boardName: boards.find(b => b._id === t.boardId)?.name || t.boardName
    }));
  }, [tickets, projects, boards]);

  const statsList = useMemo(() => {
    const total = tickets.length;
    const overdue = tickets.filter(t => t.dueDate && isPast(new Date(t.dueDate)) && !isToday(new Date(t.dueDate)) && t.status !== 'DONE').length;
    const critical = tickets.filter(t => t.priority === 'CRITICAL' || t.priority === 'HIGH' || t.priority === 'FIRST').length;



    const base = [
      { label: 'Total Tasks', val: total, icon: Target, color: 'text-slate-600 dark:text-slate-400' },
      { label: 'Overdue', val: overdue, icon: AlertTriangle, color: 'text-red-600' },
      { label: 'Critical / High', val: critical, icon: Flame, color: 'text-orange-600' },
    ];

    if (filterBoard) {
      if (columns.length > 0) {
        columns.forEach(col => {
          const count = tickets.filter(t => (t.status || 'To Do').toUpperCase() === col.name.toUpperCase()).length;
          base.push({ label: col.name, val: count, icon: ShieldCheck, color: 'text-blue-600' });
        });
      }
    } else {
      const ongoing = tickets.filter(t => (t.status || '').toUpperCase() === 'IN PROGRESS').length;
      const done = tickets.filter(t => (t.status || '').toUpperCase() === 'DONE').length;
      base.push({ label: 'In Progress', val: ongoing, icon: Activity, color: 'text-blue-600' });
      base.push({ label: 'Completed', val: done, icon: ShieldCheck, color: 'text-emerald-600' });
    }

    return base;
  }, [tickets, filterBoard, columns]);

  const clearFilters = () => {
    setFilterPriority('');
    setFilterStatus('');
    setFilterProject('');
    setFilterBoard('');
    setSearchQuery('');
    setFilterUsers([]);
    setFilterScope('');
    setDateFrom('');
    setDateTo('');
    localStorage.removeItem('infino-last-project');
    localStorage.removeItem('infino-last-board');
  };

  const activeFiltersCount = [filterPriority, filterStatus, filterProject, filterBoard, filterScope].filter(Boolean).length + filterUsers.length;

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
        <Navbar onNewTicket={() => setTicketModal(true)} />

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
               onClick={() => setTicketModal(true)}
               className="h-9 px-4 bg-blue-600 text-white rounded-md text-sm font-semibold hover:bg-blue-700 transition flex items-center gap-2"
            >
               <Plus className="w-4 h-4" /> 
               New Ticket
            </button>
          </section>

          {/* Stats Bar */}
          {filterProject && filterBoard ? (
            <section className="flex flex-wrap gap-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
               {statsList.map((s, i) => (
                  <div key={i} className="bg-card border border-main p-4 rounded-lg flex items-center gap-4 min-w-[180px] flex-1 hover:border-[#005bc4] transition-all group">
                     <div className={`w-10 h-10 rounded-full flex items-center justify-center bg-input border border-main transition-transform group-hover:scale-110 ${s.color}`}>
                        <s.icon className="w-5 h-5" />
                     </div>
                     <div>
                        <p className="text-xl font-bold text-main">{s.val}</p>
                        <p className="text-xs font-semibold text-muted uppercase tracking-widest">{s.label}</p>
                     </div>
                  </div>
               ))}
            </section>
          ) : filterUsers.length > 0 ? (
            <section className="flex flex-wrap gap-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
               {[
                 { label: 'Total Assigned', val: tickets.length, icon: Target, color: 'text-blue-600' },
                 { label: 'Overdue Mission', val: tickets.filter(t => t.dueDate && isPast(new Date(t.dueDate)) && !isToday(new Date(t.dueDate)) && t.status !== 'DONE').length, icon: AlertTriangle, color: 'text-red-600' },
                 { label: 'Critical / High', val: tickets.filter(t => t.priority === 'CRITICAL' || t.priority === 'HIGH' || t.priority === 'FIRST').length, icon: Flame, color: 'text-orange-600' },
                 { label: 'In Progress', val: tickets.filter(t => (t.status || '').toUpperCase() === 'IN PROGRESS').length, icon: Activity, color: 'text-blue-500' },
                 { label: 'Completed', val: tickets.filter(t => (t.status || '').toUpperCase() === 'DONE').length, icon: ShieldCheck, color: 'text-emerald-500' },
               ].map((s, i) => (
                  <div key={i} className="bg-card border border-main p-4 rounded-lg flex items-center gap-4 min-w-[180px] flex-1 hover:border-blue-500 transition-all group">
                     <div className={`w-10 h-10 rounded-full flex items-center justify-center bg-input border border-main transition-transform group-hover:scale-110 ${s.color}`}>
                        <s.icon className="w-5 h-5" />
                     </div>
                     <div>
                        <p className="text-xl font-bold text-main">{s.val}</p>
                        <p className="text-xs font-semibold text-muted uppercase tracking-widest">{s.label}</p>
                     </div>
                  </div>
               ))}
            </section>
          ) : (
            <section className="py-12 border border-main border-dashed rounded-xl flex flex-col items-center justify-center text-center bg-card/30">
               <Activity className="w-8 h-8 text-blue-400 mb-3 opacity-50" />
               <p className="text-sm font-bold text-main">Select Project & Board for Dynamic Stats</p>
               <p className="text-xs text-muted mt-1">Status distributions will automatically populate here.</p>
            </section>
          )}

          {/* Filters Bar */}
           <section className="bg-card border border-main rounded-lg p-2.5 flex flex-col items-stretch gap-4">
              <div className="flex flex-col lg:flex-row border-b border-main pb-4 mb-2 lg:items-center gap-4">
                <div className="relative flex-1 w-full shrink-0">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      className="w-full pl-9 pr-4 h-9 bg-input border border-main rounded-md text-sm text-main focus:outline-none focus:border-blue-500 transition-colors placeholder:text-muted"
                      placeholder="Search tickets..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">

                     <select 
                       className="h-9 px-3 bg-input border border-main rounded-md text-sm text-main outline-none focus:border-blue-500 cursor-pointer max-w-[140px]"
                       value={filterProject}
                       onChange={(e) => {
                         const newId = e.target.value;
                         setFilterProject(newId);
                         setFilterBoard(''); // Note: useEffect will auto-select the first board
                       }}
                     >
                      <option value="">All Projects</option>
                      {projects.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
                    </select>

                    {filterProject && (
                      <select 
                        className="h-9 px-3 bg-indigo-600/10 border border-indigo-500/20 rounded-md text-sm text-indigo-500 outline-none focus:border-blue-500 cursor-pointer max-w-[140px] font-black uppercase tracking-tighter"
                        value={filterSprint}
                        onChange={(e) => setFilterSprint(e.target.value)}
                      >
                        <option value="">Any Mission</option>
                        {projectSprints.map(s => (
                          <option key={s._id} value={s._id}>{s.name}</option>
                        ))}
                      </select>
                    )}

                    {filterProject && (
                      <select 
                        className="h-9 px-3 bg-input border border-main rounded-md text-sm text-main outline-none focus:border-blue-500 cursor-pointer max-w-[140px]"
                        value={filterBoard}
                        onChange={(e) => setFilterBoard(e.target.value)}
                      >
                        <option value="">All Boards</option>
                        {boards.filter(b => b.projectId === filterProject).map(b => (
                          <option key={b._id} value={b._id}>{b.name}</option>
                        ))}
                      </select>
                    )}

                    <div className="relative" ref={userDropdownRef}>
                      <button
                        onClick={() => setShowUserDropdown(!showUserDropdown)}
                        className={`h-9 px-3 border rounded-md text-sm outline-none cursor-pointer flex items-center gap-2 transition-colors ${filterUsers.length > 0 ? 'bg-blue-600/10 text-blue-500 border-blue-500/30' : 'bg-input text-main border-main hover:border-blue-500'}`}
                      >
                        <UserPlus className="w-4 h-4" />
                        {filterUsers.length > 0 ? `${filterUsers.length} Assignees` : 'Assignees'}
                      </button>
                      
                      {showUserDropdown && (
                        <div className="absolute left-0 top-full mt-2 w-56 bg-card border border-main rounded-lg shadow-xl z-50 p-2 py-3 flex flex-col gap-1 max-h-[300px] overflow-y-auto custom-scrollbar animate-in fade-in slide-in-from-top-2">
                           <p className="text-[10px] font-black uppercase tracking-widest text-muted px-2 pb-1 border-b border-main mb-1">Filter by Assignees</p>
                           {members.map(m => {
                              const isSelected = filterUsers.includes(String(m._id));
                              return (
                                <label key={m._id} className="flex items-center gap-3 px-2 py-1.5 hover:bg-input rounded cursor-pointer group transition-colors">
                                   <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${isSelected ? 'bg-blue-600 border-blue-600' : 'border-main group-hover:border-blue-500'}`}>
                                      {isSelected && <Check className="w-3 h-3 text-white" />}
                                   </div>
                                   <div className="flex-1 min-w-0">
                                      <p className={`text-xs font-semibold truncate ${isSelected ? 'text-blue-500' : 'text-main'}`}>{m.firstName} {m.lastName}</p>
                                   </div>
                                   <input 
                                     type="checkbox"
                                     className="hidden"
                                     checked={isSelected}
                                     onChange={() => {
                                       if (isSelected) {
                                         setFilterUsers(prev => prev.filter(id => id !== String(m._id)));
                                       } else {
                                         setFilterUsers(prev => [...prev, String(m._id)]);
                                       }
                                     }}
                                   />
                                </label>
                              );
                           })}
                           {members.length === 0 && <p className="text-xs text-muted text-center py-4">No members found</p>}
                           
                           <button 
                             onClick={() => setFilterUsers([])}
                             className="mt-2 text-[10px] uppercase font-bold text-muted hover:text-red-500 tracking-wider text-center pt-2 border-t border-main"
                           >
                             Clear Selection
                           </button>
                        </div>
                      )}
                    </div>

                    <select 
                      className="h-9 px-3 bg-input border border-main rounded-md text-sm text-main outline-none focus:border-blue-500 cursor-pointer w-[120px]"
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value)}
                    >
                      <option value="">Any Status</option>
                      {filterBoard && columns.length > 0 ? (
                        columns.map(c => <option key={c._id} value={c.name}>{c.name}</option>)
                      ) : (
                        <>
                          <option value="TO DO">To Do</option>
                          <option value="IN PROGRESS">In Progress</option>
                          <option value="QA">QA</option>
                          <option value="DONE">Done</option>
                        </>
                      )}
                    </select>

                    <select 
                      className="h-9 px-3 bg-input border border-main rounded-md text-sm text-main outline-none focus:border-blue-500 cursor-pointer w-[120px]"
                      value={filterPriority}
                      onChange={(e) => setFilterPriority(e.target.value as Priority)}
                    >
                      <option value="">Any Priority</option>
                      {priorities.map(p => <option key={p._id} value={p.name}>{p.label}</option>)}
                    </select>

                    <select 
                      className="h-9 px-3 bg-input border border-main rounded-md text-sm text-main outline-none focus:border-blue-500 cursor-pointer w-[120px]"
                      value={filterScope}
                      onChange={(e) => setFilterScope(e.target.value)}
                    >
                      <option value="">Any Scope</option>
                      {scopes.map(s => <option key={s._id} value={s.name}>{s.label}</option>)}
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
              </div>

              {/* Date Filters */}
              <div className="flex flex-wrap items-center gap-6 pt-2.5 border-t border-main">
                 <div className="flex items-center gap-4">
                    <span className="text-[10px] font-black text-muted uppercase tracking-wider">Date History:</span>
                    <div className="flex items-center gap-3">
                       <CustomDatePicker 
                         label=""
                         placeholder="From Date"
                         value={dateFrom}
                         onChange={setDateFrom}
                         className="w-44"
                       />
                       <span className="text-xs font-bold text-muted mt-5">to</span>
                       <CustomDatePicker 
                         label=""
                         placeholder="To Date"
                         value={dateTo}
                         onChange={setDateTo}
                         className="w-44"
                       />
                    </div>
                 </div>
                 {(dateFrom || dateTo) && (
                   <button onClick={() => { setDateFrom(''); setDateTo(''); }} className="mt-5 h-8 px-3 text-[10px] font-black text-red-500 uppercase tracking-widest hover:bg-red-50 dark:hover:bg-red-900/10 rounded-lg transition-colors border border-red-200 dark:border-red-900/30">
                     Reset Timeline
                   </button>
                 )}
              </div>
           </section>

           <section className="pb-10 min-h-[400px]">
              {(filterUsers.length === 0 && (!filterProject || !filterBoard)) ? (
                <div className="flex flex-col items-center justify-center py-20 bg-input/20 border border-main rounded-3xl animate-in fade-in duration-500">
                   <div className="w-16 h-16 bg-blue-600/10 rounded-full flex items-center justify-center mb-4">
                      <Layers className="w-8 h-8 text-blue-600" />
                   </div>
                   <h3 className="text-lg font-bold text-main">Select Project & Board</h3>
                   <p className="text-sm text-muted max-w-xs text-center mt-2">
                     Please select a project and a board from the filters above to view and manage tickets.
                   </p>
                </div>
              ) : tickets.length > 0 ? (
                viewMode === 'grid' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-in slide-in-from-bottom-4 duration-500">
                    {enrichedTickets.map((ticket) => (
                      <div key={ticket._id} className="relative group">
                        {filterUsers.length > 0 && (
                          <div className="absolute -top-3 left-4 px-2 py-0.5 bg-blue-600 text-white text-[8px] font-black uppercase rounded-full z-10 shadow-lg border border-blue-400">
                             {ticket.projectName || 'Global'}
                          </div>
                        )}
                        <TicketCard
                          ticket={ticket}
                          onClick={(tab) => setSelectedTicketId({ id: ticket._id, tab })}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                 <div className="bg-slate-900 border border-white/5 rounded-3xl overflow-hidden animate-in slide-in-from-bottom-4 duration-500 shadow-2xl">
                   <table className="w-full text-left">
                     <thead className="bg-slate-800 border-b border-white/5 text-[11px] font-black uppercase tracking-widest text-white/40">
                       <tr>
                         <th className="px-6 py-5">Status</th>
                         <th className="px-6 py-5">Mission Directive</th>
                         <th className="px-6 py-5">Priority</th>
                         <th className="px-6 py-4">Scope</th>
                         <th className="px-6 py-4 text-right">Action</th>
                       </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                       {enrichedTickets.map((ticket) => {
                         const tp = getPriorityTheme(ticket.priority, priorities);
                         return (
                           <tr
                             key={ticket._id}
                             className="hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-all group"
                             onClick={() => setSelectedTicketId({ id: ticket._id })}
                           >
                             <td className="px-6 py-4">
                               <span className="text-[10px] font-black uppercase tracking-tighter px-2 py-1 bg-slate-200 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 rounded-full">{ticket.status}</span>
                             </td>
                             <td className="px-6 py-4">
                               <span className="text-sm font-bold text-slate-800 dark:text-white">{ticket.title}</span>
                             </td>
                             <td className="px-6 py-4">
                               <div className="flex items-center gap-2">
                                 <div className={cn("w-2 h-2 rounded-full", tp.dot)} />
                                 <span className={cn("text-[10px] font-black uppercase", tp.text)}>{ticket.priority}</span>
                               </div>
                             </td>
                             <td className="px-6 py-4">
                               <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">{(ticket as any).scope || 'General'}</span>
                             </td>
                             <td className="px-6 py-4 text-right">
                               <button
                                 onClick={(e) => { e.stopPropagation(); setDeleteTargetId(ticket._id); }}
                                 className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all"
                               >
                                 <Trash2 className="w-4 h-4" />
                               </button>
                             </td>
                           </tr>
                         );
                       })}
                     </tbody>
                   </table>
                 </div>
               )
             ) : (
               <div className="flex flex-col items-center justify-center py-20 bg-input/20 border border-dashed border-main rounded-3xl">
                 <div className="w-16 h-16 bg-muted/10 rounded-full flex items-center justify-center mb-4 text-muted">
                   <CheckSquare className="w-8 h-8 opacity-20" />
                 </div>
                 <p className="text-muted font-semibold uppercase tracking-widest text-[10px]">No missions found in this sector</p>
               </div>
             )}
          </section>
        </div>
      </main>

      <TicketDetailModal
        ticketId={selectedTicketId?.id || null}
        initialTab={selectedTicketId?.tab}
        onClose={() => setSelectedTicketId(null)}
      />

      {deleteTargetId && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setDeleteTargetId(null)} />
          <div className="relative w-full max-w-md rounded-2xl bg-card border border-main shadow-2xl p-6">
            <h3 className="text-lg font-bold text-main">Delete Ticket?</h3>
            <p className="text-sm text-muted mt-2">
              Are you sure you want to delete this ticket? It will be removed from active views and moved to history.
            </p>
            {deleteError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">
                {deleteError}
              </div>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => { setDeleteTargetId(null); setDeleteError(''); }}
                className="h-10 px-4 rounded-lg border border-main text-sm font-semibold text-main"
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

import { useState, useEffect, useMemo } from 'react';
import { Sidebar } from '../modules/dashboard/Sidebar';
import { Navbar } from '../modules/dashboard/Navbar';
import { useAuthStore } from '../store/authStore';
import { useProjectStore } from '../store/projectStore';
import { useTicketStore } from '../store/ticketStore';
import { 
  Clock, 
  Activity,
  Plus, 
  Briefcase,
  ListTodo,
  CheckCircle2,
  CircleDashed,
  Search,
  Layout,
  Trello
} from 'lucide-react';
import { useUIStore } from '../store/uiStore';
import { isPast, isToday } from 'date-fns';
import { getSocket } from '../services/socket';
import { useMetadataStore } from '../store/metadataStore';

export default function DashboardOverview() {
  const { currentOrg } = useAuthStore();
  const { projects, boards, columns, fetchProjects, fetchBoards, fetchColumns } = useProjectStore();
  const { tickets, fetchTickets } = useTicketStore();
  const { setProjectModal, setTicketModal } = useUIStore();
  const { fetchMetadata } = useMetadataStore();

  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [selectedBoardId, setSelectedBoardId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Initialize Dashboard Data
  useEffect(() => {
    fetchProjects();
    fetchMetadata();
  }, [fetchProjects, fetchMetadata]);

  // Initial Context Selection (Project -> Board)
  useEffect(() => {
    if (projects.length > 0 && !selectedProjectId) {
      const firstProject = projects[0];
      setSelectedProjectId(firstProject._id);
    }
  }, [projects, selectedProjectId]);

  // Board Synchronization
  useEffect(() => {
    if (!selectedProjectId) return;
    
    const syncBoard = async () => {
      await fetchBoards(selectedProjectId);
    };
    syncBoard();
  }, [selectedProjectId, fetchBoards]);

  // Handle Board selection and Column/Ticket fetching
  useEffect(() => {
    const availableBoards = boards.filter(b => b.projectId === selectedProjectId);
    
    // Auto-select first board if none selected or invalid
    if (availableBoards.length > 0) {
      if (!selectedBoardId || !availableBoards.some(b => b._id === selectedBoardId)) {
        const firstBoardId = availableBoards[0]._id;
        setSelectedBoardId(firstBoardId);
        return; // Next effect will handle column/ticket fetching
      }
    } else if (selectedBoardId) {
      setSelectedBoardId('');
    }

    // If we have a board, fetch its data
    if (selectedProjectId && selectedBoardId) {
      fetchColumns(selectedProjectId, selectedBoardId);
      
      const timer = setTimeout(() => {
        fetchTickets({ 
          search: searchQuery || undefined,
          projectId: selectedProjectId,
          boardId: selectedBoardId
        });
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [selectedProjectId, selectedBoardId, boards, searchQuery, fetchColumns, fetchTickets]);

  useEffect(() => {
    if (!selectedBoardId) return;

    const socket = getSocket();
    socket.emit('join-org', typeof currentOrg === 'string' ? currentOrg : currentOrg?._id);

    const refreshDashboard = () => {
      fetchTickets({ 
         search: searchQuery || undefined,
         projectId: selectedProjectId || undefined,
         boardId: selectedBoardId || undefined
      });
      fetchProjects();
    };

    socket.on('ticket:lifecycle', refreshDashboard);
    socket.on('project:board-updated', refreshDashboard);

    return () => {
      socket.off('ticket:lifecycle', refreshDashboard);
      socket.off('project:board-updated', refreshDashboard);
    };
  }, [fetchProjects, fetchTickets, searchQuery, selectedProjectId, selectedBoardId, currentOrg]);

  const stats = useMemo(() => {
    const overdueCount = tickets.filter(t => t.dueDate && isPast(new Date(t.dueDate)) && !isToday(new Date(t.dueDate)) && t.status !== 'DONE').length;
    const highPriorityCount = tickets.filter(t => t.priority === 'CRITICAL' || t.priority === 'HIGH' || t.priority === 'FIRST').length;

    const cards = [
      { label: 'Total Tasks', val: tickets.length, icon: ListTodo, color: 'text-accent', bg: 'bg-accent/10' },
      { label: 'Overdue', val: overdueCount, icon: Clock, color: 'text-red-500', bg: 'bg-red-500/10' },
      { label: 'High Priority', val: highPriorityCount, icon: Activity, color: 'text-orange-600', bg: 'bg-orange-500/10' },
    ];

    // Status cards
    if (selectedBoardId) {
      if (columns.length > 0) {
        columns.forEach(col => {
          const count = tickets.filter(t => (t.status || 'To Do').toUpperCase() === col.name.toUpperCase()).length;
          let icon = CircleDashed;
          let color = 'text-accent';
          let bg = 'bg-accent/10';
          const name = col.name.toUpperCase();
          if (/DONE|FINISH|COMPLET/i.test(name)) { icon = CheckCircle2; color = 'text-emerald-500'; bg = 'bg-emerald-500/10'; }
          if (/PROGRESS|ACTIVE|DOING/i.test(name)) { icon = Activity; color = 'text-sky-500'; bg = 'bg-sky-500/10'; }
          if (/TODO|BACKLOG|OPEN/i.test(name)) { icon = ListTodo; color = 'text-muted'; bg = 'bg-muted/10'; }
          if (/PENDING|HOLD/i.test(name)) { icon = Clock; color = 'text-amber-500'; bg = 'bg-amber-500/10'; }
          
          cards.push({ label: col.name, val: count, icon, color, bg });
        });
      }
    } else {
      // Fallback generic statuses when no board is selected
      const ongoing = tickets.filter(t => (t.status || '').toUpperCase() === 'IN PROGRESS').length;
      const done = tickets.filter(t => (t.status || '').toUpperCase() === 'DONE').length;
      const todo = tickets.filter(t => (t.status || '').toUpperCase() === 'TO DO' || !t.status).length;
      
      cards.push({ label: 'To Do', val: todo, icon: ListTodo, color: 'text-muted', bg: 'bg-muted/10' });
      cards.push({ label: 'In Progress', val: ongoing, icon: Activity, color: 'text-sky-500', bg: 'bg-sky-500/10' });
      cards.push({ label: 'Completed', val: done, icon: CheckCircle2, color: 'text-emerald-500', bg: 'bg-emerald-500/10' });
    }

    return cards;
  }, [tickets, columns, selectedBoardId]);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-main text-main transition-colors font-inter">
      <Sidebar />
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <Navbar onNewTicket={() => setTicketModal(true)} />

        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 md:p-6 space-y-6 md:space-y-8">
          
          {/* Header & Selectors */}
          <section className="flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
               <div>
                  <h1 className="text-2xl font-bold text-main flex items-center gap-2">
                    Welcome to {currentOrg?.name || 'Workspace'}
                  </h1>
                  <p className="text-sm text-muted mt-1">Real-time overview of your organizational performance.</p>
               </div>
               <div className="flex items-center gap-3">
                  <button
                     onClick={() => setProjectModal(true)}
                     className="h-9 px-4 bg-input border border-main text-main rounded-md text-sm font-semibold hover:bg-white/5 transition flex items-center gap-2"
                  >
                     <Plus className="w-4 h-4" /> 
                     New Project
                  </button>
                  <button
                     onClick={() => setTicketModal(true)}
                     disabled={projects.length === 0}
                     className="h-9 px-4 bg-accent text-white rounded-md text-sm font-semibold hover:opacity-90 transition flex items-center gap-2 disabled:opacity-50"
                  >
                     <Plus className="w-4 h-4" /> 
                     New Task
                  </button>
               </div>
            </div>

            <div className="flex flex-col md:flex-row md:items-center gap-4 bg-card p-4 rounded-2xl border border-main">
               <div className="flex items-center gap-2 text-xs font-bold text-muted uppercase tracking-wider md:mr-2">
                  <Layout className="w-4 h-4" />
                  Context:
               </div>
               <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
                 <select 
                   className="h-10 border border-main bg-input rounded-xl px-4 text-sm font-semibold text-main focus:outline-none focus:border-blue-500 transition-all w-full md:min-w-[200px]"
                   value={selectedProjectId}
                   onChange={(e) => setSelectedProjectId(e.target.value)}
                 >
                   <option value="">All Projects</option>
                   {projects.map(p => (
                     <option key={p._id} value={p._id}>{p.name}</option>
                   ))}
                 </select>

                 {selectedProjectId && (
                   <select 
                     className="h-10 border border-main bg-input rounded-xl px-4 text-sm font-semibold text-main focus:outline-none focus:border-blue-500 transition-all w-full md:min-w-[200px]"
                     value={selectedBoardId}
                     onChange={(e) => setSelectedBoardId(e.target.value)}
                   >
                     <option value="">All Boards</option>
                     {boards.filter(b => b.projectId === selectedProjectId).map(b => (
                       <option key={b._id} value={b._id}>{b.name}</option>
                     ))}
                   </select>
                 )}
               </div>

               <div className="relative flex-1 w-full md:min-w-[300px]">

                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted/50" />
                  <input
                    className="w-full pl-11 pr-4 h-11 bg-input border border-main rounded-xl text-sm text-main focus:outline-none focus:border-accent transition-all placeholder:text-muted/40"
                    placeholder="Search tickets..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
               </div>
            </div>
          </section>

          {/* KPI Cards */}
          {selectedProjectId && selectedBoardId ? (
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
               {stats.map((stat) => (
                 <div key={stat.label} className="bg-card border border-main p-5 rounded-2xl flex items-center justify-between hover:border-accent/50 hover:shadow-lg transition-all group">
                    <div className="min-w-0 flex-1">
                       <p className="text-[10px] font-black text-muted uppercase tracking-[0.15em] mb-1 opacity-70 group-hover:opacity-100 transition-opacity truncate">{stat.label}</p>
                       <p className="text-3xl font-black text-main tabular-nums leading-none tracking-tighter">{stat.val}</p>
                    </div>
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all shrink-0 ${stat.bg} ${stat.color} group-hover:scale-110 group-hover:rotate-3`}>
                       <stat.icon className="w-6 h-6" />
                    </div>
                 </div>
               ))}

               {columns.length === 0 && (
                 <div className="col-span-full py-10 border-2 border-dashed border-main rounded-2xl flex flex-col items-center justify-center text-muted gap-3">
                    <Trello className="w-10 h-10 opacity-30" />
                    <p className="text-sm font-medium">No columns created for this board yet.</p>
                    <button 
                      onClick={() => { /* Navigate to board to add columns? */ }}
                      className="text-xs font-bold text-blue-600 hover:underline"
                    >
                      Go to Project Board
                    </button>
                 </div>
               )}
            </section>
          ) : (
            <section className="py-20 border-2 border-dashed border-main rounded-3xl flex flex-col items-center justify-center text-center px-6 bg-input">
               <div className="w-20 h-20 bg-accent/10 rounded-3xl flex items-center justify-center text-accent mb-6 shadow-xl shadow-accent/5">
                  <Layout className="w-10 h-10" />
               </div>
               <h3 className="text-xl font-bold text-main">Select a Board to View Insights</h3>
               <p className="text-sm text-muted mt-2 max-w-md mx-auto font-medium">
                  Professional analytics and task distribution cards will appear here once you select a project and its corresponding board.
               </p>
               {!projects.length ? (
                 <button 
                   onClick={() => setProjectModal(true)}
                   className="mt-6 h-10 px-6 bg-accent text-white rounded-xl text-sm font-bold hover:opacity-90 transition-all shadow-lg shadow-accent/20"
                 >
                   Create Your First Project
                 </button>
               ) : (
                 <div className="mt-6 flex items-center gap-2 text-xs font-bold text-accent uppercase tracking-widest">
                    Use the selectors above to get started <Plus className="w-3 h-3" />
                 </div>
               )}
            </section>
          )}

          {projects.length > 0 && (
            <section className="bg-card border border-main rounded-2xl p-7 shadow-sm transition-colors">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[var(--accent)]/10 rounded-xl flex items-center justify-center">
                    <Briefcase className="w-5 h-5 text-[var(--accent)]" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-main tracking-tight">Organization Landscape</h2>
                    <p className="text-xs text-muted font-medium">Holistic summary of your {currentOrg?.name || 'Workspace'} performance</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/20 rounded-lg">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Systems Nominal</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="group rounded-2xl bg-input border border-main p-6 transition-all hover:bg-card hover:shadow-lg hover:-translate-y-1">
                  <p className="text-[10px] font-black text-muted uppercase tracking-[0.15em] mb-4">Total Ecosystem</p>
                  <div className="flex items-end justify-between">
                    <div>
                      <span className="text-4xl font-black text-main leading-none tracking-tighter">{projects.length}</span>
                      <span className="ml-2 text-xs font-bold text-muted">Projects</span>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-bold text-emerald-500 uppercase">{projects.filter(p => !p.status || p.status === 'ACTIVE').length} Operational</p>
                      <p className="text-[10px] font-bold text-muted uppercase">{projects.filter(p => p.status === 'CLOSED').length} Archived</p>
                    </div>
                  </div>
                </div>

                <div className="group rounded-2xl bg-input border border-main p-6 transition-all hover:bg-card hover:shadow-lg hover:-translate-y-1">
                  <p className="text-[10px] font-black text-muted uppercase tracking-[0.15em] mb-4">Total Tickets</p>
                  <div className="flex items-end justify-between">
                    <div>
                      <span className="text-4xl font-black text-main leading-none tracking-tighter">{tickets.length}</span>
                      <span className="ml-2 text-xs font-bold text-muted">Tasks</span>
                    </div>
                    <div className="w-12 h-1.5 bg-border rounded-full overflow-hidden mb-2">
                      <div 
                        className="h-full bg-accent transition-all duration-1000" 
                        style={{ width: `${Math.min(100, (tickets.filter(t => t.status === 'DONE').length / (tickets.length || 1)) * 100)}%` }} 
                      />
                    </div>
                  </div>
                </div>

                <div className="group rounded-2xl bg-input border border-main p-6 transition-all hover:bg-card hover:shadow-lg hover:-translate-y-1 md:col-span-2">
                  <p className="text-[10px] font-black text-muted uppercase tracking-[0.15em] mb-4">Execution Status</p>
                  <div className="grid grid-cols-2 gap-4 mt-2">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-950/20 flex items-center justify-center text-sky-500">
                        <Activity className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-lg font-black text-main leading-none tracking-tighter">{tickets.filter(t => t.status !== 'DONE' && t.status !== 'DELETED').length}</p>
                        <p className="text-[10px] font-bold text-muted uppercase tracking-wider">In Orbit</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/20 flex items-center justify-center text-emerald-500">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-lg font-black text-main leading-none tracking-tighter">{tickets.filter(t => t.status === 'DONE').length}</p>
                        <p className="text-[10px] font-bold text-muted uppercase tracking-wider">Completed</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}


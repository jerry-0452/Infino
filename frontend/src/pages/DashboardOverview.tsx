import { useState, useEffect } from 'react';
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
  LoaderCircle,
  CheckCircle2,
  CircleDashed
} from 'lucide-react';
import { CreateProjectModal } from '../modules/project/CreateProjectModal';
import { CreateTicketModal } from '../modules/ticket/CreateTicketModal';
import { isPast, isToday } from 'date-fns';
import { getSocket } from '../services/socket';

export default function DashboardOverview() {
  const { user, currentOrg } = useAuthStore();
  const { projects, fetchProjects } = useProjectStore();
  const { tickets, fetchTickets } = useTicketStore();

  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false);

  useEffect(() => {
    fetchProjects();
    fetchTickets();
  }, [fetchProjects, fetchTickets]);

  useEffect(() => {
    const authStorage = localStorage.getItem('infino-auth-storage');
    if (!authStorage) return;

    let orgId: string | null = null;
    try {
      const parsed = JSON.parse(authStorage);
      const currentOrg = parsed?.state?.currentOrg;
      orgId = typeof currentOrg === 'string' ? currentOrg : currentOrg?._id;
    } catch {}

    if (!orgId) return;

    const socket = getSocket();
    socket.emit('join-org', orgId);

    const refreshDashboard = () => {
      fetchTickets();
      fetchProjects();
    };

    socket.on('ticket:lifecycle', refreshDashboard);
    socket.on('project:board-updated', refreshDashboard);

    return () => {
      socket.off('ticket:lifecycle', refreshDashboard);
      socket.off('project:board-updated', refreshDashboard);
    };
  }, [fetchProjects, fetchTickets]);

  const overdueCount = tickets.filter(t => t.dueDate && isPast(new Date(t.dueDate)) && !isToday(new Date(t.dueDate)) && t.status !== 'DONE').length;
  const liveCount = tickets.filter(t => /LIVE/i.test(t.status)).length;
  const pendingCount = tickets.filter(t => /PENDING/i.test(t.status)).length;
  const todoCount = tickets.filter(t => /TO DO|TODO/i.test(t.status)).length;
  const activeCount = tickets.filter(t => t.assignedUsers?.some(u => u._id === user?._id) || /IN PROGRESS|ACTIVE|QA|TEST/i.test(t.status)).length;

  return (
    <div className="flex h-screen w-full overflow-hidden bg-main text-main transition-colors font-inter">
      <Sidebar />
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <Navbar onNewTicket={() => setIsTicketModalOpen(true)} />

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
          
          {/* Header */}
          <section className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
               <h1 className="text-2xl font-bold text-main flex items-center gap-2">
                 Welcome to {currentOrg?.name || 'Workspace'}
               </h1>
               <p className="text-sm text-muted mt-1">Quick operational snapshot of your workspace.</p>
            </div>
            <div className="flex items-center gap-3">
               <button
                  onClick={() => setIsProjectModalOpen(true)}
                  className="h-9 px-4 bg-card border border-main text-main rounded-md text-sm font-semibold hover:bg-input transition flex items-center gap-2"
               >
                  <Plus className="w-4 h-4" /> 
                  New Project
               </button>
               <button
                  onClick={() => setIsTicketModalOpen(true)}
                  className="h-9 px-4 bg-blue-600 text-white rounded-md text-sm font-semibold hover:bg-blue-700 transition flex items-center gap-2"
               >
                  <Plus className="w-4 h-4" /> 
                  New Task
               </button>
            </div>
          </section>

          {/* KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
             {[
               { label: 'Due', val: overdueCount, icon: Clock, color: 'text-red-500', bg: 'bg-red-50 dark:bg-red-900/10' },
               { label: 'Live', val: liveCount, icon: CheckCircle2, color: 'text-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-900/10' },
               { label: 'Pending', val: pendingCount, icon: CircleDashed, color: 'text-amber-500', bg: 'bg-amber-50 dark:bg-amber-900/10' },
               { label: 'To Do', val: todoCount, icon: ListTodo, color: 'text-blue-600', bg: 'bg-blue-50 dark:bg-blue-900/10' },
               { label: 'Active', val: activeCount, icon: Activity, color: 'text-violet-500', bg: 'bg-violet-50 dark:bg-violet-900/10' },
             ].map((stat, i) => (
               <div key={i} className="bg-card border border-main p-5 rounded-lg flex items-center justify-between hover:shadow-sm transition-shadow">
                  <div>
                     <p className="text-sm font-medium text-muted">{stat.label}</p>
                     <p className="text-2xl font-bold text-main mt-1">{stat.val}</p>
                  </div>
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${stat.bg} ${stat.color}`}>
                     <stat.icon className="w-5 h-5" />
                  </div>
               </div>
             ))}
          </section>

          <section className="bg-card border border-main rounded-xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <Briefcase className="w-5 h-5 text-[var(--accent)]" />
              <h2 className="text-base font-semibold text-main">Workspace Summary</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-lg bg-input border border-main p-4">
                <p className="text-xs font-semibold text-muted uppercase tracking-wide">Projects</p>
                <p className="text-2xl font-bold text-main mt-2">{projects.length}</p>
              </div>
              <div className="rounded-lg bg-input border border-main p-4">
                <p className="text-xs font-semibold text-muted uppercase tracking-wide">Tasks Loaded</p>
                <p className="text-2xl font-bold text-main mt-2">{tickets.length}</p>
              </div>
              <div className="rounded-lg bg-input border border-main p-4">
                <p className="text-xs font-semibold text-muted uppercase tracking-wide">System State</p>
                <p className="text-base font-semibold text-main mt-3 flex items-center gap-2">
                  <LoaderCircle className="w-4 h-4 text-[var(--accent)]" />
                  Operational
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>

      <CreateProjectModal
        isOpen={isProjectModalOpen}
        onClose={() => setIsProjectModalOpen(false)}
      />
      <CreateTicketModal
        isOpen={isTicketModalOpen}
        onClose={() => setIsTicketModalOpen(false)}
      />
    </div>
  );
}

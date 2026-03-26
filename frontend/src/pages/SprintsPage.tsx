import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sidebar } from '../modules/dashboard/Sidebar';
import { Navbar } from '../modules/dashboard/Navbar';
import { TicketDetailModal } from '../modules/ticket/TicketDetailModal';
import { useUIStore } from '../store/uiStore';
import { useProjectStore } from '../store/projectStore';
import { useAuthStore } from '../store/authStore';
import {
  Zap,
  ChevronRight,
  Plus,
  Play,
  CheckCircle2,
  BarChart3,
  Users,
  Calendar,
  Layers,
  Search,
  Timer,
  Target,
  Activity,
  Loader2,
  ShieldAlert
} from 'lucide-react';
import { format } from 'date-fns';
import { getActiveSprintStats, getProjectSprints } from '../services/sprint.service';
import { CompleteSprintModal } from '../modules/sprint/CompleteSprintModal';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function SprintsPage() {
  const { setTicketModal } = useUIStore();
  const { projects, activeProject, setActiveProject, fetchProjects } = useProjectStore();
  const { user } = useAuthStore();

  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [showMyTickets, setShowMyTickets] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const loadStats = useCallback(async () => {
    if (!activeProject) return;
    setLoading(true);
    try {
      const res: any = await getActiveSprintStats(activeProject._id);
      if (res.success) {
        setData(res.data);
      }
    } catch (error) {
      console.error('Failed to load sprint stats:', error);
    } finally {
      setLoading(false);
    }
  }, [activeProject]);

  useEffect(() => {
    loadStats();
    if (activeProject) {
      getProjectSprints(activeProject._id).then(res => {
        if (res.success) {
          // stats/data already holds active sprint, allSprints was just for listing
        }
      });
    }
  }, [loadStats, activeProject]);

  const handleCompleteSprint = async () => {
    setShowCompleteModal(true);
  };

  if (!activeProject) {
    return (
      <div className="flex h-screen bg-main">
        <Sidebar />
        <main className="flex-1 flex flex-col items-center justify-center p-10 bg-[radial-gradient(circle_at_center,rgba(37,99,235,0.05)_0%,transparent_70%)]">
          <div className="max-w-4xl w-full text-center space-y-12">
             <div className="space-y-4">
               <div className="w-20 h-20 bg-blue-600/10 border-2 border-dashed border-blue-600/30 rounded-full mx-auto flex items-center justify-center text-blue-600 shadow-2xl shadow-blue-600/10">
                  <Target className="w-10 h-10 animate-pulse" />
               </div>
               <h2 className="text-3xl font-black text-main uppercase tracking-tight">Deployment Sector Selection</h2>
               <p className="text-muted font-bold text-sm uppercase tracking-[0.2em]">Select a project to authorize sprint analytics</p>
             </div>

             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {projects.map(p => (
                  <button 
                    key={p._id}
                    onClick={() => setActiveProject(p)}
                    className="group p-8 bg-card border border-main rounded-[2.5rem] hover:border-blue-500/50 hover:shadow-2xl hover:shadow-blue-600/10 transition-all text-left flex flex-col items-start gap-4 active:scale-[0.98]"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-input border border-main flex items-center justify-center text-muted group-hover:text-blue-600 group-hover:bg-blue-600/5 transition-all">
                       <Layers className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-main uppercase group-hover:text-blue-600 transition-colors truncate w-full">{p.name}</h3>
                      <p className="text-[10px] font-black text-muted uppercase tracking-widest mt-1">Ref: {p._id.substring(p._id.length - 8).toUpperCase()}</p>
                    </div>
                  </button>
                ))}
             </div>
          </div>
        </main>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex h-screen bg-main">
        <Sidebar />
        <main className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
             <Loader2 className="w-10 h-10 animate-spin text-blue-600" />
             <p className="text-[10px] font-black uppercase tracking-widest text-muted">Decoding Mission Data...</p>
          </div>
        </main>
      </div>
    );
  }

  if (!data || !data.sprint) {
    return (
      <div className="flex h-screen bg-main">
        <Sidebar />
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
          <Navbar onNewTicket={() => setTicketModal(true)} />
          <div className="flex-1 flex flex-col items-center justify-center p-10">
            <div className="max-w-md text-center space-y-6">
               <div className="w-20 h-20 bg-input border border-dashed border-main rounded-full mx-auto flex items-center justify-center text-muted">
                  <Timer className="w-10 h-10 opacity-20" />
               </div>
               <div className="space-y-2">
                 <h2 className="text-2xl font-black text-main">No Active Sprint</h2>
                 <p className="text-sm text-muted font-medium">There is currently no active mission for this project. Head to the <span className="text-blue-600 font-bold">Backlog</span> to plan your next execution cycle.</p>
               </div>
               <button onClick={() => navigate('/sprints/plan')} className="h-11 px-8 bg-blue-600 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-blue-600/20 active:scale-95 transition-all">
                  Initialize New Mission
               </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const { sprint, stats, members, burnDownData, insights, missionLogs } = data || {};
  const progress = stats?.total > 0 ? Math.round((stats.done / stats.total) * 100) : stats?.completionRate || 0;

  const filteredLogs = (missionLogs || []).filter((ticket: any) => {
    if (showMyTickets && user) {
       return (ticket.assignedUsers || []).some((u: any) => (u._id || u) === user._id);
    }
    return true;
  });

  return (
    <div className="flex h-screen w-full overflow-hidden bg-main text-main font-inter transition-colors">
      <Sidebar />
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <Navbar onNewTicket={() => setTicketModal(true)} />

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-8">
          
          <section className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6 pb-2 border-b border-main">
              <div className="space-y-2">
                 <div className="flex items-center gap-3">
                    <span className="bg-blue-600/10 text-blue-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border border-blue-600/20 flex items-center gap-1.5 animate-pulse">
                       <Activity className="w-3 h-3 fill-current" />
                       Active Sprint
                    </span>
                 </div>
                 <h1 className="text-3xl font-black tracking-tight text-main uppercase">{sprint.name}</h1>
                 <div className="flex items-center gap-4 text-xs font-bold text-muted">
                    <span className="flex items-center gap-1.5"><Calendar className="w-4 h-4" /> {format(new Date(sprint.startDate), 'MMM dd')} - {format(new Date(sprint.endDate), 'MMM dd, yyyy')}</span>
                    <span className="flex items-center gap-1.5 text-amber-500"><Timer className="w-4 h-4" /> {stats.remainingDays} days remaining</span>
                 </div>
              </div>
              
              <div className="flex items-center gap-3 w-full lg:w-auto">
                 <button 
                  onClick={handleCompleteSprint}
                  className="flex-1 lg:flex-none h-11 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-emerald-600/20 active:scale-95 flex items-center justify-center gap-2"
                 >
                    <Play className="w-4 h-4 fill-current" />
                    Complete Sprint
                 </button>

                 <button onClick={() => setTicketModal(true)} className="flex-1 lg:flex-none h-11 px-6 bg-card border border-main hover:bg-input text-main rounded-xl text-xs font-black uppercase tracking-widest transition-all active:scale-95 flex items-center justify-center gap-2">
                    <Plus className="w-4 h-4" />
                    Add Task
                 </button>
              </div>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-card border border-main rounded-[2rem] p-6 space-y-4 hover:shadow-xl hover:shadow-blue-600/5 transition-all group">
                 <div className="flex justify-between items-start">
                    <p className="text-[10px] font-black uppercase tracking-widest text-muted group-hover:text-blue-600 transition-colors">Completion Status</p>
                    <BarChart3 className="w-4 h-4 text-muted group-hover:text-blue-600 transition-colors" />
                 </div>
                  <div className="space-y-2">
                    <div className="flex justify-between items-end mb-1">
                       <h2 className="text-4xl font-black text-main">{progress}%</h2>
                       <p className="text-[10px] font-bold text-muted uppercase tracking-widest">{stats.done}/{stats.total} COMPLETED</p>
                    </div>
                    <div className="h-2.5 w-full bg-input rounded-full overflow-hidden border border-main">
                       <div className="h-full bg-blue-600 rounded-full transition-all duration-1000 shadow-[0_0_12px_rgba(37,99,235,0.4)]" style={{ width: `${progress}%` }} />
                    </div>
                 </div>
              </div>

              <div className="bg-card border border-main rounded-[2rem] p-6 flex flex-col justify-between hover:shadow-xl hover:shadow-emerald-600/5 transition-all group">
                 <p className="text-[10px] font-black uppercase tracking-widest text-muted">Done Items</p>
                 <div className="flex items-center gap-4 mt-2">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-600/10 flex items-center justify-center border border-emerald-600/20">
                       <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                    </div>
                    <h2 className="text-4xl font-black text-main">{stats.done}</h2>
                 </div>
              </div>

              <div className="bg-card border border-main rounded-[2rem] p-6 flex flex-col justify-between hover:shadow-xl hover:shadow-amber-600/5 transition-all group">
                 <p className="text-[10px] font-black uppercase tracking-widest text-muted">In Progress</p>
                 <div className="flex items-center gap-4 mt-2">
                    <div className="w-12 h-12 rounded-2xl bg-amber-600/10 flex items-center justify-center border border-amber-600/20">
                       <Activity className="w-6 h-6 text-amber-600 animate-pulse" />
                    </div>
                    <h2 className="text-4xl font-black text-main">{stats.inProgress}</h2>
                 </div>
              </div>

              <div className="bg-card border border-main rounded-[2rem] p-6 flex flex-col justify-between hover:shadow-xl hover:shadow-red-600/5 transition-all group">
                 <p className="text-[10px] font-black uppercase tracking-widest text-muted">Blockers / Stuck</p>
                 <div className="flex items-center gap-4 mt-2">
                    <div className="w-12 h-12 rounded-2xl bg-red-600/10 flex items-center justify-center border border-red-600/20">
                       <ShieldAlert className="w-6 h-6 text-red-600" />
                    </div>
                    <h2 className="text-4xl font-black text-main">{stats.stuck}</h2>
                 </div>
              </div>
          </section>

          <section className="bg-gradient-to-br from-indigo-700 to-blue-800 rounded-[2.5rem] p-8 text-white relative overflow-hidden shadow-2xl shadow-blue-600/20">
              <div className="absolute top-0 right-0 p-10 opacity-10">
                 <Target className="w-48 h-48" />
              </div>
              <div className="relative z-10 space-y-4">
                 <h3 className="text-[11px] font-black uppercase tracking-[0.3em] opacity-80">Sprint Directive</h3>
                 <h2 className="text-2xl font-black max-w-2xl leading-tight uppercase tracking-tight">{sprint.goal || `Focus on achieving 100% mission stability before the final production cut-off on ${format(new Date(sprint.endDate), 'MMMM do')}.`}</h2>
                 <div className="flex items-center gap-2 mt-4">
                    <div className="flex -space-x-2">
                       {members.slice(0, 5).map((m: any, i: number) => (
                          <div key={i} className="w-8 h-8 rounded-full border-2 border-indigo-700 bg-white/20 backdrop-blur-md flex items-center justify-center text-[10px] font-black uppercase shadow-lg group relative cursor-pointer" title={m.firstName}>
                             {m.firstName?.[0]}
                             <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 p-2 bg-slate-900 border border-main rounded-lg text-white text-[9px] opacity-0 group-hover:opacity-100 pointer-events-none transition-all white-space-nowrap">
                                {m.firstName} {m.lastName}
                             </div>
                          </div>
                       ))}
                       {members.length > 5 && (
                         <div className="w-8 h-8 rounded-full border-2 border-indigo-700 bg-indigo-900/40 flex items-center justify-center text-[10px] font-black">+{members.length - 5}</div>
                       )}
                    </div>
                    <p className="text-xs font-bold opacity-70 ml-2">Total {members.length} members deployed on this mission</p>
                 </div>
              </div>
          </section>

          <section className="grid grid-cols-1 xl:grid-cols-3 gap-10 pb-20">
              <div className="xl:col-span-2 space-y-6">
                 <div className="flex items-center justify-between">
                    <h4 className="text-sm font-black uppercase tracking-widest text-main flex items-center gap-2">
                       <Layers className="w-4 h-4 text-blue-600" />
                       Sprint Mission Logs
                    </h4>
                    <div className="flex items-center gap-3">
                       <button 
                        onClick={() => setShowMyTickets(!showMyTickets)} 
                        className={cn("h-9 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 border", 
                        showMyTickets ? "bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-600/20" : "bg-card border-main text-muted hover:border-blue-500/50 hover:text-main")}
                       >
                          <Layers className="w-3.5 h-3.5" />
                          My Tickets
                       </button>
                       <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-muted" />
                          <input className="bg-input border border-main rounded-xl h-9 pl-9 pr-4 text-xs font-medium focus:outline-none focus:border-blue-600 w-48 transition-all" placeholder="Find mission..." />
                       </div>
                    </div>
                 </div>

                 <div className="space-y-4">
                    {filteredLogs.map((ticket: any) => (
                       <div 
                         key={ticket._id} 
                         onClick={() => setSelectedTicketId(ticket._id)}
                         className="group bg-card border border-main hover:border-blue-500/30 hover:shadow-lg transition-all p-5 rounded-3xl cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4"
                       >
                          <div className="flex items-start gap-4 flex-1">
                             <div className={cn("mt-1 w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border", 
                                ticket.priority === 'CRITICAL' || ticket.priority === 'URGENT' ? "bg-red-600/5 border-red-600/20 text-red-600" : "bg-blue-600/5 border-blue-600/20 text-blue-600"
                             )}>
                                <Zap className="w-5 h-5 fill-current" />
                             </div>
                             <div className="space-y-1">
                                <h5 className="text-sm font-bold text-main group-hover:text-blue-600 transition-colors uppercase tracking-tight">{ticket.title}</h5>
                                <p className="text-[10px] font-black text-muted uppercase tracking-wider">Ref: {ticket._id.substring(ticket._id.length - 8).toUpperCase()} • {ticket.status}</p>
                             </div>
                          </div>
                          
                          <div className="flex items-center gap-4">
                             <div className={cn("px-3 py-1 rounded-full text-[9px] font-black uppercase border",
                                ticket.status === 'DONE' ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-600" :
                                ticket.status === 'IN PROGRESS' ? "bg-amber-500/10 border-amber-500/20 text-amber-600" :
                                "bg-slate-500/10 border-slate-500/20 text-muted"
                             )}>
                                {ticket.status}
                             </div>
                             <ChevronRight className="w-5 h-5 text-muted group-hover:translate-x-1 transition-transform" />
                          </div>
                       </div>
                    ))}
                 </div>
              </div>

              <div className="space-y-8">
                 <div className="bg-card border border-main rounded-[2.5rem] p-8 space-y-6">
                    <h4 className="text-sm font-black uppercase tracking-widest text-main flex items-center gap-2">
                       <BarChart3 className="w-4 h-4 text-blue-600" />
                       Burn-down Insights
                    </h4>
                    
                    <div className="space-y-6">
                       <div className="flex items-center justify-between p-4 bg-input/50 rounded-2xl border border-main group transition-all hover:bg-input">
                          <div className="space-y-1">
                             <p className="text-[10px] font-black text-muted uppercase tracking-widest">Projected Velocity</p>
                             <p className="text-lg font-black text-main">{insights.velocity} tickets/day</p>
                          </div>
                          <div className="w-10 h-10 rounded-xl bg-emerald-600/10 flex items-center justify-center text-emerald-600 border border-emerald-600/20 group-hover:scale-110 transition-transform">
                             <Zap className="w-5 h-5" />
                          </div>
                       </div>
                       
                       <div className="space-y-3">
                          <div className="flex justify-between text-xs font-black uppercase tracking-wider text-muted">
                             <span>QA Verification</span>
                             <span>{insights.qaVerification}%</span>
                          </div>
                          <div className="h-2 w-full bg-input rounded-full overflow-hidden border border-main">
                             <div className="h-full bg-emerald-500 rounded-full shadow-[0_0_10px_rgba(16,185,129,0.3)] transition-all duration-1000" style={{ width: `${insights.qaVerification}%` }} />
                          </div>
                       </div>

                       <div className="flex gap-2">
                          <div className="flex-1 h-32 bg-input/40 rounded-3xl border border-main relative overflow-hidden p-4">
                             <p className="text-[8px] font-black text-muted uppercase tracking-widest mb-1">Visual Log</p>
                             {/* Simplified mini-sparkline/visual */}
                             <div className="absolute inset-0 flex items-end gap-[2px] p-4 opacity-30">
                                {burnDownData.map((d: any, i: number) => (
                                   <div key={i} className="flex-1 bg-blue-600 rounded-t-sm" style={{ height: `${(d.remaining / stats.total) * 100}%` }} />
                                ))}
                             </div>
                          </div>
                       </div>
                    </div>
                 </div>

                 <div className="bg-card border border-main rounded-[2.5rem] p-8 space-y-6">
                    <h4 className="text-sm font-black uppercase tracking-widest text-main flex items-center gap-2">
                       <Users className="w-4 h-4 text-blue-600" />
                       Team Morale
                    </h4>
                    <div className="space-y-4">
                       <div className="flex items-start gap-3">
                          <div className="mt-1 w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                          <p className="text-xs font-bold text-main opacity-80 leading-relaxed uppercase tracking-tight">{insights.morale}</p>
                       </div>
                       <p className="text-[9px] text-muted font-black leading-relaxed uppercase tracking-widest border-t border-main pt-4 opacity-50">Automatic system analysis based on ticket transition speed and activity density.</p>
                    </div>
                 </div>
              </div>
          </section>

        </div>
      </main>

      <TicketDetailModal
        ticketId={selectedTicketId}
        onClose={() => setSelectedTicketId(null)}
      />

      {data?.sprint && (
        <CompleteSprintModal 
          isOpen={showCompleteModal}
          onClose={() => setShowCompleteModal(false)}
          sprintId={data.sprint._id}
          projectId={activeProject._id}
          onComplete={() => {
            loadStats();
          }}
        />
      )}
    </div>
  );
}

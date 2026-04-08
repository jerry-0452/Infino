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
  ShieldAlert,
  LayoutGrid,
  List as ListIcon,
  Trash2,
  Edit3,
  Globe
} from 'lucide-react';
import { format } from 'date-fns';
import { getActiveSprintStats, getProjectSprints, deleteSprint } from '../services/sprint.service';
import { CompleteSprintModal } from '../modules/sprint/CompleteSprintModal';
import { ConfirmationModal } from '../components/common/ConfirmationModal';
import { useToastStore } from '../store/toastStore';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function SprintsPage() {
  const { setTicketModal } = useUIStore();
  const { projects, activeProject, setActiveProject, fetchProjects } = useProjectStore();
  const { user } = useAuthStore();
  const { addToast } = useToastStore();

  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [allSprints, setAllSprints] = useState<any[]>([]);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [sprintToDelete, setSprintToDelete] = useState<string | null>(null);
  const [showMyTickets, setShowMyTickets] = useState(false);
  const [viewMode, setViewMode] = useState<'card' | 'list'>('card');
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
      } else {
        setData(null);
      }
      
      const sprintsRes = await getProjectSprints(activeProject._id === 'GLOBAL' ? 'GLOBAL' : activeProject._id);
      if (sprintsRes.success) {
        setAllSprints(sprintsRes.data);
      }
    } catch (error) {
      console.error('Failed to load sprint stats:', error);
    } finally {
      setLoading(false);
    }
  }, [activeProject]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleCompleteSprint = async () => {
    setShowCompleteModal(true);
  };

  const handleDeleteSprint = (sprintId: string) => {
    setSprintToDelete(sprintId);
  };

  const confirmDeleteSprint = async () => {
    if (!sprintToDelete) return;
    try {
      const res = await deleteSprint(sprintToDelete);
      if (res.success) {
        addToast({ type: 'success', title: 'Sprint Deleted', message: 'Sprint removed successfully.' });
        loadStats();
      }
    } catch (error) {
      addToast({ type: 'error', title: 'Delete Failed', message: 'Unable to delete sprint.' });
    } finally {
      setSprintToDelete(null);
    }
  };

  if (!activeProject) {
    return (
      <div className="flex h-screen bg-main font-inter">
        <Sidebar />
        <main className="flex-1 flex flex-col items-center justify-center p-10 bg-[radial-gradient(circle_at_center,rgba(37,99,235,0.05)_0%,transparent_70%)]">
          <div className="max-w-4xl w-full text-center space-y-12">
             <div className="space-y-4">
               <div className="w-20 h-20 bg-blue-600/10 border-2 border-dashed border-blue-600/30 rounded-full mx-auto flex items-center justify-center text-blue-600 shadow-2xl shadow-blue-600/10">
                  <Target className="w-10 h-10 animate-pulse" />
               </div>
               <h2 className="text-3xl font-black text-main uppercase tracking-tight">Select Project</h2>
               <p className="text-muted font-bold text-sm uppercase tracking-[0.2em]">Select a project to view sprint analytics</p>
             </div>

             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                 {/* Global Missions Option */}
                 <button 
                    onClick={() => setActiveProject({ _id: 'GLOBAL', name: 'All Projects' } as any)}
                    className="group p-8 bg-blue-600/5 border border-blue-600/20 rounded-[2.5rem] hover:border-blue-500/50 hover:shadow-2xl hover:shadow-blue-600/10 transition-all text-left flex flex-col items-start gap-4 active:scale-[0.98]"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-blue-600 border border-blue-600/20 flex items-center justify-center text-white shadow-xl shadow-blue-600/20 group-hover:scale-110 transition-all">
                       <Globe className="w-6 h-6 animate-pulse" />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-main uppercase transition-colors truncate w-full">All Projects</h3>
                      <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest mt-1">ALL SPRINTS</p>
                    </div>
                  </button>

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
      <div className="flex h-screen bg-main font-inter">
        <Sidebar />
        <main className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
             <Loader2 className="w-10 h-10 animate-spin text-blue-600" />
             <p className="text-[10px] font-black uppercase tracking-widest text-muted">Loading sprint data...</p>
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
          
          {/* Header */}
          <section className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6 pb-2 border-b border-main">
              <div className="space-y-2">
                 <div className="flex items-center gap-3">
                    <span className="bg-blue-600/10 text-blue-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border border-blue-600/20 flex items-center gap-1.5">
                       <Activity className="w-3 h-3 fill-current" />
                       Sprint Dashboard
                    </span>
                 </div>
                 <h1 className="text-3xl font-black tracking-tight text-main uppercase">Sprint Dashboard</h1>
                 <p className="text-xs font-bold text-muted uppercase tracking-[0.1em]">Manage and monitor sprints for {activeProject.name}</p>
              </div>
              
              <div className="flex items-center gap-3 w-full lg:w-auto">
                 <div className="flex bg-card border border-main rounded-xl p-1 shrink-0">
                    <button 
                      onClick={() => setViewMode('card')}
                      className={cn("p-2 rounded-lg transition-all", viewMode === 'card' ? "bg-blue-600 text-white shadow-lg" : "text-muted hover:text-main")}
                    >
                       <LayoutGrid className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => setViewMode('list')}
                      className={cn("p-2 rounded-lg transition-all", viewMode === 'list' ? "bg-blue-600 text-white shadow-lg" : "text-muted hover:text-main")}
                    >
                       <ListIcon className="w-4 h-4" />
                    </button>
                 </div>
                 <button 
                  onClick={() => navigate('/sprints/plan')} 
                  className="flex-1 lg:flex-none h-11 px-6 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-blue-600/20 active:scale-95 flex items-center justify-center gap-2"
                 >
                    <Zap className="w-4 h-4 fill-current" />
                    Create New Sprint
                 </button>
              </div>
          </section>

          {/* Active Sprint Section OR No Active Sprint Layout */}
          {!sprint ? (
            <div className="w-full bg-card border border-main rounded-[2.5rem] p-12 flex flex-col items-center justify-center text-center space-y-8 animate-in fade-in zoom-in duration-700">
               <div className="w-24 h-24 bg-slate-900 border-2 border-dashed border-white/5 rounded-[2.5rem] flex items-center justify-center text-blue-500 shadow-[0_0_50px_rgba(59,130,246,0.1)]">
                  <Timer className="w-10 h-10 animate-pulse" />
               </div>
               <div className="space-y-4">
                 <h2 className="text-4xl font-[1000] text-main uppercase tracking-tight">No Active Sprint</h2>
                 <p className="text-sm text-muted font-bold uppercase tracking-[0.2em] max-w-md mx-auto leading-relaxed">
                   There is currently no active sprint for this project. Head to the <span className="text-blue-600">Backlog</span> to plan your next sprint.
                 </p>
               </div>
               <button 
                onClick={() => navigate('/backlog')} 
                className="h-14 px-10 bg-blue-600 hover:bg-blue-700 text-white rounded-[1.5rem] text-xs font-black uppercase tracking-[0.3em] shadow-2xl shadow-blue-600/30 active:scale-95 transition-all flex items-center gap-3 group"
              >
                 <Layers className="w-5 h-5 group-hover:animate-bounce" />
                 Open Backlog
              </button>
            </div>
          ) : (
            <>
              {/* Active Sprint Dashboard */}
              <section className="bg-card border border-main rounded-[2.5rem] p-8 space-y-8 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-[0.03]">
                   <Activity className="w-48 h-48" />
                </div>
                
                <div className="flex flex-col lg:flex-row justify-between gap-6">
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                        <span className="bg-emerald-600/10 text-emerald-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border border-emerald-600/20 flex items-center gap-1.5 animate-pulse">
                           <Activity className="w-3 h-3 fill-current" />
                           Active Sprint
                        </span>
                    </div>
                    <h2 className="text-4xl font-black text-main uppercase tracking-tight">{sprint.name}</h2>
                    <div className="flex items-center gap-4 text-xs font-bold text-muted">
                        <span className="flex items-center gap-1.5"><Calendar className="w-4 h-4" /> {format(new Date(sprint.startDate), 'MMM dd')} - {format(new Date(sprint.endDate), 'MMM dd, yyyy')}</span>
                        <span className="flex items-center gap-1.5 text-amber-500"><Timer className="w-4 h-4" /> {stats.remainingDays} days remaining</span>
                    </div>
                  </div>

                  <div className="flex items-end gap-3">
                     <button 
                      onClick={handleCompleteSprint}
                      className="h-11 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-emerald-600/20 active:scale-95 flex items-center justify-center gap-2"
                     >
                        <CheckCircle2 className="w-4 h-4" />
                        Complete Sprint
                     </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <div className="bg-input/30 border border-main rounded-2xl p-6 space-y-4 transition-all hover:bg-input/50">
                     <div className="flex justify-between items-start">
                        <p className="text-[10px] font-black uppercase tracking-widest text-muted">Completion</p>
                        <BarChart3 className="w-4 h-4 text-blue-600" />
                     </div>
                      <div className="space-y-2">
                        <div className="flex justify-between items-end mb-1">
                           <h2 className="text-3xl font-black text-main">{progress}%</h2>
                           <p className="text-[9px] font-bold text-muted uppercase tracking-widest">{stats.done}/{stats.total}</p>
                        </div>
                        <div className="h-2 w-full bg-main/5 rounded-full overflow-hidden border border-main">
                           <div className="h-full bg-blue-600 rounded-full transition-all duration-1000" style={{ width: `${progress}%` }} />
                        </div>
                     </div>
                  </div>

                  <div className="bg-input/30 border border-main rounded-2xl p-6 flex flex-col justify-between transition-all hover:bg-input/50">
                     <p className="text-[10px] font-black uppercase tracking-widest text-muted">Done Items</p>
                     <div className="flex items-center gap-4 mt-2">
                        <div className="w-10 h-10 rounded-xl bg-emerald-600/10 flex items-center justify-center border border-emerald-600/20">
                           <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        </div>
                        <h2 className="text-3xl font-black text-main">{stats.done}</h2>
                     </div>
                  </div>

                  <div className="bg-input/30 border border-main rounded-2xl p-6 flex flex-col justify-between transition-all hover:bg-input/50">
                     <p className="text-[10px] font-black uppercase tracking-widest text-muted">In Progress</p>
                     <div className="flex items-center gap-4 mt-2">
                        <div className="w-10 h-10 rounded-xl bg-amber-600/10 flex items-center justify-center border border-amber-600/20">
                           <Activity className="w-5 h-5 text-amber-600 animate-pulse" />
                        </div>
                        <h2 className="text-3xl font-black text-main">{stats.inProgress}</h2>
                     </div>
                  </div>

                  <div className="bg-input/30 border border-main rounded-2xl p-6 flex flex-col justify-between transition-all hover:bg-input/50">
                     <p className="text-[10px] font-black uppercase tracking-widest text-muted">Blockers</p>
                     <div className="flex items-center gap-4 mt-2">
                        <div className="w-10 h-10 rounded-xl bg-red-600/10 flex items-center justify-center border border-red-600/20">
                           <ShieldAlert className="w-5 h-5 text-red-600" />
                        </div>
                        <h2 className="text-3xl font-black text-main">{stats.stuck}</h2>
                     </div>
                  </div>
                </div>
              </section>

              {/* Sprint Goal / Directive */}
              <section className="bg-gradient-to-br from-indigo-700 to-blue-800 rounded-[2.5rem] p-8 text-white relative overflow-hidden shadow-2xl shadow-blue-600/20">
                  <div className="absolute top-0 right-0 p-10 opacity-10">
                     <Target className="w-48 h-48" />
                  </div>
                  <div className="relative z-10 space-y-4">
                     <h3 className="text-[11px] font-black uppercase tracking-[0.3em] opacity-80">Sprint Goal</h3>
                     <h2 className="text-2xl font-black max-w-2xl leading-tight uppercase tracking-tight">{sprint.goal || `Complete all planned work before the sprint ends on ${format(new Date(sprint.endDate), 'MMMM do')}.`}</h2>
                     <div className="flex items-center gap-6 mt-4">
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
                        <p className="text-xs font-bold opacity-70">Total {members.length} members assigned</p>
                     </div>
                  </div>
              </section>
            </>
          )}

          {/* All Sprints List / Cards */}
          <section className="space-y-6">
              <div className="flex items-center justify-between">
                 <h3 className="text-sm font-black uppercase tracking-widest text-main flex items-center gap-2">
                    <Layers className="w-4 h-4 text-blue-600" />
                    Sprint History
                 </h3>
                 <div className="text-[10px] font-black text-muted uppercase tracking-widest">
                    Showing {allSprints.length} Total Sprints
                 </div>
              </div>

              {viewMode === 'card' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                   {allSprints.map((s: any) => (
                      <div 
                        key={s._id}
                        className={cn("bg-card border border-main rounded-[2rem] p-8 space-y-6 hover:shadow-xl transition-all cursor-pointer group", s.status === 'ACTIVE' && "ring-2 ring-blue-600 ring-offset-4 ring-offset-main")}
                        onClick={() => {
                          if (s.status === 'ACTIVE') {
                             loadStats();
                          }
                        }}
                      >
                          <div className="flex justify-between items-start">
                             <div className="flex gap-2">
                                <span className={cn("px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border", 
                                   s.status === 'ACTIVE' ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-600" :
                                   s.status === 'COMPLETED' ? "bg-blue-500/10 border-blue-500/20 text-blue-600" :
                                   "bg-slate-500/10 border-slate-500/20 text-muted"
                                )}>
                                   {s.status}
                                </span>
                                {s.priority && (
                                   <span className={cn("px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border", 
                                      s.priority === 'URGENT' ? "bg-red-500/10 border-red-500/20 text-red-500" :
                                      s.priority === 'HIGH' ? "bg-orange-500/10 border-orange-500/20 text-orange-500" :
                                      "bg-blue-500/10 border-blue-500/20 text-blue-500"
                                   )}>
                                      {s.priority}
                                   </span>
                                )}
                             </div>
                             <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all">
                                <button 
                                  onClick={(e) => { e.stopPropagation(); navigate(`/sprints/edit/${s._id}`); }}
                                  className="p-2 bg-input hover:bg-blue-600 hover:text-white rounded-lg border border-main transition-all group/btn"
                                >
                                   <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button 
                                  onClick={(e) => { e.stopPropagation(); handleDeleteSprint(s._id); }}
                                  className="p-2 bg-input hover:bg-red-600 hover:text-white rounded-lg border border-main transition-all group/btn"
                                >
                                   <Trash2 className="w-3.5 h-3.5" />
                                </button>
                             </div>
                          </div>
                         
                         <div>
                            <h4 className="text-xl font-black text-main uppercase group-hover:text-blue-600 transition-colors truncate">{s.name}</h4>
                            <p className="text-[10px] font-bold text-muted mt-1 uppercase tracking-wider line-clamp-1">{s.goal || 'No objective defined'}</p>
                         </div>

                         <div className="space-y-4 pt-4 border-t border-main">
                            <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-muted">
                               <span>PROGRESS</span>
                               <span>{s.progress}%</span>
                            </div>
                            <div className="h-1.5 w-full bg-input rounded-full overflow-hidden border border-main">
                               <div className="h-full bg-blue-600 rounded-full transition-all duration-1000 shadow-[0_0_8px_rgba(37,99,235,0.3)]" style={{ width: `${s.progress}%` }} />
                            </div>
                            <div className="flex items-center justify-between text-[9px] font-bold text-muted uppercase">
                               <span className="flex items-center gap-1"><Layers className="w-3 h-3" /> {s.ticketCount} Units</span>
                               <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {format(new Date(s.endDate), 'MMM dd')}</span>
                            </div>
                         </div>
                      </div>
                   ))}
                </div>
              ) : (
                <div className="bg-slate-900 border-2 border-white/5 rounded-[2.5rem] overflow-hidden shadow-2xl shadow-black/40">
                   <table className="w-full text-left border-collapse">
                      <thead className="bg-blue-600/10 border-b-2 border-blue-600/20 text-[11px] font-black uppercase tracking-[0.2em] text-blue-500">
                         <tr>
                            <th className="px-8 py-5">Sprint Name</th>
                            <th className="px-6 py-5">Status</th>
                            <th className="px-6 py-5">Velocity</th>
                            <th className="px-6 py-5">Objective Summary</th>
                            <th className="px-6 py-5">Timeline</th>
                            <th className="px-6 py-5">Progress</th>
                             <th className="px-8 py-5 text-right">Actions</th>
                         </tr>
                      </thead>
                      <tbody className="divide-y divide-main">
                         {allSprints.map((s: any) => (
                            <tr key={s._id} className="hover:bg-input/20 transition-colors cursor-pointer group">
                               <td className="px-8 py-6">
                                  <div className="flex items-center gap-4">
                                     <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center border", 
                                        s.status === 'ACTIVE' ? "bg-emerald-600/10 border-emerald-600/20 text-emerald-600" : "bg-card border-main text-muted"
                                     )}>
                                        <Zap className="w-5 h-5 fill-current" />
                                     </div>
                                     <div>
                                        <p className="text-sm font-black text-main uppercase transition-colors group-hover:text-blue-600">{s.name}</p>
                                        <p className="text-[10px] font-bold text-muted uppercase tracking-widest">ID: {s._id.substring(s._id.length - 6).toUpperCase()}</p>
                                     </div>
                                  </div>
                               </td>
                               <td className="px-6 py-6 font-inter underline underline-offset-2">
                                  <span className={cn("text-[9px] font-black uppercase tracking-widest", 
                                     s.status === 'ACTIVE' ? "text-emerald-500" :
                                     s.status === 'COMPLETED' ? "text-blue-600" : "text-muted"
                                  )}>
                                     {s.status}
                                  </span>
                               </td>
                               <td className="px-6 py-6">
                                  <p className="text-xs font-black text-main">{s.ticketCount} <span className="text-[10px] text-muted">Units</span></p>
                               </td>
                               <td className="px-6 py-6 max-w-xs">
                                  <p className="text-[10px] font-bold text-muted uppercase leading-relaxed line-clamp-1">{s.goal || 'No goal set'}</p>
                               </td>
                               <td className="px-6 py-6">
                                  <p className="text-[10px] font-bold text-main uppercase tracking-tight">{format(new Date(s.startDate), 'MMM dd')} - {format(new Date(s.endDate), 'MMM dd, yyyy')}</p>
                               </td>
                               <td className="px-6 py-6">
                                  <div className="flex items-center gap-4">
                                     <div className="w-24 h-1.5 bg-input rounded-full overflow-hidden border border-main">
                                        <div className="h-full bg-blue-600 transition-all duration-1000" style={{ width: `${s.progress}%` }} />
                                     </div>
                                     <span className="text-[10px] font-black text-main w-8">{s.progress}%</span>
                                  </div>
                               </td>
                               <td className="px-8 py-6 text-right">
                                  <div className="flex items-center justify-end gap-2">
                                     <button 
                                       onClick={(e) => { e.stopPropagation(); navigate(`/sprints/edit/${s._id}`); }}
                                       className="p-2 bg-input hover:bg-blue-600 hover:text-white rounded-lg border border-main transition-all"
                                     >
                                        <Edit3 className="w-3.5 h-3.5" />
                                     </button>
                                     <button 
                                       onClick={(e) => { e.stopPropagation(); handleDeleteSprint(s._id); }}
                                       className="p-2 bg-input hover:bg-red-600 hover:text-white rounded-lg border border-main transition-all"
                                     >
                                        <Trash2 className="w-3.5 h-3.5" />
                                     </button>
                                  </div>
                               </td>
                            </tr>
                         ))}
                      </tbody>
                   </table>
                </div>
              )}
          </section>

          {/* Detailed Logs (only shown if an active sprint is currently selected/exists) */}
          {sprint && (
             <section className="grid grid-cols-1 xl:grid-cols-3 gap-10 pb-20">
             <div className="xl:col-span-2 space-y-6">
                <div className="flex items-center justify-between">
                   <h4 className="text-sm font-black uppercase tracking-widest text-main flex items-center gap-2">
                      <Layers className="w-4 h-4 text-blue-600" />
                      Current Mission Logs
                   </h4>
                   <div className="flex items-center gap-3">
                      <button 
                       onClick={() => setShowMyTickets(!showMyTickets)} 
                       className={cn("h-9 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 border", 
                       showMyTickets ? "bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-600/20" : "bg-card border-main text-muted hover:border-blue-500/50 hover:text-main")}
                      >
                         <Layers className="w-3.5 h-3.5" />
                         My Units
                      </button>
                      <div className="relative">
                         <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-muted" />
                         <input className="bg-input border border-main rounded-xl h-9 pl-9 pr-4 text-xs font-medium focus:outline-none focus:border-blue-600 w-48 transition-all" placeholder="Scan logs..." />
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
                   {filteredLogs.length === 0 && (
                      <div className="p-20 text-center bg-input/20 border-2 border-dashed border-main rounded-[2.5rem]">
                         <p className="text-[10px] font-black text-muted uppercase tracking-[0.2em]">No operational logs detected for this mission sector.</p>
                      </div>
                   )}
                </div>
             </div>

             <div className="space-y-8">
                <div className="bg-card border border-main rounded-[2.5rem] p-8 space-y-6">
                   <h4 className="text-sm font-black uppercase tracking-widest text-main flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-blue-600" />
                      Burn-down Analytics
                   </h4>
                   
                   <div className="space-y-6">
                      <div className="flex items-center justify-between p-4 bg-input/50 rounded-2xl border border-main group transition-all hover:bg-input">
                         <div className="space-y-1">
                            <p className="text-[10px] font-black text-muted uppercase tracking-widest">Projected Velocity</p>
                            <p className="text-lg font-black text-main">{insights.velocity} units/day</p>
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
                      <p className="text-[9px] text-muted font-black leading-relaxed uppercase tracking-widest border-t border-main pt-4 opacity-50">Automatic system analysis based on unit transition speed and activity density.</p>
                   </div>
                </div>
             </div>
          </section>
          )}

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

      <ConfirmationModal
        isOpen={!!sprintToDelete}
        onClose={() => setSprintToDelete(null)}
        onConfirm={confirmDeleteSprint}
        title="Delete Sprint?"
        message="Are you sure you want to delete this sprint? All tickets will be moved back to the backlog."
        confirmText="Delete Sprint"
        cancelText="Cancel"
        type="danger"
      />
    </div>
  );
}

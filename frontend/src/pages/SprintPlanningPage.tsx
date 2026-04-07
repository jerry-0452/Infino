import { useEffect, useState, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Sidebar } from '../modules/dashboard/Sidebar';
import { Navbar } from '../modules/dashboard/Navbar';
import { useProjectStore } from '../store/projectStore';
import { useTicketStore } from '../store/ticketStore';
import { useUIStore } from '../store/uiStore';
import { useAuthStore } from '../store/authStore';
import { createSprint, addTicketsToSprint, startSprint, updateSprint, getSprintCompletionSummary } from '../services/sprint.service';
import { updateTicket } from '../services/ticket.service';
import { 
  Plus, Search, Calendar, Zap, ChevronLeft, 
  GripVertical, Info, AlertCircle, CheckCircle2 
} from 'lucide-react';
import { format, addDays } from 'date-fns';
import { CustomDatePicker } from '../components/ui/CustomCalendar';
import { useToastStore } from '../store/toastStore';

export default function SprintPlanningPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { setTicketModal } = useUIStore();
  const { projects, activeProject, setActiveProject, fetchProjects } = useProjectStore();
  const { tickets, fetchTickets } = useTicketStore();
  const { user } = useAuthStore();
  const { addToast } = useToastStore();

  const [sprintName, setSprintName] = useState('');
  const [sprintGoal, setSprintGoal] = useState('');
  const [startDate, setStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(addDays(new Date(), 14), 'yyyy-MM-dd'));
  const [selectedTicketIds, setSelectedTicketIds] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGlobal, setIsGlobal] = useState(false);
  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'>('MEDIUM');

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    setSprintName(`Sprint ${format(new Date(), 'MMM dd')}`);
  }, []);

  useEffect(() => {
    if (activeProject && !isGlobal && !id) {
      fetchTickets({ projectId: activeProject._id });
    } else if (isGlobal && !id) {
      fetchTickets({ organizationId: (user as any)?.organizationId });
    }
  }, [activeProject, isGlobal, fetchTickets, id]);

  useEffect(() => {
    const loadSprint = async () => {
      if (!id) return;
      try {
        const res = await getSprintCompletionSummary(id);
        if (res.success) {
          const s = res.data.sprint;
          setSprintName(s.name);
          setSprintGoal(s.goal || '');
          setStartDate(format(new Date(s.startDate), 'yyyy-MM-dd'));
          setEndDate(format(new Date(s.endDate), 'yyyy-MM-dd'));
          setIsGlobal(s.isGlobal);
          setPriority(s.priority || 'MEDIUM');
          
          if (s.projectId) {
            const p = projects.find(proj => proj._id === s.projectId);
            if (p) setActiveProject(p);
          }
          
          const tids = (res.data.completedTickets || []).concat(res.data.incompleteTickets || []).map((t: any) => t._id);
          setSelectedTicketIds(tids);
          
          // If we are editing, fetch tickets for the project to allow adding more
          if (s.projectId) fetchTickets({ projectId: s.projectId });
          else fetchTickets({ organizationId: (user as any)?.organizationId });
        }
      } catch (error) {
        console.error('Failed to load mission for editing:', error);
      }
    };
    if (projects.length > 0) loadSprint();
  }, [id, projects]);

  const backlogTickets = useMemo(() => {
    return tickets.filter(t => !t.sprintId && !selectedTicketIds.includes(t._id))
      .filter(t => t.title.toLowerCase().includes(searchTerm.toLowerCase()));
  }, [tickets, selectedTicketIds, searchTerm]);

  const sprintTickets = useMemo(() => {
    return tickets.filter(t => selectedTicketIds.includes(t._id));
  }, [tickets, selectedTicketIds]);

  const handleToggleTicket = (id: string) => {
    setSelectedTicketIds(prev => 
      prev.includes(id) ? prev.filter(tid => tid !== id) : [...prev, id]
    );
  };

  const handleCreateAndStart = async (startNow: boolean) => {
    if ((!activeProject && !isGlobal) || !sprintName) return;
    setIsSubmitting(true);
    try {
      let sprintId = id;
      if (id) {
        await updateSprint(id, {
          name: sprintName,
          goal: sprintGoal,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          projectId: isGlobal ? null : activeProject?._id,
          isGlobal,
          priority,
        });
        addToast({ type: 'success', title: 'Mission Updated', message: 'Operational parameters refined.' });
      } else {
        const res = await createSprint({
          name: sprintName,
          goal: sprintGoal,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          projectId: isGlobal ? null : activeProject?._id,
          isGlobal,
          priority,
          status: 'PLANNED'
        });
        sprintId = res.data._id;
        addToast({ type: 'success', title: 'Mission Authorized', message: 'New deployment cycle initialized.' });
      }

      if (sprintId && selectedTicketIds.length > 0) {
        await addTicketsToSprint(sprintId, selectedTicketIds);
        
        // Logical Update: If a ticket is added to a sprint, mark it as active for current cycle
        for (const ticketId of selectedTicketIds) {
          try {
            await updateTicket(ticketId, { status: 'IN_PROGRESS' });
          } catch (e) {
            console.error(`Failed to update status for ticket ${ticketId}`, e);
          }
        }

        if (startNow) {
           await startSprint(sprintId);
        }
      }
      navigate('/sprints');
    } catch (error) {
      console.error('Failed to save sprint:', error);
      addToast({ type: 'error', title: 'Authorization Failed', message: 'Critical error in mission planning.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-main text-main font-inter transition-colors">
      <Sidebar />
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <Navbar onNewTicket={() => setTicketModal(true)} />

        <div className="flex-1 overflow-y-auto custom-scrollbar bg-main">
          {/* Main Command Bar */}
          <div className="sticky top-0 z-50 p-6 bg-[#0e0e10]/80 backdrop-blur-2xl border-b border-white/[0.03]">
            <div className="w-full px-12 flex items-center justify-between mx-auto">
      <div className="flex items-center gap-6">
                 <button 
                  onClick={() => navigate('/sprints')}
                  className="group w-12 h-12 rounded-2xl bg-[#131315] flex items-center justify-center text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#003840] shadow-[0_0_15px_rgba(0,229,255,0.1)] transition-all duration-300 shadow-xl"
                 >
                    <ChevronLeft className="w-6 h-6" />
                 </button>
                 <div className="space-y-1">
                    <h2 className="text-sm font-black uppercase tracking-[0.4em] text-[#00E5FF] drop-shadow-[0_0_10px_rgba(0,229,255,0.3)] font-manrope">Operations Control</h2>
                    <p className="text-[10px] font-bold text-white/30 tracking-[0.3em]">PLANNING CYCLE REFINEMENT</p>
                 </div>
              </div>

              <div className="flex items-center gap-6">
                 <button 
                  onClick={() => handleCreateAndStart(false)}
                  disabled={isSubmitting || (!activeProject && !isGlobal) || !sprintName}
                  className="h-11 px-8 rounded-xl border border-white/5 bg-white/[0.02] text-white/40 hover:text-white hover:bg-white/5 transition-all font-black text-[9px] uppercase tracking-[0.2em] disabled:opacity-30"
                 >
                    Draft Mission
                 </button>
                 <button 
                  onClick={() => handleCreateAndStart(true)}
                  disabled={isSubmitting || (!activeProject && !isGlobal) || !sprintName}
                  className="h-12 px-10 rounded-2xl bg-gradient-to-br from-[#00E5FF] to-[#00b0c4] text-[#003840] font-black text-[9px] uppercase tracking-[0.2em] shadow-[0_0_30px_rgba(0,229,255,0.2)] hover:shadow-[0_0_40px_rgba(0,229,255,0.4)] active:scale-95 transition-all flex items-center gap-3 disabled:opacity-50"
                 >
                    <Zap className="w-4 h-4 fill-current" />
                    {isSubmitting ? 'INITIALIZING...' : 'AUTHORIZE DEPLOYMENT'}
                 </button>
              </div>
            </div>
          </div>

          <div className="w-full px-12 p-10 space-y-16">
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-16">
              {/* Left Configuration */}
              <div className="lg:col-span-3 space-y-12">
                <div className="space-y-6">
                  <div className="flex items-center gap-4 text-[#00E5FF]/60">
                    <div className="w-2 h-2 rounded-full bg-[#00E5FF] animate-pulse shadow-[0_0_10px_rgba(0,229,255,1)]" />
                    <span className="text-[10px] font-black uppercase tracking-[0.5em]">Mission Codename</span>
                  </div>
                  <input 
                    value={sprintName}
                    onChange={(e) => setSprintName(e.target.value)}
                    placeholder="ENTER CODENAME..."
                    className="w-full bg-transparent text-8xl font-black uppercase tracking-tighter outline-none placeholder:text-white/5 text-white border-none focus:ring-0 transition-all pb-4"
                  />
                </div>

                <div className="space-y-6">
                  <div className="flex items-center gap-4 text-white/30">
                    <Info className="w-4 h-4" />
                    <span className="text-[10px] font-black uppercase tracking-[0.5em]">Primary Objective</span>
                  </div>
                  <textarea 
                    value={sprintGoal}
                    onChange={(e) => setSprintGoal(e.target.value)}
                    placeholder="DEFINE OPERATIONAL GOALS AND DESIRED OUTCOMES..."
                    className="w-full bg-[#131315] border border-white/5 rounded-[2.5rem] p-10 text-xl font-bold outline-none focus:border-[#00E5FF]/20 text-white/80 placeholder:text-white/5 transition-all min-h-[250px] shadow-inner resize-none leading-relaxed"
                  />
                </div>
              </div>

              {/* Right Sidebar - Timeline */}
              <div className="lg:col-span-1 space-y-8">
                 <div className="bg-[#131315] border border-white/10 rounded-[3rem] p-10 shadow-2xl text-white space-y-12 group overflow-hidden relative">
                    <div className="space-y-8">
                       <h3 className="text-[10px] font-black uppercase tracking-[0.4em] text-[#00E5FF] flex items-center gap-4">
                          <div className="w-10 h-10 bg-[#00E5FF]/10 rounded-xl flex items-center justify-center border border-[#00E5FF]/20 shadow-[0_0_15px_rgba(0,229,255,0.1)]">
                            <Calendar className="w-5 h-5 text-[#00E5FF]" />
                          </div>
                          Timeline Protocol
                       </h3>
                       <div className="space-y-8">
                          <CustomDatePicker 
                            label="Deployment Start"
                            value={startDate}
                            onChange={setStartDate}
                            placeholder="SELECT DATE"
                          />
                          <CustomDatePicker 
                            label="Operations End"
                            value={endDate}
                            onChange={setEndDate}
                            placeholder="SELECT DATE"
                          />
                       </div>
                    </div>

                      <div className="pt-10 border-t border-white/5 space-y-10">
                        <div className="space-y-6">
                           <div className="flex items-center justify-between px-2">
                              <span className="text-[9px] font-black uppercase tracking-[0.3em] text-white/30">Operation Scope</span>
                              <label className="flex items-center gap-3 cursor-pointer group">
                                 <input 
                                   type="checkbox" 
                                   checked={isGlobal} 
                                   onChange={(e) => setIsGlobal(e.target.checked)}
                                   className="hidden" 
                                 />
                                 <div className={`w-6 h-6 rounded-lg border flex items-center justify-center transition-all ${isGlobal ? 'bg-[#00E5FF] border-[#00E5FF] shadow-[0_0_15px_rgba(0,229,255,0.4)]' : 'border-white/10 bg-white/5 group-hover:border-white/20'}`}>
                                    {isGlobal && <CheckCircle2 className="w-3.5 h-3.5 text-[#003840]" strokeWidth={4} />}
                                 </div>
                                 <span className={`text-[10px] font-black uppercase tracking-[0.2em] transition-colors ${isGlobal ? 'text-white' : 'text-white/40 group-hover:text-white/60'}`}>Global Mission</span>
                              </label>
                           </div>

                           {!isGlobal ? (
                             <div className="relative group animate-in slide-in-from-top-4 duration-500">
                                <select 
                                  value={activeProject?._id || ''}
                                  onChange={(e) => {
                                    const p = projects.find(proj => proj._id === e.target.value);
                                    if (p) setActiveProject(p);
                                  }}
                                  className="w-full bg-black/40 h-14 px-6 rounded-2xl border border-white/5 text-[9px] font-black uppercase tracking-[0.3em] outline-none cursor-pointer hover:bg-black/60 transition-all appearance-none text-white shadow-inner"
                                >
                                   <option value="" disabled className="bg-[#131315]">SELECT TARGET SECTOR...</option>
                                   {projects.map(p => <option key={p._id} value={p._id} className="bg-[#131315]">{p.name}</option>)}
                                </select>
                                <div className="absolute right-6 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-[#00E5FF] shadow-[0_0_10px_rgba(0,229,255,0.8)]" />
                             </div>
                           ) : (
                             <div className="p-8 bg-[#00E5FF]/5 border border-dashed border-[#00E5FF]/20 rounded-[2.5rem] text-center animate-in zoom-in-95 duration-500 group-hover:bg-[#00E5FF]/10 transition-all shadow-inner">
                                <div className="flex justify-center mb-4">
                                   <Zap className="w-5 h-5 text-[#00E5FF] fill-current animate-pulse" />
                                </div>
                                <p className="text-[9px] font-black uppercase tracking-[0.4em] text-[#00E5FF]">Global operational center</p>
                                <p className="text-[8px] font-bold text-white/20 uppercase tracking-[0.2em] mt-2">CROSS-SECTOR DEPLOYMENT ACTIVE</p>
                             </div>
                           )}
                        </div>

                        <div className="space-y-6 pt-10 border-t border-white/5">
                           <span className="text-[9px] font-black uppercase tracking-[0.3em] text-white/30 px-2">Priority Level</span>
                           <div className="grid grid-cols-2 gap-4">
                              {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((p) => (
                                 <button
                                   key={p}
                                   onClick={() => setPriority(p as any)}
                                   className={`h-12 rounded-2xl text-[9px] font-black uppercase tracking-[0.3em] transition-all border ${
                                     priority === p 
                                       ? 'bg-gradient-to-br from-[#00E5FF] to-[#00b0c4] border-transparent text-[#003840] shadow-[0_10px_20px_rgba(0,229,255,0.2)] scale-[1.05]' 
                                       : 'bg-white/5 border-white/5 text-white/30 hover:border-white/10 hover:bg-white/[0.08]'
                                   }`}
                                 >
                                   {p}
                                 </button>
                              ))}
                           </div>
                        </div>
                     </div>
                 </div>
              </div>
            </div>

            {/* Selection Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 pt-16">
               {/* Backlog Column */}
               <div className="flex flex-col h-[800px] bg-[#131315] border border-white/5 rounded-[3.5rem] overflow-hidden shadow-2xl relative">
                  <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-white/5 to-transparent" />
                  <div className="p-10 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
                     <div className="space-y-1.5">
                        <h4 className="text-[11px] font-black uppercase tracking-[0.4em] flex items-center gap-4 text-white/80">
                           <div className="w-1.5 h-1.5 rounded-full bg-[#00E5FF]/40" />
                           Intel Backlog
                        </h4>
                        <p className="text-[9px] font-black text-white/20 uppercase tracking-[0.2em]">{backlogTickets.length} mission packets available</p>
                     </div>
                     <div className="relative h-12">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                        <input 
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          placeholder="SCAN SECTOR..."
                          className="h-full pl-12 pr-6 bg-black/40 border border-white/5 focus:border-[#00E5FF]/20 rounded-2xl text-[10px] font-black uppercase tracking-[0.3em] outline-none w-56 transition-all shadow-inner text-white placeholder:text-white/5"
                        />
                     </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-10 space-y-6 custom-scrollbar bg-black/20">
                     {backlogTickets.map(ticket => (
                        <div 
                          key={ticket._id}
                          onClick={() => handleToggleTicket(ticket._id)}
                          className="group bg-white/[0.03] border border-white/5 hover:border-[#00E5FF]/40 p-8 rounded-[2.5rem] cursor-pointer transition-all hover:scale-[1.02] flex items-start gap-6 hover:shadow-[0_20px_40px_rgba(0,0,0,0.3)] shadow-inner"
                        >
                           <div className="mt-1 w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white/20 group-hover:text-[#003840] group-hover:bg-[#00E5FF] group-hover:border-[#00E5FF] transition-all shadow-md">
                              <Plus className="w-6 h-6" />
                           </div>
                           <div className="space-y-3 min-w-0">
                              <h5 className="text-[16px] font-bold text-white/90 truncate uppercase tracking-tight leading-none group-hover:text-[#00E5FF] transition-colors">{ticket.title}</h5>
                              <div className="flex items-center gap-5">
                                 <div className={`px-2.5 py-1 rounded-lg border flex items-center gap-2 ${
                                    ticket.priority === 'CRITICAL' ? 'bg-red-500/10 border-red-500/20 text-red-500' :
                                    ticket.priority === 'HIGH' ? 'bg-orange-500/10 border-orange-500/20 text-orange-500' :
                                    'bg-[#00E5FF]/10 border-[#00E5FF]/20 text-[#00E5FF]'
                                 }`}>
                                    <div className="w-1 h-1 rounded-full bg-current" />
                                    <span className="text-[8px] font-black uppercase tracking-widest">{ticket.priority}</span>
                                 </div>
                                 <span className="text-[8px] font-black text-white/20 uppercase tracking-[0.2em]">{ticket.status}</span>
                              </div>
                           </div>
                        </div>
                     ))}
                     {backlogTickets.length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center text-center py-32 bg-black/40 border border-dashed border-white/5 rounded-[3rem]">
                           <div className="w-20 h-20 bg-white/5 border border-white/10 rounded-[2rem] items-center justify-center flex mb-6 shadow-2xl">
                             <Info className="w-8 h-8 text-white/10" />
                           </div>
                           <p className="text-sm font-black uppercase tracking-[0.4em] text-white/40">Backlog Depleted</p>
                        </div>
                     )}
                  </div>
               </div>

               {/* Sprint Content Column */}
               <div className="flex flex-col h-[800px] bg-black/40 border border-[#00E5FF]/20 rounded-[3.5rem] overflow-hidden shadow-[0_40px_80px_-20px_rgba(0,229,255,0.1)] relative">
                  <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-[#00E5FF]/40 to-transparent shadow-[0_0_15px_rgba(0,229,255,0.4)]" />
                  <div className="p-10 border-b border-white/5 flex items-center justify-between bg-[#00E5FF]/[0.02]">
                     <div className="space-y-1.5">
                        <h4 className="text-[11px] font-black uppercase tracking-[0.4em] flex items-center gap-4 text-[#00E5FF]">
                           <Zap className="w-4 h-4 fill-current animate-pulse" />
                           Active Payload
                        </h4>
                        <p className="text-[9px] font-black text-[#00E5FF]/40 uppercase tracking-[0.2em]">{sprintTickets.length} missions authorized</p>
                     </div>
                     <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#00E5FF] to-[#00b0c4] flex items-center justify-center text-[#003840] shadow-[0_0_30px_rgba(0,229,255,0.4)] font-black text-2xl border border-white/20">
                        {sprintTickets.length}
                     </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-10 space-y-6 custom-scrollbar bg-gradient-to-b from-transparent to-[#00E5FF]/[0.03]">
                     {sprintTickets.map(ticket => (
                        <div 
                          key={ticket._id}
                          onClick={() => handleToggleTicket(ticket._id)}
                          className="group bg-white/[0.05] border border-[#00E5FF]/10 hover:border-red-500/40 p-8 rounded-[2.5rem] cursor-pointer transition-all hover:scale-[1.02] flex items-start justify-between gap-6 hover:shadow-[0_20px_40px_rgba(0,0,0,0.5)] shadow-inner"
                        >
                           <div className="flex items-start gap-6 min-w-0">
                              <div className="mt-1 w-11 h-11 rounded-xl bg-[#00E5FF] text-[#003840] flex items-center justify-center group-hover:bg-red-500 group-hover:text-white transition-all shadow-[0_0_15px_rgba(0,229,255,0.3)]">
                                 <CheckCircle2 className="w-5 h-5 block group-hover:hidden" strokeWidth={3} />
                                 <Plus className="w-5 h-5 hidden group-hover:block rotate-45" strokeWidth={3} />
                              </div>
                              <div className="space-y-2.5 min-w-0">
                                 <h5 className="text-[16px] font-bold text-white truncate uppercase tracking-tight leading-none group-hover:text-red-400 transition-colors">{ticket.title}</h5>
                                 <div className="flex items-center gap-5">
                                    <span className="text-[8px] font-black text-[#00E5FF] uppercase tracking-[0.2em] bg-[#00E5FF]/5 px-2.5 py-1 rounded-lg border border-[#00E5FF]/10">{ticket.status}</span>
                                    <div className="w-1 h-1 rounded-full bg-white/10" />
                                    <span className="text-[8px] font-black text-white/30 uppercase tracking-[0.2em]">MISSION CRITICAL</span>
                                 </div>
                              </div>
                           </div>
                           <GripVertical className="w-5 h-5 text-white/10 group-hover:text-white cursor-grab mt-1 transition-colors" />
                        </div>
                     ))}
                     {sprintTickets.length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center text-center opacity-30 select-none py-32 text-white">
                           <div className="w-20 h-20 bg-white/5 rounded-full items-center justify-center flex mb-6 shadow-inner ring-1 ring-white/5">
                             <AlertCircle className="w-8 h-8 text-[#00E5FF] animate-pulse" />
                           </div>
                           <p className="text-[10px] font-black uppercase tracking-[0.4em]">Payload Empty</p>
                           <p className="text-[8px] font-black mt-4 uppercase tracking-[0.2em] max-w-[180px] leading-relaxed">PENDING OPERATIONAL AUTHORIZATION. SELECT FROM SCRIPTS.</p>
                        </div>
                     )}
                  </div>
               </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

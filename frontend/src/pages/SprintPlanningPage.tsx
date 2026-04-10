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
        console.error('Failed to load sprint for editing:', error);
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
        addToast({ type: 'success', title: 'Sprint Updated', message: 'Sprint updated successfully.' });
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
        addToast({ type: 'success', title: 'Sprint Created', message: 'New sprint created successfully.' });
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
      addToast({ type: 'error', title: 'Save Failed', message: 'Failed to save sprint.' });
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
          <div className="sticky top-0 z-50 p-6 bg-card/80 backdrop-blur-2xl border-b border-main">
            <div className="w-full px-12 flex items-center justify-between mx-auto">
              <div className="flex items-center gap-6">
                 <button 
                  onClick={() => navigate('/sprints')}
                  className="group w-12 h-12 rounded-2xl bg-input flex items-center justify-center text-accent hover:bg-accent hover:text-white shadow-xl transition-all duration-300"
                 >
                    <ChevronLeft className="w-6 h-6" />
                 </button>
                 <div className="space-y-1">
                    <h2 className="text-sm font-black uppercase tracking-[0.4em] text-accent font-manrope">Sprint Setup</h2>
                    <p className="text-[10px] font-bold text-muted tracking-[0.3em]">SPRINT PLANNING</p>
                 </div>
              </div>

              <div className="flex items-center gap-6">
                 <button 
                  onClick={() => handleCreateAndStart(false)}
                  disabled={isSubmitting || (!activeProject && !isGlobal) || !sprintName}
                  className="h-11 px-8 rounded-xl border border-main bg-input text-muted hover:text-main hover:bg-white/5 transition-all font-black text-[9px] uppercase tracking-[0.2em] disabled:opacity-30"
                 >
                    Save as Draft
                 </button>
                 <button 
                  onClick={() => handleCreateAndStart(true)}
                  disabled={isSubmitting || (!activeProject && !isGlobal) || !sprintName}
                  className="h-12 px-10 rounded-2xl bg-accent text-white font-black text-[9px] uppercase tracking-[0.2em] shadow-lg shadow-accent/20 hover:shadow-accent/40 active:scale-95 transition-all flex items-center gap-3 disabled:opacity-50"
                 >
                    <Zap className="w-4 h-4 fill-current" />
                    {isSubmitting ? 'SAVING...' : 'CREATE & START SPRINT'}
                 </button>
              </div>
            </div>
          </div>

          <div className="w-full px-12 p-10 space-y-16">
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-16">
              {/* Left Configuration */}
              <div className="lg:col-span-3 space-y-12">
                <div className="space-y-6">
                  <div className="flex items-center gap-4 text-accent/60">
                    <div className="w-2 h-2 rounded-full bg-accent animate-pulse shadow-lg shadow-accent/50" />
                    <span className="text-[10px] font-black uppercase tracking-[0.5em]">Sprint Name</span>
                  </div>
                  <input 
                    value={sprintName}
                    onChange={(e) => setSprintName(e.target.value)}
                    placeholder="ENTER SPRINT NAME..."
                    className="w-full bg-transparent text-8xl font-black uppercase tracking-tighter outline-none placeholder:text-muted/10 text-main border-none focus:ring-0 transition-all pb-4"
                  />
                </div>

                <div className="space-y-6">
                  <div className="flex items-center gap-4 text-muted">
                    <Info className="w-4 h-4" />
                    <span className="text-[10px] font-black uppercase tracking-[0.5em]">Sprint Goal</span>
                  </div>
                  <textarea 
                    value={sprintGoal}
                    onChange={(e) => setSprintGoal(e.target.value)}
                    placeholder="Describe the sprint goal and desired outcomes..."
                    className="w-full bg-input border border-main rounded-[2.5rem] p-10 text-xl font-bold outline-none focus:border-accent/20 text-main placeholder:opacity-10 transition-all min-h-[250px] shadow-inner resize-none leading-relaxed"
                  />
                </div>
              </div>

              {/* Right Sidebar - Timeline */}
               <div className="lg:col-span-1 space-y-8">
                  <div className="bg-card border border-main rounded-[3rem] p-10 shadow-2xl space-y-12 group overflow-hidden relative">
                    <div className="space-y-8">
                       <h3 className="text-[10px] font-black uppercase tracking-[0.4em] text-accent flex items-center gap-4">
                          <div className="w-10 h-10 bg-accent/10 rounded-xl flex items-center justify-center border border-accent/20">
                            <Calendar className="w-5 h-5 text-accent" />
                          </div>
                          Timeline
                       </h3>
                       <div className="space-y-8">
                          <CustomDatePicker 
                            label="Start Date"
                            value={startDate}
                            onChange={setStartDate}
                            placeholder="SELECT DATE"
                          />
                          <CustomDatePicker 
                            label="End Date"
                            value={endDate}
                            onChange={setEndDate}
                            placeholder="SELECT DATE"
                          />
                       </div>
                    </div>

                      <div className="pt-10 border-t border-main space-y-10">
                        <div className="space-y-6">
                           <div className="flex items-center justify-between px-2">
                              <span className="text-[9px] font-black uppercase tracking-[0.3em] text-muted/40">Operation Scope</span>
                              <label className="flex items-center gap-3 cursor-pointer group">
                                 <input 
                                   type="checkbox" 
                                   checked={isGlobal} 
                                   onChange={(e) => setIsGlobal(e.target.checked)}
                                   className="hidden" 
                                 />
                                 <div className={`w-6 h-6 rounded-lg border flex items-center justify-center transition-all ${isGlobal ? 'bg-accent border-accent shadow-[0_0_15px_rgba(37,99,235,0.4)]' : 'border-main bg-input/50 group-hover:border-accent/40'}`}>
                                    {isGlobal && <CheckCircle2 className="w-3.5 h-3.5 text-white" strokeWidth={4} />}
                                 </div>
                                 <span className={`text-[10px] font-black uppercase tracking-[0.2em] transition-colors ${isGlobal ? 'text-main' : 'text-muted/60 group-hover:text-main'}`}>Global Sprint</span>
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
                                  className="w-full bg-input h-14 px-6 rounded-2xl border border-main text-[9px] font-black uppercase tracking-[0.3em] outline-none cursor-pointer hover:bg-[var(--bg-hover)] transition-all appearance-none text-main shadow-inner"
                                >
                                   <option value="" disabled className="bg-card">SELECT PROJECT...</option>
                                   {projects.map(p => <option key={p._id} value={p._id} className="bg-card">{p.name}</option>)}
                                </select>
                                <div className="absolute right-6 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-accent shadow-[0_0_10px_rgba(37,99,235,0.8)]" />
                             </div>
                           ) : (
                             <div className="p-8 bg-accent/5 border border-dashed border-accent/20 rounded-[2.5rem] text-center animate-in zoom-in-95 duration-500 group-hover:bg-accent/10 transition-all shadow-inner">
                                <div className="flex justify-center mb-4">
                                   <Zap className="w-5 h-5 text-accent fill-current animate-pulse" />
                                </div>
                                <p className="text-[9px] font-black uppercase tracking-[0.4em] text-accent">All projects</p>
                                <p className="text-[8px] font-bold text-muted uppercase tracking-[0.2em] mt-2">GLOBAL SPRINT ACTIVE</p>
                             </div>
                           )}
                        </div>

                        <div className="space-y-6 pt-10 border-t border-main">
                           <span className="text-[9px] font-black uppercase tracking-[0.3em] text-muted/30 px-2">Priority Level</span>
                           <div className="grid grid-cols-2 gap-4">
                              {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((p) => (
                                 <button
                                   key={p}
                                   onClick={() => setPriority(p as any)}
                                   className={`h-12 rounded-2xl text-[9px] font-black uppercase tracking-[0.3em] transition-all border ${
                                     priority === p 
                                       ? 'bg-accent border-transparent text-white shadow-[0_10px_20px_rgba(37,99,235,0.2)] scale-[1.05]' 
                                       : 'bg-input border-main text-muted hover:border-accent/20 hover:bg-[var(--bg-hover)]'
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
               <div className="flex flex-col h-[800px] bg-card border border-main rounded-[3.5rem] overflow-hidden shadow-2xl relative">
                  <div className="p-10 border-b border-main flex items-center justify-between bg-input">
                     <div className="space-y-1.5">
                        <h4 className="text-[11px] font-black uppercase tracking-[0.4em] flex items-center gap-4 text-main">
                           <div className="w-1.5 h-1.5 rounded-full bg-accent/40" />
                           Backlog
                        </h4>
                        <p className="text-[9px] font-black text-muted uppercase tracking-[0.2em]">{backlogTickets.length} tickets available</p>
                     </div>
                     <div className="relative h-12">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
                        <input 
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          placeholder="SEARCH TICKETS..."
                          className="h-full pl-12 pr-6 bg-input border border-main focus:border-accent/20 rounded-2xl text-[10px] font-black uppercase tracking-[0.3em] outline-none w-56 transition-all shadow-inner text-main placeholder:text-muted/10"
                        />
                     </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-10 space-y-6 custom-scrollbar bg-main/30">
                      {backlogTickets.map(ticket => (
                        <div 
                          key={ticket._id}
                          onClick={() => handleToggleTicket(ticket._id)}
                          className="group bg-card border border-main hover:border-accent/40 p-8 rounded-[2.5rem] cursor-pointer transition-all hover:scale-[1.02] flex items-start gap-6 hover:shadow-xl shadow-sm"
                        >
                           <div className="mt-1 w-12 h-12 rounded-2xl bg-input border border-main flex items-center justify-center text-muted group-hover:text-white group-hover:bg-accent group-hover:border-accent transition-all">
                              <Plus className="w-6 h-6" />
                           </div>
                           <div className="space-y-3 min-w-0">
                              <h5 className="text-[16px] font-bold text-main truncate uppercase tracking-tight leading-none group-hover:text-accent transition-colors">{ticket.title}</h5>
                              <div className="flex items-center gap-5">
                                 <div className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 ${
                                    ticket.priority === 'CRITICAL' ? 'bg-red-500/5 border-red-500/20 text-red-500' :
                                    ticket.priority === 'HIGH' ? 'bg-orange-500/5 border-orange-500/20 text-orange-500' :
                                    'bg-accent/5 border-accent/20 text-accent'
                                 }`}>
                                    <div className="w-1.5 h-1.5 rounded-full bg-current shadow-[0_0_8px_currentColor]" />
                                    <span className="text-[8px] font-black uppercase tracking-widest">{ticket.priority}</span>
                                 </div>
                                 <span className="text-[8px] font-black text-muted uppercase tracking-[0.2em]">{ticket.status}</span>
                              </div>
                           </div>
                        </div>
                     ))}
                      {backlogTickets.length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center text-center py-32 bg-input border border-dashed border-main rounded-[3rem]">
                           <div className="w-20 h-20 bg-card border border-main rounded-[2rem] items-center justify-center flex mb-6 shadow-2xl">
                             <Info className="w-8 h-8 text-muted" />
                           </div>
                           <p className="text-sm font-black uppercase tracking-[0.4em] text-muted">Backlog Depleted</p>
                        </div>
                     )}
                  </div>
               </div>

               {/* Sprint Content Column */}
               <div className="flex flex-col h-[800px] bg-main border border-accent/20 rounded-[3.5rem] overflow-hidden shadow-2xl relative">
                  <div className="p-10 border-b border-main flex items-center justify-between bg-accent/[0.02]">
                     <div className="space-y-1.5">
                        <h4 className="text-[11px] font-black uppercase tracking-[0.4em] flex items-center gap-4 text-accent">
                           <Zap className="w-4 h-4 fill-current animate-pulse" />
                           Selected Tickets
                        </h4>
                        <p className="text-[9px] font-black text-accent/40 uppercase tracking-[0.2em]">{sprintTickets.length} tickets selected</p>
                     </div>
                     <div className="w-14 h-14 rounded-2xl bg-accent flex items-center justify-center text-white shadow-lg shadow-accent/20 font-black text-2xl">
                        {sprintTickets.length}
                     </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-10 space-y-6 custom-scrollbar bg-gradient-to-b from-transparent to-accent/[0.03]">
                      {sprintTickets.map(ticket => (
                        <div 
                          key={ticket._id}
                          onClick={() => handleToggleTicket(ticket._id)}
                          className="group bg-card border border-accent/10 hover:border-red-500/40 p-8 rounded-[2.5rem] cursor-pointer transition-all hover:scale-[1.02] flex items-start justify-between gap-6 hover:shadow-xl shadow-sm"
                        >
                           <div className="flex items-start gap-6 min-w-0">
                              <div className="mt-1 w-11 h-11 rounded-xl bg-accent text-white flex items-center justify-center group-hover:bg-red-500 group-hover:text-white transition-all shadow-md">
                                 <CheckCircle2 className="w-5 h-5 block group-hover:hidden" strokeWidth={3} />
                                 <Plus className="w-5 h-5 hidden group-hover:block rotate-45" strokeWidth={3} />
                              </div>
                              <div className="space-y-2.5 min-w-0">
                                 <h5 className="text-[16px] font-bold text-main truncate uppercase tracking-tight leading-none group-hover:text-red-500 transition-colors">{ticket.title}</h5>
                                 <div className="flex items-center gap-5">
                                    <span className="text-[8px] font-black text-accent uppercase tracking-[0.2em] bg-accent/5 px-2.5 py-1 rounded-lg border border-accent/10">{ticket.status}</span>
                                    <div className="w-1.5 h-1.5 rounded-full bg-border" />
                                    <span className="text-[8px] font-black text-muted uppercase tracking-[0.2em]">SELECTED</span>
                                 </div>
                              </div>
                           </div>
                           <GripVertical className="w-5 h-5 text-muted group-hover:text-main cursor-grab mt-1 transition-colors" />
                        </div>
                     ))}
                     {sprintTickets.length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center text-center opacity-30 select-none py-32 text-main">
                           <div className="w-20 h-20 bg-input rounded-full items-center justify-center flex mb-6 shadow-inner ring-1 ring-border">
                             <AlertCircle className="w-8 h-8 text-accent animate-pulse" />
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

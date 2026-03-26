import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sidebar } from '../modules/dashboard/Sidebar';
import { Navbar } from '../modules/dashboard/Navbar';
import { useProjectStore } from '../store/projectStore';
import { useTicketStore } from '../store/ticketStore';
import { useUIStore } from '../store/uiStore';
import { createSprint, addTicketsToSprint } from '../services/sprint.service';
import { 
  Plus, Search, Calendar, Target, Zap, ChevronLeft, 
  GripVertical, Info, AlertCircle, CheckCircle2 
} from 'lucide-react';
import { format, addDays } from 'date-fns';
import { CustomDatePicker } from '../components/ui/CustomCalendar';

export default function SprintPlanningPage() {
  const navigate = useNavigate();
  const { setTicketModal } = useUIStore();
  const { projects, activeProject, setActiveProject, fetchProjects } = useProjectStore();
  const { tickets, fetchTickets } = useTicketStore();

  const [sprintName, setSprintName] = useState('');
  const [sprintGoal, setSprintGoal] = useState('');
  const [startDate, setStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(addDays(new Date(), 14), 'yyyy-MM-dd'));
  const [selectedTicketIds, setSelectedTicketIds] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    if (activeProject) {
      fetchTickets({ projectId: activeProject._id });
      setSprintName(`Sprint ${format(new Date(), 'MMM dd')}`);
    }
  }, [activeProject, fetchTickets]);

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
    if (!activeProject || !sprintName) return;
    setIsSubmitting(true);
    try {
      const res = await createSprint({
        name: sprintName,
        goal: sprintGoal,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        projectId: activeProject._id,
        status: 'PLANNED'
      });

      if (res.success && selectedTicketIds.length > 0) {
        await addTicketsToSprint(res.data._id, selectedTicketIds);
        if (startNow) {
           // await startSprint(res.data._id); // Future start logic
        }
      }
      navigate('/sprints');
    } catch (error) {
      console.error('Failed to create sprint:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-main text-main font-inter transition-colors">
      <Sidebar />
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <Navbar onNewTicket={() => setTicketModal(true)} />

        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {/* Header Section */}
          <div className="p-8 border-b border-main bg-card/30">
            <div className="max-w-7xl mx-auto space-y-8">
              <div className="flex items-center justify-between">
                 <button 
                  onClick={() => navigate('/sprints')}
                  className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-muted hover:text-main transition-colors"
                 >
                   <ChevronLeft className="w-4 h-4" />
                   Back to Overview
                 </button>
                 <div className="flex items-center gap-3">
                    <button 
                      onClick={() => handleCreateAndStart(false)}
                      disabled={isSubmitting || !activeProject || !sprintName}
                      className="h-10 px-6 border border-main rounded-xl text-xs font-black uppercase tracking-widest hover:bg-input transition-all disabled:opacity-50"
                    >
                      Save as Planned
                    </button>
                    <button 
                      onClick={() => handleCreateAndStart(true)}
                      disabled={isSubmitting || !activeProject || !sprintName}
                      className="h-10 px-6 bg-blue-600 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-blue-600/20 active:scale-95 transition-all disabled:opacity-50"
                    >
                      {isSubmitting ? 'Processing...' : 'Initialize Mission'}
                    </button>
                 </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                 <div className="lg:col-span-2 space-y-6">
                    <div className="space-y-2">
                       <label className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-600 opacity-80">Mission Codename</label>
                       <input 
                        value={sprintName}
                        onChange={(e) => setSprintName(e.target.value)}
                        placeholder="ENTER SPRINT NAME..."
                        className="w-full bg-transparent text-4xl font-black uppercase tracking-tight outline-none placeholder:opacity-20 focus:placeholder:opacity-10 transition-all border-b border-transparent focus:border-blue-600/20 pb-2"
                       />
                    </div>
                    <div className="space-y-2">
                       <label className="text-[10px] font-black uppercase tracking-[0.2em] text-muted">Primary Objective</label>
                       <textarea 
                        value={sprintGoal}
                        onChange={(e) => setSprintGoal(e.target.value)}
                        placeholder="What are we trying to achieve in this cycle?"
                        className="w-full bg-input/50 border border-main rounded-2xl p-4 text-sm font-medium outline-none focus:border-blue-500/50 min-h-[100px] transition-all"
                       />
                    </div>
                 </div>

                 <div className="space-y-6">
                    <div className="bg-card border border-main rounded-[2rem] p-6 space-y-6">
                       <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-muted flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5" />
                          Timeline Protocol
                       </h3>
                       
                       <div className="space-y-4">
                          <CustomDatePicker 
                            label="Start Deployment"
                            value={startDate}
                            onChange={setStartDate}
                            placeholder="Select Start"
                          />
                          <CustomDatePicker 
                            label="End Mission"
                            value={endDate}
                            onChange={setEndDate}
                            placeholder="Select End"
                          />
                       </div>

                       <div className="pt-4 border-t border-main">
                          <div className="flex justify-between items-center mb-1">
                             <span className="text-[10px] font-black uppercase tracking-widest text-muted">Project Sector</span>
                             <span className="text-[10px] font-bold text-blue-600">{activeProject?.name || 'Unassigned'}</span>
                          </div>
                          <select 
                            value={activeProject?._id || ''}
                            onChange={(e) => {
                              const p = projects.find(proj => proj._id === e.target.value);
                              if (p) setActiveProject(p);
                            }}
                            className="w-full bg-input h-10 px-3 rounded-lg border border-main text-xs font-bold outline-none cursor-pointer"
                          >
                             {projects.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
                          </select>
                       </div>
                    </div>
                 </div>
              </div>
            </div>
          </div>

          {/* Planning Board Section */}
          <div className="p-8 pb-32">
            <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8">
               
               {/* Backlog Column */}
               <div className="flex flex-col h-[600px] bg-card/40 border border-main rounded-[2.5rem] overflow-hidden group/col">
                  <div className="p-6 border-b border-main flex items-center justify-between bg-card/50 backdrop-blur-md">
                     <div className="space-y-1">
                        <h4 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                           <Target className="w-4 h-4 text-blue-600" />
                           Backlog Sector
                        </h4>
                        <p className="text-[9px] font-bold text-muted uppercase tracking-wider">{backlogTickets.length} tasks ready for deployment</p>
                     </div>
                     <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted" />
                        <input 
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          placeholder="Filter mission logs..."
                          className="h-9 pl-9 pr-4 bg-input border border-main rounded-xl text-xs outline-none focus:border-blue-600/50 w-44 transition-all"
                        />
                     </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar text-main">
                     {backlogTickets.map(ticket => (
                        <div 
                          key={ticket._id}
                          onClick={() => handleToggleTicket(ticket._id)}
                          className="group bg-card border border-main hover:border-blue-600/30 p-4 rounded-2xl cursor-pointer transition-all hover:translate-x-1 flex items-start gap-4"
                        >
                           <div className="mt-1 w-8 h-8 rounded-xl bg-input border border-main flex items-center justify-center text-muted group-hover:text-blue-600 transition-colors">
                              <Plus className="w-4 h-4" />
                           </div>
                           <div className="space-y-1 min-w-0">
                              <h5 className="text-[13px] font-bold text-main truncate uppercase tracking-tight">{ticket.title}</h5>
                              <div className="flex items-center gap-3">
                                 <span className={`text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border ${
                                    ticket.priority === 'CRITICAL' ? 'bg-red-500/10 border-red-500/20 text-red-500' :
                                    ticket.priority === 'HIGH' ? 'bg-orange-500/10 border-orange-500/20 text-orange-500' :
                                    'bg-blue-500/10 border-blue-500/20 text-blue-500'
                                 }`}>
                                    {ticket.priority}
                                 </span>
                                 <span className="text-[8px] font-black text-muted uppercase tracking-widest">{ticket.status}</span>
                              </div>
                           </div>
                        </div>
                     ))}
                     {backlogTickets.length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center text-center opacity-30 select-none py-20">
                           <Info className="w-12 h-12 mb-4" />
                           <p className="text-xs font-black uppercase tracking-widest text-main">No sector intelligence found</p>
                        </div>
                     )}
                  </div>
               </div>

               {/* Sprint Content Column */}
               <div className="flex flex-col h-[600px] bg-blue-600/5 border border-blue-600/20 rounded-[2.5rem] overflow-hidden">
                  <div className="p-6 border-b border-blue-600/20 flex items-center justify-between bg-blue-600/10 backdrop-blur-md">
                     <div className="space-y-1">
                        <h4 className="text-sm font-black uppercase tracking-widest flex items-center gap-2 text-blue-600">
                           <Zap className="w-4 h-4 fill-current" />
                           Sprint Payload
                        </h4>
                        <p className="text-[9px] font-black text-blue-600/60 uppercase tracking-wider">{sprintTickets.length} targets locked for transition</p>
                     </div>
                     <div className="w-10 h-10 rounded-2xl bg-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-600/20 font-black text-xs">
                        {sprintTickets.length}
                     </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar bg-gradient-to-b from-transparent to-blue-600/5">
                     {sprintTickets.map(ticket => (
                        <div 
                          key={ticket._id}
                          onClick={() => handleToggleTicket(ticket._id)}
                          className="group bg-card border border-blue-600/30 hover:border-red-500/30 p-4 rounded-2xl cursor-pointer transition-all hover:-translate-x-1 flex items-start justify-between gap-4"
                        >
                           <div className="flex items-start gap-4 min-w-0 text-main">
                              <div className="mt-1 w-8 h-8 rounded-xl bg-blue-600/10 border border-blue-600/20 flex items-center justify-center text-blue-600 group-hover:text-red-500 group-hover:bg-red-500/10 group-hover:border-red-500/20 transition-all">
                                 <CheckCircle2 className="w-4 h-4 block group-hover:hidden" />
                                 <Plus className="w-4 h-4 hidden group-hover:block rotate-45" />
                              </div>
                              <div className="space-y-1 min-w-0">
                                 <h5 className="text-[13px] font-bold text-main truncate uppercase tracking-tight">{ticket.title}</h5>
                                 <div className="flex items-center gap-2">
                                    <span className="text-[8px] font-black text-muted uppercase tracking-widest">{ticket.status}</span>
                                    <div className="w-1 h-1 rounded-full bg-muted" />
                                    <span className="text-[8px] font-black text-muted uppercase tracking-widest text-main">EST: 2-3 HOURS</span>
                                 </div>
                              </div>
                           </div>
                           <GripVertical className="w-4 h-4 text-muted/30 group-hover:text-main cursor-grab" />
                        </div>
                     ))}
                     {sprintTickets.length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center text-center opacity-30 select-none py-20 text-main">
                           <AlertCircle className="w-12 h-12 mb-4 animate-pulse" />
                           <p className="text-xs font-black uppercase tracking-widest">Awaiting Mission Selection</p>
                           <p className="text-[9px] font-bold mt-2 max-w-[180px]">Select tickets from the backlog sector to authorize for deployment.</p>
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

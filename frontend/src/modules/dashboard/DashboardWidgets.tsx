import { 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  Layers, 
  Users as UsersIcon, 
  Zap
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface StatsProps {
  total: number;
  completed: number;
  overdue: number;
  highPriority: number;
}

interface StatItem {
  label: string;
  value: number;
  icon: LucideIcon;
  color: string;
  bg: string;
  glow: string;
}

export const StatsGrid = ({ total, completed, overdue, highPriority }: StatsProps) => {
  const stats: StatItem[] = [
    { label: 'Total Nodes', value: total, icon: Layers, color: 'text-white', bg: 'bg-white/5', glow: 'shadow-[0_0_20px_rgba(255,255,255,0.05)]' },
    { label: 'Deployed', value: completed, icon: CheckCircle2, color: 'text-emerald-400', bg: 'bg-emerald-400/10', glow: 'shadow-[0_0_20px_rgba(52,211,153,0.1)]' },
    { label: 'Latency / Overdue', value: overdue, icon: Clock, color: 'text-red-400', bg: 'bg-red-400/10', glow: 'shadow-[0_0_20px_rgba(248,113,113,0.1)]' },
    { label: 'Critical Path', value: highPriority, icon: AlertTriangle, color: 'text-amber-400', bg: 'bg-amber-400/10', glow: 'shadow-[0_0_20px_rgba(251,191,36,0.1)]' },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {stats.map((s, i) => {
        const Icon = s.icon;
        return (
          <div key={i} className={`tonal-surface p-8 group hover:-translate-y-1 transition-all duration-700 relative overflow-hidden ${s.glow}`}>
            <div className="absolute -top-10 -right-10 w-40 h-40 bg-current opacity-[0.02] rounded-full blur-3xl group-hover:opacity-[0.05] transition-opacity duration-700" />
            
            <div className="absolute top-0 right-0 p-6 opacity-0 group-hover:opacity-100 transition-all duration-1000 transform translate-x-4 group-hover:translate-x-0">
               <Icon className={`w-16 h-16 ${s.color} opacity-5`} />
            </div>

            <div className="flex items-center gap-4 mb-6 relative z-10">
              <div className={`p-4 rounded-2xl ${s.bg} border border-white/5 group-hover:border-white/10 transition-colors`}>
                <Icon className={`w-5 h-5 ${s.color}`} />
              </div>
              <span className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em]">{s.label}</span>
            </div>

            <div className="flex items-baseline gap-3 relative z-10">
              <h4 className="text-5xl font-black text-white tracking-tighter leading-none italic group-hover:scale-105 transition-transform duration-700 border-none">
                {s.value}
              </h4>
              {s.label === 'Deployed' && (
                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-400/10 border border-emerald-400/20">
                   <Zap className="w-2.5 h-2.5 text-emerald-400" />
                   <span className="text-[9px] text-emerald-400 font-black">+12.4%</span>
                </div>
              )}
            </div>
            
            <div className="mt-10 pt-6 border-t border-white/5 relative z-10">
               <div className="flex justify-between items-center text-[9px] font-black uppercase tracking-widest">
                  <span className="text-white/20">Node_Status</span>
                  <div className="flex items-center gap-2">
                    <div className={`w-1 h-1 rounded-full animate-pulse ${s.label === 'Latency / Overdue' && s.value > 0 ? 'bg-red-400 shadow-[0_0_8px_rgba(248,113,113,0.5)]' : 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.5)]'}`} />
                    <span className={s.label === 'Latency / Overdue' && s.value > 0 ? 'text-red-400' : 'text-cyan-400'}>
                       {s.label === 'Latency / Overdue' && s.value > 0 ? 'CRITICAL_LEAK' : 'OPTIMAL_FLOW'}
                    </span>
                  </div>
               </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const ProjectTraffic = ({ data }: { data: { name: string, count: number }[] }) => (
  <div className="tonal-surface p-10 flex flex-col gap-10 h-full relative overflow-hidden group">
    <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-400/[0.02] rounded-full blur-[100px] pointer-events-none" />
    
    <div className="flex justify-between items-start relative z-10">
       <div>
         <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.8)]" />
            <h3 className="text-sm font-black text-white uppercase tracking-[0.4em]">Project_Telemetery</h3>
         </div>
         <p className="text-[9px] font-black text-white/20 uppercase tracking-[0.5em] mt-3">Infrastructure Load Distribution</p>
       </div>
       <div className="p-3 bg-white/5 rounded-2xl border border-white/5">
          <Zap className="w-4 h-4 text-cyan-400" />
       </div>
    </div>

    <div className="space-y-8 flex-1 justify-center flex flex-col relative z-10">
       {data.map((p, i) => (
         <div key={i} className="space-y-3 group/item cursor-help">
            <div className="flex justify-between items-end transition-all group-hover/item:translate-x-1">
               <span className="text-[11px] font-black text-white/50 uppercase tracking-widest group-hover/item:text-white transition-colors">
                  {p.name}
               </span>
               <div className="flex items-baseline gap-2">
                 <span className="text-lg font-black text-white italic leading-none">{p.count}</span>
                 <span className="text-[8px] font-black text-white/20 uppercase tracking-tighter">Nodes</span>
               </div>
            </div>
            <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden relative border border-white/[0.03]">
               <div 
                 className="h-full bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-600 rounded-full transition-all duration-1000 group-hover:shadow-[0_0_15px_rgba(34,211,238,0.4)] relative" 
                 style={{ width: `${Math.min((p.count / 20) * 100, 100)}%` }} 
               />
            </div>
         </div>
       ))}
    </div>
    
    <button className="w-full py-5 rounded-[2rem] bg-white/5 text-[10px] font-black text-white/30 uppercase tracking-[0.4em] hover:bg-white/10 hover:text-white transition-all duration-700 border border-white/5 hover:border-white/10 active:scale-95 group overflow-hidden relative">
       <span className="relative z-10">Analyze Full Spectrum</span>
       <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
    </button>
  </div>
);

export const WorkloadAura = ({ users }: { users: { name: string, ticketCount: number }[] }) => (
  <div className="tonal-surface p-10 flex flex-col gap-12 relative overflow-hidden">
    <div className="absolute bottom-0 left-0 w-64 h-64 bg-blue-500/[0.02] rounded-full blur-[100px] pointer-events-none" />

    <div className="flex justify-between items-end relative z-10">
       <div>
         <h3 className="text-sm font-black text-white uppercase tracking-[0.4em]">Execution_Load</h3>
         <p className="text-[9px] font-black text-white/20 uppercase tracking-widest mt-2 italic">Neural Sync Latency</p>
       </div>
       <UsersIcon className="w-4 h-4 text-blue-400" />
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-10 relative z-10">
       <svg className="hidden">
           <defs>
              <linearGradient id="work-aura-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                 <stop offset="0%" stopColor="#22d3ee" />
                 <stop offset="100%" stopColor="#4f46e5" />
              </linearGradient>
           </defs>
       </svg>
       {users.map((u, i) => (
         <div key={i} className="flex flex-col items-center gap-6 group">
            <div className="relative w-32 h-32 flex items-center justify-center p-2 rounded-full border border-white/[0.03] group-hover:border-cyan-400/20 transition-colors duration-700">
               <svg className="w-full h-full transform -rotate-90" viewBox="0 0 96 96">
                  <circle
                    cx="48" cy="48" r="42"
                    fill="none" stroke="rgba(255,255,255,0.02)" strokeWidth="3"
                  />
                  <circle
                    cx="48" cy="48" r="42"
                    fill="none" stroke="url(#work-aura-grad)" strokeWidth="6"
                    strokeDasharray={263.89}
                    strokeDashoffset={263.89 - (263.89 * Math.min(u.ticketCount / 12, 1))}
                    strokeLinecap="round"
                    className="transition-all duration-[1500ms] ease-out group-hover:stroke-cyan-400"
                  />
               </svg>
               <div className="absolute inset-0 flex flex-col items-center justify-center group-hover:scale-110 transition-transform duration-700">
                  <span className="text-3xl font-black text-white tracking-widest italic">{u.ticketCount}</span>
                  <span className="text-[7px] font-black text-white/20 uppercase tracking-[0.2em] -mt-1">Nodes</span>
               </div>
               
               {u.ticketCount > 8 && (
                 <div className="absolute inset-0 m-auto w-12 h-12 bg-red-500/10 rounded-full animate-ping opacity-20" />
               )}
            </div>
            <div className="text-center space-y-2">
               <p className="text-[11px] font-black text-white uppercase tracking-[0.3em] group-hover:text-cyan-400 transition-colors duration-700">{u.name}</p>
               <div className="flex items-center justify-center gap-2">
                 <div className={`w-1 h-1 rounded-full ${u.ticketCount > 7 ? 'bg-red-500 animate-pulse' : 'bg-emerald-400 opacity-40'}`} />
                 <span className={`text-[8px] font-black uppercase tracking-widest ${u.ticketCount > 7 ? 'text-red-500' : 'text-white/20'}`}>
                    {u.ticketCount > 7 ? 'Critical_Thermal' : 'Nominal_Ops'}
                 </span>
               </div>
            </div>
         </div>
       ))}
    </div>
  </div>
);

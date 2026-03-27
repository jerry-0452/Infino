import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { useTicketStore } from '../../store/ticketStore';
import { useAuthStore } from '../../store/authStore';
import { Search, ShieldCheck, Mail, ChevronRight, X, User as UserIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

export const UserSwitcher: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { selectedUserId, setSelectedUserId } = useTicketStore();
  const { user: currentUser } = useAuthStore();
  const [members, setMembers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchMembers = async () => {
      setLoading(true);
      try {
        const res: any = await api.get(`/organizations/members?search=${search}`);
        if (res.success) setMembers(res.data || []);
      } catch (err) {
        console.error('Failed to fetch members', err);
      } finally {
        setLoading(false);
      }
    };
    fetchMembers();
  }, [search]);

  return (
    <div className="flex flex-col h-full max-h-[500px] w-80 bg-card border border-main rounded-[24px] shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
      <div className="px-5 py-4 border-b border-main bg-input/10">
        <div className="flex items-center justify-between mb-3 px-1">
          <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-muted">Organization Fleet</h3>
          <button onClick={onClose} className="p-1 hover:bg-input rounded-lg transition-colors">
            <X className="w-4 h-4 text-muted" />
          </button>
        </div>
        
        <div className="relative group">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted group-focus-within:text-blue-500 transition-colors" />
          <input
            className="w-full bg-input border border-main rounded-xl pl-10 pr-4 py-2.5 text-xs outline-none focus:border-blue-500 transition-all placeholder:text-muted/40 font-semibold"
            placeholder="Search team member..."
            autoFocus
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-1.5 space-y-1">
        {/* Reset Selection (Self) */}
        <button 
          onClick={() => { setSelectedUserId(null); onClose(); }}
          className={cn(
            "w-full px-4 py-3 rounded-xl flex items-center gap-3 transition-all",
            !selectedUserId ? "bg-blue-600/10 border border-blue-600/20" : "hover:bg-input border border-transparent"
          )}
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white ring-2 ring-white/10 shadow-lg">
             {currentUser?.avatarUrl ? (
                <img src={currentUser.avatarUrl} alt={currentUser.firstName} className="w-full h-full object-cover" />
             ) : (
                <UserIcon className="w-5 h-5" />
             )}
          </div>
          <div className="flex-1 text-left">
            <div className="flex items-center gap-2">
               <span className="text-xs font-black text-main uppercase tracking-tight">Main Observer (You)</span>
               {!selectedUserId && <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />}
            </div>
            <p className="text-[10px] font-bold text-muted/60">{currentUser?.email}</p>
          </div>
        </button>

        <div className="h-px bg-main mx-4 my-2" />
        
        {loading ? (
          <div className="p-10 flex justify-center">
             <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : members.length === 0 ? (
          <div className="p-10 text-center">
             <p className="text-xs font-bold text-muted opacity-50">No member found</p>
          </div>
        ) : (
          members.filter(m => m._id !== currentUser?._id).map((m) => {
            const isSelected = selectedUserId === m._id;
            return (
              <button
                key={m._id}
                onClick={() => { setSelectedUserId(m._id); onClose(); }}
                className={cn(
                  "w-full px-4 py-3 rounded-xl flex items-center gap-3 transition-all group",
                  isSelected ? "bg-blue-600 text-white shadow-xl shadow-blue-500/20" : "hover:bg-input"
                )}
              >
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center text-[10px] font-black uppercase ring-2 ring-white/10 shadow-md overflow-hidden", isSelected ? "bg-white/20 text-white" : "bg-slate-200 text-slate-500")}>
                   {m.avatarUrl ? (
                     <img src={m.avatarUrl} alt={m.firstName} className="w-full h-full object-cover" />
                   ) : (
                     m.firstName?.[0]
                   )}
                </div>
                <div className="flex-1 text-left min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn("text-xs font-black uppercase tracking-tight truncate", isSelected ? "text-white" : "text-main")}>
                       {m.firstName} {m.lastName}
                    </span>
                    {isSelected && <ShieldCheck className="w-3.5 h-3.5" />}
                  </div>
                  <div className={cn("flex items-center gap-1.5 mt-0.5", isSelected ? "text-white/70" : "text-muted/60")}>
                    <Mail className="w-3 h-3 group-hover:scale-110 transition-transform" />
                    <span className="text-[10px] font-bold truncate">{m.email}</span>
                  </div>
                </div>
                {!isSelected && <ChevronRight className="w-2.5 h-2.5 text-muted/30 group-hover:translate-x-0.5 transition-transform" />}
              </button>
            );
          })
        )}
      </div>
      
      <div className="px-5 py-3 bg-input/10 border-t border-main">
         <div className="flex items-center justify-between text-[10px] font-bold text-muted uppercase tracking-widest px-1">
            <span>Total Units: {members.length}</span>
            <span className="text-blue-500">Global Context</span>
         </div>
      </div>
    </div>
  );
};

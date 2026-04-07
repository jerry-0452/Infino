import React, { useState, useEffect } from 'react';
import { X, Search, ChevronDown, Check, Loader2 } from 'lucide-react';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useProjectStore } from '../../store/projectStore';
import { cn } from '../../utils/cn';

interface CreateChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (chat: any) => void;
}

export const CreateChatModal: React.FC<CreateChatModalProps> = ({ isOpen, onClose, onCreated }) => {
  const [name, setName] = useState('');
  const [projectId, setProjectId] = useState('');
  const [search, setSearch] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  
  const { currentOrg, user } = useAuthStore();
  const { projects } = useProjectStore();
  const orgId = typeof currentOrg === 'string' ? currentOrg : (currentOrg as any)?._id;

  useEffect(() => {
    if (isOpen && orgId) {
      fetchUsers();
    }
  }, [isOpen, orgId]);

  const fetchUsers = async () => {
    try {
      const res: any = await api.get(`/organizations/${orgId}/users`);
      if (res.success) {
        setUsers(res.data.filter((u: any) => u._id !== user?._id));
      }
    } catch (err) {
      console.error('Fetch users failed', err);
    }
  };

  const handleToggleMember = (userId: string) => {
    setSelectedMembers(prev => 
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const handleCreate = async () => {
    if (selectedMembers.length === 0) return;
    setLoading(true);
    try {
      const res: any = await api.post('/chats', {
        name: selectedMembers.length > 1 ? (name || 'New Group') : '',
        members: [...selectedMembers, user?._id],
        type: selectedMembers.length > 1 ? 'GROUP' : 'DIRECT',
        projectId: projectId || undefined
      }, { params: { organizationId: orgId } });
      
      if (res.success) {
        onCreated?.(res.data);
        onClose();
        setName('');
        setSelectedMembers([]);
        setProjectId('');
      }
    } catch (err) {
      console.error('Create chat failed', err);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const filteredUsers = users.filter(u => 
    `${u.firstName} ${u.lastName}`.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-300">
      <div className="w-[480px] bg-[#171821] border border-white/5 rounded-[40px] shadow-[0_40px_100px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-300">
        
        {/* Header - Matching Screenshot Perfectly */}
        <div className="px-10 py-8 flex items-center justify-between border-b border-white/5">
          <h2 className="text-[20px] font-black uppercase tracking-[0.1em] text-white">Create Group</h2>
          <button onClick={onClose} className="p-3 hover:bg-white/5 rounded-2xl text-gray-500 transition-all active:scale-95">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-10 space-y-7 overflow-y-auto custom-scrollbar flex-1">
          {/* Inputs - Matching Screenshot */}
          <div className="space-y-5">
             <input 
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Group Name"
                className="w-full px-7 py-[18px] bg-[#1e1f2b] border border-white/10 rounded-2xl text-[15px] font-black text-white placeholder:text-gray-700 outline-none focus:border-blue-500/30 transition-all shadow-inner"
             />

             {/* Select Project - Matching Screenshot */}
             <div className="relative group">
                <select 
                   value={projectId}
                   onChange={e => setProjectId(e.target.value)}
                   className="w-full px-7 py-[18px] bg-[#1e1f2b] border border-white/10 rounded-2xl text-[15px] font-black text-gray-400 outline-none appearance-none hover:text-white transition-all cursor-pointer pr-14"
                >
                   <option value="">- Select Project -</option>
                   {projects.map((p: any) => (
                      <option key={p._id} value={p._id}>{p.name}</option>
                   ))}
                </select>
                <ChevronDown className="absolute right-7 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-600 pointer-events-none group-focus-within:rotate-180 transition-transform" />
             </div>

             {/* Search Members - Matching Screenshot */}
             <div className="relative group">
                <Search className="absolute left-7 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500 group-focus-within:text-blue-500 transition-colors" />
                <input 
                   placeholder="Search members..."
                   value={search}
                   onChange={e => setSearch(e.target.value)}
                   className="w-full pl-16 pr-7 py-[18px] bg-[#1e1f2b] border border-white/10 rounded-2xl text-[15px] font-black text-white placeholder:text-gray-700 outline-none focus:border-blue-500/30 transition-all font-inter"
                />
             </div>
          </div>

          <div className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-700 px-2">Squad Operatives</div>

          {/* Member List - Matching Screenshot Perfectly (Checkboxes on both ends) */}
          <div className="space-y-4 pt-1 pb-4">
            {filteredUsers.map(u => {
              const isSelected = selectedMembers.includes(u._id);
              return (
                <div 
                  key={u._id}
                  onClick={() => handleToggleMember(u._id)}
                  className={cn(
                    "flex items-center gap-5 p-5 rounded-2xl cursor-pointer transition-all border border-transparent group relative overflow-hidden",
                    isSelected ? "bg-[#3e76f5]/10 border-blue-500/20 shadow-2xl scale-[1.02]" : "hover:bg-white/5"
                  )}
                >
                  <div className="flex items-center gap-5 flex-1 min-w-0">
                    <div className="relative">
                      <div className={cn(
                        "w-5.5 h-5.5 rounded-lg border-2 flex items-center justify-center transition-all",
                        isSelected ? "bg-[#3e76f5] border-[#3e76f5] shadow-[0_0_15px_rgba(62,118,245,0.4)]" : "bg-[#171821] border-white/10 group-hover:border-blue-500/40"
                      )}>
                        {isSelected && <Check className="w-4 h-4 text-white stroke-[4]" />}
                      </div>
                    </div>
                    <div className="w-13 h-13 rounded-[18px] overflow-hidden border border-white/10 shadow-2xl shrink-0 bg-slate-800">
                      <img src={u.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.firstName}`} alt="" className="w-full h-full object-cover transition-transform group-hover:scale-110" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[15px] font-black text-white tracking-tight truncate leading-none mb-1.5">{u.firstName} {u.lastName}</p>
                      <p className="text-[11.5px] text-gray-600 font-bold truncate tracking-tight uppercase tracking-widest">{u.email}</p>
                    </div>
                  </div>
                  {isSelected && (
                    <div className="w-7 h-7 rounded-full bg-[#3e76f5] flex items-center justify-center shadow-[0_10px_20px_rgba(62,118,245,0.4)] animate-in zoom-in-50 duration-300">
                      <Check className="w-4 h-4 text-white stroke-[5]" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Actions - Matching Screenshot */}
        <div className="px-10 py-9 border-t border-white/5 flex items-center justify-end gap-6 bg-[#1a1b25]/80">
           <button 
             onClick={onClose}
             className="text-[14px] font-black uppercase tracking-[0.2em] text-gray-700 hover:text-white transition-colors"
           >
             Cancel
           </button>
           <button 
             onClick={handleCreate}
             disabled={loading || selectedMembers.length === 0}
             className="px-12 h-14 bg-[#3e76f5] hover:bg-[#3466d6] text-white rounded-[20px] text-[14px] font-black uppercase tracking-[0.25em] shadow-[0_15px_40px_rgba(62,118,245,0.4)] transition-all active:scale-95 disabled:opacity-20 flex items-center gap-3"
           >
             {loading ? <Loader2 className="w-5 h-5 animate-spin text-white" /> : 'Create'}
           </button>
        </div>
      </div>
    </div>
  );
};

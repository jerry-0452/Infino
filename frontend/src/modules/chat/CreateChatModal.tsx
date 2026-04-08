import React, { useState, useEffect } from 'react';
import { X, Search, ChevronDown, Check, Loader2, AlertCircle } from 'lucide-react';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useProjectStore } from '../../store/projectStore';
import { cn } from '../../utils/cn';

const MAX_GROUP_MEMBERS = 30;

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
  const [error, setError] = useState<string | null>(null);

  const { currentOrg, user } = useAuthStore();
  const { projects } = useProjectStore();
  const orgId = typeof currentOrg === 'string' ? currentOrg : (currentOrg as any)?._id;

  useEffect(() => {
    if (isOpen && orgId) {
      fetchUsers();
      setError(null);
    }
  }, [isOpen, orgId]);

  useEffect(() => {
    if (!isOpen) {
      setName('');
      setProjectId('');
      setSearch('');
      setSelectedMembers([]);
      setError(null);
    }
  }, [isOpen]);

  const fetchUsers = async () => {
    try {
      const res: any = await api.get('/organizations/members');
      if (res.success) {
        setUsers(res.data.filter((u: any) => u._id !== user?._id && u.status === 'ACTIVE'));
      }
    } catch (err) {
      console.error('Fetch users failed', err);
    }
  };

  const handleToggleMember = (userId: string) => {
    setSelectedMembers(prev => {
      if (prev.includes(userId)) return prev.filter(id => id !== userId);
      if (prev.length + 1 >= MAX_GROUP_MEMBERS) {
        setError(`Maximum ${MAX_GROUP_MEMBERS} members per group`);
        return prev;
      }
      setError(null);
      return [...prev, userId];
    });
  };

  const handleCreate = async () => {
    if (selectedMembers.length === 0) return;

    if (!name.trim()) {
      setError('Group name is required');
      return;
    }
    if (!projectId) {
      setError('Please select a project for the group');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res: any = await api.post('/chats/group', {
        name: name.trim(),
        members: selectedMembers,
        projectId
      });

      if (res.success) {
        onCreated?.(res.data);
        onClose();
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Failed to create group');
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
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
      <div className="w-[480px] bg-[#171821] border border-white/5 rounded-3xl shadow-[0_40px_100px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col max-h-[85vh]">

        {/* Header */}
        <div className="px-10 py-8 flex items-center justify-between border-b border-white/5">
          <div>
            <h2 className="text-[20px] font-black uppercase tracking-[0.1em] text-white">Create Group</h2>
            <p className="text-[10px] text-gray-600 font-bold mt-1">
              {selectedMembers.length} / {MAX_GROUP_MEMBERS} members selected
            </p>
          </div>
          <button onClick={onClose} className="p-3 hover:bg-white/5 rounded-2xl text-gray-500 transition-all active:scale-95">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-10 space-y-7 overflow-y-auto custom-scrollbar flex-1">
          {/* Error */}
          {error && (
            <div className="flex items-center gap-3 px-5 py-3 bg-red-500/10 border border-red-500/20 rounded-xl">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span className="text-[12px] text-red-400 font-bold">{error}</span>
            </div>
          )}

          <div className="space-y-5">
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Group Name *"
              className="w-full px-7 py-[18px] bg-[#1e1f2b] border border-white/10 rounded-2xl text-[15px] font-black text-white placeholder:text-gray-700 outline-none focus:border-blue-500/30 transition-all shadow-inner"
            />

            {/* Select Project */}
            <div className="relative group">
              <select
                value={projectId}
                onChange={e => setProjectId(e.target.value)}
                className="w-full px-7 py-[18px] bg-[#1e1f2b] border border-white/10 rounded-2xl text-[15px] font-black text-gray-400 outline-none appearance-none hover:text-white transition-all cursor-pointer pr-14"
              >
                <option value="">- Select Project * -</option>
                {projects.map((p: any) => (
                  <option key={p._id} value={p._id}>{p.name}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-7 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-600 pointer-events-none" />
            </div>

            {/* Search Members */}
            <div className="relative group">
              <Search className="absolute left-7 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500 group-focus-within:text-blue-500 transition-colors" />
              <input
                placeholder="Search members..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-16 pr-7 py-[18px] bg-[#1e1f2b] border border-white/10 rounded-2xl text-[15px] font-black text-white placeholder:text-gray-700 outline-none focus:border-blue-500/30 transition-all"
              />
            </div>
          </div>

          <div className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-700 px-2">
            Team Members ({filteredUsers.length})
          </div>

          {/* Member List */}
          <div className="space-y-3 pt-1 pb-4">
            {filteredUsers.map(u => {
              const isSelected = selectedMembers.includes(u._id);
              return (
                <div
                  key={u._id}
                  onClick={() => handleToggleMember(u._id)}
                  className={cn(
                    'flex items-center gap-5 p-4 rounded-2xl cursor-pointer transition-all border border-transparent group relative',
                    isSelected ? 'bg-[#3e76f5]/10 border-blue-500/20 shadow-lg' : 'hover:bg-white/5'
                  )}
                >
                  <div className={cn(
                    'w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all shrink-0',
                    isSelected ? 'bg-[#3e76f5] border-[#3e76f5]' : 'bg-[#171821] border-white/10 group-hover:border-blue-500/40'
                  )}>
                    {isSelected && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                  </div>
                  <div className="w-11 h-11 rounded-xl overflow-hidden border border-white/10 shadow-lg shrink-0 bg-slate-800">
                    <img src={u.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${u.firstName}`} alt="" className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-black text-white tracking-tight truncate leading-none mb-1">{u.firstName} {u.lastName}</p>
                    <p className="text-[11px] text-gray-600 font-bold truncate">{u.email}</p>
                  </div>
                  {isSelected && (
                    <div className="w-6 h-6 rounded-full bg-[#3e76f5] flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 text-white stroke-[3]" />
                    </div>
                  )}
                </div>
              );
            })}
            {filteredUsers.length === 0 && (
              <p className="text-[12px] text-gray-700 text-center py-6 italic">No members found</p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-10 py-8 border-t border-white/5 flex items-center justify-end gap-6 bg-[#1a1b25]/80">
          <button
            onClick={onClose}
            className="text-[14px] font-black uppercase tracking-[0.2em] text-gray-700 hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleCreate}
            disabled={loading || selectedMembers.length === 0 || !name.trim() || !projectId}
            className="px-12 h-14 bg-[#3e76f5] hover:bg-[#3466d6] text-white rounded-2xl text-[14px] font-black uppercase tracking-[0.2em] shadow-lg transition-all active:scale-95 disabled:opacity-20 flex items-center gap-3"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin text-white" /> : 'Create Group'}
          </button>
        </div>
      </div>
    </div>
  );
};

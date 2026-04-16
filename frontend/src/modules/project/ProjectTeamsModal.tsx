import { useState, useEffect } from 'react';
import { 
  X, 
  UserPlus,
  ShieldCheck, 
  Eye, 
  Edit3, 
  PlusSquare, 
  Trash2, 
  UserCircle,
  Settings2,
  ToggleLeft,
  ToggleRight,
  MailPlus,
  ShieldAlert,
  CheckCircle2
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import api from '../../services/api';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';

interface ProjectTeamsModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  projectName: string;
}

export const ProjectTeamsModal = ({ isOpen, onClose, projectId, projectName }: ProjectTeamsModalProps) => {
  const { user: currentUser } = useAuthStore();
  const [members, setMembers] = useState<any[]>([]);
  const [allOrgMembers, setAllOrgMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'MEMBERS' | 'ADD'>('MEMBERS');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [removeTargetUserId, setRemoveTargetUserId] = useState<string | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);

  const fetchProjectDetails = async () => {
    setLoading(true);
    try {
      const res: any = await api.get(`/projects/${projectId}`);
      if (res.success) {
        setMembers(res.data.members || []);
      }
      
      const orgRes: any = await api.get('/organizations/members');
      if (orgRes.success) {
        setAllOrgMembers(orgRes.data.filter((m: any) => m.status === 'ACTIVE'));
      }
    } catch (error) {
      console.error('Failed to fetch details:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && projectId) {
      fetchProjectDetails();
    }
  }, [isOpen, projectId]);

  const togglePermission = async (userId: string, permKey: string, currentValue: boolean) => {
    setUpdatingId(`${userId}-${permKey}`);
    try {
      const res: any = await api.put(`/projects/${projectId}/member-permissions`, {
        userId,
        permissions: { [permKey]: !currentValue }
      });
      if (res.success) {
        setMembers(prev => prev.map(m => {
          if ((m.userId._id || m.userId) === userId) {
            return { ...m, permissions: { ...m.permissions, [permKey]: !currentValue } };
          }
          return m;
        }));
      }
    } catch (error) {
      console.error('Toggle failed:', error);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleAllowAll = async (userId: string) => {
    setUpdatingId(`${userId}-all`);
    const allTrue = {
      canViewTickets: true,
      canCreateTickets: true,
      canEditTickets: true,
      canDeleteTickets: true,
      canAssignTickets: true,
      canManageMetadata: true,
      canInviteMembers: true,
    };
    try {
      const res: any = await api.put(`/projects/${projectId}/member-permissions`, {
        userId,
        permissions: allTrue
      });
      if (res.success) {
        setMembers(prev => prev.map(m => {
          if ((m.userId._id || m.userId) === userId) {
            return { ...m, permissions: allTrue };
          }
          return m;
        }));
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const handleAddMember = async (userId: string) => {
    const currentUserIds = members.map(m => m.userId._id || m.userId);
    if (currentUserIds.includes(userId)) return;

    try {
      const res: any = await api.put(`/projects/${projectId}/members`, {
        userIds: [...currentUserIds, userId]
      });
      if (res.success) {
        await fetchProjectDetails();
        setActiveTab('MEMBERS');
      }
    } catch (error) {
      console.error('Failed to add member:', error);
    }
  };

  const handleRemoveMemberClick = (userId: string) => {
    setRemoveTargetUserId(userId);
    setShowRemoveConfirm(true);
  };

  const confirmRemoveMember = async () => {
    if (!removeTargetUserId) return;
    setIsRemoving(true);
    const userId = removeTargetUserId;
    const newUserIds = members.map(m => m.userId._id || m.userId).filter(id => id !== userId);
    
    try {
      const res: any = await api.put(`/projects/${projectId}/members`, {
        userIds: newUserIds
      });
      if (res.success) {
        setMembers(prev => prev.filter(m => (m.userId._id || m.userId) !== userId));
        setShowRemoveConfirm(false);
        setRemoveTargetUserId(null);
      }
    } catch (error) {
       console.error('Failed to remove member:', error);
    } finally {
      setIsRemoving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={onClose} />
      
      <div className="relative w-full max-w-4xl max-h-[90vh] rounded-[32px] bg-card border border-main shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* Header & Navigation */}
        <div className="bg-card border-b border-main relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-tr from-accent/10 via-transparent to-accent/5 pointer-events-none" />
          
          <div className="px-10 pt-12 pb-8 relative z-10">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-6">
                <div className="w-16 h-16 bg-blue-600 rounded-[22px] flex items-center justify-center text-white shadow-[0_0_40px_rgba(37,99,235,0.2)] ring-1 ring-blue-400/50">
                  <ShieldCheck className="w-10 h-10" />
                </div>
                <div className="flex flex-col gap-5">
                  <h2 className="text-4xl font-black text-main tracking-tight uppercase leading-[0.8]">{projectName}</h2>
                  <div className="flex items-center gap-3 px-5 py-2.5 bg-blue-600 rounded-full w-fit shadow-[0_12px_40px_rgba(37,99,235,0.35)] border border-blue-400/50">
                     <div className="w-2.5 h-2.5 rounded-full bg-white animate-pulse shadow-[0_0_12px_white]" />
                     <p className="text-[11px] font-black text-white uppercase tracking-[0.35em]">Sector Control Protocol</p>
                  </div>
                </div>
              </div>
              <button 
                onClick={onClose}
                className="w-12 h-12 bg-input hover:bg-red-500/10 border border-main rounded-2xl flex items-center justify-center text-muted hover:text-red-500 transition-all duration-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex items-center gap-2 mt-10 p-1.5 bg-input border border-main rounded-2xl w-fit shadow-inner">
              <button 
                onClick={() => setActiveTab('MEMBERS')}
                className={`px-8 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${activeTab === 'MEMBERS' ? 'bg-accent text-white shadow-2xl shadow-accent/40 border border-white/10' : 'text-muted hover:text-main hover:bg-card'}`}
              >
                Project Team ({members.length})
              </button>
              <button 
                onClick={() => setActiveTab('ADD')}
                className={`px-8 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${activeTab === 'ADD' ? 'bg-accent text-white shadow-2xl shadow-accent/40 border border-white/10' : 'text-muted hover:text-main hover:bg-card'}`}
              >
                Add Members
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-8">
          {loading ? (
            <div className="h-full flex flex-col items-center justify-center gap-4">
              <div className="w-12 h-12 border-4 border-accent border-t-transparent rounded-full animate-spin" />
              <p className="text-sm font-black text-muted uppercase tracking-widest">Loading members...</p>
            </div>
          ) : activeTab === 'MEMBERS' ? (
            <div className="space-y-6">
              {members.map((member) => {
                const u = member.userId;
                const mId = u._id || u;
                const orgMember = allOrgMembers.find(m => m._id === mId);
                const isUserAdmin = orgMember?.role === 'ADMIN';
                const isSelf = mId === currentUser?._id;
                const isLocked = isUserAdmin || isSelf;

                const permissions = isLocked 
                  ? { 
                      canViewTickets: true, 
                      canCreateTickets: true, 
                      canEditTickets: true, 
                      canDeleteTickets: true, 
                      canAssignTickets: true, 
                      canManageMetadata: true, 
                      canInviteMembers: true 
                    } 
                  : member.permissions || {};
                
                return (
                  <div key={mId} className="group rounded-[28px] bg-card border border-main p-8 transition-all hover:border-accent/30 hover:shadow-2xl hover:shadow-accent/5">
                    <div className="flex flex-col lg:flex-row gap-8">
                      
                      {/* Member Info */}
                      <div className="lg:w-72 shrink-0">
                        <div className="flex items-center gap-4">
                          <div className="w-14 h-14 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl flex items-center justify-center text-white text-xl font-black shadow-lg shadow-blue-600/20 border-2 border-white/20">
                            {u.firstName?.[0] || 'U'}{u.lastName?.[0] || '?' }
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-lg font-black text-main truncate uppercase tracking-tight leading-none mb-1">{u.firstName} {u.lastName}</h4>
                            <p className="text-xs text-blue-600 font-bold truncate opacity-80 uppercase tracking-widest">{u.email}</p>
                          </div>
                        </div>
                        
                        <div className="mt-6 flex flex-col gap-2">
                           <button 
                             onClick={() => handleAllowAll(mId)}
                             disabled={updatingId === `${mId}-all` || isLocked}
                             className={`w-full h-10 px-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 ${isLocked ? 'opacity-50 cursor-not-allowed' : 'hover:bg-emerald-500 hover:text-white'}`}
                           >
                             <ShieldCheck className="w-3.5 h-3.5" />
                             {isLocked ? 'Full Access' : (updatingId === `${mId}-all` ? 'Applying...' : 'Authorize All')}
                           </button>
                           {mId === currentUser?._id ? (
                              <div className="w-full h-10 px-4 bg-blue-500/5 border border-blue-500/10 text-blue-400 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 cursor-default opacity-80" title="You cannot remove yourself">
                                <ShieldAlert className="w-3.5 h-3.5" />
                                Your Identity
                              </div>
                           ) : (
                             <button 
                               onClick={() => handleRemoveMemberClick(mId)}
                               className="w-full h-10 px-4 bg-red-500/5 border border-red-500/10 text-red-400 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-500 hover:text-white transition-all flex items-center justify-center gap-2"
                             >
                                <Trash2 className="w-3.5 h-3.5" />
                                Revoke Access
                             </button>
                           )}
                        </div>
                      </div>

                      {/* Permissions Toggles */}
                      <div className="flex-1 space-y-4">
                         {/* Ticket Operations Group */}
                         <div>
                            <p className="text-[10px] font-black text-muted uppercase tracking-[0.2em] mb-3 flex items-center gap-2">
                               <PlusSquare className="w-3 h-3" /> Ticket Management
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                               <PermissionToggle 
                                  label="View Tickets" 
                                  icon={Eye} 
                                  active={permissions.canViewTickets} 
                                  onClick={() => !isLocked && togglePermission(mId, 'canViewTickets', permissions.canViewTickets)}
                                  loading={updatingId === `${mId}-canViewTickets`}
                                  disabled={isLocked}
                               />
                               <PermissionToggle 
                                  label="Create Tickets" 
                                  icon={PlusSquare} 
                                  active={permissions.canCreateTickets} 
                                  onClick={() => !isLocked && togglePermission(mId, 'canCreateTickets', permissions.canCreateTickets)}
                                  loading={updatingId === `${mId}-canCreateTickets`}
                                  disabled={isLocked}
                               />
                               <PermissionToggle 
                                  label="Edit Content" 
                                  icon={Edit3} 
                                  active={permissions.canEditTickets} 
                                  onClick={() => !isLocked && togglePermission(mId, 'canEditTickets', permissions.canEditTickets)}
                                  loading={updatingId === `${mId}-canEditTickets`}
                                  disabled={isLocked}
                               />
                               <PermissionToggle 
                                  label="Delete Tickets" 
                                  icon={Trash2} 
                                  active={permissions.canDeleteTickets} 
                                  onClick={() => !isLocked && togglePermission(mId, 'canDeleteTickets', permissions.canDeleteTickets)}
                                  loading={updatingId === `${mId}-canDeleteTickets`}
                                  disabled={isLocked}
                               />
                               <PermissionToggle 
                                  label="Assignment" 
                                  icon={UserPlus} 
                                  active={permissions.canAssignTickets} 
                                  onClick={() => !isLocked && togglePermission(mId, 'canAssignTickets', permissions.canAssignTickets)}
                                  loading={updatingId === `${mId}-canAssignTickets`}
                                  disabled={isLocked}
                               />
                            </div>
                         </div>

                         {/* Project Setup Group */}
                         <div>
                            <p className="text-[10px] font-black text-muted uppercase tracking-[0.2em] mb-3 flex items-center gap-2">
                               <Settings2 className="w-3 h-3" /> Project Settings
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                               <PermissionToggle 
                                  label="Meta Controls" 
                                  icon={Settings2} 
                                  active={permissions.canManageMetadata} 
                                  onClick={() => !isLocked && togglePermission(mId, 'canManageMetadata', permissions.canManageMetadata)}
                                  loading={updatingId === `${mId}-canManageMetadata`}
                                  disabled={isLocked}
                               />
                               <PermissionToggle 
                                  label="Send Invites" 
                                  icon={MailPlus} 
                                  theme="emerald"
                                  active={permissions.canInviteMembers} 
                                  onClick={() => !isLocked && togglePermission(mId, 'canInviteMembers', permissions.canInviteMembers)}
                                  loading={updatingId === `${mId}-canInviteMembers`}
                                  disabled={isLocked}
                               />
                            </div>
                         </div>
                      </div>
                    </div>
                  </div>
                );
              })}
              
              {members.length === 0 && (
                <div className="py-20 flex flex-col items-center justify-center gap-4 text-center">
                   <ShieldAlert className="w-12 h-12 text-muted/30" />
                   <h3 className="text-lg font-black text-main uppercase italic tracking-widest">No Members</h3>
                   <p className="text-xs text-muted font-bold max-w-xs uppercase tracking-tight">No members have been assigned to this project yet. Add members to start collaborating.</p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mb-6 pl-2">Available Team Members</p>
              {allOrgMembers.filter(m => !members.some(pm => (pm.userId._id || pm.userId) === m._id)).map((m) => (
                <div key={m._id} className="bg-slate-900/50 border border-white/10 rounded-[2rem] p-6 flex items-center justify-between group hover:border-blue-500/50 hover:bg-slate-900 transition-all shadow-xl shadow-black/20">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white font-black uppercase shadow-lg shadow-blue-600/20 border border-blue-400/30">
                      {m.firstName[0]}{m.lastName[0]}
                    </div>
                    <div>
                       <h4 className="text-sm font-bold text-main uppercase">{m.firstName} {m.lastName}</h4>
                       <p className="text-[11px] text-muted font-bold">{m.email}</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => handleAddMember(m._id)}
                    className="h-10 px-6 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 shadow-lg shadow-blue-600/20 active:scale-95 transition-all flex items-center gap-2"
                  >
                    <PlusSquare className="w-4 h-4" />
                    Onboard Member
                  </button>
                </div>
              ))}
              
              {allOrgMembers.filter(m => !members.some(pm => (pm.userId._id || pm.userId) === m._id)).length === 0 && (
                <div className="py-20 text-center opacity-50">
                  <UserCircle className="w-12 h-12 mx-auto text-muted mb-4" />
                  <p className="text-xs font-black uppercase tracking-widest">No available members to add</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-10 py-8 border-t border-main bg-card flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3 text-emerald-500 bg-emerald-500/5 px-4 py-2 rounded-2xl border border-emerald-500/10 shadow-inner">
            <ShieldCheck className="w-5 h-5 animate-bounce" />
            <span className="text-xs font-black uppercase tracking-widest">
              Changes persist instantly
            </span>
          </div>
          
          <button 
            onClick={onClose}
            className="w-full sm:w-auto h-14 px-10 bg-blue-600 text-white rounded-[20px] text-sm font-black uppercase tracking-widest shadow-2xl shadow-blue-600/30 hover:bg-blue-700 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3"
          >
            <CheckCircle2 className="w-5 h-5" />
            Close Configuration
          </button>
        </div>
      </div>

      <ConfirmationModal
        isOpen={showRemoveConfirm}
        onClose={() => setShowRemoveConfirm(false)}
        onConfirm={confirmRemoveMember}
        loading={isRemoving}
        title="Revoke Project Access?"
        message="This user will lose visibility and control over all tickets, boards, and data within this specific project scope."
        confirmText="Confirm Revoke"
        cancelText="Abort Operation"
        type="danger"
      />
    </div>
  );
};

interface PermissionToggleProps {
  label: string;
  icon: any;
  active: boolean;
  onClick: () => void;
  loading?: boolean;
  theme?: 'blue' | 'emerald' | 'amber';
  disabled?: boolean;
}

const PermissionToggle = ({ label, icon: Icon, active, onClick, loading, theme = 'blue', disabled }: PermissionToggleProps) => {
  const activeStyles = {
    blue: 'bg-blue-600 border-blue-600 text-white shadow-xl shadow-blue-600/25 ring-4 ring-blue-600/10',
    emerald: 'bg-emerald-600 border-emerald-600 text-white shadow-xl shadow-emerald-600/25 ring-4 ring-emerald-600/10',
    amber: 'bg-amber-600 border-amber-600 text-white shadow-xl shadow-amber-600/25 ring-4 ring-amber-600/10',
  };

  return (
    <button 
      onClick={onClick}
      disabled={loading || disabled}
      className={`relative group flex items-center gap-4 p-4 rounded-[22px] border transition-all h-16 min-w-0 ${disabled ? 'opacity-90' : 'hover:scale-[1.02] active:scale-95 shadow-xl shadow-black/5'} ${active ? activeStyles[theme] : 'bg-input border-main text-muted hover:border-accent/50 hover:bg-[var(--bg-hover)] hover:text-main focus:ring-2 focus:ring-accent/20 outline-none'}`}
    >
      <div className="flex items-center gap-3 w-10 shrink-0">
        <Icon className={`w-5 h-5 transition-transform duration-300 ${active ? 'scale-110 text-white' : 'text-muted/20 group-hover:text-accent group-hover:scale-110'}`} />
      </div>
      
      <span className={`text-[11px] font-black uppercase tracking-[0.14em] leading-tight flex-1 text-left ${active ? 'text-white' : 'group-hover:text-main'}`}>
        {label}
      </span>
      
      <div className="shrink-0 flex items-center">
        {loading ? (
          <div className="w-5 h-5 border-3 border-t-transparent border-current rounded-full animate-spin" />
        ) : active ? (
          <ToggleRight className="w-9 h-9 text-white transition-all drop-shadow-md" />
        ) : (
          <ToggleLeft className="w-9 h-9 text-muted/10 group-hover:text-accent/30 transition-colors" />
        )}
      </div>
    </button>
  );
};

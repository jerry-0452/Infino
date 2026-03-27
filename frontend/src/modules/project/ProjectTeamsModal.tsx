import { useState, useEffect } from 'react';
import { 
  X, 
  Users, 
  UserPlus,
  ShieldCheck, 
  Eye, 
  Edit3, 
  PlusSquare, 
  Trash2, 
  UserCircle,
  Settings2,
  Lock,
  Unlock,
  ToggleLeft,
  ToggleRight,
  MailPlus,
  ShieldAlert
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
        
        {/* Header */}
        <div className="px-8 pt-8 pb-6 border-b border-main bg-gradient-to-br from-card to-input/30">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-blue-500/20">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-2xl font-black text-main tracking-tight uppercase">{projectName}</h2>
                <p className="text-xs text-muted font-bold mt-1 uppercase tracking-widest flex items-center gap-2">
                   <Users className="w-3.5 h-3.5" /> Project Access Control & Permissions
                </p>
              </div>
            </div>
            <button 
              onClick={onClose}
              className="w-10 h-10 rounded-xl bg-input border border-main flex items-center justify-center text-muted hover:text-main hover:border-accent transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-2 mt-8 p-1 bg-input border border-main rounded-2xl w-fit">
            <button 
              onClick={() => setActiveTab('MEMBERS')}
              className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${activeTab === 'MEMBERS' ? 'bg-card text-accent shadow-lg shadow-blue-500/5' : 'text-muted hover:text-main'}`}
            >
              Project Team ({members.length})
            </button>
            <button 
              onClick={() => setActiveTab('ADD')}
              className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${activeTab === 'ADD' ? 'bg-card text-accent shadow-lg shadow-blue-500/5' : 'text-muted hover:text-main'}`}
            >
              Add Members
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-8">
          {loading ? (
            <div className="h-full flex flex-col items-center justify-center gap-4">
              <div className="w-12 h-12 border-4 border-accent border-t-transparent rounded-full animate-spin" />
              <p className="text-sm font-black text-muted uppercase tracking-widest">Synchronizing permissions...</p>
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
                  <div key={mId} className="group rounded-[24px] bg-input/40 border border-main p-6 transition-all hover:bg-card hover:border-accent/40">
                    <div className="flex flex-col lg:flex-row gap-6">
                      
                      {/* Member Info */}
                      <div className="lg:w-64 shrink-0">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 bg-accent rounded-xl flex items-center justify-center text-white font-black">
                            {u.firstName?.[0] || 'U'}{u.lastName?.[0] || '?' }
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-sm font-black text-main truncate uppercase tracking-tight">{u.firstName} {u.lastName}</h4>
                            <p className="text-xs text-muted truncate font-medium">{u.email}</p>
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
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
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
                                  label="Erase Rights" 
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
                   <Lock className="w-12 h-12 text-muted/30" />
                   <h3 className="text-lg font-black text-main uppercase italic tracking-widest">Isolated Environment</h3>
                   <p className="text-xs text-muted font-bold max-w-xs uppercase tracking-tight">No members have been assigned to this project yet. Add members to start collaborating.</p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-[10px] font-black text-muted uppercase tracking-[0.2em] mb-4">Eligible Organization Members</p>
              {allOrgMembers.filter(m => !members.some(pm => (pm.userId._id || pm.userId) === m._id)).map((m) => (
                <div key={m._id} className="bg-input/50 border border-main rounded-2xl p-4 flex items-center justify-between group hover:border-accent hover:bg-card transition-all">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-accent rounded-lg flex items-center justify-center text-white font-bold uppercase">
                      {m.firstName[0]}{m.lastName[0]}
                    </div>
                    <div>
                       <h4 className="text-sm font-bold text-main uppercase">{m.firstName} {m.lastName}</h4>
                       <p className="text-[11px] text-muted font-bold">{m.email}</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => handleAddMember(m._id)}
                    className="h-9 px-4 bg-accent text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:opacity-90 transition-all flex items-center gap-2"
                  >
                    <PlusSquare className="w-3.5 h-3.5" />
                    Onboard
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
        <div className="px-8 py-6 border-t border-main bg-card/80 flex items-center justify-between">
           <div className="flex items-center gap-2">
              <Unlock className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-[9px] font-black text-emerald-600 uppercase tracking-widest">Changes persist instantly</span>
           </div>
           <button 
             onClick={onClose}
             className="h-10 px-8 bg-blue-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-500/20"
           >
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
    blue: 'bg-blue-600/5 border-blue-600/20 text-blue-500 ring-1 ring-blue-600/5',
    emerald: 'bg-emerald-600/5 border-emerald-600/20 text-emerald-500 ring-1 ring-emerald-600/5',
    amber: 'bg-amber-600/5 border-amber-600/20 text-amber-500 ring-1 ring-amber-600/5',
  };

  const toggleColors = {
    blue: 'text-blue-500',
    emerald: 'text-emerald-500',
    amber: 'text-amber-500',
  };

  return (
    <button 
      onClick={onClick}
      disabled={loading || disabled}
      className={`relative group flex items-center justify-between p-3.5 rounded-[18px] border transition-all h-14 ${disabled ? 'opacity-80 grayscale-[0.5]' : ''} ${active ? activeStyles[theme] : 'bg-transparent border-white/5 text-muted/60 hover:bg-white/5 hover:border-white/10'}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Icon className={`w-4 h-4 shrink-0 transition-transform duration-300 ${active ? 'scale-110' : 'grayscale opacity-50'}`} />
        <span className="text-[10px] font-black uppercase tracking-[0.1em] truncate">
          {label}
          {disabled && active && <span className="ml-1 opacity-50">(Locked)</span>}
        </span>
      </div>
      
      {loading ? (
        <div className={`w-4 h-4 border-2 border-t-transparent rounded-full animate-spin ${toggleColors[theme]}`} />
      ) : active ? (
        <ToggleRight className={`w-6 h-6 transition-all ${disabled ? 'opacity-50' : toggleColors[theme]}`} />
      ) : (
        <ToggleLeft className="w-6 h-6 text-white/5" />
      )}
    </button>
  );
};

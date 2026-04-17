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
  CheckCircle2,
  Search,
  ChevronRight,
  UserCheck
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import api from '../../services/api';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { usePermissions } from '../../hooks/usePermissions';

// Simple cn utility to replace missing module
const cn = (...classes: (string | boolean | undefined)[]) => classes.filter(Boolean).join(' ');

interface ProjectTeamsModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  projectName: string;
}

export const ProjectTeamsModal = ({ isOpen, onClose, projectId, projectName }: ProjectTeamsModalProps) => {
  const { user: currentUser } = useAuthStore();
  const { isAdmin } = usePermissions();
  const [members, setMembers] = useState<any[]>([]);
  const [allOrgMembers, setAllOrgMembers] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'MEMBERS' | 'ADD'>('MEMBERS');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [removeTargetUserId, setRemoveTargetUserId] = useState<string | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchProjectDetails = async () => {
    try {
      const res: any = await api.get(`/projects/${projectId}`);
      if (res.success) {
        const fetchMembers = res.data.members || [];
        setMembers(fetchMembers);
        if (fetchMembers.length > 0 && !selectedUserId) {
          const firstId = fetchMembers[0].userId._id || fetchMembers[0].userId;
          setSelectedUserId(firstId);
        }
      }
      
      const orgRes: any = await api.get('/organizations/members');
      if (orgRes.success) {
        setAllOrgMembers(orgRes.data.filter((m: any) => m.status === 'ACTIVE'));
      }
    } catch (error) {
      console.error('Failed to fetch details:', error);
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
          const mId = m.userId._id || m.userId;
          if (mId === userId) {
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
          const mId = m.userId._id || m.userId;
          if (mId === userId) {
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
        setSelectedUserId(userId);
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
        if (selectedUserId === userId) {
          setSelectedUserId(members[0]?.userId?._id || members[0]?.userId || null);
        }
        setShowRemoveConfirm(false);
        setRemoveTargetUserId(null);
      }
    } catch (error) {
       console.error('Failed to remove member:', error);
    } finally {
      setIsRemoving(false);
    }
  };

  const selectedMember = members.find(m => (m.userId._id || m.userId) === selectedUserId);
  const filteredAllOrgMembers = allOrgMembers.filter(m => 
    !members.some(pm => (pm.userId._id || pm.userId) === m._id) &&
    (m.firstName.toLowerCase().includes(searchQuery.toLowerCase()) || m.email.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-0 sm:p-4 md:p-8 animate-in fade-in duration-300">
      <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xl" onClick={onClose} />
      
      <div className="relative w-full max-w-6xl h-full sm:h-[85vh] rounded-none sm:rounded-[40px] bg-[#0B0F17] border border-white/5 shadow-[0_32px_120px_rgba(0,0,0,0.8)] flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
        
        {/* Modern Top Header */}
        <div className="px-8 py-6 border-b border-white/[0.03] flex items-center justify-between shrink-0 bg-[#0D121C]">
          <div className="flex items-center gap-5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white shadow-[0_8px_32px_rgba(37,99,235,0.3)]">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white tracking-tight uppercase">{projectName}</h2>
              <div className="flex items-center gap-2 mt-1">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                <p className="text-[10px] font-black text-blue-500/80 uppercase tracking-[0.2em]">Sector Control Protocol v4.0</p>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
             <div className="flex bg-slate-900/50 p-1 rounded-xl border border-white/5 mr-4">
                <button 
                  onClick={() => setActiveTab('MEMBERS')}
                  className={cn(
                    "px-6 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all",
                    activeTab === 'MEMBERS' ? "bg-blue-600 text-white shadow-lg" : "text-slate-400 hover:text-white"
                  )}
                >
                  Project Team
                </button>
             </div>
             <button onClick={onClose} className="w-10 h-10 rounded-xl bg-white/5 hover:bg-red-500/20 flex items-center justify-center text-slate-400 hover:text-red-500 transition-all border border-white/5">
                <X className="w-5 h-5" />
             </button>
          </div>
        </div>

        {/* Main Interface Body */}
        <div className="flex-1 flex overflow-hidden">
          
          {/* Sidebar: Member List */}
          <div className="w-80 border-r border-white/[0.03] bg-[#0E1420] flex flex-col shrink-0">
             <div className="p-5">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input 
                    type="text" 
                    placeholder="Search personnel..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-900/50 border border-white/5 rounded-xl py-2.5 pl-10 pr-4 text-xs font-medium text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all"
                  />
                </div>
             </div>

             <div className="flex-1 overflow-y-auto p-3 space-y-1 custom-scrollbar">
                {activeTab === 'MEMBERS' ? (
                  members.map((m) => {
                    const u = m.userId;
                    const mId = u._id || u;
                    const isActive = selectedUserId === mId;
                    return (
                      <button 
                        key={mId}
                        onClick={() => setSelectedUserId(mId)}
                        className={cn(
                          "w-full flex items-center gap-3 p-3 rounded-2xl transition-all border group",
                          isActive 
                            ? "bg-blue-600/10 border-blue-500/30 shadow-[0_8px_24px_rgba(0,0,0,0.2)]" 
                            : "border-transparent hover:bg-white/[0.02]"
                        )}
                      >
                        <div className={cn(
                          "w-11 h-11 rounded-[14px] flex items-center justify-center text-sm font-black transition-all",
                          isActive ? "bg-blue-600 text-white" : "bg-slate-800 text-slate-400 group-hover:bg-slate-700"
                        )}>
                          {u.firstName?.[0]}{u.lastName?.[0]}
                        </div>
                        <div className="flex-1 min-w-0 text-left">
                           <p className={cn("text-xs font-black tracking-tight leading-none mb-1", isActive ? "text-white" : "text-slate-300 group-hover:text-white")}>
                             {u.firstName} {u.lastName}
                           </p>
                           <p className="text-[9px] font-bold text-slate-500 truncate uppercase tracking-widest leading-none">
                             {u.email}
                           </p>
                        </div>
                        {isActive && <ChevronRight className="w-4 h-4 text-blue-500" />}
                      </button>
                    );
                  })
                ) : (
                  <div className="px-2 py-4">
                     <p className="text-[10px] font-black text-slate-600 uppercase tracking-widest mb-4 px-2">Global Directory</p>
                     {filteredAllOrgMembers.map((m) => (
                       <button 
                        key={m._id}
                        onClick={() => handleAddMember(m._id)}
                        className="w-full flex items-center gap-3 p-3 rounded-2xl border border-transparent hover:bg-white/[0.03] transition-all group"
                       >
                          <div className="w-10 h-10 bg-slate-800 rounded-xl flex items-center justify-center text-xs font-black text-slate-500 group-hover:bg-blue-600 group-hover:text-white transition-all">
                            {m.firstName[0]}{m.lastName[0]}
                          </div>
                          <div className="flex-1 min-w-0 text-left">
                             <p className="text-[11px] font-black text-slate-300 group-hover:text-white">{m.firstName} {m.lastName}</p>
                             <p className="text-[9px] font-medium text-slate-600 truncate">{m.email}</p>
                          </div>
                          <div className="p-2 bg-blue-600/10 text-blue-500 rounded-lg opacity-0 group-hover:opacity-100 transition-all">
                            <PlusSquare className="w-4 h-4" />
                          </div>
                       </button>
                     ))}
                  </div>
                )}
             </div>
          </div>

          {/* Right Pane: Configuration Details */}
          <div className="flex-1 overflow-hidden flex flex-col bg-[#0B0F17]">
             {activeTab === 'MEMBERS' && selectedMember ? (
               <div className="flex-1 flex flex-col overflow-hidden">
                  {/* User Profile Sub-Header */}
                   <div className="p-10 border-b border-white/[0.03] flex items-center justify-between shrink-0">
                     <div className="flex items-center gap-6">
                        <div className="w-20 h-20 rounded-[28px] bg-gradient-to-br from-blue-600/20 to-indigo-600/20 border border-blue-500/20 flex items-center justify-center text-blue-500 text-3xl font-black shadow-2xl">
                          {selectedMember.userId.firstName?.[0]}{selectedMember.userId.lastName?.[0]}
                        </div>
                        <div>
                           <h3 className="text-3xl font-[1000] text-white tracking-tight leading-none mb-2">{selectedMember.userId.firstName} {selectedMember.userId.lastName}</h3>
                           <div className="flex items-center gap-4">
                              <span className="text-[11px] font-black text-slate-500 uppercase tracking-widest">{selectedMember.userId.email}</span>
                              <div className="w-1.5 h-1.5 rounded-full bg-white/20" />
                              <span className="flex items-center gap-1.5 text-[10px] font-black text-emerald-500 uppercase tracking-widest">
                                 <UserCheck className="w-3.5 h-3.5" /> Operational Profile Active
                              </span>
                           </div>
                        </div>
                     </div>

                     <div className="flex flex-col gap-2 min-w-[200px]">
                        {isAdmin && selectedUserId !== currentUser?._id && (
                          <>
                            <button 
                              onClick={() => handleAllowAll(selectedUserId!)}
                              disabled={updatingId === `${selectedUserId!}-all`}
                              className="w-full h-11 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 shadow-[0_8px_32px_rgba(16,185,129,0.2)]"
                            >
                              <ShieldCheck className="w-4 h-4" />
                              Full Authorization
                            </button>
                            <button 
                              onClick={() => handleRemoveMemberClick(selectedUserId!)}
                              className="w-full h-11 bg-white/5 hover:bg-red-500/10 border border-white/5 text-red-400 hover:text-red-500 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3"
                            >
                              <Trash2 className="w-4 h-4" />
                              Revoke Security Token
                            </button>
                          </>
                        )}
                        {!isAdmin && (
                          <div className="px-4 py-2 bg-slate-900/50 border border-white/5 rounded-xl text-center">
                            <p className="text-[9px] font-black text-slate-500 uppercase tracking-[0.15em]">Read-Only Access</p>
                          </div>
                        )}
                        {isAdmin && selectedUserId === currentUser?._id && (
                          <div className="px-4 py-2 bg-blue-500/10 border border-blue-500/20 rounded-xl text-center">
                            <p className="text-[9px] font-black text-blue-400 uppercase tracking-[0.15em]">Admin (Self)</p>
                          </div>
                        )}
                     </div>
                  </div>

                  {/* Permissions Settings Pane */}
                  <div className="flex-1 overflow-y-auto custom-scrollbar p-10">
                     <div className="max-w-4xl space-y-12">
                        
                        {/* Section: Access Mapping */}
                        <div>
                           <div className="flex items-center gap-3 mb-8">
                              <div className="p-2 bg-blue-600/10 rounded-lg">
                                 <Eye className="w-5 h-5 text-blue-600" />
                              </div>
                              <h4 className="text-sm font-black text-white uppercase tracking-[0.25em]">Data & Discovery Access</h4>
                           </div>
                           <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <SettingsButton 
                                title="View Operational Data"
                                description="Grant access to browse all mission details and archives."
                                icon={Eye}
                                active={selectedMember.permissions?.canViewTickets}
                                onClick={() => isAdmin && selectedUserId !== currentUser?._id && togglePermission(selectedUserId!, 'canViewTickets', selectedMember.permissions?.canViewTickets)}
                                loading={updatingId === `${selectedUserId!}-canViewTickets`}
                                disabled={!isAdmin || selectedUserId === currentUser?._id}
                              />
                              <SettingsButton 
                                title="Metadata Command"
                                description="Access to system configurations and operational metadata."
                                icon={Settings2}
                                active={selectedMember.permissions?.canManageMetadata}
                                onClick={() => isAdmin && selectedUserId !== currentUser?._id && togglePermission(selectedUserId!, 'canManageMetadata', selectedMember.permissions?.canManageMetadata)}
                                loading={updatingId === `${selectedUserId!}-canManageMetadata`}
                                disabled={!isAdmin || selectedUserId === currentUser?._id}
                              />
                           </div>
                        </div>

                        {/* Section: Operational Authority */}
                        <div>
                           <div className="flex items-center gap-3 mb-8">
                              <div className="p-2 bg-blue-600/10 rounded-lg">
                                 <Edit3 className="w-5 h-5 text-blue-600" />
                              </div>
                              <h4 className="text-sm font-black text-white uppercase tracking-[0.25em]">Operational Authority</h4>
                           </div>
                           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                              <SettingsButton 
                                title="Execution Access"
                                icon={PlusSquare}
                                active={selectedMember.permissions?.canCreateTickets}
                                onClick={() => isAdmin && selectedUserId !== currentUser?._id && togglePermission(selectedUserId!, 'canCreateTickets', selectedMember.permissions?.canCreateTickets)}
                                loading={updatingId === `${selectedUserId!}-canCreateTickets`}
                                size="compact"
                                disabled={!isAdmin || selectedUserId === currentUser?._id}
                              />
                              <SettingsButton 
                                title="Edit Authority"
                                icon={Edit3}
                                active={selectedMember.permissions?.canEditTickets}
                                onClick={() => isAdmin && selectedUserId !== currentUser?._id && togglePermission(selectedUserId!, 'canEditTickets', selectedMember.permissions?.canEditTickets)}
                                loading={updatingId === `${selectedUserId!}-canEditTickets`}
                                size="compact"
                                disabled={!isAdmin || selectedUserId === currentUser?._id}
                              />
                              <SettingsButton 
                                title="Purge Level"
                                icon={Trash2}
                                active={selectedMember.permissions?.canDeleteTickets}
                                onClick={() => isAdmin && selectedUserId !== currentUser?._id && togglePermission(selectedUserId!, 'canDeleteTickets', selectedMember.permissions?.canDeleteTickets)}
                                loading={updatingId === `${selectedUserId!}-canDeleteTickets`}
                                theme="red"
                                size="compact"
                                disabled={!isAdmin || selectedUserId === currentUser?._id}
                              />
                              <SettingsButton 
                                title="Asset Assignment"
                                icon={UserPlus}
                                active={selectedMember.permissions?.canAssignTickets}
                                onClick={() => isAdmin && selectedUserId !== currentUser?._id && togglePermission(selectedUserId!, 'canAssignTickets', selectedMember.permissions?.canAssignTickets)}
                                loading={updatingId === `${selectedUserId!}-canAssignTickets`}
                                size="compact"
                                disabled={!isAdmin || selectedUserId === currentUser?._id}
                              />
                              <SettingsButton 
                                title="External Invites"
                                icon={MailPlus}
                                active={selectedMember.permissions?.canInviteMembers}
                                onClick={() => isAdmin && selectedUserId !== currentUser?._id && togglePermission(selectedUserId!, 'canInviteMembers', selectedMember.permissions?.canInviteMembers)}
                                loading={updatingId === `${selectedUserId!}-canInviteMembers`}
                                size="compact"
                                disabled={!isAdmin || selectedUserId === currentUser?._id}
                              />
                           </div>
                        </div>

                     </div>
                  </div>
               </div>
             ) : (
               <div className="flex-1 flex flex-col items-center justify-center p-20 text-center">
                  <div className="w-24 h-24 rounded-full bg-slate-900 border border-white/5 flex items-center justify-center mb-6">
                    <UserCircle className="w-12 h-12 text-slate-700" />
                  </div>
                  <h3 className="text-xl font-black text-white uppercase tracking-widest mb-2">Initialize Personnel</h3>
                  <p className="text-sm text-slate-500 max-w-sm">Select a member from the mission roster to configure their security clearances and operational tokens.</p>
               </div>
             )}
          </div>

        </div>

        {/* Global Footer */}
        <div className="px-10 py-6 border-t border-white/[0.03] bg-[#0D121C] flex items-center justify-between shrink-0">
           <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[10px] font-black text-white uppercase tracking-widest leading-none mb-1">Live Encryption Active</p>
                <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest leading-none">All directive changes persist in real-time</p>
              </div>
           </div>

           <button 
            onClick={onClose}
            className="px-10 py-3.5 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl text-[11px] font-black uppercase tracking-[0.2em] shadow-[0_8px_32px_rgba(37,99,235,0.3)] transition-all active:scale-95"
           >
            Close Operational Portal
           </button>
        </div>
      </div>

      <ConfirmationModal
        isOpen={showRemoveConfirm}
        onClose={() => setShowRemoveConfirm(false)}
        onConfirm={confirmRemoveMember}
        loading={isRemoving}
        title="Revoke Mission Access?"
        message="This will terminate all security tokens for this personnel in this project sector."
        confirmText="Confirm Revoke"
        cancelText="Abort Operation"
        type="danger"
      />
    </div>
  );
};

interface SettingsButtonProps {
  title: string;
  description?: string;
  icon: any;
  active: boolean;
  onClick: () => void;
  loading?: boolean;
  theme?: 'blue' | 'red';
  size?: 'normal' | 'compact';
  disabled?: boolean;
}

const SettingsButton = ({ title, description, icon: Icon, active, onClick, loading, theme = 'blue', size = 'normal', disabled }: SettingsButtonProps) => {
  return (
    <button 
      onClick={onClick}
      disabled={loading || disabled}
      className={cn(
        "relative flex flex-col items-start p-6 rounded-[24px] border transition-all duration-300",
        active 
          ? (theme === 'red' ? "bg-red-600/10 border-red-500/40 shadow-xl" : "bg-blue-600/10 border-blue-500/40 shadow-xl")
          : "bg-slate-900/40 border-white/[0.03] hover:border-white/10 hover:bg-white/[0.02]",
        size === 'compact' ? "p-5" : "p-6",
        disabled && "opacity-60 cursor-not-allowed grayscale-[0.5]"
      )}
    >
      <div className="flex items-center justify-between w-full mb-4">
        <div className={cn(
          "w-10 h-10 rounded-xl flex items-center justify-center transition-all shadow-lg",
          active ? (theme === 'red' ? "bg-red-600" : "bg-blue-600") : "bg-slate-800 text-slate-500"
        )}>
           <Icon className="w-5 h-5 text-white" />
        </div>
        {loading ? (
          <div className="w-5 h-5 border-2 border-t-transparent border-white/20 rounded-full animate-spin" />
        ) : active ? (
          <ToggleRight className={cn("w-9 h-9 transition-all", theme === 'red' ? "text-red-500" : "text-blue-500")} />
        ) : (
          <ToggleLeft className="w-9 h-9 text-slate-800 transition-all" />
        )}
      </div>
      
      <p className={cn("text-[11px] font-black uppercase tracking-[0.14em] mb-1", active ? "text-white" : "text-slate-400 group-hover:text-white")}>
        {title}
      </p>
      {size === 'normal' && description && (
        <p className="text-[10px] font-medium text-slate-500 text-left leading-relaxed">
          {description}
        </p>
      )}

      {active && (
        <div className={cn(
          "absolute inset-0 rounded-[24px] pointer-events-none opacity-20",
          theme === 'red' ? "bg-red-500/5" : "bg-blue-500/5"
        )} />
      )}
    </button>
  );
};

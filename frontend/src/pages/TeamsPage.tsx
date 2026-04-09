import { useEffect, useMemo, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Sidebar } from '../modules/dashboard/Sidebar';
import { Navbar } from '../modules/dashboard/Navbar';
import { useAuthStore } from '../store/authStore';
import { getMembers, removeMember, updateMemberRole } from '../services/organization.service';
import { sendInvite } from '../services/invite.service';
import { getSocket } from '../services/socket';
import { usePermissions } from '../hooks/usePermissions';
import type { TeamEntry } from '../types';
import {
  Users,
  UserPlus,
  Mail,
  Shield,
  Crown,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Search,
  ShieldCheck,
  ChevronDown,
  Clock3,
  Briefcase,
} from 'lucide-react';
import { ConfirmationModal } from '../components/common/ConfirmationModal';
import { ProjectTeamsModal } from '../modules/project/ProjectTeamsModal';
import api from '../services/api';

export default function TeamsPage() {
  const { user, currentOrg } = useAuthStore();
  const [entries, setEntries] = useState<TeamEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('MEMBER');
  const [inviteDesignation, setInviteDesignation] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteSuccess, setInviteSuccess] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'TEAM' | 'INVITES' | 'SQUADS'>('TEAM');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRole, setEditRole] = useState('');
  const [editDesignation, setEditDesignation] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [removeTargetUserId, setRemoveTargetUserId] = useState<string | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  
  const { isAdmin, canInvite } = usePermissions();

  const fetchTeamEntries = async (q?: string) => {
    setLoading(true);
    try {
      const res: any = await getMembers(q);
      if (res.success) {
        setEntries(res.data);
      }
    } catch {
      setEntries([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchTeamEntries(searchQuery);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const orgId = typeof currentOrg === 'string' ? currentOrg : currentOrg?._id;
    if (!orgId) return;

    const socket = getSocket();
    socket.emit('join-org', orgId);

    const refresh = () => fetchTeamEntries();
    socket.on('organization:members-updated', refresh);
    socket.on('invite:lifecycle', refresh);

    return () => {
      socket.off('organization:members-updated', refresh);
      socket.off('invite:lifecycle', refresh);
    };
  }, [currentOrg]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canInvite || !inviteEmail.trim() || !inviteDesignation.trim()) return;

    // Validation: cannot invite someone who is already in the list (or has a pending invite)
    const normalizedEmail = inviteEmail.trim().toLowerCase();
    const existingEntry = entries.find(entry => entry.email.toLowerCase() === normalizedEmail);
    if (existingEntry) {
      setInviteError(existingEntry.status === 'PENDING' 
        ? 'An invitation is already pending for this email address.' 
        : 'This user is already a member of the organization.'
      );
      return;
    }

    setInviting(true);
    setInviteError('');
    setInviteSuccess('');

    try {
      const res: any = await sendInvite(inviteEmail.trim(), inviteRole, inviteDesignation.trim());
      if (res.success) {
        setInviteSuccess(`Invitation sent to ${inviteEmail.trim()}`);
        setInviteEmail('');
        setInviteDesignation('');
        await fetchTeamEntries();
        setTimeout(() => setInviteSuccess(''), 3000);
      }
    } catch (err: any) {
      setInviteError(err.message || 'Failed to send invitation');
    } finally {
      setInviting(false);
    }
  };

  const handleRemoveMemberClick = (userId: string) => {
    setRemoveTargetUserId(userId);
    setShowRemoveConfirm(true);
  };

  const confirmRemoveMember = async () => {
    if (!removeTargetUserId) return;
    setIsRemoving(true);
    
    try {
      const res: any = await removeMember(removeTargetUserId);
      if (res.success) {
        await fetchTeamEntries();
        setShowRemoveConfirm(false);
        setRemoveTargetUserId(null);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to remove member');
    } finally {
      setIsRemoving(false);
    }
  };
  
  const handleUpdateRole = async (entry: TeamEntry) => {
    setIsSaving(true);
    try {
      const res = await updateMemberRole(entry._id, {
        role: editRole,
        designation: editDesignation,
        type: entry.type
      });
      if (res.success) {
        setEditingId(null);
        await fetchTeamEntries();
      }
    } catch (err: any) {
      alert(err.message || 'Failed to update permission');
    } finally {
      setIsSaving(false);
    }
  };

  const filteredEntries = useMemo(() => {
    const query = searchQuery.toLowerCase();
    const tabFiltered = entries.filter((entry) => {
      if (activeTab === 'TEAM') return entry.status === 'ACTIVE';
      if (activeTab === 'INVITES') return entry.status === 'PENDING';
      return true;
    });

    return tabFiltered.filter((entry) => {
      const fullName = `${entry.firstName} ${entry.lastName}`.trim().toLowerCase();
      const designationMatch = entry.designation?.toLowerCase().includes(query);
      return fullName.includes(query) || entry.email.toLowerCase().includes(query) || designationMatch;
    });
  }, [entries, searchQuery, activeTab]);

  const getRoleIcon = (role: string) => {
    switch (role.toUpperCase()) {
      case 'ADMIN':
        return <Crown className="w-3.5 h-3.5 text-amber-500" />;
      case 'MEMBER':
        return <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />;
      case 'VIEWER':
        return <Shield className="w-3.5 h-3.5 text-purple-500" />;
      default:
        return <Shield className="w-3.5 h-3.5 text-slate-400" />;
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role.toUpperCase()) {
      case 'ADMIN':
        return 'bg-amber-500/10 text-amber-500 border-amber-500/40';
      case 'MEMBER':
        return 'bg-blue-500/10 text-blue-500 border-blue-500/40';
      case 'VIEWER':
        return 'bg-purple-500/10 text-purple-500 border-purple-500/40';
      default:
        return 'bg-slate-500/10 text-slate-400 border-slate-500/40';
    }
  };

  const getStatusBadge = (status: TeamEntry['status']) => {
    switch (status) {
      case 'ACTIVE':
        return 'bg-emerald-500/10 text-emerald-700 border-emerald-200/60';
      case 'PENDING':
        return 'bg-amber-500/10 text-amber-700 border-amber-200/60';
      case 'ACCEPTED':
        return 'bg-blue-500/10 text-blue-700 border-blue-200/60';
      default:
        return 'bg-slate-200/70 text-slate-700 border-slate-300/70';
    }
  };

  const domain = user?.email?.split('@')[1]?.split('.')[0];
  const domainName = domain ? domain.charAt(0).toUpperCase() + domain.slice(1) : 'Workspace';
  const orgName = (currentOrg as any)?.name || domainName;
  const activeCount = entries.filter((entry) => entry.status === 'ACTIVE').length;
  const pendingCount = entries.filter((entry) => entry.status === 'PENDING').length;


  const resolveAvatar = (url?: string, seed?: string) => {
    if (!url) {
      if (!seed) return `https://api.dicebear.com/7.x/initials/svg?seed=U`;
      return `https://api.dicebear.com/7.x/initials/svg?seed=${seed}`;
    }
    if (url.startsWith('data:') || url.startsWith('http')) return url;
    return `${import.meta.env.VITE_API_URL}${url.startsWith('/') ? '' : '/'}${url}`;
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-main text-main font-inter transition-colors">
      <Sidebar />
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <Navbar />

        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <div className="px-10 py-8 border-b border-main bg-card flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
            <div className="space-y-5 w-full lg:w-auto">
              <div className="space-y-1">
                <h1 className="text-4xl font-black text-main flex items-center gap-4 tracking-tight">
                  <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-blue-600/20">
                    <Users className="w-6 h-6" />
                  </div>
                  TEAMS
                </h1>
                <p className="text-sm text-muted font-bold uppercase tracking-[0.2em] ml-16 opacity-60">{orgName} — Members, Squads & Invitations</p>
              </div>
              
              <div className="flex items-center gap-1 p-1 bg-input border border-main rounded-xl w-fit">
                <button
                  onClick={() => setActiveTab('TEAM')}
                  className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${activeTab === 'TEAM' ? 'bg-card text-accent shadow-sm border border-main' : 'text-muted hover:text-main'}`}
                >
                  <Users className="w-3.5 h-3.5" />
                  Team Members ({activeCount})
                </button>
                <button
                  onClick={() => setActiveTab('SQUADS')}
                  className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${activeTab === 'SQUADS' ? 'bg-card text-accent shadow-sm border border-main' : 'text-muted hover:text-main'}`}
                >
                  <Briefcase className="w-3.5 h-3.5" />
                  Project Squads
                </button>
                <button
                  onClick={() => setActiveTab('INVITES')}
                  className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${activeTab === 'INVITES' ? 'bg-card text-accent shadow-sm border border-main' : 'text-muted hover:text-main'}`}
                >
                  <Clock3 className="w-3.5 h-3.5" />
                  Pending Invites ({pendingCount})
                </button>
              </div>
            </div>

            {isAdmin && (
              <button
                onClick={() => {
                  setShowInvite(!showInvite);
                  setActiveTab('INVITES');
                }}
                className="h-10 px-5 bg-[var(--accent)] text-white rounded-xl text-sm font-bold hover:opacity-90 transition shadow-lg shadow-blue-600/20 flex items-center gap-2"
              >
                <UserPlus className="w-4 h-4" /> Invite Member
              </button>
            )}
          </div>

          {showInvite && (
            <div className="p-6 bg-card border-b border-main">
              <div className="max-w-3xl border border-main rounded-2xl p-6 bg-input/30 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-5">
                   <UserPlus className="w-32 h-32 rotate-12" />
                </div>
                
                <h3 className="text-sm font-black text-main uppercase tracking-widest mb-1 flex items-center gap-2">
                   <Mail className="w-4 h-4 text-accent" /> Invite New Member
                </h3>
                <p className="text-[10px] font-bold text-muted uppercase tracking-widest mb-6 max-w-lg leading-relaxed">
                   Add a new person to your organization. They will receive an email with instructions on how to join the workspace.
                </p>

                {inviteSuccess && (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 rounded-xl text-xs font-bold mb-4 flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
                    <CheckCircle2 className="w-4 h-4" /> {inviteSuccess}
                  </div>
                )}
                {inviteError && (
                  <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-600 rounded-xl text-xs font-bold mb-4 flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
                    <AlertCircle className="w-4 h-4" /> {inviteError}
                  </div>
                )}

                <form onSubmit={handleInvite} className="flex flex-col md:flex-row items-end gap-3 relative z-10 w-full">
                  <div className="flex-1 w-full relative">
                    <label className="text-[10px] font-black uppercase tracking-widest text-muted mb-1.5 block">Business Email</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="email"
                        placeholder="e.g. alex@company.com"
                        className="w-full pl-9 pr-3 h-10 bg-card border border-main rounded-xl text-sm text-main focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/5 transition-all font-semibold"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="flex-1 w-full relative">
                    <label className="text-[10px] font-black uppercase tracking-widest text-muted mb-1.5 block">Job Title / Designation</label>
                    <div className="relative">
                      <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        placeholder="e.g. Product Manager"
                        className="w-full pl-9 pr-3 h-10 bg-card border border-main rounded-xl text-sm text-main focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/5 transition-all font-semibold"
                        value={inviteDesignation}
                        onChange={(e) => setInviteDesignation(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="w-full md:w-[140px] relative">
                    <label className="text-[10px] font-black uppercase tracking-widest text-muted mb-1.5 block">Role</label>
                    <div className="relative">
                      <select
                        value={inviteRole}
                        onChange={(e) => setInviteRole(e.target.value)}
                        className="w-full px-3 h-10 bg-card border border-main rounded-xl text-xs text-main focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/5 appearance-none cursor-pointer font-bold"
                      >
                        <option value="MEMBER">Member</option>
                        <option value="ADMIN">Admin</option>
                        <option value="VIEWER">Viewer</option>
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted pointer-events-none" />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 w-full md:w-auto">
                    <button
                      type="submit"
                      disabled={inviting || !inviteEmail.trim() || !inviteDesignation.trim()}
                      className="h-10 px-6 bg-accent text-white rounded-xl text-[11px] font-black uppercase tracking-widest hover:bg-accent/90 shadow-xl shadow-accent/20 transition-all disabled:opacity-50 flex-1 md:flex-none flex items-center justify-center gap-2 group hover:-translate-y-0.5"
                    >
                      {inviting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Send Invite'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowInvite(false)}
                      className="h-10 w-10 flex items-center justify-center border border-main text-muted rounded-xl hover:text-red-500 hover:bg-red-500/10 hover:border-red-500/20 transition-all"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </form>
                
                <div className="mt-4 flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 w-fit px-2.5 py-1.5 rounded-lg">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span className="text-[9px] font-black uppercase tracking-wider">Please use a business email address. Personal emails may be rejected.</span>
                </div>
              </div>
            </div>
          )}

          {!showInvite && (
            <div className="px-6 py-2 border-b border-main bg-card">
              <div className="relative max-w-xs w-full">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted" />
                <input
                  className="w-full pl-8 pr-2 h-8 bg-input border border-main rounded-lg text-xs text-main focus:outline-none focus:border-[var(--accent)] placeholder-[var(--text-muted)]"
                  placeholder="Search members..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="p-6">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3">
                <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
                <p className="text-xs font-black uppercase tracking-widest text-muted">Loading team members...</p>
              </div>
            ) : activeTab === 'SQUADS' ? (
              <ProjectSquadsManager />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
                {filteredEntries.map((entry) => {
                  const displayName = `${entry.firstName} ${entry.lastName}`.trim() || entry.email;
                  return (
                    <div
                      key={entry._id}
                      className="bg-card border border-main rounded-xl p-4 hover:border-[var(--accent)]/40 hover:shadow-sm transition-all group"
                    >
                      <div className="flex items-start gap-3">
                        <div className={`w-10 h-10 rounded-xl overflow-hidden flex items-center justify-center text-white font-bold text-sm shrink-0 border border-main bg-card`}>
                          <img src={resolveAvatar(entry.avatarUrl, entry.firstName)} alt="" className="w-full h-full object-cover" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <h3 className="text-sm font-bold text-main truncate group-hover:text-[var(--accent)] transition-colors flex items-center gap-2">
                                {displayName}
                                {entry._id === user?._id && <span className="text-[10px] bg-accent/10 text-accent px-1.5 py-0.5 rounded-md font-black italic">YOU</span>}
                              </h3>
                              <p className="text-xs text-muted truncate mt-0.5">{entry.email}</p>
                              
                              {editingId === entry._id ? (
                                <div className="mt-2 space-y-2 animate-in fade-in slide-in-from-top-1">
                                  <input
                                    className="w-full px-2 py-1 bg-input border border-main rounded-md text-[11px] text-main focus:outline-none focus:border-[var(--accent)]"
                                    value={editDesignation}
                                    placeholder="Designation"
                                    onChange={(e) => setEditDesignation(e.target.value)}
                                  />
                                  <div className="flex items-center gap-2">
                                    <select
                                      className="flex-1 px-2 py-1 bg-input border border-main rounded-md text-[11px] text-main focus:outline-none focus:border-[var(--accent)]"
                                      value={editRole}
                                      onChange={(e) => setEditRole(e.target.value)}
                                    >
                                      <option value="MEMBER">Member</option>
                                      <option value="ADMIN">Admin</option>
                                      <option value="VIEWER">Viewer</option>
                                    </select>
                                    <button
                                      disabled={isSaving}
                                      onClick={() => handleUpdateRole(entry)}
                                      className="px-2 py-1 bg-blue-600 text-white rounded-md text-[10px] font-bold hover:bg-blue-700 disabled:opacity-50"
                                    >
                                      {isSaving ? '...' : 'Save'}
                                    </button>
                                    <button
                                      onClick={() => setEditingId(null)}
                                      className="px-2 py-1 bg-input border border-main text-muted rounded-md text-[10px] font-bold"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  {entry.designation && (
                                    <p className="text-[11px] text-[var(--accent)] font-bold mt-1.5 flex items-center gap-1.5">
                                      <Briefcase className="w-3 h-3" />
                                      {entry.designation}
                                    </p>
                                  )}
                                </>
                              )}
                            </div>
                            
                            <div className="flex flex-col items-end gap-2 shrink-0">
                               <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border ${getStatusBadge(entry.status)}`}>
                                 {entry.status === 'PENDING' ? <Clock3 className="w-3 h-3" /> : <ShieldCheck className="w-3 h-3" />}
                                 {entry.status}
                               </div>
                               
                               <div className="flex items-center gap-1">
                                  {isAdmin && entry._id !== user?._id && (
                                    <>
                                      <button
                                        onClick={() => {
                                          setEditingId(entry._id);
                                          setEditRole(entry.role);
                                          setEditDesignation(entry.designation || '');
                                        }}
                                        className="p-1 px-1.5 text-slate-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all"
                                        title="Edit Permission"
                                      >
                                        <Shield className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        onClick={() => handleRemoveMemberClick(entry._id)}
                                        className="p-1 px-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                        title="Remove Member"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                               </div>
                            </div>
                          </div>

                          <div className="mt-4 pt-3 border-t border-main/50 flex flex-wrap items-center justify-between gap-2">
                            <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border ${getRoleBadge(entry.role)}`}>
                              {getRoleIcon(entry.role)}
                              {entry.role}
                            </div>

                            {entry.status === 'PENDING' && (
                              <div className="text-[11px] text-muted flex items-center gap-1.5">
                                <Clock3 className="w-3 h-3" />
                                {formatDistanceToNow(new Date(entry.invitedAt || entry.expiresAt || Date.now()), { addSuffix: true })}
                              </div>
                            )}

                            {entry.status === 'ACTIVE' && (
                              <div className="text-[10px] text-emerald-600 font-bold uppercase tracking-[0.1em]">Authenticated</div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {filteredEntries.length === 0 && (
                  <div className="col-span-full py-20 flex flex-col items-center justify-center text-center gap-4 opacity-50 bg-card/30 border border-dashed border-main rounded-3xl">
                    <Users className="w-12 h-12 text-muted" />
                    <div>
                      <h3 className="text-sm font-black uppercase tracking-widest text-main">No Team Records Found</h3>
                      <p className="text-[10px] font-bold uppercase text-muted mt-1">Try adjusting your filters or invite a new member.</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      <ConfirmationModal
        isOpen={showRemoveConfirm}
        onClose={() => setShowRemoveConfirm(false)}
        onConfirm={confirmRemoveMember}
        loading={isRemoving}
        title="Remove Team Member?"
        message="This will permanently revoke their access to this organization and all associated projects. This action cannot be undone."
        confirmText="Confirm Removal"
        cancelText="Keep Member"
        type="danger"
      />
    </div>
  );
}

const ProjectSquadsManager = () => {
  const { currentOrg } = useAuthStore();
  const [projects, setProjects] = useState<any[]>([]);
  const [selectedProject, setSelectedProject] = useState<any>(null);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProjectsList = async () => {
      const orgId = typeof currentOrg === 'string' ? currentOrg : (currentOrg as any)?._id;
      if (!orgId) return;
      try {
        const res: any = await api.get(`/projects?organizationId=${orgId}`);
        if (res.success) {
          setProjects(res.data || []);
        }
      } finally {
        setLoading(false);
      }
    };
    fetchProjectsList();
  }, [currentOrg]);

  if (loading) return (
    <div className="flex justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {projects.map((p) => (
          <div 
            key={p._id} 
            className="bg-card border border-main rounded-[24px] p-6 hover:border-blue-500/50 transition-all group flex flex-col justify-between h-[230px] relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                <Briefcase className="w-24 h-24 rotate-12" />
            </div>
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center text-white font-black text-xl italic uppercase shadow-lg shadow-blue-600/20">
                  {p.name[0]}
                </div>
                <div className="text-[10px] font-black uppercase text-blue-500 bg-blue-500/10 px-3 py-1 rounded-full border border-blue-500/20 italic tracking-widest">
                  {p.members?.length || 0} MEMBERS
                </div>
              </div>
              <h3 className="text-lg font-black text-main uppercase tracking-tight mb-2 group-hover:text-blue-500 transition-colors uppercase italic truncate">{p.name}</h3>
              <p className="text-[10px] text-muted font-bold line-clamp-2 uppercase tracking-tight opacity-60 mb-4">{p.description || 'No description.'}</p>
            </div>
            
            <button
              onClick={() => { setSelectedProject(p); setShowModal(true); }}
              className="w-full h-11 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 shadow-xl shadow-blue-600/30 transition-all flex items-center justify-center gap-2 group-hover:scale-[1.02] active:scale-95"
            >
              <ShieldCheck className="w-4 h-4" />
              Manage Team
            </button>
          </div>
        ))}
      </div>

      {projects.length === 0 && (
        <div className="py-20 flex flex-col items-center justify-center text-center gap-4 opacity-50 bg-card/30 border border-dashed border-main rounded-3xl">
          <Briefcase className="w-12 h-12 text-muted" />
          <div>
             <h3 className="text-sm font-black uppercase tracking-widest">No Projects Yet</h3>
             <p className="text-[10px] font-bold uppercase">Create a project to start building teams.</p>
          </div>
        </div>
      )}
      
      {selectedProject && (
        <ProjectTeamsModal 
          isOpen={showModal} 
          onClose={() => setShowModal(false)} 
          projectId={selectedProject._id} 
          projectName={selectedProject.name} 
        />
      )}
    </div>
  );
};

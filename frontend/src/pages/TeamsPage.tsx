import { useEffect, useMemo, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Sidebar } from '../modules/dashboard/Sidebar';
import { Navbar } from '../modules/dashboard/Navbar';
import { useAuthStore } from '../store/authStore';
import { getMembers, removeMember, updateMemberRole } from '../services/organization.service';
import { sendInvite } from '../services/invite.service';
import { getSocket } from '../services/socket';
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
  const [activeTab, setActiveTab] = useState<'TEAM' | 'INVITES'>('TEAM');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRole, setEditRole] = useState('');
  const [editDesignation, setEditDesignation] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [removeTargetUserId, setRemoveTargetUserId] = useState<string | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);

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
    if (!inviteEmail.trim() || !inviteDesignation.trim()) return;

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

  const currentOrgId = typeof currentOrg === 'string' ? currentOrg : currentOrg?._id;
  const isAdmin = user?.memberships?.find(m => m.organizationId === currentOrgId)?.role === 'ADMIN';

  return (
    <div className="flex h-screen w-full overflow-hidden bg-main text-main font-inter transition-colors">
      <Sidebar />
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <Navbar />

        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <div className="px-6 py-5 border-b border-main bg-card flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div className="space-y-4 w-full lg:w-auto">
              <div>
                <h1 className="text-xl font-bold text-main">Teams</h1>
                <p className="text-muted text-sm mt-0.5">{orgName} workspace members and invitations</p>
              </div>
              
              <div className="flex items-center gap-1 p-1 bg-input border border-main rounded-xl w-fit">
                <button
                  onClick={() => setActiveTab('TEAM')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${activeTab === 'TEAM' ? 'bg-card text-[var(--accent)] shadow-sm' : 'text-muted hover:text-main'}`}
                >
                  <Users className="w-4 h-4" />
                  My Team ({activeCount})
                </button>
                <button
                  onClick={() => setActiveTab('INVITES')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${activeTab === 'INVITES' ? 'bg-card text-[var(--accent)] shadow-sm' : 'text-muted hover:text-main'}`}
                >
                  <Clock3 className="w-4 h-4" />
                  Invitations ({pendingCount})
                </button>
              </div>
            </div>

            <button
              onClick={() => {
                setShowInvite(!showInvite);
                setActiveTab('INVITES');
              }}
              className="h-10 px-5 bg-[var(--accent)] text-white rounded-xl text-sm font-bold hover:opacity-90 transition shadow-lg shadow-blue-600/20 flex items-center gap-2"
            >
              <UserPlus className="w-4 h-4" /> Invite Member
            </button>
          </div>

          {showInvite && (
            <div className="px-6 py-3 border-b border-main bg-card">
              {inviteSuccess && (
                <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 rounded-lg text-xs font-semibold mb-2 flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {inviteSuccess}
                </div>
              )}
              {inviteError && (
                <div className="p-2 bg-red-500/10 border border-red-500/20 text-red-600 rounded-lg text-xs font-semibold mb-2 flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5" /> {inviteError}
                </div>
              )}

              <form onSubmit={handleInvite} className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Mail className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted" />
                  <input
                    type="email"
                    placeholder="Business email"
                    className="w-full pl-8 pr-2 h-9 bg-input border border-main rounded-lg text-xs text-main focus:outline-none focus:border-[var(--accent)]"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="relative flex-1 min-w-[180px]">
                  <Briefcase className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted" />
                  <input
                    type="text"
                    placeholder="Designation"
                    className="w-full pl-8 pr-2 h-9 bg-input border border-main rounded-lg text-xs text-main focus:outline-none focus:border-[var(--accent)]"
                    value={inviteDesignation}
                    onChange={(e) => setInviteDesignation(e.target.value)}
                    required
                  />
                </div>

                <div className="relative w-[120px]">
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    className="w-full px-2 h-9 bg-input border border-main rounded-lg text-xs text-main focus:outline-none focus:border-[var(--accent)] appearance-none cursor-pointer"
                  >
                    <option value="MEMBER">Member</option>
                    <option value="ADMIN">Admin</option>
                    <option value="VIEWER">Viewer</option>
                  </select>
                  <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-muted pointer-events-none" />
                </div>

                <button
                  type="submit"
                  disabled={inviting || !inviteEmail.trim() || !inviteDesignation.trim()}
                  className="h-9 px-4 bg-[var(--accent)] text-white rounded-lg text-xs font-bold hover:opacity-90 transition disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {inviting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Send'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowInvite(false)}
                  className="h-9 w-9 flex items-center justify-center bg-input border border-main text-muted rounded-lg hover:text-red-500 transition"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </form>
              
              <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-2 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                Please use a business email address. Personal emails (gmail, yahoo, etc.) may not be accepted.
              </p>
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
                <Loader2 className="w-6 h-6 animate-spin text-[var(--accent)]" />
                <p className="text-sm text-muted">Loading team...</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
                {filteredEntries.map((entry) => {
                  const displayName = `${entry.firstName} ${entry.lastName}`.trim() || entry.email;
                  const initials = entry.firstName && entry.lastName
                    ? `${entry.firstName[0]}${entry.lastName[0]}`
                    : entry.email.slice(0, 2).toUpperCase();

                  return (
                    <div
                      key={entry._id}
                      className="bg-card border border-main rounded-xl p-4 hover:border-[var(--accent)]/40 hover:shadow-sm transition-all group"
                    >
                      <div className="flex items-start gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0 ${entry.status === 'PENDING' ? 'bg-amber-500' : 'bg-accent'}`}>
                          {initials}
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
                  <div className="col-span-full py-16 flex flex-col items-center justify-center gap-3">
                    <Users className="w-10 h-10 text-[var(--border-main)]" />
                    <p className="text-sm text-muted font-medium">No team records found</p>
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

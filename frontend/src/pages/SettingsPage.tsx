import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Sidebar } from '../modules/dashboard/Sidebar';
import { Navbar } from '../modules/dashboard/Navbar';
import { useAuthStore } from '../store/authStore';
import { updateProfile, updatePassword, updateAvatarService } from '../services/user.service';
import { chatAuthSync } from '../services/chatAuthSync';
import { useMetadataStore } from '../store/metadataStore';
import { useUIStore } from '../store/uiStore';
import { AvatarPicker } from '../modules/profile/AvatarPicker';
import { usePermissions } from '../hooks/usePermissions';
import {
  Settings as SettingsIcon,
  User,
  Bell,
  Shield,
  LogOut,
  ChevronRight,
  Building2,
  Plus,
  Trash2,
  Layout,
  Layers,
  Flag,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Camera,
  Volume2,
  VolumeX
} from 'lucide-react';
import { cn } from '../utils/cn';

export default function SettingsPage() {
  const { user, logout, updateUser } = useAuthStore();
  const { priorities, scopes, statuses, fetchMetadata, createMetadata, deleteMetadata, isLoading: isMetadataLoading } = useMetadataStore();
  const { soundEnabled, setSoundEnabled } = useUIStore();
  const [activeTab, setActiveTab] = useState('profile');
  
  // Workspace management state
  const [newMetaName, setNewMetaName] = useState('');
  const [newMetaLabel, setNewMetaLabel] = useState('');
  const [newMetaType, setNewMetaType] = useState<'PRIORITY' | 'SCOPE' | 'STATUS'>('STATUS');
  const [isAddingMeta, setIsAddingMeta] = useState(false);
  const [notifications, setNotifications] = useState({
    ticketAssigned: true,
    checklistAssigned: true,
    mentions: true,
    overdue: true,
  });

  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState('');
  const [profileError, setProfileError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [securityLoading, setSecurityLoading] = useState(false);
  const [securitySuccess, setSecuritySuccess] = useState('');
  const [securityError, setSecurityError] = useState('');

  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [avatarLoading, setAvatarLoading] = useState(false);

  const handleProfileUpdate = async () => {
    setProfileLoading(true);
    setProfileError('');
    setProfileSuccess('');
    try {
      const res: any = await updateProfile({ firstName, lastName });
      if (res.success) {
        updateUser(res.data);
        setProfileSuccess('Profile updated successfully');
        setTimeout(() => setProfileSuccess(''), 3000);
      }
    } catch (err: any) {
      setProfileError(err.message || 'Failed to update profile');
    } finally {
      setProfileLoading(false);
    }
  };

  const handlePasswordUpdate = async () => {
    if (newPassword !== confirmPassword) {
      setSecurityError('Passwords do not match');
      return;
    }
    setSecurityLoading(true);
    setSecurityError('');
    setSecuritySuccess('');
    try {
      const res: any = await updatePassword({ currentPassword, newPassword });
      if (res.success) {
        if (user?._id && user?.email) {
          await chatAuthSync.syncLocalKeyAfterPasswordChange({
            userId: user._id,
            email: user.email,
            newPassword
          });
        }
        setSecuritySuccess('Password updated successfully');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setTimeout(() => setSecuritySuccess(''), 3000);
      }
    } catch (err: any) {
      setSecurityError(err.message || 'Failed to update password');
    } finally {
      setSecurityLoading(false);
    }
  };

  const handleAvatarSelect = async (avatarUrl: string | null) => {
    setAvatarLoading(true);
    setProfileError('');
    try {
      const res: any = await updateAvatarService(avatarUrl);
      if (res.success) {
        updateUser(res.data);
        setProfileSuccess('Avatar updated successfully');
        setShowAvatarPicker(false);
      }
    } catch (err: any) {
      setProfileError(err.message || 'Failed to update avatar');
    } finally {
      setAvatarLoading(false);
    }
  };

  const { isAdmin } = usePermissions();

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'security', label: 'Security', icon: Shield },
    ...(isAdmin ? [{ id: 'workspace', label: 'Workspace', icon: Building2 }] : []),
  ];

  useEffect(() => {
    if (activeTab === 'workspace' && !isMetadataLoading && priorities.length === 0) {
      fetchMetadata();
    }
  }, [activeTab]);

  const handleCreateMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMetaName || !newMetaLabel) return;
    setIsAddingMeta(true);
    await createMetadata({
      name: newMetaName.toUpperCase().replace(/\s+/g, '_'),
      label: newMetaLabel,
      type: newMetaType,
      order: (newMetaType === 'PRIORITY' ? priorities : newMetaType === 'SCOPE' ? scopes : statuses).length
    });
    setNewMetaName('');
    setNewMetaLabel('');
    setIsAddingMeta(false);
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-main text-main">
      <Sidebar />
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <Navbar />

        <div className="flex-1 overflow-y-auto custom-scrollbar p-8">
          {/* Header */}
          <div className="flex items-center gap-4 mb-8">
            <div className="w-12 h-12 bg-input border border-main rounded-2xl flex items-center justify-center">
              <SettingsIcon className="w-6 h-6 text-[var(--accent)]" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-main tracking-tight">Settings</h1>
              <p className="text-sm text-muted">Manage your account and preferences</p>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row gap-8">
            {/* Sidebar Tabs */}
            <div className="lg:w-64 space-y-1">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                  "w-full flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 group relative",
                  activeTab === tab.id 
                    ? "bg-accent/10 text-accent border border-accent/20" 
                    : "text-main/70 hover:bg-accent-hover hover:text-accent transition-all duration-200"
                )}
                >
                  <tab.icon className={`w-4 h-4 ${activeTab === tab.id ? 'text-accent' : 'text-muted'}`} />
                  {tab.label}
                  <ChevronRight className="w-3.5 h-3.5 ml-auto opacity-40" />
                </button>
              ))}

              <div className="pt-4 mt-4 border-t border-main">
                <button 
                  onClick={logout}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-500 hover:bg-red-500/10 transition-all text-sm mb-2"
                >
                  <LogOut className="w-4 h-4" />
                  Log Out
                </button>

                <div className="px-4 py-2">
                  <Link 
                    to="/legal" 
                    className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-muted hover:text-accent transition-colors"
                  >
                    <Shield className="w-3 h-3" />
                    Privacy & Terms
                  </Link>
                </div>
              </div>
            </div>

            {/* Content */}
            <div className="flex-1">
              {activeTab === 'profile' && (
                <div className="bg-card border border-main rounded-2xl p-8 space-y-6">
                  <h2 className="text-lg font-bold text-main">Profile Settings</h2>

                  {profileSuccess && (
                    <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 rounded-xl text-sm font-semibold flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5" /> {profileSuccess}
                    </div>
                  )}
                  {profileError && (
                    <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-600 rounded-xl text-sm font-semibold flex items-center gap-3">
                      <AlertCircle className="w-5 h-5" /> {profileError}
                    </div>
                  )}

                  <div className="flex items-center gap-6 pb-6 border-b border-main group relative">
                    <div className="relative group/avatar">
                      {user?.avatarUrl ? (
                        <div className="w-24 h-24 rounded-3xl border border-main overflow-hidden bg-card shadow-xl shadow-blue-500/10 transition-transform group-hover/avatar:scale-105 duration-300 relative">
                          {avatarLoading ? (
                            <div className="absolute inset-0 bg-card/60 backdrop-blur-sm flex items-center justify-center z-10">
                              <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                            </div>
                          ) : (
                            <img src={user.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                          )}
                        </div>
                      ) : (
                        <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-[#005bc4] to-[#4388fd] flex items-center justify-center text-white text-3xl font-black shadow-xl shadow-blue-600/20 transition-transform group-hover/avatar:scale-105 duration-300 relative overflow-hidden text-center">
                          {avatarLoading ? (
                            <div className="absolute inset-0 bg-card/60 backdrop-blur-sm flex items-center justify-center z-10">
                              <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                            </div>
                          ) : (
                            <span>{user?.firstName?.[0]}{user?.lastName?.[0]}</span>
                          )}
                        </div>
                      )}
                      <button 
                        onClick={() => setShowAvatarPicker(true)}
                        className="absolute -bottom-2 -right-2 p-2 bg-card border border-main rounded-xl shadow-xl hover:bg-input transition-all text-blue-500 z-10"
                        title="Change Avatar"
                      >
                         <Camera className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <h3 className="text-xl font-black text-main tracking-tight">{user?.firstName} {user?.lastName}</h3>
                        <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-500 text-[9px] font-black rounded-lg border border-emerald-500/20 uppercase tracking-widest">
                          Active Account
                        </span>
                      </div>
                      <p className="text-xs font-bold text-muted mt-0.5">{user?.email}</p>
                      <div className="flex items-center gap-2 mt-3">
                        <span className="px-2 py-1 bg-blue-600/10 text-blue-600 text-[10px] font-bold border border-blue-500/20 rounded-lg">
                          Role: {user?.memberships?.[0]?.role || 'MEMBER'}
                        </span>
                        {user?.memberships?.[0]?.designation && (
                          <span className="px-2 py-1 bg-card text-muted text-[10px] font-bold border border-main rounded-lg">
                            {user.memberships[0].designation}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted">First Name</label>
                      <input
                        className="w-full px-4 py-3 bg-input border border-main rounded-xl text-sm text-main focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted">Last Name</label>
                      <input
                        className="w-full px-4 py-3 bg-input border border-main rounded-xl text-sm text-main focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-muted">Email Address</label>
                    <input
                      className="w-full px-4 py-3 bg-input border border-main rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20 text-muted"
                      value={user?.email || ''}
                      disabled
                    />
                  </div>

                  <button 
                    onClick={handleProfileUpdate}
                    disabled={profileLoading}
                    className="flex items-center gap-2 px-6 py-3 bg-[var(--accent)] text-white rounded-xl text-sm font-bold hover:opacity-90 transition-all shadow-lg shadow-blue-600/20 disabled:opacity-50"
                  >
                    {profileLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Changes'}
                  </button>
                </div>
              )}

              {activeTab === 'notifications' && (
                <div className="bg-card border border-main rounded-2xl p-8 space-y-6">
                  <div className="flex items-center gap-3">
                    <Bell className="w-5 h-5 text-[var(--accent)]" />
                    <h2 className="text-lg font-bold text-main tracking-tight">Notification Preferences</h2>
                  </div>

                  {/* Sound Notifications Toggle */}
                  <div className="flex items-center justify-between p-4 bg-input rounded-xl border border-main">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${soundEnabled ? 'bg-blue-500/10 text-blue-500' : 'bg-slate-200 dark:bg-slate-800 text-muted'}`}>
                        {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-main">Notification Tones</h4>
                        <p className="text-xs text-muted mt-0.5">Play a sound when a ticket reminder or notification arrives</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setSoundEnabled(!soundEnabled)}
                      className={`w-12 h-7 rounded-full transition-all ${
                        soundEnabled ? 'bg-[var(--accent)]' : 'bg-[var(--border-main)]'
                      } relative`}
                    >
                      <div className={`w-5 h-5 bg-white rounded-full shadow-sm absolute top-1 transition-all ${
                        soundEnabled ? 'right-1' : 'left-1'
                      }`} />
                    </button>
                  </div>

                  <div className="pt-4 border-t border-main space-y-3">
                    <p className="text-[10px] font-black text-muted uppercase tracking-widest pl-1">Email & In-App Alerts</p>
                    {[
                      { key: 'ticketAssigned', label: 'Ticket Assigned', desc: 'Get notified when a ticket is assigned to you' },
                      { key: 'checklistAssigned', label: 'Checklist Assigned', desc: 'Get notified when a checklist item is assigned' },
                      { key: 'mentions', label: 'Mentions', desc: 'Get notified when someone mentions you' },
                      { key: 'overdue', label: 'Overdue Reminders', desc: 'Get reminded about overdue tickets (24h before)' },
                    ].map((item) => (
                      <div key={item.key} className="flex items-center justify-between p-4 bg-input border border-main rounded-2xl hover:border-accent/30 hover:bg-accent-hover transition-all group shadow-sm">
                        <div>
                          <h4 className="text-sm font-black uppercase tracking-tight text-main group-hover:text-accent transition-colors">{item.label}</h4>
                          <p className="text-[11px] font-bold text-muted mt-1 uppercase tracking-widest">{item.desc}</p>
                        </div>
                        <button
                          onClick={() => setNotifications(prev => ({ ...prev, [item.key]: !prev[item.key as keyof typeof prev] }))}
                          className={`w-12 h-7 rounded-full transition-all ${
                            notifications[item.key as keyof typeof notifications] ? 'bg-accent' : 'bg-muted/20'
                          } relative p-1 shadow-inner`}
                        >
                          <div className={`w-5 h-5 bg-white rounded-full shadow-lg transition-all ${
                            notifications[item.key as keyof typeof notifications] ? 'translate-x-5' : 'translate-x-0'
                          }`} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'security' && (
                <div className="bg-card border border-main rounded-2xl p-8 space-y-6">
                  <h2 className="text-lg font-bold text-main">Security Settings</h2>

                  {securitySuccess && (
                    <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 rounded-xl text-sm font-semibold flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5" /> {securitySuccess}
                    </div>
                  )}
                  {securityError && (
                    <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-600 rounded-xl text-sm font-semibold flex items-center gap-3">
                      <AlertCircle className="w-5 h-5" /> {securityError}
                    </div>
                  )}

                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted">Current Password</label>
                      <input 
                        type="password" 
                        className="w-full px-4 py-3 bg-input border border-main rounded-xl text-sm text-main focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20" 
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted">New Password</label>
                      <input 
                        type="password" 
                        className="w-full px-4 py-3 bg-input border border-main rounded-xl text-sm text-main focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20" 
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted">Confirm New Password</label>
                      <input 
                        type="password" 
                        className="w-full px-4 py-3 bg-input border border-main rounded-xl text-sm text-main focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20" 
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                      />
                    </div>
                  </div>

                  <button 
                    onClick={handlePasswordUpdate}
                    disabled={securityLoading}
                    className="flex items-center gap-2 px-6 py-3 bg-[var(--accent)] text-white rounded-xl text-sm font-bold hover:opacity-90 transition-all shadow-lg shadow-blue-600/20 disabled:opacity-50"
                  >
                    {securityLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Update Password'}
                  </button>
                </div>
              )}


              {activeTab === 'workspace' && isAdmin && (
                <div className="space-y-8">
                  {/* Create New Metadata */}
                  <div className="bg-card border border-main rounded-2xl p-8 shadow-sm">
                    <div className="flex items-center gap-3 mb-6">
                      <Plus className="w-5 h-5 text-[var(--accent)]" />
                      <h2 className="text-lg font-bold text-main tracking-tight">Add New Configuration</h2>
                    </div>

                    <form onSubmit={handleCreateMeta} className="grid grid-cols-1 md:grid-cols-[1fr,1fr,160px,auto] gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-muted uppercase tracking-widest">Identifier (e.g. IN_PROGRESS)</label>
                        <input
                          type="text"
                          className="w-full px-4 py-3 bg-input border border-main rounded-xl text-sm text-main focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/10"
                          value={newMetaName}
                          onChange={(e) => setNewMetaName(e.target.value.toUpperCase())}
                          placeholder="IDENTIFIER"
                          required
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-muted uppercase tracking-widest">Display Label (e.g. In Progress)</label>
                        <input
                          type="text"
                          className="w-full px-4 py-3 bg-input border border-main rounded-xl text-sm text-main focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/10"
                          value={newMetaLabel}
                          onChange={(e) => setNewMetaLabel(e.target.value)}
                          placeholder="Display Name"
                          required
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-muted uppercase tracking-widest">Category</label>
                        <select
                          className="w-full px-4 py-3 bg-input border border-main rounded-xl text-sm text-main focus:outline-none appearance-none cursor-pointer"
                          value={newMetaType}
                          onChange={(e: any) => setNewMetaType(e.target.value)}
                        >
                          <option value="STATUS">Status / Column</option>
                          <option value="PRIORITY">Priority</option>
                          <option value="SCOPE">Scope</option>
                        </select>
                      </div>
                      <div className="flex items-end">
                        <button
                          type="submit"
                          disabled={isAddingMeta || !newMetaName || !newMetaLabel}
                          className="h-[46px] px-8 bg-[var(--accent)] text-white rounded-xl text-sm font-bold hover:opacity-90 transition-all shadow-lg shadow-blue-600/20 disabled:opacity-50"
                        >
                          {isAddingMeta ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Add Item'}
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* Columns / Statuses */}
                  <div className="bg-card border border-main rounded-2xl overflow-hidden shadow-sm">
                    <div className="px-6 py-4 bg-input border-b border-main flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Layout className="w-4 h-4 text-emerald-500" />
                        <h3 className="text-sm font-bold text-main">Workflow Statuses ({statuses.length})</h3>
                      </div>
                    </div>
                    <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {statuses.map((s) => (
                        <div key={s._id} className="group relative flex items-center justify-between p-4 bg-main/50 border border-main rounded-xl hover:border-[var(--accent)]/30 transition-all">
                          <div>
                            <p className="text-sm font-bold text-main">{s.label}</p>
                            <p className="text-[10px] text-muted font-bold uppercase tracking-widest">{s.name}</p>
                          </div>
                          <button
                            onClick={() => deleteMetadata(s._id)}
                            className="p-2 text-muted hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Priorities & Scopes Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="bg-card border border-main rounded-2xl overflow-hidden shadow-sm">
                      <div className="px-6 py-4 bg-input border-b border-main flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Flag className="w-4 h-4 text-amber-500" />
                          <h3 className="text-sm font-bold text-main">Priorities</h3>
                        </div>
                      </div>
                      <div className="p-4 space-y-2">
                        {priorities.map((p) => (
                          <div key={p._id} className="group flex items-center justify-between p-3.5 bg-input/40 border-l-4 border-l-amber-500 border-main rounded-xl hover:bg-input hover:shadow-lg hover:shadow-amber-500/5 transition-all animate-in fade-in slide-in-from-left-2 duration-300">
                            <div className="flex items-center gap-3">
                               <div className="w-1.5 h-1.5 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]" />
                               <span className="text-sm font-black text-main tracking-tight uppercase">{p.label}</span>
                            </div>
                            <button
                              onClick={() => deleteMetadata(p._id)}
                              className="p-2 text-muted/40 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                              title="Delete Priority"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-card border border-main rounded-2xl overflow-hidden shadow-sm">
                      <div className="px-6 py-4 bg-input border-b border-main flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Layers className="w-4 h-4 text-blue-500" />
                          <h3 className="text-sm font-bold text-main">Scopes</h3>
                        </div>
                      </div>
                      <div className="p-4 space-y-2">
                        {scopes.map((s) => (
                          <div key={s._id} className="group flex items-center justify-between p-3.5 bg-input/40 border-l-4 border-l-blue-500 border-main rounded-xl hover:bg-input hover:shadow-lg hover:shadow-blue-500/5 transition-all animate-in fade-in slide-in-from-right-2 duration-300">
                             <div className="flex items-center gap-3">
                               <div className="w-1.5 h-1.5 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
                               <span className="text-sm font-black text-main tracking-tight uppercase">{s.label}</span>
                             </div>
                            <button
                              onClick={() => deleteMetadata(s._id)}
                              className="p-2 text-muted/40 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                              title="Delete Scope"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {showAvatarPicker && (
        <AvatarPicker 
          currentAvatar={user?.avatarUrl}
          onSelect={handleAvatarSelect}
          onClose={() => setShowAvatarPicker(false)}
          error={profileError}
        />
      )}
    </div>
  );
}

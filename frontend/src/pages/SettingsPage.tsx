import { useState } from 'react';
import { Sidebar } from '../modules/dashboard/Sidebar';
import { Navbar } from '../modules/dashboard/Navbar';
import { useAuthStore } from '../store/authStore';
import {
  Settings as SettingsIcon,
  User,
  Bell,
  Shield,
  Palette,
  LogOut,
  ChevronRight,
  Moon,
  Sun,
  Check,
} from 'lucide-react';

export default function SettingsPage() {
  const { user, logout } = useAuthStore();
  const [activeTab, setActiveTab] = useState('profile');
  const [notifications, setNotifications] = useState({
    ticketAssigned: true,
    checklistAssigned: true,
    mentions: true,
    overdue: true,
  });

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'appearance', label: 'Appearance', icon: Palette },
  ];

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
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all text-sm ${
                    activeTab === tab.id
                      ? 'bg-[var(--accent)]/10 text-[var(--accent)] font-semibold border border-[var(--accent)]/20'
                      : 'text-muted hover:bg-input'
                  }`}
                >
                  <tab.icon className="w-4 h-4" />
                  {tab.label}
                  <ChevronRight className="w-3.5 h-3.5 ml-auto opacity-40" />
                </button>
              ))}

              <div className="pt-4 mt-4 border-t border-main">
                <button
                  onClick={logout}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-500 hover:bg-red-500/10 transition-all text-sm"
                >
                  <LogOut className="w-4 h-4" />
                  Log Out
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="flex-1">
              {activeTab === 'profile' && (
                <div className="bg-card border border-main rounded-2xl p-8 space-y-6">
                  <h2 className="text-lg font-bold text-main">Profile Settings</h2>

                  <div className="flex items-center gap-6 pb-6 border-b border-main">
                    <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#005bc4] to-[#4388fd] flex items-center justify-center text-white text-2xl font-bold shadow-xl shadow-blue-600/20">
                      {user?.firstName?.[0]}{user?.lastName?.[0]}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-main">{user?.firstName} {user?.lastName}</h3>
                      <p className="text-sm text-muted">{user?.email}</p>
                      <p className="text-xs text-[var(--accent)] font-bold uppercase tracking-wider mt-1">
                        {user?.memberships?.[0]?.role || 'ADMIN'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted">First Name</label>
                      <input
                        className="w-full px-4 py-3 bg-input border border-main rounded-xl text-sm text-main focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
                        defaultValue={user?.firstName}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted">Last Name</label>
                      <input
                        className="w-full px-4 py-3 bg-input border border-main rounded-xl text-sm text-main focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
                        defaultValue={user?.lastName}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-muted">Email Address</label>
                    <input
                      className="w-full px-4 py-3 bg-input border border-main rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20 text-muted"
                      defaultValue={user?.email}
                      disabled
                    />
                  </div>

                  <button className="px-6 py-3 bg-[var(--accent)] text-white rounded-xl text-sm font-bold hover:opacity-90 transition-all shadow-lg shadow-blue-600/20">
                    Save Changes
                  </button>
                </div>
              )}

              {activeTab === 'notifications' && (
                <div className="bg-card border border-main rounded-2xl p-8 space-y-6">
                  <h2 className="text-lg font-bold text-main">Notification Preferences</h2>

                  {[
                    { key: 'ticketAssigned', label: 'Ticket Assigned', desc: 'Get notified when a ticket is assigned to you' },
                    { key: 'checklistAssigned', label: 'Checklist Assigned', desc: 'Get notified when a checklist item is assigned' },
                    { key: 'mentions', label: 'Mentions', desc: 'Get notified when someone mentions you' },
                    { key: 'overdue', label: 'Overdue Reminders', desc: 'Get reminded about overdue tickets' },
                  ].map((item) => (
                    <div key={item.key} className="flex items-center justify-between p-4 bg-input rounded-xl border border-main">
                      <div>
                        <h4 className="text-sm font-bold text-main">{item.label}</h4>
                        <p className="text-xs text-muted mt-0.5">{item.desc}</p>
                      </div>
                      <button
                        onClick={() => setNotifications(prev => ({ ...prev, [item.key]: !prev[item.key as keyof typeof prev] }))}
                        className={`w-12 h-7 rounded-full transition-all ${
                          notifications[item.key as keyof typeof notifications] ? 'bg-[var(--accent)]' : 'bg-[var(--border-main)]'
                        } relative`}
                      >
                        <div className={`w-5 h-5 bg-white rounded-full shadow-sm absolute top-1 transition-all ${
                          notifications[item.key as keyof typeof notifications] ? 'right-1' : 'left-1'
                        }`} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'security' && (
                <div className="bg-card border border-main rounded-2xl p-8 space-y-6">
                  <h2 className="text-lg font-bold text-main">Security Settings</h2>

                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted">Current Password</label>
                      <input type="password" className="w-full px-4 py-3 bg-input border border-main rounded-xl text-sm text-main focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted">New Password</label>
                      <input type="password" className="w-full px-4 py-3 bg-input border border-main rounded-xl text-sm text-main focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted">Confirm New Password</label>
                      <input type="password" className="w-full px-4 py-3 bg-input border border-main rounded-xl text-sm text-main focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20" />
                    </div>
                  </div>

                  <button className="px-6 py-3 bg-[var(--accent)] text-white rounded-xl text-sm font-bold hover:opacity-90 transition-all shadow-lg shadow-blue-600/20">
                    Update Password
                  </button>
                </div>
              )}

              {activeTab === 'appearance' && (
                <div className="bg-card border border-main rounded-2xl p-8 space-y-6">
                  <h2 className="text-lg font-bold text-main">Appearance</h2>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-6 bg-input border-2 border-[var(--accent)] rounded-2xl text-center cursor-pointer transition-all">
                      <Sun className="w-8 h-8 text-amber-500 mx-auto mb-2" />
                      <h4 className="text-sm font-bold text-main">Light Mode</h4>
                      <div className="mt-2">
                        <Check className="w-4 h-4 text-[var(--accent)] mx-auto" />
                      </div>
                    </div>
                    <div className="p-6 bg-input border-2 border-main rounded-2xl text-center cursor-pointer transition-all hover:border-[var(--text-muted)]">
                      <Moon className="w-8 h-8 text-muted mx-auto mb-2" />
                      <h4 className="text-sm font-bold text-main">Dark Mode</h4>
                      <p className="text-[10px] text-muted mt-1">Coming soon</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

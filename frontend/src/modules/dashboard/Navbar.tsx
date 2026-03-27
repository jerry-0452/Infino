import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { getMembers as getOrgMembers } from '../../services/organization.service';
import { NotificationDropdown } from './NotificationDropdown';
import { Search, Plus, Palette, ChevronDown } from 'lucide-react';
import { useUIStore, THEMES } from '../../store/uiStore';

export const Navbar = ({ onNewTicket }: { onNewTicket?: () => void }) => {
  const user = useAuthStore(state => state.user);
  const { theme, setTheme } = useUIStore();
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const themeRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchOrgMembers = async () => {
      try {
        const res: any = await getOrgMembers();
        if (res?.success) {
          setTeamMembers(res.data);
        } else {
          if (user) setTeamMembers([user]);
        }
      } catch (err) {
        if (user) setTeamMembers([user]);
      }
    };
    if (user) fetchOrgMembers();
  }, [user]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (themeRef.current && !themeRef.current.contains(e.target as Node)) {
        setShowThemePicker(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const currentTheme = THEMES.find(t => t.id === theme) || THEMES[0];

  const navigate = useNavigate();
  const [search, setSearch] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!search.trim()) return;
    navigate(`/tickets?search=${encodeURIComponent(search.trim())}`);
  };

  return (
    <header className="h-14 bg-card border-b border-main flex items-center justify-between px-6 z-30 sticky top-0 font-inter transition-colors duration-300">
      
      <div className="flex-1" />

      {/* Search */}
      <form onSubmit={handleSearch} className="flex items-center flex-1 max-w-sm">
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input 
            type="text" 
            placeholder="Search tickets, projects..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-9 pl-9 pr-10 text-sm bg-input border border-main rounded-lg focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/10 text-main placeholder-[var(--text-muted)] transition-all font-medium"
          />
        </div>
      </form>

      <div className="flex items-center gap-3 pl-6">
        
        {/* Create Button */}
        <button 
          onClick={onNewTicket} 
          className="hidden sm:flex items-center gap-2 h-9 px-4 bg-gradient-to-r from-[#005bc4] to-[#4388fd] text-white rounded-lg transition-all hover:shadow-lg hover:shadow-blue-500/20 active:scale-[0.98] text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>New Task</span>
        </button>

        <div className="w-px h-6 border-main bg-[var(--border-main)]" />

        {/* Team Avatar Stack (Trello Style) */}
        <div className="flex -space-x-3 items-center group/stack">
          {teamMembers.slice(0, 4).map((member: any, i: number) => (
            <div
              key={member._id || i}
              className="relative"
              style={{ zIndex: 10 - i }}
            >
              <div
                className="w-10 h-10 rounded-full bg-gradient-to-br from-[#005bc4] via-[#4388fd] to-[#0ea5e9] text-white text-xs font-black flex items-center justify-center ring-[3px] ring-card hover:translate-y-[-4px] hover:scale-110 active:scale-95 transition-all duration-300 cursor-pointer shadow-xl shadow-blue-500/10 group-hover/stack:ring-white dark:group-hover/stack:ring-slate-800"
                title={`${member.firstName} ${member.lastName}`}
              >
                {member.firstName?.[0]}{member.lastName?.[0]}
              </div>
            </div>
          ))}
          {teamMembers.length > 4 && (
            <div 
              className="relative z-0"
              style={{ zIndex: 0 }}
            >
              <div className="w-10 h-10 rounded-full bg-input border-[3px] border-card text-muted text-[10px] font-black flex items-center justify-center hover:bg-white transition-all shadow-lg group-hover/stack:border-white dark:group-hover/stack:border-slate-800">
                +{teamMembers.length - 4}
              </div>
            </div>
          )}
        </div>

        <div className="w-px h-6 border-main bg-[var(--border-main)]" />

        {/* Notifications */}
        <NotificationDropdown />

        <div className="w-px h-6 border-main bg-[var(--border-main)]" />

        {/* Theme Picker */}
        <div className="relative" ref={themeRef}>
          <button
            onClick={() => setShowThemePicker(v => !v)}
            className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-input border border-main text-muted hover:border-[var(--accent)]/40 transition-all text-xs font-semibold"
            title="Change Theme"
          >
            <Palette className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{currentTheme.emoji} {currentTheme.label}</span>
            <ChevronDown className={`w-3 h-3 transition-transform ${showThemePicker ? 'rotate-180' : ''}`} />
          </button>

          {showThemePicker && (
            <div className="absolute right-0 top-full mt-2 w-48 bg-card border border-main rounded-xl shadow-2xl z-50 p-1.5 overflow-hidden">
              <p className="text-[10px] font-bold text-muted uppercase tracking-wider px-2 py-1.5">Choose Theme</p>
              {THEMES.map(t => (
                <button
                  key={t.id}
                  onClick={() => { setTheme(t.id); setShowThemePicker(false); }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-semibold transition-all mb-0.5 last:mb-0 ${theme === t.id ? 'bg-accent text-white' : 'text-main hover:bg-input'}`}
                >
                  <span
                    className="w-4 h-4 rounded-full border border-black/10 shrink-0"
                    style={{ backgroundColor: t.bg }}
                  />
                  <span>{t.emoji} {t.label}</span>
                  {theme === t.id && <span className="ml-auto text-[10px]">✓</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="w-px h-6 border-main bg-[var(--border-main)]" />

        {/* User Profile Dropdown */}
        <div className="relative" ref={profileRef}>
          <div 
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className={`flex items-center gap-2.5 p-1 pr-3 rounded-lg cursor-pointer border transition-all ${showProfileMenu ? 'border-[var(--accent)] bg-input ring-4 ring-[var(--accent)]/5' : 'border-transparent hover:border-main hover:bg-input'}`}
          >
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-xs font-black text-main leading-none uppercase tracking-tight">
                {user?.firstName} {user?.lastName}
              </span>
              <span className="text-[9px] font-bold text-muted mt-1 uppercase tracking-widest bg-main/50 px-1.5 py-0.5 rounded border border-main">
                {user?.memberships?.[0]?.role || 'Admin'}
              </span>
            </div>
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#005bc4] via-[#4388fd] to-[#0ea5e9] flex items-center justify-center text-white font-black text-[11px] shadow-lg shadow-blue-500/15 group-hover:scale-105 transition-transform">
              {user?.firstName?.charAt(0) || 'U'}{user?.lastName?.charAt(0) || ''}
            </div>
          </div>

          {showProfileMenu && (
            <div className="absolute right-0 top-full mt-3 w-72 bg-card border border-main rounded-[24px] shadow-2xl z-50 p-1.5 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
              {/* Profile Card Header */}
              <div className="p-4 bg-gradient-to-br from-input/50 to-transparent rounded-[20px] border border-main/50 mb-1">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#005bc4] to-[#4388fd] flex items-center justify-center text-white text-xl font-black shadow-xl shadow-blue-500/10">
                    {user?.firstName?.charAt(0)}{user?.lastName?.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-black text-main uppercase tracking-tight truncate">
                      {user?.firstName} {user?.lastName}
                    </p>
                    <p className="text-[10px] font-bold text-muted uppercase tracking-widest mt-0.5">
                      {user?.memberships?.[0]?.role || 'Member'} • NEXUS ID
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                   <div className="flex flex-col bg-card/60 rounded-xl p-2.5 border border-main/40">
                      <span className="text-[8px] font-black text-muted uppercase tracking-[0.2em] mb-1">Email Address</span>
                      <span className="text-[11px] font-bold text-main truncate">{user?.email}</span>
                   </div>
                   <div className="flex flex-col bg-card/60 rounded-xl p-2.5 border border-main/40">
                      <span className="text-[8px] font-black text-muted uppercase tracking-[0.2em] mb-1">Designation</span>
                      <span className="text-[11px] font-bold text-main tracking-tight uppercase">{user?.memberships?.[0]?.designation || 'Project Director'}</span>
                   </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="p-1 grid grid-cols-2 gap-1">
                 <button className="h-9 rounded-xl bg-input border border-main text-[10px] font-black text-muted uppercase tracking-widest hover:bg-white/5 transition-all">
                    Profile
                 </button>
                 <button 
                   onClick={() => useAuthStore.getState().logout()}
                   className="h-9 rounded-xl bg-red-500/10 border border-red-500/20 text-[10px] font-black text-red-500 uppercase tracking-widest hover:bg-red-500 hover:text-white transition-all"
                 >
                    Logout
                 </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

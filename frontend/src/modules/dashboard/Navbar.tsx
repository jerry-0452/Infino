import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { NotificationDropdown } from './NotificationDropdown';
import { Search, Plus, Command, Palette, ChevronDown } from 'lucide-react';
import { useUIStore, THEMES } from '../../store/uiStore';

export const Navbar = ({ onNewTicket }: { onNewTicket?: () => void }) => {
  const user = useAuthStore(state => state.user);
  const { theme, setTheme } = useUIStore();
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const themeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user) setTeamMembers([user]);
  }, [user]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (themeRef.current && !themeRef.current.contains(e.target as Node)) {
        setShowThemePicker(false);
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
      
      {/* Search */}
      <form onSubmit={handleSearch} className="flex items-center flex-1 max-w-md">
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input 
            type="text" 
            placeholder="Search tickets, projects..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-9 pl-9 pr-10 text-sm bg-input border border-main rounded-lg focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/10 text-main placeholder-[var(--text-muted)] transition-all font-medium"
          />
          <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none">
            <div className="flex items-center gap-0.5 px-1.5 py-0.5 bg-input rounded text-[10px] font-semibold text-muted">
              <Command className="w-2.5 h-2.5" />K
            </div>
          </div>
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

        {/* Team Avatars */}
        <div className="flex -space-x-1.5">
          {teamMembers.slice(0, 4).map((member: any, i: number) => (
            <div
              key={member._id || i}
              className="w-7 h-7 rounded-full bg-gradient-to-br from-[#005bc4] to-[#4388fd] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#161b22] hover:scale-110 transition-transform cursor-pointer"
              title={`${member.firstName} ${member.lastName}`}
            >
              {member.firstName?.[0]}{member.lastName?.[0]}
            </div>
          ))}
          {teamMembers.length > 4 && (
            <div className="w-7 h-7 rounded-full bg-input text-muted text-[10px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#161b22]">
              +{teamMembers.length - 4}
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

        {/* User Profile */}
        <div className="flex items-center gap-2.5 p-1 pr-3 rounded-lg cursor-pointer border border-transparent hover:border-main hover:bg-input transition-all">
          <div className="hidden sm:flex flex-col items-end">
            <span className="text-xs font-semibold text-main leading-none">
              {user?.firstName} {user?.lastName}
            </span>
            <span className="text-[10px] text-muted mt-0.5">
              {user?.memberships?.[0]?.role || 'Admin'}
            </span>
          </div>
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#005bc4] to-[#4388fd] flex items-center justify-center text-white font-semibold text-[11px] shadow-md shadow-blue-500/15">
            {user?.firstName?.charAt(0) || 'U'}{user?.lastName?.charAt(0) || ''}
          </div>
        </div>
      </div>
    </header>
  );
};

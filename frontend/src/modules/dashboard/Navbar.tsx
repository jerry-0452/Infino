import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useTicketStore } from '../../store/ticketStore';
import { getMembers as getOrgMembers } from '../../services/organization.service';
import { NotificationList } from './NotificationList';
import { UserSwitcher } from './UserSwitcher';
import { Search, Plus, Palette, ChevronDown, Bell, X, LogOut, Settings, ChevronRight } from 'lucide-react';
import { useUIStore, THEMES } from '../../store/uiStore';
import { useNotificationStore } from '../../store/notificationStore';
import { cn } from '../../utils/cn';

export const Navbar = ({ onNewTicket }: { onNewTicket?: () => void }) => {
  const user = useAuthStore(state => state.user);
  const { theme, setTheme } = useUIStore();
  const { unreadCount } = useNotificationStore();
  const { selectedUserId, setSelectedUserId } = useTicketStore();
  const logout = useAuthStore(state => state.logout);
  
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserSwitcher, setShowUserSwitcher] = useState(false);

  const themeRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const switcherRef = useRef<HTMLDivElement>(null);

  const navigate = useNavigate();
  const [search, setSearch] = useState('');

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
      const target = e.target as Node;
      if (themeRef.current && !themeRef.current.contains(target)) setShowThemePicker(false);
      if (profileRef.current && !profileRef.current.contains(target)) setShowProfileMenu(false);
      if (notifRef.current && !notifRef.current.contains(target)) setShowNotifications(false);
      if (switcherRef.current && !switcherRef.current.contains(target)) setShowUserSwitcher(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const currentTheme = THEMES.find(t => t.id === theme) || THEMES[0];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!search.trim()) return;
    navigate(`/tickets?search=${encodeURIComponent(search.trim())}`);
  };

  const selectedUser = teamMembers.find(m => m._id === selectedUserId);

  return (
    <header className="h-14 bg-card border-b border-main flex items-center justify-between px-6 z-30 sticky top-0 font-inter transition-colors duration-300">
      
      {/* Left: Search & Observer Mode */}
      <div className="flex-1 flex items-center gap-4">
         {selectedUserId && (
           <div className="flex items-center gap-2 px-3 py-1 bg-blue-600/10 border border-blue-600/20 rounded-xl animate-in slide-in-from-left-2">
              <div className="w-5 h-5 rounded-md bg-blue-600 flex items-center justify-center text-[8px] font-black text-white uppercase overflow-hidden">
                 {selectedUser?.avatarUrl ? <img src={selectedUser.avatarUrl} alt="" className="w-full h-full object-cover" /> : selectedUser?.firstName?.[0]}
              </div>
              <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest whitespace-nowrap">
                Viewing: {selectedUser?.firstName}
              </span>
              <button onClick={() => setSelectedUserId(null)} className="p-0.5 hover:bg-blue-600 hover:text-white rounded transition-colors" title="Reset view to self">
                 <X className="w-3 h-3" />
              </button>
           </div>
         )}

         {!selectedUserId && (
            <form onSubmit={handleSearch} className="flex items-center max-w-sm w-full">
              <div className="relative w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
                <input 
                  type="text" 
                  placeholder="Search tickets..." 
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full h-9 pl-9 pr-4 text-xs bg-input border border-main rounded-lg focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/5 text-main placeholder-muted transition-all font-semibold"
                />
              </div>
            </form>
         )}
      </div>

      {/* Right: Actions & Profile */}
      <div className="flex items-center gap-3">
        
        {/* Create Button */}
        <button 
          onClick={onNewTicket} 
          className="hidden md:flex items-center gap-2 h-9 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg transition-all hover:shadow-lg hover:shadow-blue-500/20 active:scale-95 text-[11px] font-black uppercase tracking-wider"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Task</span>
        </button>

        <div className="w-px h-6 bg-main" />

        {/* User Switcher Stack */}
        <div className="relative" ref={switcherRef}>
          <button 
            onClick={() => setShowUserSwitcher(!showUserSwitcher)}
            className={cn(
              "flex -space-x-2.5 items-center group/stack p-1 rounded-xl transition-all",
              showUserSwitcher ? "bg-input" : "hover:bg-input/50"
            )}
          >
            {teamMembers.slice(0, 3).map((member: any, i: number) => (
              <div key={member._id || i} className="relative" style={{ zIndex: 10 - i }}>
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white text-[9px] font-black flex items-center justify-center ring-2 ring-card hover:translate-y-[-2px] transition-all duration-300 shadow-md overflow-hidden relative">
                   {member.avatarUrl ? (
                     <img src={member.avatarUrl} alt="" className="w-full h-full object-cover" />
                   ) : (
                     member.firstName?.[0]
                   )}
                </div>
              </div>
            ))}
            {teamMembers.length > 3 && (
              <div className="relative z-0">
                <div className="w-7 h-7 rounded-full bg-input border-2 border-card text-muted text-[8px] font-black flex items-center justify-center shadow-sm">
                  +{teamMembers.length - 3}
                </div>
              </div>
            )}
          </button>
          
          {showUserSwitcher && (
            <div className="absolute right-0 top-full mt-2 z-50">
              <UserSwitcher onClose={() => setShowUserSwitcher(false)} />
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
           <button 
             onClick={() => setShowNotifications(!showNotifications)}
             className={cn(
               "relative p-2 rounded-xl transition-all",
               showNotifications ? "bg-blue-500/10 text-blue-500 shadow-inner" : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-white"
             )}
           >
             <Bell className="w-4.5 h-4.5" />
             {unreadCount > 0 && (
               <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2 border-card shadow-[0_0_8px_rgba(239,68,68,0.5)] animate-pulse" />
             )}
           </button>
           
           {showNotifications && (
             <div className="absolute right-0 top-full mt-2 z-50">
                <NotificationList onClose={() => setShowNotifications(false)} />
             </div>
           )}
        </div>

        <div className="w-px h-6 bg-main" />

        {/* Theme & Settings Shortcut */}
        <div className="relative" ref={themeRef}>
          <button
            onClick={() => setShowThemePicker(!showThemePicker)}
            className={cn(
              "flex items-center gap-1.5 h-8 px-2.5 rounded-lg border transition-all text-[10px] font-black uppercase tracking-widest",
              showThemePicker ? "border-blue-500 bg-blue-500/5 text-blue-600" : "bg-input border-main text-muted hover:border-muted"
            )}
          >
            <Palette className="w-3 h-3" />
            <span className="hidden lg:inline">{currentTheme.emoji} {currentTheme.label}</span>
          </button>

          {showThemePicker && (
            <div className="absolute right-0 top-full mt-2 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl z-50 p-1.5 overflow-hidden">
              <p className="text-[9px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em] px-2.5 py-2">Appearance</p>
              {THEMES.map(t => (
                <button
                  key={t.id}
                  onClick={() => { setTheme(t.id); setShowThemePicker(false); }}
                  className={cn(
                    "w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[11px] font-bold transition-all mb-0.5 cursor-pointer",
                    theme === t.id ? "bg-blue-600 text-white" : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  )}
                >
                  <span className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0" style={{ backgroundColor: t.bg }} />
                  <span>{t.emoji} {t.label}</span>
                  {theme === t.id && <ChevronRight className="ml-auto w-3 h-3" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Profile Dropdown */}
        <div className="relative" ref={profileRef}>
          <button 
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className={cn(
              "flex items-center gap-2 p-1 rounded-xl border transition-all",
              showProfileMenu ? "border-blue-500 bg-blue-500/5 ring-4 ring-blue-500/5" : "border-transparent hover:bg-slate-100 dark:hover:bg-slate-800"
            )}
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white font-black text-[11px] shadow-lg shadow-blue-500/20 overflow-hidden relative">
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <span>{user?.firstName?.[0]}{user?.lastName?.[0]}</span>
              )}
            </div>
            <ChevronDown className={cn("w-3 h-3 text-muted transition-transform", showProfileMenu && "rotate-180")} />
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 top-full mt-2 w-72 bg-card border border-main rounded-[24px] shadow-2xl z-50 p-1.5 overflow-hidden animate-in fade-in slide-in-from-top-2">
               <div className="p-4 bg-gradient-to-br from-blue-600/10 to-transparent rounded-[20px] border border-blue-500/10 mb-1">
                 <div className="flex items-center gap-3 mb-4">
                   <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white text-xl font-black shadow-xl overflow-hidden shadow-blue-500/20">
                     {user?.avatarUrl ? (
                       <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" />
                     ) : (
                       `${user?.firstName?.[0]}${user?.lastName?.[0]}`
                     )}
                   </div>
                   <div className="min-w-0">
                     <p className="text-sm font-black text-main truncate tracking-tight">{user?.firstName} {user?.lastName}</p>
                     <p className="text-[10px] font-bold text-muted uppercase tracking-widest mt-0.5">
                       {user?.memberships?.[0]?.role || 'Member'} • NEXUS ID
                     </p>
                   </div>
                 </div>

                 <div className="space-y-1.5">
                    <div className="flex flex-col bg-slate-100 dark:bg-slate-800 rounded-xl p-2 border border-slate-200 dark:border-slate-700">
                       <span className="text-[8px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em]">Security Access</span>
                       <span className="text-[10px] font-bold text-slate-800 dark:text-white truncate mt-0.5">{user?.email}</span>
                    </div>
                 </div>
               </div>

               <div className="p-1 space-y-1">
                  <button 
                    onClick={() => { navigate('/settings'); setShowProfileMenu(false); }}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
                  >
                    <Settings className="w-4 h-4 text-blue-500" />
                    System Settings
                  </button>
                  <button 
                    onClick={() => { logout(); setShowProfileMenu(false); }}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-red-500 hover:bg-red-500/10 transition-all"
                  >
                    <LogOut className="w-4 h-4" />
                    Logout Session
                  </button>
               </div>
            </div>
          )}
        </div>

      </div>
    </header>
  );
};

import { useEffect, useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { useProjectStore } from '../../store/projectStore';
import { 
  LayoutDashboard, Users, Calendar, Settings, LogOut, ChevronRight, Plus,
  Ticket, FolderKanban, Palette, MoreHorizontal, Edit2, Trash2, Check, X,
  AlertTriangle, Zap, PanelLeftClose, PanelLeftOpen, MessageSquare
} from 'lucide-react';
import { useUIStore, THEMES } from '../../store/uiStore';
import type { ThemeType } from '../../store/uiStore';
import { useNavigate, useLocation } from 'react-router-dom';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { cn } from '../../utils/cn';
import { useChat } from '../../services/useChat';

export const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentOrg, logout, user } = useAuthStore();
  const { projects, deleteProject, updateProjectRemote, fetchProjects } = useProjectStore();
  const { theme, setTheme, setProjectModal, isSidebarCollapsed, setSidebarCollapsed } = useUIStore();
  
  const { totalUnreadCount } = useChat();

  const [showThemePicker, setShowThemePicker] = useState(false);
  const [projectMenuId, setProjectMenuId] = useState<string | null>(null);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editProjectName, setEditProjectName] = useState('');
  const [projectToDelete, setProjectToDelete] = useState<any>(null);
  const currentTheme = THEMES.find(t => t.id === theme) || THEMES[0];

  const domain = user?.email?.split('@')[1]?.split('.')[0];
  const derivedDomain = domain ? domain.charAt(0).toUpperCase() + domain.slice(1) : 'Workspace';
  const orgName = currentOrg?.name || derivedDomain;
  const orgInitial = orgName?.[0]?.toUpperCase() || 'O';
  const { isMobileMenuOpen, setMobileMenuOpen } = useUIStore();

  const NAV_ITEMS = [
    { label: 'Dashboard', icon: LayoutDashboard, href: '/dashboard' },
    { label: 'Tickets', icon: Ticket, href: '/tickets' },
    { label: 'Chat', icon: MessageSquare, href: '/chats' },
    { label: 'Sprints', icon: Zap, href: '/sprints' },
    { label: 'Backlog', icon: AlertTriangle, href: '/backlog' },
    { label: 'Calendar', icon: Calendar, href: '/calendar' },
    { label: 'Team', icon: Users, href: '/teams' },
  ];

  useEffect(() => {
    // Ensure projects are always visible in sidebar across all routes.
    if (currentOrg) {
      fetchProjects();
    }
  }, [currentOrg, fetchProjects]);

  return (
    <>
      {/* Mobile Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[90] lg:hidden transition-opacity duration-300"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside className={cn(
        "bg-sidebar flex flex-col h-screen fixed lg:relative z-[100] lg:z-40 font-inter transition-all duration-300 overflow-hidden",
        isSidebarCollapsed ? 'w-[60px]' : 'w-64',
        // Mobile visibility
        isMobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}>
        
        {/* Organization Header */}
        <div className={`pt-6 pb-6 ${isSidebarCollapsed ? 'px-2 flex flex-col items-center gap-4' : 'px-6'}`}>

        {!isSidebarCollapsed ? (
           <div className="flex items-center justify-between w-full group">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                 <div className="w-10 h-10 bg-gradient-to-br from-[#005bc4] to-[#4388fd] rounded-xl flex items-center justify-center text-white font-bold text-sm shadow-lg shadow-blue-500/20 shrink-0">
                    {orgInitial}
                 </div>
                 <div className="flex flex-col min-w-0 flex-1">
                    <span className="text-[10px] font-semibold text-[var(--accent)] uppercase tracking-wider">Organization</span>
                    <h2 className="text-base font-bold text-main truncate group-hover:text-[var(--accent)] transition-colors">
                       {orgName}
                    </h2>
                 </div>
              </div>
              <button
                onClick={(e) => { e.stopPropagation(); setSidebarCollapsed(true); }}
                className="p-1.5 rounded-lg text-muted/40 hover:text-blue-500 hover:bg-blue-500/10 transition-all shrink-0 ml-2"
                title="Collapse Sidebar"
              >
                <PanelLeftClose className="w-5 h-5" />
              </button>
           </div>
        ) : (
           <div className="flex flex-col items-center gap-4 w-full">
              <button
                onClick={(e) => { e.stopPropagation(); setSidebarCollapsed(false); }}
                className="p-2 w-full flex justify-center rounded-xl text-muted/60 hover:text-blue-500 hover:bg-blue-500/10 transition-all"
                title="Expand Sidebar"
              >
                <PanelLeftOpen className="w-5 h-5" />
              </button>
              <div className="w-10 h-10 bg-gradient-to-br from-[#005bc4] to-[#4388fd] rounded-xl flex items-center justify-center text-white font-bold text-sm shadow-lg shadow-blue-500/20 shrink-0">
                {orgInitial}
              </div>
           </div>
        )}
      </div>

      {/* Navigation */}
      <nav className={`flex-1 space-y-6 overflow-y-auto custom-scrollbar ${isSidebarCollapsed ? 'px-1.5' : 'px-4'}`}>
        <div>
          {!isSidebarCollapsed && <label className="text-[10px] font-semibold uppercase tracking-wider text-muted ml-3 mb-2 block">Navigation</label>}
          <div className="space-y-0.5">
            {NAV_ITEMS.map((item) => {
              const isActive = location.pathname === item.href;
              return (
                <button 
                  key={item.label}
                  onClick={() => navigate(item.href)}
                  title={isSidebarCollapsed ? item.label : undefined}
                  className={`w-full flex items-center ${isSidebarCollapsed ? 'justify-center' : 'gap-3.5'} px-3 py-2.5 rounded-xl transition-all duration-200 ${
                    isActive 
                      ? "bg-accent/10 text-accent border border-accent/20" 
                      : "text-main/70 hover:bg-accent-hover hover:text-accent transition-colors"
                  }`}
                >
                  <item.icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-accent' : 'text-muted'}`} />
                  {!isSidebarCollapsed && (
                    <div className="flex-1 flex items-center justify-between min-w-0">
                      <span className="text-[13px] font-semibold">{item.label}</span>
                      {item.label === 'Chat' && totalUnreadCount > 0 && (
                        <span className="bg-red-500 text-white text-[9px] px-1.5 py-0.5 rounded-full font-black min-w-[18px] text-center shadow-[0_0_12px_rgba(239,68,68,0.4)] animate-pulse">
                          {totalUnreadCount > 99 ? '99+' : totalUnreadCount}
                        </span>
                      )}
                    </div>
                  )}
                  {isSidebarCollapsed && item.label === 'Chat' && totalUnreadCount > 0 && (
                    <div className="absolute top-2 right-2 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-sidebar shadow-[0_0_8px_rgba(239,68,68,0.5)] animate-pulse" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          {!isSidebarCollapsed ? (
            <div className="flex items-center justify-between group px-1">
              <span className="text-[10px] font-black text-muted/60 uppercase tracking-[0.2em] group-hover:text-blue-500/60 transition-colors">Projects</span>
              <button 
                onClick={() => setProjectModal(true)}
                className="p-1 hover:bg-accent-hover text-muted hover:text-accent rounded-md transition-all active:scale-90"
                title="New Project"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex justify-center mb-1">
              <button 
                onClick={() => setProjectModal(true)}
                className="p-1.5 hover:bg-accent-hover text-muted hover:text-accent rounded-lg transition-all active:scale-90"
                title="New Project"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          )}
          <div className="space-y-0.5">
            {projects.slice(0, 8).map((project) => {
              const isActive = location.pathname === `/project/${project._id}`;
              const isEditingThis = editingProjectId === project._id;

              if (isEditingThis) {
                return (
                  <div key={project._id} className="flex items-center gap-1 px-2 py-1">
                    <input
                      autoFocus
                      className="flex-1 text-[12px] font-semibold bg-input border border-[var(--accent)] rounded px-2 py-1.5 text-main outline-none min-w-0"
                      value={editProjectName}
                      onChange={e => setEditProjectName(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && editProjectName.trim()) {
                          updateProjectRemote(project._id, { name: editProjectName.trim() });
                          setEditingProjectId(null);
                        }
                        if (e.key === 'Escape') setEditingProjectId(null);
                      }}
                    />
                    <button
                      onClick={() => { if (editProjectName.trim()) { updateProjectRemote(project._id, { name: editProjectName.trim() }); } setEditingProjectId(null); }}
                      className="p-1 text-emerald-500 hover:bg-input rounded"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => setEditingProjectId(null)} className="p-1 text-muted hover:bg-input rounded">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              }

              if (isSidebarCollapsed) {
                return (
                  <button
                    key={project._id}
                    onClick={() => navigate(`/project/${project._id}`)}
                    title={project.name}
                    className={cn(
                      "w-full flex items-center justify-center py-2.5 rounded-xl transition-all duration-200",
                      isActive
                        ? "bg-accent/10 text-accent border border-accent/20"
                        : "text-main/70 hover:bg-accent-hover hover:text-accent transition-colors"
                    )}
                  >
                    <FolderKanban className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-accent' : 'text-muted'}`} />
                  </button>
                );
              }

              return (
                <div key={project._id} className="relative group/proj">
                  <div
                    onClick={() => navigate(`/project/${project._id}`)}
                    className={cn(
                      "w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl transition-all cursor-pointer",
                      isActive
                        ? "bg-accent/10 text-accent border border-accent/20"
                        : "text-main/70 hover:bg-accent-hover hover:text-accent transition-colors"
                    )}
                  >
                    <div className="flex flex-1 min-w-0 items-center gap-3 text-left">
                      <FolderKanban className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-accent' : 'text-muted'}`} />
                      <span className="text-[13px] font-semibold truncate">{project.name}</span>
                      {isActive && <ChevronRight className="w-3.5 h-3.5 text-accent shrink-0 ml-auto" />}
                    </div>

                    <button
                      onClick={(e) => { e.stopPropagation(); setProjectMenuId(projectMenuId === project._id ? null : project._id); }}
                      className="p-0.5 rounded opacity-0 group-hover/proj:opacity-100 text-muted hover:text-main hover:bg-input transition-all shrink-0 relative z-10"
                    >
                      <MoreHorizontal className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {projectMenuId === project._id && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setProjectMenuId(null)} />
                      <div className="absolute left-0 right-0 top-full mt-1 bg-card border border-main rounded-lg shadow-xl z-50 py-1 overflow-hidden">
                        <button
                          onClick={() => { setEditProjectName(project.name); setEditingProjectId(project._id); setProjectMenuId(null); }}
                          className="w-full text-left px-3 py-2 text-xs font-medium text-main hover:bg-input flex items-center gap-2 transition-colors"
                        >
                          <Edit2 className="w-3 h-3" /> Rename
                        </button>
                        <button
                          onClick={() => { setProjectToDelete(project); setProjectMenuId(null); }}
                          className="w-full text-left px-3 py-2 text-xs font-medium text-red-500 hover:bg-red-500/10 flex items-center gap-2 transition-colors"
                        >
                          <Trash2 className="w-3 h-3" /> Delete
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
            {!isSidebarCollapsed && projects.length === 0 && (
              <p className="px-3 py-2.5 text-xs text-muted">No projects yet</p>
            )}
          </div>
        </div>
      </nav>

      {/* Registration of confirmation actions */}
      <ConfirmationModal
        isOpen={!!projectToDelete}
        onClose={() => setProjectToDelete(null)}
        onConfirm={() => {
          if (projectToDelete) {
            deleteProject(projectToDelete._id);
            if (location.pathname === `/project/${projectToDelete._id}`) navigate('/dashboard');
            setProjectToDelete(null);
          }
        }}
        title="Erase Project?"
        message={`Are you sure you want to delete "${projectToDelete?.name}"? This action is irreversible and all associated boards and tickets will be lost forever.`}
        confirmText="Delete Forever"
        cancelText="Cancel"
        type="danger"
      />

      {/* Footer Controls */}
      <div className={`border-t border-main space-y-2 ${isSidebarCollapsed ? 'p-1.5' : 'p-4'}`}>
        {/* Theme Picker */}
        <div className="relative">
          <button
            onClick={() => setShowThemePicker(v => !v)}
            title={isSidebarCollapsed ? `Theme: ${currentTheme.label}` : undefined}
            className={`flex items-center ${isSidebarCollapsed ? 'justify-center' : 'justify-between'} w-full px-3 py-2.5 rounded-xl bg-input border border-main text-main hover:border-accent/50 hover:bg-input/80 transition-all`}
          >
            {isSidebarCollapsed ? (
              <Palette className="w-4 h-4 text-blue-500" />
            ) : (
              <>
                <div className="flex items-center gap-3">
                  <Palette className="w-4 h-4 text-blue-500" />
                  <span className="text-xs font-bold">{currentTheme.emoji} {currentTheme.label}</span>
                </div>
                <ChevronRight className={`w-3.5 h-3.5 transition-transform ${showThemePicker ? 'rotate-90' : ''}`} />
              </>
            )}
          </button>

          {showThemePicker && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowThemePicker(false)} />
              <div className="absolute bottom-full left-0 right-0 mb-2 bg-card border border-main rounded-xl shadow-2xl z-50 p-1.5 overflow-hidden">
                <p className="text-[10px] font-bold text-muted uppercase tracking-wider px-2 py-1.5">Choose Theme</p>
                {THEMES.map(t => (
                  <button
                    key={t.id}
                    onClick={() => { setTheme(t.id as ThemeType); setShowThemePicker(false); }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-semibold transition-all mb-0.5 last:mb-0 ${
                      theme === t.id
                        ? 'bg-accent text-white'
                        : 'text-main hover:bg-input'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full border border-black/10 shrink-0" style={{ backgroundColor: t.bg }} />
                    <span>{t.emoji} {t.label}</span>
                    {theme === t.id && <span className="ml-auto">✓</span>}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Settings & Logout */}
        <div className={`flex items-center ${isSidebarCollapsed ? 'flex-col' : ''} gap-2`}>
          <button 
            onClick={() => navigate('/settings')}
            className={`${isSidebarCollapsed ? 'w-full' : 'flex-1'} flex items-center justify-center gap-2 py-2.5 rounded-xl bg-input text-main hover:text-accent hover:bg-accent-hover transition-all border border-main hover:border-accent/20`}
          >
            <Settings className="w-4 h-4" />
            {!isSidebarCollapsed && <span className="text-xs font-bold uppercase tracking-widest">Settings</span>}
          </button>
          <button 
            onClick={logout}
            title={isSidebarCollapsed ? 'Logout' : undefined}
            className={`flex items-center justify-center p-2.5 rounded-xl text-muted hover:text-red-500 hover:bg-red-500/10 transition-all border border-transparent hover:border-red-500/20 ${isSidebarCollapsed ? 'w-full' : ''}`}
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
    </>
  );
};

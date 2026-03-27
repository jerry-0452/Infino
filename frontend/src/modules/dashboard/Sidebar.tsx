import { useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { useProjectStore } from '../../store/projectStore';
import { 
  LayoutDashboard, Users, Calendar, Settings, LogOut, ChevronRight, Plus,
  Ticket, FolderKanban, Palette, MoreHorizontal, Edit2, Trash2, Check, X,
  AlertTriangle, Zap
} from 'lucide-react';
import { useUIStore, THEMES } from '../../store/uiStore';
import type { ThemeType } from '../../store/uiStore';
import { useNavigate, useLocation } from 'react-router-dom';

export const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentOrg, logout, user } = useAuthStore();
  const { projects, deleteProject, updateProjectRemote } = useProjectStore();
  const { theme, setTheme, setProjectModal } = useUIStore();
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

  const NAV_ITEMS = [
    { label: 'Dashboard', icon: LayoutDashboard, href: '/dashboard' },
    { label: 'Tickets', icon: Ticket, href: '/tickets' },
    { label: 'Sprints', icon: Zap, href: '/sprints' },
    { label: 'Backlog', icon: AlertTriangle, href: '/backlog' },
    { label: 'Calendar', icon: Calendar, href: '/calendar' },
    { label: 'Team', icon: Users, href: '/teams' },
  ];

  return (
    <aside className="w-64 bg-sidebar flex flex-col h-screen z-40 font-inter transition-colors duration-300 overflow-hidden">
      
      {/* Organization Header */}
      <div className="px-6 pt-8 pb-6">
        <div className="flex items-center gap-4 cursor-pointer group">
          <div className="w-10 h-10 bg-gradient-to-br from-[#005bc4] to-[#4388fd] rounded-xl flex items-center justify-center text-white font-bold text-sm shadow-lg shadow-blue-500/20">
            {orgInitial}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[10px] font-semibold text-[var(--accent)] uppercase tracking-wider">Organization</span>
            <h2 className="text-base font-bold text-main truncate group-hover:text-[var(--accent)] transition-colors">
              {orgName}
            </h2>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 space-y-6 overflow-y-auto custom-scrollbar">
        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-muted ml-3 mb-2 block">Navigation</label>
          <div className="space-y-0.5">
            {NAV_ITEMS.map((item) => {
              const isActive = location.pathname === item.href;
              return (
                <button 
                  key={item.label}
                  onClick={() => navigate(item.href)}
                  className={`w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl transition-all duration-200 ${
                    isActive 
                      ? "bg-card text-[var(--accent)] shadow-sm border border-main" 
                      : "text-muted hover:bg-card/60 hover:text-main"
                  }`}
                >
                  <item.icon className={`w-[18px] h-[18px] ${isActive ? 'text-[var(--accent)]' : ''}`} />
                  <span className="text-[13px] font-semibold">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between group px-1">
                  <span className="text-[10px] font-black text-muted/60 uppercase tracking-[0.2em] group-hover:text-blue-500/60 transition-colors">Projects</span>
                  <button 
                    onClick={() => setProjectModal(true)}
                    className="p-1 hover:bg-blue-50 dark:hover:bg-blue-900/30 text-muted hover:text-blue-600 rounded-md transition-all active:scale-90"
                    title="New Project"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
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

              return (
                <div key={project._id} className="relative group/proj">
                  <div
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl transition-all ${
                      isActive
                        ? "bg-card text-main shadow-sm border border-main"
                        : "text-muted hover:text-main hover:bg-card/60"
                    }`}
                  >
                    <button
                      onClick={() => navigate(`/project/${project._id}`)}
                      className="flex flex-1 min-w-0 items-center gap-3 text-left"
                    >
                      <FolderKanban className={`w-4 h-4 shrink-0 ${isActive ? 'text-[var(--accent)]' : 'text-muted'}`} />
                      <span className="text-[12px] font-semibold truncate">{project.name}</span>
                      {isActive && <ChevronRight className="w-3.5 h-3.5 text-[var(--accent)] shrink-0 ml-auto" />}
                    </button>

                    <button
                      onClick={() => setProjectMenuId(projectMenuId === project._id ? null : project._id)}
                      className="p-0.5 rounded opacity-0 group-hover/proj:opacity-100 text-muted hover:text-main hover:bg-input transition-all shrink-0"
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
            {projects.length === 0 && (
              <p className="px-3 py-2.5 text-xs text-muted">No projects yet</p>
            )}
          </div>
        </div>
      </nav>

      {/* Delete Project Confirmation Modal */}
      {projectToDelete && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setProjectToDelete(null)} />
          <div className="relative w-full max-w-sm rounded-3xl bg-card border border-main shadow-2xl p-7 flex flex-col items-center text-center animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 bg-red-50 dark:bg-red-900/20 rounded-2xl flex items-center justify-center text-red-500 mb-6 shadow-xl shadow-red-500/10">
              <Trash2 className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-main tracking-tight">Erase Project?</h3>
            <p className="text-sm text-muted mt-3 font-medium leading-relaxed">
              Are you sure you want to delete <span className="text-main font-bold">"{projectToDelete.name}"</span>? 
              This action is irreversible and all associated data will be lost forever.
            </p>
            
            <div className="mt-8 flex flex-col w-full gap-3">
              <button
                onClick={() => {
                  deleteProject(projectToDelete._id);
                  if (location.pathname === `/project/${projectToDelete._id}`) navigate('/dashboard');
                  setProjectToDelete(null);
                }}
                className="h-11 w-full rounded-xl bg-red-600 text-white text-sm font-black hover:bg-red-700 transition-all shadow-lg shadow-red-600/20 uppercase tracking-widest"
              >
                Delete Forever
              </button>
              <button
                onClick={() => setProjectToDelete(null)}
                className="h-11 w-full rounded-xl bg-input border border-main text-main text-sm font-bold hover:bg-card transition-all"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer Controls */}
      <div className="p-4 border-t border-main space-y-2">
        {/* Theme Picker */}
        <div className="relative">
          <button
            onClick={() => setShowThemePicker(v => !v)}
            className="flex items-center justify-between w-full px-3 py-2.5 rounded-xl bg-card/60 border border-main text-muted hover:border-[var(--accent)]/30 transition-all"
          >
            <div className="flex items-center gap-3">
              <Palette className="w-4 h-4" />
              <span className="text-xs font-semibold">{currentTheme.emoji} {currentTheme.label}</span>
            </div>
            <ChevronRight className={`w-3.5 h-3.5 transition-transform ${showThemePicker ? 'rotate-90' : ''}`} />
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
        <div className="flex items-center gap-2">
          <button 
            onClick={() => navigate('/settings')}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-card/60 text-muted hover:text-[var(--accent)] transition-all border border-main"
          >
            <Settings className="w-4 h-4" />
            <span className="text-xs font-semibold">Settings</span>
          </button>
          <button 
            onClick={logout}
            className="flex items-center justify-center p-2.5 rounded-xl text-muted hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 transition-all border border-transparent hover:border-red-200 dark:hover:border-red-900"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};

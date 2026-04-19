import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Sidebar } from '../modules/dashboard/Sidebar';
import { Navbar } from '../modules/dashboard/Navbar';
import { KanbanBoard } from '../modules/project/KanbanBoard';
import { CreateTicketModal } from '../modules/ticket/CreateTicketModal';
import { TicketDetailModal } from '../modules/ticket/TicketDetailModal';
import { CreateProjectModal } from '../modules/project/CreateProjectModal';
import { ProjectTeamsModal } from '../modules/project/ProjectTeamsModal';
import { useProjectStore } from '../store/projectStore';
import { useTicketStore } from '../store/ticketStore';
import { useUIStore } from '../store/uiStore';
import { useAuthStore } from '../store/authStore';
import { restoreTicket, permanentlyDeleteTicket } from '../services/ticket.service';
import { duplicateBoard as duplicateBoardRemote } from '../services/project.service';
import { getSocket } from '../services/socket';
import { usePermissions } from '../hooks/usePermissions';
import { Plus, Search, Loader2, MoreHorizontal, ArchiveRestore, Trash2, LayoutGrid, PanelBottomOpen, ChevronDown, Palette, Pencil, ClipboardPaste, Copy, ShieldCheck, Maximize2, Minimize2, Layers, X } from 'lucide-react';
import api from '../services/api';
import type { TeamEntry, Sprint } from '../types';
import { ConfirmationModal } from '../components/common/ConfirmationModal';
import { useToastStore } from '../store/toastStore';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const DEFAULT_BOARD_COLOR = '#6d4aa2';
const CANVAS_COLORS = ['#6d4aa2', '#8b5cf6', '#1e3a8a', '#2563eb', '#0f766e', '#065f46', '#7c2d12', '#9a3412', '#4c1d95', '#334155', '#7f1d1d', '#14532d'];

const WALLPAPERS = [
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&q=100&w=3000',
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&q=100&w=3000',
  'https://images.unsplash.com/photo-1472214103451-9374bd1c798e?auto=format&fit=crop&q=100&w=3000',
  'https://images.unsplash.com/photo-1534067783941-51c9c23ecefd?auto=format&fit=crop&q=100&w=3000',
  'https://images.unsplash.com/photo-1493246507139-91e8fad9978e?auto=format&fit=crop&q=100&w=3000',
  'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&q=100&w=3000',
  'https://images.unsplash.com/photo-1502082553048-f009c37129b9?auto=format&fit=crop&q=100&w=3000',
  'https://images.unsplash.com/photo-1434725039720-abb26e22ebe8?auto=format&fit=crop&q=100&w=3000'
];

export default function ProjectBoard() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    projects,
    boards,
    activeBoard,
    setActiveBoard,
    fetchBoards,
    columns,
    fetchColumns,
    addColumnLocal,
    createBoardRemote,
    updateBoardRemote,
    copiedColumnIds,
    copiedColumnNames,
    clearCopiedColumns,
    copiedBoardId,
    copiedBoardName,
    setCopiedBoard,
    clearCopiedBoard,
  } = useProjectStore();
  const {
    tickets,
    deletedTickets,
    searchQuery,
    setSearchQuery,
    fetchTickets,
    fetchDeletedTickets,
    restoreTicketLocal,
    removeDeletedTicketLocal,
  } = useTicketStore();
  const { user } = useAuthStore();
  const { canModify } = usePermissions();
  const { isProjectModalOpen, setProjectModal, isTicketModalOpen, setTicketModal } = useUIStore();

  const [activeSprintId, setActiveSprintId] = useState<string | null>(null);
  const [activeSprint, setActiveSprint] = useState<any>(null);
  const [useSprintFilter, setUseSprintFilter] = useState(true);
  const [showMyTickets] = useState(false);

  const [selectedTicketId, setSelectedTicketId] = useState<{ id: string; tab?: 'DETAILS' | 'TELEMETRY' | 'COMMENTS' } | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [historyBusyId, setHistoryBusyId] = useState<string | null>(null);
  const [showBoardCreator, setShowBoardCreator] = useState(false);
  const [newBoardName, setNewBoardName] = useState('');
  const [showColumnCreator, setShowColumnCreator] = useState(false);
  const [newColumnName, setNewColumnName] = useState('');
  const [showCanvasColors, setShowCanvasColors] = useState(false);
  const [showBoardMenu, setShowBoardMenu] = useState(false);
  const [boardNameDraft, setBoardNameDraft] = useState('');
  const [showRenameBoardModal, setShowRenameBoardModal] = useState(false);
  const [showDeleteBoardModal, setShowDeleteBoardModal] = useState(false);
  const [isDeletingBoard, setIsDeletingBoard] = useState(false);
  const [quickCreateColumnId, setQuickCreateColumnId] = useState<string | null>(null);
  const [quickCreateStatus, setQuickCreateStatus] = useState<string>('TO DO');
  const [showProjectTeams, setShowProjectTeams] = useState(false);
  const [showHistoryDeleteConfirm, setShowHistoryDeleteConfirm] = useState(false);
  const [historyDeleteTicketId, setHistoryDeleteTicketId] = useState<string | null>(null);
  const [isHistoryDeleting, setIsHistoryDeleting] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [isSidePanelCollapsed, setIsSidePanelCollapsed] = useState(false);
  const [showFullscreenSwitcher, setShowFullscreenSwitcher] = useState(false);
  const [switcherTab, setSwitcherTab] = useState<'BOARDS' | 'TEAMS'>('BOARDS');
  const [members, setMembers] = useState<TeamEntry[]>([]);
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(id || null);
  const boardMenuRef = useRef<HTMLDivElement>(null);
  const canvasDropdownRef = useRef<HTMLDivElement>(null);

  const project = useMemo(() => projects.find((item) => item._id === id), [projects, id]);

  useEffect(() => {
     const fetchOrgMembers = async () => {
        try {
          const res: { success: boolean; data: TeamEntry[] } = await api.get('/organizations/members');
          if (res.success) setMembers(res.data);
        } catch (err) {
          console.error('Failed to fetch org members:', err);
        }
     };
    fetchOrgMembers();
  }, []);

  // Close board dropdown on outside click
  useEffect(() => {
    if (!showBoardMenu) return;
    const handler = (e: MouseEvent) => {
      if (boardMenuRef.current && !boardMenuRef.current.contains(e.target as Node)) {
        setShowBoardMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showBoardMenu]);

  // Close canvas dropdown on outside click
  useEffect(() => {
    if (!showCanvasColors) return;
    const handler = (e: MouseEvent) => {
      if (canvasDropdownRef.current && !canvasDropdownRef.current.contains(e.target as Node)) {
        setShowCanvasColors(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showCanvasColors]);

  useEffect(() => {
    const initProject = async () => {
      if (!id) return;
      
      // Fetch boards first
      await fetchBoards(id);
      
      // The store automatically sets activeBoard in fetchBoards,
    };
    
    initProject();
  }, [id, fetchBoards]);

  useEffect(() => {
    if (!id || !activeBoard?._id) return;
    
    fetchColumns(id, activeBoard._id);
    fetchTickets({ projectId: id, boardId: activeBoard._id });
    if (showHistory) fetchDeletedTickets(id);
    
    localStorage.setItem('infino-last-project', id);
    localStorage.setItem('infino-last-board', activeBoard._id);
  }, [id, activeBoard?._id, showHistory, fetchColumns, fetchTickets, fetchDeletedTickets]);

  useEffect(() => {
    if (!id) return;
    const authStorage = localStorage.getItem('infino-auth-storage');
    if (!authStorage) return;

    let orgId: string | null = null;
    try {
      const parsed = JSON.parse(authStorage);
      const currentOrg = parsed?.state?.currentOrg;
      orgId = typeof currentOrg === 'string' ? currentOrg : currentOrg?._id;
    } catch (err) {
      console.error('Failed to parse auth storage:', err);
    }
    if (!orgId) return;

    const socket = getSocket();
    socket.emit('join-org', orgId);
    
    // Fetch Active Sprint
    const fetchActiveSprint = async () => {
      try {
        const res: { success: boolean; data: { sprint: Sprint } } = await api.get(`/sprints/project/${id}/active`);
        if (res.success && res.data?.sprint) {
          setActiveSprintId(res.data.sprint._id);
          setActiveSprint(res.data.sprint);
        } else {
          setActiveSprintId(null);
          setActiveSprint(null);
        }
      } catch (err) {
        console.error('Failed to fetch active sprint:', err);
        setActiveSprintId(null);
        setActiveSprint(null);
      }
    };
    fetchActiveSprint();

    const refresh = (payload?: { projectId?: string }) => {
      if (payload?.projectId && payload.projectId !== id) return;
      fetchBoards(id);
      fetchActiveSprint();
      if (activeBoard?._id) {
        fetchColumns(id, activeBoard._id);
        fetchTickets({ projectId: id, boardId: activeBoard._id });
      }
    };

    socket.on('project:board-updated', refresh);
    socket.on('ticket:lifecycle', refresh);
    return () => {
      socket.off('project:board-updated', refresh);
      socket.off('ticket:lifecycle', refresh);
    };
  }, [id, activeBoard?._id, fetchBoards, fetchColumns, fetchTickets]);

  useEffect(() => {
    if (!id || !activeBoard?._id) return;
    const timeout = setTimeout(() => {
      fetchTickets({ projectId: id, boardId: activeBoard._id, search: searchQuery || undefined });
    }, 400);
    return () => clearTimeout(timeout);
  }, [id, activeBoard?._id, searchQuery, fetchTickets]);

  const sprintStats = useMemo(() => {
    const sprintTickets = tickets.filter(t => t.sprintId === activeSprintId);
    if (!sprintTickets.length) return { progress: 0, done: 0, total: 0 };
    
    // Check for "Done" column — we need its name or isDone flag
    // For simplicity, we'll check if the status is "DONE" or "DEPLOYED" (case-insensitive)
    const doneTickets = sprintTickets.filter(t => 
       t.status.toUpperCase() === 'DONE' || 
       t.status.toUpperCase() === 'DEPLOYED' ||
       t.status.toUpperCase().includes('COMPLETED')
    );
    
    return {
      total: sprintTickets.length,
      done: doneTickets.length,
      progress: Math.round((doneTickets.length / sprintTickets.length) * 100)
    };
  }, [tickets, activeSprintId]);

  const boardTickets = useMemo(() => {
    let filtered = tickets.filter((ticket) => 
      ticket.projectId === id && 
      (!activeBoard?._id || ticket.boardId === activeBoard._id)
    );

    // Sprint Filter (Optional toggle)
    if (activeSprintId && useSprintFilter) {
      filtered = filtered.filter(t => t.sprintId === activeSprintId);
    }

    // My Tickets Filter
    if (showMyTickets && user) {
      filtered = filtered.filter(t => (t.assignedUsers || []).some(u => (u._id || (u as unknown as string)) === user._id));
    }

    return filtered;
  }, [tickets, id, activeBoard?._id, activeSprintId, useSprintFilter, showMyTickets, user]);

  const handleCreateBoard = async () => {
    if (!id || !newBoardName.trim() || !canModify) return;
    const board = await createBoardRemote(id, { name: newBoardName.trim(), color: DEFAULT_BOARD_COLOR });
    if (board) {
      setActiveBoard(board);
      setNewBoardName('');
      setShowBoardCreator(false);
    }
  };

  const handleRenameBoard = async () => {
    if (!activeBoard?._id || !boardNameDraft.trim() || !canModify) return;
    await updateBoardRemote(activeBoard._id, { name: boardNameDraft.trim() });
    setShowBoardMenu(false);
    setShowRenameBoardModal(false);
  };

  const handleDeleteBoard = async () => {
    if (!activeBoard?._id || isDeletingBoard || !canModify) return;
    setIsDeletingBoard(true);
    try {
      const res: any = await api.delete(`/boards/${activeBoard._id}`);
      if (res.success && id) {
        await fetchBoards(id);
      }
    } catch {}
    setIsDeletingBoard(false);
    setShowBoardMenu(false);
    setShowDeleteBoardModal(false);
  };

  const handleAddColumn = async () => {
    if (!newColumnName.trim() || !id || !activeBoard?._id) return;
    
    const { addToast } = useToastStore.getState();
    
    // Check for duplicate column name in the same board
    const normalizedName = newColumnName.trim().toUpperCase();
    const duplicateExists = columns.some(col => col.name.toUpperCase() === normalizedName);
    if (duplicateExists) {
      addToast({
        type: 'error',
        title: 'Duplicate Column',
        message: `A column with the name "${normalizedName}" already exists in this board. Please use a different name.`
      });
      return;
    }
    
    try {
      const res: any = await api.post(`/columns/${id}`, {
        name: normalizedName,
        order: columns.length,
        boardId: activeBoard._id,
        posX: columns.length * 272,
        posY: 12,
      });
      if (res.success) {
        addColumnLocal(res.data);
        setNewColumnName('');
        setShowColumnCreator(false);
        addToast({
          type: 'success',
          title: 'Column Created',
          message: `Column "${normalizedName}" has been created successfully.`
        });
      } else if (res.message) {
        addToast({
          type: 'error',
          title: 'Error',
          message: res.message
        });
      }
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Error',
        message: err?.message || 'Failed to create column'
      });
    }
  };

  const handlePasteColumn = async () => {
    if (copiedColumnIds.length === 0 || !activeBoard?._id || !id) return;
    try {
      await Promise.all(
        copiedColumnIds.map((columnId) => api.post(`/columns/${columnId}/copy`, { targetBoardId: activeBoard._id }))
      );
      clearCopiedColumns();
      if (activeBoard?._id) {
        await fetchColumns(id, activeBoard._id);
      }
    } catch {}
  };

  const handlePasteBoard = async () => {
    if (!copiedBoardId || !id) return;
    try {
      const res: any = await duplicateBoardRemote(copiedBoardId, { targetProjectId: id });
      if (res.success) {
        clearCopiedBoard();
        await fetchBoards(id);
        setActiveBoard(res.data);
      }
    } catch {}
  };

  const handleOpenQuickCreate = (column: any) => {
    setQuickCreateColumnId(column._id);
    setQuickCreateStatus(column.name || 'TO DO');
  };

  const handleRestoreTicket = async (ticketId: string) => {
    setHistoryBusyId(ticketId);
    try {
      const res = await restoreTicket(ticketId);
      if (res.success) restoreTicketLocal(res.data);
    } finally {
      setHistoryBusyId(null);
    }
  };

  const handlePermanentDeleteClick = (ticketId: string) => {
    setHistoryDeleteTicketId(ticketId);
    setShowHistoryDeleteConfirm(true);
  };

  const confirmPermanentDelete = async () => {
    if (!historyDeleteTicketId) return;
    setIsHistoryDeleting(true);
    try {
      const res = await permanentlyDeleteTicket(historyDeleteTicketId);
      if (res.success) {
        removeDeletedTicketLocal(historyDeleteTicketId);
        setShowHistoryDeleteConfirm(false);
        setHistoryDeleteTicketId(null);
      }
    } finally {
      setIsHistoryDeleting(null as any); // Bug in type or just habit
      setIsHistoryDeleting(false);
    }
  };

  if (!project && projects.length > 0) {
    return (
      <div className="h-screen w-full bg-main flex items-center justify-center font-inter">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#1e1d22] text-white font-inter">
      {!isFullScreen && <Sidebar />}

      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {!isFullScreen && <Navbar onNewTicket={() => setTicketModal(true)} />}

        <div
          className={cn(
            "flex-1 flex flex-col overflow-hidden p-3 transition-all duration-700 relative",
            isFullScreen && "p-0"
          )}
          style={{ 
            backgroundColor: activeBoard?.wallpaperUrl ? 'transparent' : (activeBoard?.color || DEFAULT_BOARD_COLOR),
            backgroundImage: activeBoard?.wallpaperUrl ? `url(${activeBoard.wallpaperUrl})` : 'none',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat'
          }}
        >
          {activeBoard?.wallpaperUrl && <div className="absolute inset-0 bg-black/5 pointer-events-none" />}
          
          <div className={cn(
            "rounded-[24px] border border-white/10 bg-black/5 flex-1 flex overflow-hidden relative z-10",
            isFullScreen && "rounded-none border-none bg-transparent"
          )}>
            {!isFullScreen && (
              <aside className={cn(
                "shrink-0 bg-[#1c3156] text-white hidden lg:flex flex-col border-r border-white/10 transition-all duration-300",
                isSidePanelCollapsed ? "w-12 p-2" : "w-[250px] p-4"
              )}>
                <div className="flex items-center justify-between mb-4">
                  {!isSidePanelCollapsed && (
                    <div className="flex items-center gap-2 font-semibold">
                      <LayoutGrid className="w-4 h-4" />
                      {activeBoard?.name || 'Boards'}
                    </div>
                  )}
                  <div className={cn("flex items-center gap-1", isSidePanelCollapsed && "flex-col")}>
                    {!isSidePanelCollapsed && (
                      <button onClick={() => setShowBoardCreator((value) => !value)} className="p-1 rounded hover:bg-accent-hover text-muted hover:text-accent" title="Add Board">
                        <Plus className="w-4 h-4" />
                      </button>
                    )}
                    <button 
                      onClick={() => setIsSidePanelCollapsed(!isSidePanelCollapsed)} 
                      className="p-1 rounded hover:bg-accent/20"
                      title={isSidePanelCollapsed ? "Expand Panel" : "Collapse Panel"}
                    >
                      <ChevronDown className={cn("w-4 h-4 transition-transform", isSidePanelCollapsed ? "rotate-[-90deg]" : "rotate-90")} />
                    </button>
                  </div>
                </div>

                {showBoardCreator && !isSidePanelCollapsed && (
                  <div className="mb-3 space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
                    <div className="relative">
                      <input
                        autoFocus
                        className="w-full h-9 rounded-lg bg-black/20 border border-white/10 px-3 pr-8 text-sm text-white outline-none placeholder:text-white/50 focus:border-blue-500/50"
                        placeholder="Board name..."
                        value={newBoardName}
                        onChange={(event) => setNewBoardName(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') handleCreateBoard();
                          if (event.key === 'Escape') { setShowBoardCreator(false); setNewBoardName(''); }
                        }}
                      />
                      <button
                        onClick={() => { setShowBoardCreator(false); setNewBoardName(''); }}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-accent-hover text-muted hover:text-accent transition-colors"
                        title="Cancel"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex gap-1.5">
                      <button onClick={handleCreateBoard} disabled={!newBoardName.trim()} className="flex-1 h-8 rounded-lg bg-blue-600 hover:bg-blue-700 text-sm font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
                        Save
                      </button>
                      <button onClick={() => { setShowBoardCreator(false); setNewBoardName(''); }} className="h-8 px-3 rounded-lg bg-accent/10 hover:bg-white/20 text-sm font-medium transition-colors">
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {!isSidePanelCollapsed ? (
                  <div className="space-y-2 overflow-y-auto custom-scrollbar flex-1">
                    {boards.map((board) => (
                      <button
                        key={board._id}
                        onClick={() => setActiveBoard(board)}
                        className={`w-full text-left rounded-xl px-3 py-3 transition border ${activeBoard?._id === board._id ? 'bg-accent/10 border-accent/20' : 'bg-transparent border-transparent hover:bg-accent-hover'}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold truncate text-white">{board.name}</span>
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: board.color || DEFAULT_BOARD_COLOR }} />
                        </div>
                        {board.description && <p className="text-xs text-white/60 mt-1 line-clamp-2">{board.description}</p>}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2 overflow-y-auto flex-1">
                    {boards.map((board) => (
                      <button
                        key={board._id}
                        onClick={() => setActiveBoard(board)}
                        className={cn(
                          "w-8 h-8 rounded-lg flex items-center justify-center transition border",
                          activeBoard?._id === board._id ? 'bg-accent/10 border-white/20' : 'bg-transparent border-transparent hover:bg-accent/10'
                        )}
                        title={board.name}
                      >
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: board.color || DEFAULT_BOARD_COLOR }} />
                      </button>
                    ))}
                  </div>
                )}
              </aside>
            )}
            <section className="flex-1 min-w-0 flex flex-col bg-transparent relative">
              {!activeBoard ? (
                <div className="flex-1 flex items-center justify-center p-8 animate-in fade-in duration-500">
                  {boards.length === 0 ? (
                    <div className="w-full max-w-xl rounded-[28px] border border-white/10 bg-black/10 backdrop-blur-xl p-8 text-center animate-in zoom-in-95 duration-300">
                      <h2 className="text-2xl font-bold text-white uppercase tracking-tight">Add your board</h2>
                      <p className="mt-2 text-sm text-white/70">This project does not have any board right now. Create one to start adding columns and tickets.</p>
                      <button
                        onClick={() => setShowBoardCreator(true)}
                        className="mt-6 h-11 px-5 rounded-xl bg-white text-slate-900 text-sm font-black uppercase tracking-widest shadow-xl shadow-white/10 hover:scale-105 transition-all"
                      >
                        <Plus className="w-4 h-4 inline mr-2" />
                        Create board
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-4">
                       <Loader2 className="w-10 h-10 text-white animate-spin opacity-20" />
                       <p className="text-[10px] font-black text-white uppercase tracking-[0.3em] animate-pulse">Synchronizing Workspace...</p>
                    </div>
                  )}
                </div>
              ) : (
              <>
              <div className="h-16 shrink-0 px-5 flex items-center justify-between border-b border-white/10 bg-black/40 backdrop-blur-xl sticky top-0 z-50 shadow-lg">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="min-w-0">
                    <h1 className="text-xl font-bold truncate drop-shadow-md">{project?.name || 'Project'}</h1>
                    <div className="flex items-center gap-2 text-sm text-white/90 relative">
                      <button onClick={() => { setShowCanvasColors(false); setShowBoardMenu((value) => !value); }} className="flex items-center gap-2 relative z-50 hover:text-white transition-colors">
                        <span className="font-semibold drop-shadow-sm">{activeBoard?.name || 'Board'}</span>
                        <ChevronDown className="w-4 h-4" />
                      </button>
                      <button 
                         onClick={() => setShowProjectTeams(true)}
                         className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-accent/5 border border-white/10 text-[10px] font-black uppercase tracking-widest hover:bg-accent/20 transition-all ml-2"
                      >
                         <ShieldCheck className="w-3 h-3 text-blue-400" />
                         Project Credentials
                      </button>
                      {showBoardMenu && (
                          <div ref={boardMenuRef} className="absolute left-0 top-full mt-2 w-48 rounded-xl border border-white/10 bg-[#2b2b31] p-2 shadow-2xl z-[200]">
                          <div className="lg:hidden border-b border-white/5 mb-2 pb-2">
                            <p className="text-[9px] font-black text-white/30 uppercase tracking-[0.2em] px-3 mb-2">Switch Board</p>
                            <div className="max-h-48 overflow-y-auto custom-scrollbar">
                              {boards.map((b) => (
                                <button
                                  key={b._id}
                                  onClick={() => { setActiveBoard(b); setShowBoardMenu(false); }}
                                  className={cn(
                                    "w-full text-left px-3 py-2 rounded-md text-xs transition-colors flex items-center justify-between gap-3",
                                    activeBoard?._id === b._id ? "bg-blue-500/20 text-blue-400" : "hover:bg-white/5 text-white/70"
                                  )}
                                >
                                  <span className="truncate">{b.name}</span>
                                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: b.color || DEFAULT_BOARD_COLOR }} />
                                </button>
                              ))}
                            </div>
                          </div>

                          <button
                            onClick={() => {
                              setBoardNameDraft(activeBoard?.name || '');
                              setShowBoardMenu(false);
                              setShowRenameBoardModal(true);
                            }}
                            className="w-full text-left px-3 py-2 rounded-md text-sm hover:bg-accent/20 flex items-center gap-2"
                          >
                            <Pencil className="w-4 h-4" />
                            Rename board
                          </button>
                          <button
                            onClick={() => {
                              if (!activeBoard?._id) return;
                              setCopiedBoard(activeBoard._id, activeBoard.name);
                              setShowBoardMenu(false);
                            }}
                            className="w-full text-left px-3 py-2 rounded-md text-sm hover:bg-accent/20 flex items-center gap-2"
                          >
                            <Copy className="w-4 h-4" />
                            Copy board
                          </button>
                          <button
                            onClick={async () => {
                              if (!activeBoard?._id || !id) return;
                              const res: any = await duplicateBoardRemote(activeBoard._id, { targetProjectId: id });
                              if (res.success) {
                                await fetchBoards(id);
                                setActiveBoard(res.data);
                              }
                              setShowBoardMenu(false);
                            }}
                            className="w-full text-left px-3 py-2 rounded-md text-sm hover:bg-accent/20 flex items-center gap-2"
                          >
                            <ClipboardPaste className="w-4 h-4" />
                            Duplicate board
                          </button>
                          <button
                            onClick={() => {
                              setShowBoardMenu(false);
                              setShowDeleteBoardModal(true);
                            }}
                            className="w-full text-left px-3 py-2 rounded-md text-sm hover:bg-accent/20 flex items-center gap-2 text-red-200"
                          >
                            <Trash2 className="w-4 h-4" />
                            Remove board
                          </button>
                          </div>
                      )}
                    </div>
                  </div>

                  {activeSprint && (
                    <div className="hidden md:flex items-center gap-4 px-4 py-2 bg-accent/5 border border-white/10 rounded-2xl ml-4 animate-in fade-in slide-in-from-left-4 duration-500">
                      <div className="flex flex-col min-w-[80px]">
                         <span className="text-[8px] font-black uppercase tracking-[0.2em] text-white/30 mb-0.5">Sprint</span>
                         <span className="text-[10px] font-black text-blue-400 truncate max-w-[120px] uppercase tracking-tighter">{activeSprint.name}</span>
                      </div>
                      <div className="w-28 flex flex-col justify-center">
                         <div className="flex justify-between items-center mb-1 px-0.5">
                            <span className="text-[9px] font-black text-white/40">{sprintStats.progress}%</span>
                            <span className="text-[9px] font-black text-white/40">{sprintStats.done}/{sprintStats.total}</span>
                         </div>
                         <div className="h-1.5 w-full bg-accent/5 border border-white/10 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.3)] transition-all duration-700 ease-out" 
                              style={{ width: `${sprintStats.progress}%` }} 
                            />
                         </div>
                      </div>
                      <div className="flex items-center gap-3 border-l border-white/10 pl-4 ml-1">
                         <span className="text-[9px] font-black uppercase tracking-widest text-white/30">Active Only</span>
                         <button 
                            onClick={() => setUseSprintFilter(!useSprintFilter)}
                            className={cn("w-9 h-4.5 rounded-full p-1 transition-all flex items-center shrink-0", useSprintFilter ? "bg-blue-600 justify-end" : "bg-accent/10 justify-start")}
                         >
                            <div className="w-2.5 h-2.5 rounded-full bg-white shadow-sm" />
                         </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative group">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/80 group-focus-within:text-blue-400 transition-colors" />
                    <input
                      className="h-10 w-32 md:w-60 rounded-xl bg-white/10 border border-white/20 pl-9 pr-3 text-sm outline-none placeholder:text-white/50 text-white focus:bg-white/20 focus:border-blue-500/30 transition-all shadow-sm"
                      placeholder="Find..."
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                    />
                  </div>
                  <button onClick={() => setShowColumnCreator((value) => !value)} className="h-10 w-10 md:w-auto md:px-4 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-sm font-bold hover:bg-white/20 transition-all shadow-sm" title="Add list">
                    <Plus className="w-4 h-4 md:mr-1" />
                    <span className="hidden md:inline">Add list</span>
                  </button>
                  {copiedColumnIds.length > 0 && (
                    <button onClick={handlePasteColumn} className="h-10 px-4 rounded-xl bg-accent/10 text-sm font-semibold relative z-50">
                      <ClipboardPaste className="w-4 h-4 inline mr-1" />
                      Paste columns ({copiedColumnIds.length})
                    </button>
                  )}
                  {copiedBoardId && (
                    <button onClick={handlePasteBoard} className="h-10 px-4 rounded-xl bg-accent/10 text-sm font-semibold relative z-50">
                      <ClipboardPaste className="w-4 h-4 inline mr-1" />
                      Paste board
                    </button>
                  )}
                  <div ref={canvasDropdownRef} className="relative">
                    <button onClick={() => { setShowBoardMenu(false); setShowCanvasColors((value) => !value); }} className="h-10 w-10 md:w-auto md:px-4 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-sm font-bold hover:bg-white/20 transition-all shadow-sm relative z-50" title="Canvas">
                      <Palette className="w-4 h-4 md:mr-1" />
                      <span className="hidden md:inline">Canvas</span>
                    </button>
                    {showCanvasColors && (
                      // ... (rest of the dropdown logic)
                      <div className="absolute right-0 top-full mt-2 w-72 rounded-xl border border-white/10 bg-[#2b2b31] p-4 shadow-3xl z-50 animate-in zoom-in-95 duration-200">
                        <div className="space-y-4">
                           <div>
                             <p className="text-[10px] font-black text-white/40 uppercase tracking-widest mb-3">Colors</p>
                             <div className="grid grid-cols-4 gap-2">
                               {CANVAS_COLORS.map((color) => (
                                 <button
                                   key={color}
                                   onClick={async () => {
                                     if (!activeBoard?._id) return;
                                     await updateBoardRemote(activeBoard._id, { color, wallpaperUrl: '' });
                                     setShowCanvasColors(false);
                                   }}
                                   className="h-10 rounded-lg border border-white/10 hover:scale-110 transition-all hover:shadow-lg"
                                   style={{ backgroundColor: color }}
                                 />
                               ))}
                             </div>
                           </div>
                           
                           <div className="pt-4 border-t border-white/5">
                             <div className="flex items-center justify-between mb-3">
                                <p className="text-[10px] font-black text-white/40 uppercase tracking-widest">Wallpapers</p>
                                <label className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-600/20 border border-blue-500/30 text-[9px] font-black text-blue-400 uppercase tracking-widest hover:bg-blue-600 hover:text-white cursor-pointer transition-all">
                                   <Plus className="w-3 h-3" />
                                   Custom Wallpaper
                                   <input 
                                     type="file" 
                                     className="hidden" 
                                     accept="image/*" 
                                     onChange={async (e) => {
                                        const file = e.target.files?.[0];
                                        if (file && activeBoard?._id) {
                                           const reader = new FileReader();
                                           reader.onloadend = async () => {
                                              await updateBoardRemote(activeBoard._id, { wallpaperUrl: reader.result as string, color: 'transparent' });
                                           };
                                           reader.readAsDataURL(file);
                                        }
                                     }}
                                   />
                                </label>
                             </div>
                             <div className="grid grid-cols-4 gap-2">
                               {WALLPAPERS.map((wp) => (
                                 <button
                                   key={wp}
                                   onClick={async () => {
                                     if (!activeBoard?._id) return;
                                     await updateBoardRemote(activeBoard._id, { wallpaperUrl: wp, color: 'transparent' });
                                     setShowCanvasColors(false);
                                   }}
                                   className="h-10 rounded-lg border border-white/10 bg-center bg-cover hover:scale-110 transition-all hover:shadow-lg relative group"
                                   style={{ backgroundImage: `url(${wp})` }}
                                 >
                                    <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg" />
                                 </button>
                               ))}
                             </div>
                           </div>
                        </div>
                      </div>
                    )}
                  </div>
                  <button onClick={() => setShowHistory((value) => !value)} className="h-10 w-10 md:w-auto md:px-4 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-sm font-bold hover:bg-white/20 transition-all shadow-sm" title="History">
                    <PanelBottomOpen className="w-4 h-4 md:mr-1" />
                    <span className="hidden md:inline">History</span>
                  </button>
                  <button 
                    onClick={() => setIsFullScreen(!isFullScreen)} 
                    className="h-10 w-10 flex items-center justify-center rounded-xl bg-white/20 border border-white/20 text-sm font-bold hover:bg-white/30 transition-all shadow-sm"
                    title={isFullScreen ? "Minimize" : "Full Screen"}
                  >
                    {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {showColumnCreator && (
                <div className="px-5 py-3 border-b border-white/10 bg-black/10 flex items-center gap-2">
                  <input
                    className="h-9 w-52 rounded-lg bg-accent/10 border border-white/10 px-3 text-sm text-white outline-none placeholder:text-white/50"
                    placeholder="List name"
                    value={newColumnName}
                    onChange={(event) => setNewColumnName(event.target.value)}
                    onKeyDown={(event) => event.key === 'Enter' && handleAddColumn()}
                  />
                  <button onClick={handleAddColumn} className="h-9 px-3 rounded-lg bg-white text-slate-900 text-sm font-semibold">
                    Save
                  </button>
                </div>
              )}

              <div className="flex-1 overflow-hidden p-3 relative">
                <KanbanBoard 
                  columns={columns} 
                  tickets={boardTickets} 
                  onTicketClick={(id, tab) => setSelectedTicketId({ id, tab })} 
                  onQuickAdd={handleOpenQuickCreate} 
                  isFullScreen={isFullScreen}
                />

                {isFullScreen && (
                  <>
                  {/* Bottom bar */}
                  <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-5 py-2.5 bg-[#1a1a1f]/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl">
                    <button 
                      onClick={() => setShowFullscreenSwitcher(true)}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all border bg-blue-600/20 text-blue-400 border-blue-500/30 hover:bg-blue-600 hover:text-white"
                    >
                      <Layers className="w-4 h-4" />
                      Command Center
                    </button>
                    <div className="w-px h-6 bg-accent/10 shrink-0" />
                    <button 
                      onClick={() => setIsFullScreen(false)}
                      className="p-2 rounded-xl bg-accent/10 hover:bg-white/20 transition-colors text-white"
                    >
                      <Minimize2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Command Center Modal */}
                  {showFullscreenSwitcher && (
                    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
                      <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={() => setShowFullscreenSwitcher(false)} />
                      <div className="relative w-full max-w-5xl h-[90vh] bg-[#131317] border border-white/10 rounded-3xl shadow-[0_40px_120px_rgba(0,0,0,0.7)] flex flex-col overflow-hidden animate-in zoom-in-95 fade-in duration-300">
                        
                        {/* Header */}
                        <div className="px-10 pt-8 pb-6 border-b border-white/10 shrink-0">
                          <div className="flex items-center justify-between">
                            <div>
                              <h2 className="text-2xl font-black text-white tracking-tight">Command Center</h2>
                              <p className="text-sm text-white/40 mt-1 font-medium">Switch between projects, boards & team members</p>
                            </div>
                            <button 
                              onClick={() => setShowFullscreenSwitcher(false)} 
                              className="w-10 h-10 rounded-xl bg-accent/5 hover:bg-accent/20 flex items-center justify-center text-white/60 hover:text-white transition-all"
                            >
                              ✕
                            </button>
                          </div>
                          
                          {/* Tabs */}
                          <div className="flex items-center gap-1 mt-6 bg-accent/5 p-1.5 rounded-xl max-w-md">
                            <button 
                              onClick={() => setSwitcherTab('BOARDS')}
                              className={cn("flex-1 text-xs font-black uppercase tracking-widest py-3 rounded-lg transition-all", switcherTab === 'BOARDS' ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20" : "text-white/40 hover:text-white hover:bg-accent/10")}
                            >
                              Projects & Boards
                            </button>
                            <button 
                              onClick={() => setSwitcherTab('TEAMS')}
                              className={cn("flex-1 text-xs font-black uppercase tracking-widest py-3 rounded-lg transition-all", switcherTab === 'TEAMS' ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20" : "text-white/40 hover:text-white hover:bg-accent/10")}
                            >
                              Team Members
                            </button>
                          </div>
                        </div>

                        {/* Body */}
                        <div className="flex-1 overflow-y-auto custom-scrollbar p-8">
                          {switcherTab === 'BOARDS' && (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                              {projects.map(p => {
                                const isExpanded = expandedProjectId === p._id;
                                const projectBoards = boards.filter(b => b.projectId === p._id);
                                const isActiveProject = p._id === id;
                                return (
                                  <div key={p._id} className={cn(
                                    "rounded-xl border transition-all flex flex-col",
                                    isActiveProject ? "border-blue-500/30 bg-blue-600/5" : "border-white/5 bg-white/[0.02] hover:border-white/10"
                                  )}>
                                    <button
                                      onClick={() => setExpandedProjectId(isExpanded ? null : p._id)}
                                      className="w-full flex items-center justify-between px-4 py-3.5 group"
                                    >
                                      <div className="flex items-center gap-3">
                                        <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center text-sm font-black shadow-md", isActiveProject ? "bg-blue-600 text-white shadow-blue-600/30" : "bg-accent/10 text-white/70")}>
                                          {p.name?.charAt(0)?.toUpperCase() || 'P'}
                                        </div>
                                        <div className="text-left">
                                          <p className={cn("text-sm font-bold truncate", isActiveProject ? "text-blue-400" : "text-white")}>{p.name}</p>
                                          <p className="text-[10px] text-white/30 font-medium">{projectBoards.length} board{projectBoards.length !== 1 ? 's' : ''}</p>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-3">
                                        {isActiveProject && (
                                          <span className="text-[9px] font-black uppercase tracking-widest px-2.5 py-1 bg-blue-600/20 text-blue-400 rounded-full border border-blue-500/20">Active</span>
                                        )}
                                        <ChevronDown className={cn("w-5 h-5 text-white/30 transition-transform duration-200", isExpanded ? "rotate-180" : "")} />
                                      </div>
                                    </button>
                                    
                                    {isExpanded && (
                                      <div className="px-4 pb-3 space-y-1.5 border-t border-white/5 pt-3">
                                        {projectBoards.length > 0 ? projectBoards.map(b => (
                                          <button
                                            key={b._id}
                                            onClick={() => {
                                              if (p._id !== id) {
                                                navigate(`/projects/${p._id}`);
                                              } else {
                                                setActiveBoard(b);
                                              }
                                              setShowFullscreenSwitcher(false);
                                            }}
                                            className={cn(
                                              "w-full text-left px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 transition-all",
                                              activeBoard?._id === b._id && isActiveProject
                                                ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20" 
                                                : "hover:bg-accent/10 text-white/70 hover:text-white"
                                            )}
                                          >
                                            <span className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/20" style={{ backgroundColor: b.color || DEFAULT_BOARD_COLOR }} />
                                            {b.name}
                                            {activeBoard?._id === b._id && isActiveProject && (
                                              <span className="ml-auto text-[8px] font-black uppercase tracking-widest opacity-70">Current</span>
                                            )}
                                          </button>
                                        )) : (
                                          <p className="text-xs text-white/20 px-4 py-3 italic">No boards in this project</p>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {switcherTab === 'TEAMS' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                              {members.map(m => {
                                const isMe = user?._id === m._id;
                                return (
                                  <button 
                                    key={m._id}
                                    disabled={isMe}
                                    onClick={() => {
                                      if (isMe) return;
                                      setShowFullscreenSwitcher(false);
                                      setIsFullScreen(false);
                                      navigate(`/tickets?search=${encodeURIComponent(m.firstName + ' ' + m.lastName)}`);
                                    }}
                                    className={cn(
                                      "flex items-center gap-4 p-5 rounded-2xl border transition-all text-left relative overflow-hidden",
                                      isMe 
                                        ? "border-white/5 bg-white/[0.01] opacity-70 cursor-default" 
                                        : "border-white/5 bg-white/[0.02] hover:border-blue-500/30 hover:bg-blue-600/5 group"
                                    )}
                                  >
                                    <div className={cn(
                                      "w-14 h-14 rounded-2xl border-2 border-white/10 flex items-center justify-center text-lg font-black text-white uppercase shadow-xl overflow-hidden shrink-0 transition-transform text-center",
                                      isMe ? "bg-accent/5" : "bg-gradient-to-br from-blue-600 to-indigo-700 group-hover:scale-105"
                                    )}>
                                      {(m.avatarUrl || (isMe && user?.avatarUrl)) ? (
                                        <img 
                                          src={m.avatarUrl || user?.avatarUrl || ''} 
                                          alt={m.firstName} 
                                          className="w-full h-full object-cover" 
                                          onError={(e) => {
                                            const img = e.currentTarget;
                                            img.style.display = 'none';
                                            // Handle case where image fails to load
                                          }}
                                        />
                                      ) : (
                                        m.firstName?.[0]
                                      )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-2">
                                        <p className={cn("text-sm font-bold truncate transition-colors", isMe ? "text-white/60" : "text-white group-hover:text-blue-400")}>
                                          {m.firstName} {m.lastName}
                                        </p>
                                      </div>
                                      <p className="text-[10px] text-white/30 uppercase tracking-wider font-medium mt-0.5">{m.designation || m.role || 'Member'}</p>
                                    </div>
                                    {isMe && (
                                      <div className="absolute top-3 right-3 text-[9px] font-black uppercase tracking-widest px-2 py-0.5 bg-accent/5 text-white/30 rounded border border-white/5">
                                        You
                                      </div>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                  </>
                )}
              </div>
              </>
              )}
            </section>

            {showHistory && (
              <aside className="hidden md:flex w-[300px] shrink-0 bg-[#2b2b31] border-l border-white/10 flex-col">
                <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold">History</h3>
                    <p className="text-[11px] text-white/50">Deleted cards for 35 days</p>
                  </div>
                  <button onClick={() => setShowHistory(false)} className="p-1 rounded hover:bg-accent/20">
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-3">
                  {deletedTickets.length === 0 ? (
                    <div className="rounded-xl border border-white/10 p-4 text-sm text-white/60">No deleted cards yet.</div>
                  ) : (
                    deletedTickets.map((ticket) => (
                      <div key={ticket._id} className="rounded-xl bg-accent/5 border border-white/10 p-3 space-y-3">
                        <div>
                          <h4 className="text-sm font-semibold">{ticket.title}</h4>
                          <p className="text-[11px] text-white/50 mt-1">
                            {ticket.deletedAt ? new Date(ticket.deletedAt).toLocaleString() : 'recently deleted'}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleRestoreTicket(ticket._id)}
                            disabled={historyBusyId === ticket._id}
                            className="flex-1 h-9 rounded-lg bg-white text-slate-900 text-xs font-semibold"
                          >
                            <ArchiveRestore className="w-3.5 h-3.5 inline mr-1" />
                            Restore
                          </button>
                          <button
                            onClick={() => handlePermanentDeleteClick(ticket._id)}
                            disabled={historyBusyId === ticket._id}
                            className="h-9 px-3 rounded-lg bg-red-500/20 text-red-200 text-xs font-semibold"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </aside>
            )}
          </div>
        </div>
      </main>

      <CreateTicketModal
        isOpen={isTicketModalOpen}
        onClose={() => setTicketModal(false)}
        projectId={id}
        boardId={activeBoard?._id}
      />
      <CreateTicketModal
        isOpen={Boolean(quickCreateColumnId)}
        onClose={() => setQuickCreateColumnId(null)}
        projectId={id}
        boardId={activeBoard?._id}
        columnId={quickCreateColumnId || undefined}
        initialStatus={quickCreateStatus}
      />
      <CreateProjectModal isOpen={isProjectModalOpen} onClose={() => setProjectModal(false)} />
      <TicketDetailModal 
        ticketId={selectedTicketId?.id || null} 
        initialTab={selectedTicketId?.tab}
        onClose={() => setSelectedTicketId(null)} 
      />
      
      {id && (
        <ProjectTeamsModal 
          isOpen={showProjectTeams} 
          onClose={() => setShowProjectTeams(false)} 
          projectId={id} 
          projectName={project?.name || 'Project'} 
        />
      )}

      {showRenameBoardModal && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowRenameBoardModal(false)} />
          <div className="relative w-full max-w-md rounded-2xl bg-[#16181f] border border-white/10 shadow-2xl p-6">
            <h3 className="text-lg font-bold text-white">Rename Board?</h3>
            <p className="text-sm text-white/60 mt-2">Update the board name for this project workspace.</p>
            {copiedColumnNames.length > 0 && (
              <p className="text-xs text-white/40 mt-2">
                Copied columns ready: {copiedColumnNames.filter(Boolean).join(', ')}
              </p>
            )}
            {copiedBoardName && <p className="text-xs text-white/40 mt-2">Copied board ready: {copiedBoardName}</p>}
            <input
              autoFocus
              className="mt-5 h-11 w-full rounded-xl bg-accent/10 border border-white/10 px-3 text-sm text-white outline-none"
              value={boardNameDraft}
              onChange={(event) => setBoardNameDraft(event.target.value)}
              onKeyDown={(event) => event.key === 'Enter' && handleRenameBoard()}
            />
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setShowRenameBoardModal(false)}
                className="h-10 px-4 rounded-lg border border-white/10 text-sm font-semibold text-white/80"
              >
                Cancel
              </button>
              <button
                onClick={handleRenameBoard}
                className="h-10 px-4 rounded-lg bg-white text-slate-900 text-sm font-semibold"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmationModal
        isOpen={showDeleteBoardModal}
        onClose={() => setShowDeleteBoardModal(false)}
        onConfirm={handleDeleteBoard}
        loading={isDeletingBoard}
        title="Delete Board?"
        message="Are you sure you want to delete this board? All columns and tickets inside this board will be removed."
        confirmText="Delete"
        cancelText="Cancel"
        type="danger"
      />

      <ConfirmationModal
        isOpen={showHistoryDeleteConfirm}
        onClose={() => setShowHistoryDeleteConfirm(false)}
        onConfirm={confirmPermanentDelete}
        loading={isHistoryDeleting}
        title="Wipe Ticket Data?"
        message="This ticket will be scrubbed from the database and history logs. Recovery is not possible after this operation."
        confirmText="Finalize Wipe"
        cancelText="Keep in History"
        type="danger"
      />
    </div>
  );
}

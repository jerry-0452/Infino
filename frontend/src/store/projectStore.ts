import { create } from 'zustand';
import type { Project, TicketColumn, Board } from '../types';
import api from '../services/api';
import {
  getMyProjects,
  deleteProject as apiDeleteProject,
  updateProject as apiUpdateProject,
  getProjectBoards,
  createBoard as apiCreateBoard,
  updateBoard as apiUpdateBoard,
} from '../services/project.service';

interface ProjectState {
  projects: Project[];
  activeProject: Project | null;
  boards: Board[];
  activeBoard: Board | null;
  columns: TicketColumn[];
  copiedColumnIds: string[];
  copiedColumnNames: string[];
  copiedBoardId: string | null;
  copiedBoardName: string | null;
  loading: boolean;
  setProjects: (projects: Project[]) => void;
  setActiveProject: (project: Project | null) => void;
  setBoards: (boards: Board[]) => void;
  setActiveBoard: (board: Board | null) => void;
  addCopiedColumn: (columnId: string, columnName?: string | null) => void;
  clearCopiedColumns: () => void;
  setCopiedBoard: (boardId: string, boardName?: string | null) => void;
  clearCopiedBoard: () => void;
  fetchProjects: () => Promise<void>;
  fetchBoards: (projectId: string) => Promise<void>;
  fetchColumns: (projectId: string, boardId?: string) => Promise<void>;
  createBoardRemote: (projectId: string, data: { name: string; description?: string; color?: string }) => Promise<Board | null>;
  updateBoardRemote: (boardId: string, data: { name?: string; description?: string; color?: string; wallpaperUrl?: string; order?: number }) => Promise<void>;
  addProject: (project: Project) => void;
  deleteProject: (projectId: string) => Promise<void>;
  updateProjectLocal: (projectId: string, data: Partial<Project>) => void;
  updateProjectRemote: (projectId: string, data: { name?: string; description?: string }) => Promise<void>;
  updateColumnLocal: (columnId: string, data: Partial<TicketColumn>) => void;
  addColumnLocal: (column: TicketColumn) => void;
  removeColumnLocal: (columnId: string) => void;
  setColumns: (columns: TicketColumn[]) => void;
}

export const useProjectStore = create<ProjectState>((set) => ({
  projects: [],
  activeProject: null,
  boards: [],
  activeBoard: null,
  columns: [],
  copiedColumnIds: typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('infino-copied-column-ids') || '[]') : [],
  copiedColumnNames: typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('infino-copied-column-names') || '[]') : [],
  copiedBoardId: typeof window !== 'undefined' ? localStorage.getItem('infino-copied-board-id') : null,
  copiedBoardName: typeof window !== 'undefined' ? localStorage.getItem('infino-copied-board-name') : null,
  loading: false,

  setProjects: (projects) => set({ projects }),
  setActiveProject: (project) => {
    set({ activeProject: project });
  },
  setBoards: (boards) => set({ boards }),
  setActiveBoard: (board) => set({ activeBoard: board }),
  addCopiedColumn: (columnId, columnName = null) => {
    if (typeof window !== 'undefined') {
      const ids = JSON.parse(localStorage.getItem('infino-copied-column-ids') || '[]') as string[];
      const names = JSON.parse(localStorage.getItem('infino-copied-column-names') || '[]') as string[];
      if (!ids.includes(columnId)) {
        ids.push(columnId);
        names.push(columnName || '');
      }
      localStorage.setItem('infino-copied-column-ids', JSON.stringify(ids));
      localStorage.setItem('infino-copied-column-names', JSON.stringify(names));
    }
    set((state) => state.copiedColumnIds.includes(columnId)
      ? state
      : {
          copiedColumnIds: [...state.copiedColumnIds, columnId],
          copiedColumnNames: [...state.copiedColumnNames, columnName || ''],
        });
  },
  clearCopiedColumns: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('infino-copied-column-ids');
      localStorage.removeItem('infino-copied-column-names');
    }
    set({ copiedColumnIds: [], copiedColumnNames: [] });
  },
  setCopiedBoard: (boardId, boardName = null) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('infino-copied-board-id', boardId);
      if (boardName) localStorage.setItem('infino-copied-board-name', boardName);
      else localStorage.removeItem('infino-copied-board-name');
    }
    set({ copiedBoardId: boardId, copiedBoardName: boardName || null });
  },
  clearCopiedBoard: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('infino-copied-board-id');
      localStorage.removeItem('infino-copied-board-name');
    }
    set({ copiedBoardId: null, copiedBoardName: null });
  },

  fetchProjects: async () => {
    // Don't set loading to prevent UI flickering on frequent fetches
    try {
      const res = await getMyProjects();
      if (res.success) set({ projects: res.data, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  fetchBoards: async (projectId: string) => {
    try {
      const res = await getProjectBoards(projectId);
      if (res.success) {
        const boards = [...res.data].sort((a: any, b: any) => (a.order ?? 0) - (b.order ?? 0));
        set((state) => ({
          boards,
          activeBoard: state.activeBoard && boards.some((board) => board._id === state.activeBoard?._id)
            ? boards.find((board) => board._id === state.activeBoard?._id) || boards[0] || null
            : boards[0] || null,
        }));
      }
    } catch {}
  },

  fetchColumns: async (projectId: string, boardId?: string) => {
    try {
      const res: any = await api.get(`/columns/${projectId}`, {
        params: boardId ? { boardId } : undefined,
      });
      // Axios interceptor already unwraps response.data, so res = { success, data }
      if (res?.success && res?.data) {
        const sorted = [...res.data].sort((a: any, b: any) => (a.order ?? 0) - (b.order ?? 0));
        set({ columns: sorted });
      } else if (res?.data?.success) {
        // Fallback if interceptor didn't unwrap
        const sorted = [...res.data.data].sort((a: any, b: any) => (a.order ?? 0) - (b.order ?? 0));
        set({ columns: sorted });
      }
    } catch (_err) {}
  },

  createBoardRemote: async (projectId, data) => {
    try {
      const res = await apiCreateBoard(projectId, data);
      if (res.success) {
        set((state) => ({
          boards: [...state.boards, res.data].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
          activeBoard: res.data,
        }));
        return res.data;
      }
    } catch {}
    return null;
  },

  updateBoardRemote: async (boardId, data) => {
    try {
      const res = await apiUpdateBoard(boardId, data);
      if (res.success) {
        set((state) => ({
          boards: state.boards.map((board) => board._id === boardId ? { ...board, ...data } : board),
          activeBoard: state.activeBoard?._id === boardId ? { ...state.activeBoard, ...data } as Board : state.activeBoard,
        }));
      }
    } catch {}
  },

  addProject: (project) => set((state) => ({ projects: [project, ...state.projects] })),

  updateProjectLocal: (projectId, data) => set((state) => ({
    projects: state.projects.map(p => p._id === projectId ? { ...p, ...data } : p),
    activeProject: state.activeProject?._id === projectId ? { ...state.activeProject, ...data } as Project : state.activeProject,
  })),

  updateProjectRemote: async (projectId, data) => {
    try {
      const res = await apiUpdateProject(projectId, data);
      if (res.success) {
        set((state) => ({
          projects: state.projects.map(p => p._id === projectId ? { ...p, ...data } : p),
          activeProject: state.activeProject?._id === projectId ? { ...state.activeProject, ...data } as Project : state.activeProject,
        }));
      }
    } catch (err) {}
  },

  deleteProject: async (projectId) => {
    try {
      await apiDeleteProject(projectId);
      set((state) => ({ 
        projects: state.projects.filter(p => p._id !== projectId),
        activeProject: state.activeProject?._id === projectId ? null : state.activeProject,
        boards: state.activeProject?._id === projectId ? [] : state.boards,
        activeBoard: state.activeProject?._id === projectId ? null : state.activeBoard,
        columns: state.activeProject?._id === projectId ? [] : state.columns
      }));
    } catch (err) {}
  },

  updateColumnLocal: (columnId, data) => set((state) => ({
    columns: state.columns.map(c => c._id === columnId ? { ...c, ...data } : c)
  })),

  addColumnLocal: (column) => set((state) => ({
    columns: [...state.columns, column]
  })),

  removeColumnLocal: (columnId) => set((state) => ({
    columns: state.columns.filter(c => c._id !== columnId)
  })),
  setColumns: (columns) => set({ columns }),
}));

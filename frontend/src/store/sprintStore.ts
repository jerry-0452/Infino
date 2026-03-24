import { create } from 'zustand';
import axios from 'axios';

interface Sprint {
  _id: string;
  name: string;
  status: 'PLANNED' | 'ACTIVE' | 'COMPLETED';
  startDate: string;
  endDate: string;
  goal?: string;
}

interface SprintStore {
  sprints: Sprint[];
  loading: boolean;
  fetchSprints: (projectId: string) => Promise<void>;
  createSprint: (projectId: string, data: any) => Promise<void>;
  startSprint: (sprintId: string) => Promise<void>;
  completeSprint: (sprintId: string) => Promise<void>;
}

export const useSprintStore = create<SprintStore>((set, get) => ({
  sprints: [],
  loading: false,

  fetchSprints: async (projectId) => {
    set({ loading: true });
    try {
      const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/sprints/project/${projectId}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      set({ sprints: response.data.data });
    } finally {
      set({ loading: false });
    }
  },

  createSprint: async (projectId, data) => {
    const response = await axios.post(`${import.meta.env.VITE_API_URL}/api/sprints`, { ...data, projectId }, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
    set({ sprints: [response.data.data, ...get().sprints] });
  },

  startSprint: async (id) => {
    await axios.patch(`${import.meta.env.VITE_API_URL}/api/sprints/${id}/start`, {}, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
    set({ sprints: get().sprints.map(s => s._id === id ? { ...s, status: 'ACTIVE' } : s) });
  },

  completeSprint: async (id) => {
    await axios.patch(`${import.meta.env.VITE_API_URL}/api/sprints/${id}/complete`, {}, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
    set({ sprints: get().sprints.map(s => s._id === id ? { ...s, status: 'COMPLETED' } : s) });
  }
}));

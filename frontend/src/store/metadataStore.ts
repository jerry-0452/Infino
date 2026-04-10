import { create } from 'zustand';
import type { TicketMetadata } from '../types';
import * as metadataService from '../services/metadata.service';
import api from '../services/api';

interface MetadataState {
  priorities: TicketMetadata[];
  scopes: TicketMetadata[];
  statuses: TicketMetadata[];
  isLoading: boolean;
  error: string | null;
  members: any[];
  fetchMetadata: () => Promise<void>;
  fetchMembers: () => Promise<void>;
  createMetadata: (data: Partial<TicketMetadata>) => Promise<void>;
  updateMetadata: (id: string, data: Partial<TicketMetadata>) => Promise<void>;
  deleteMetadata: (id: string) => Promise<void>;
  seedMetadata: () => Promise<void>;
}

export const useMetadataStore = create<MetadataState>((set, get) => ({
  priorities: [],
  scopes: [],
  statuses: [],
  members: [],
  isLoading: false,
  error: null,

  fetchMetadata: async () => {
    set({ isLoading: true, error: null });
    try {
      const all = await metadataService.getMetadata();
      set({
        priorities: all.filter(m => m.type === 'PRIORITY').sort((a,b) => a.order - b.order),
        scopes: all.filter(m => m.type === 'SCOPE').sort((a,b) => a.order - b.order),
        statuses: all.filter(m => m.type === 'STATUS').sort((a,b) => a.order - b.order),
        isLoading: false,
      });
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },

  fetchMembers: async () => {
    try {
      const res: any = await api.get('/organizations/members');
      if (res.success) set({ members: res.data });
    } catch (error) {
      console.error('Fetch members failed', error);
    }
  },

  createMetadata: async (data) => {
    try {
      const newItem = await metadataService.createMetadata(data);
      if (newItem.type === 'PRIORITY') {
        set({ priorities: [...get().priorities, newItem].sort((a,b) => a.order - b.order) });
      } else if (newItem.type === 'STATUS') {
        set({ statuses: [...get().statuses, newItem].sort((a,b) => a.order - b.order) });
      } else {
        set({ scopes: [...get().scopes, newItem].sort((a,b) => a.order - b.order) });
      }
    } catch (error: any) {
      set({ error: error.message });
    }
  },

  updateMetadata: async (id, data) => {
    try {
      const updated = await metadataService.updateMetadata(id, data);
      if (updated.type === 'PRIORITY') {
        set({ priorities: get().priorities.map(p => p._id === id ? updated : p).sort((a,b) => a.order - b.order) });
      } else if (updated.type === 'STATUS') {
        set({ statuses: get().statuses.map(s => s._id === id ? updated : s).sort((a,b) => a.order - b.order) });
      } else {
        set({ scopes: get().scopes.map(s => s._id === id ? updated : s).sort((a,b) => a.order - b.order) });
      }
    } catch (error: any) {
      set({ error: error.message });
    }
  },

  deleteMetadata: async (id) => {
    try {
      await metadataService.deleteMetadata(id);
      set({
        priorities: get().priorities.filter(p => p._id !== id),
        scopes: get().scopes.filter(s => s._id !== id),
        statuses: get().statuses.filter(s => s._id !== id),
      });
    } catch (error: any) {
      set({ error: error.message });
    }
  },

  seedMetadata: async () => {
    try {
      await metadataService.seedMetadata();
      await get().fetchMetadata();
    } catch (error: any) {
      set({ error: error.message });
    }
  }
}));

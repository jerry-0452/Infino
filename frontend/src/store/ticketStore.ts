import { create } from 'zustand';
import type { Ticket, Priority } from '../types';
import { getTickets, getDeletedTickets } from '../services/ticket.service';

interface TicketState {
  tickets: Ticket[];
  filteredTickets: Ticket[];
  deletedTickets: Ticket[];
  loading: boolean;
  error: string | null;
  activeView: 'board' | 'calendar' | 'list';
  searchQuery: string;
  selectedUserId: string | null;
  
  // Actions
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setTickets: (tickets: Ticket[]) => void;
  fetchTickets: (filters?: any) => Promise<void>;
  fetchDeletedTickets: (projectId: string) => Promise<void>;
  addTicket: (ticket: Ticket) => void;
  updateTicketLocal: (ticketId: string, data: Partial<Ticket>) => void;
  deleteTicketAction: (ticketId: string) => void;
  restoreTicketLocal: (ticket: Ticket) => void;
  removeDeletedTicketLocal: (ticketId: string) => void;
  setView: (view: 'board' | 'calendar' | 'list') => void;
  setSearchQuery: (query: string) => void;
  setSelectedUserId: (userId: string | null) => void;
  applyFilters: (filters: { query?: string, priority?: Priority[], assignedToMe?: boolean, userId?: string, selectedUserId?: string | null }) => void;
}

export const useTicketStore = create<TicketState>((set) => ({
  tickets: [],
  filteredTickets: [],
  deletedTickets: [],
  loading: false,
  error: null,
  activeView: 'board',
  searchQuery: '',
  selectedUserId: null,

  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
  setView: (activeView) => set({ activeView }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setSelectedUserId: (selectedUserId) => set((state) => {
    const newState = { ...state, selectedUserId };
    // Immediately apply filter when user is selected
    let results = [...state.tickets];
    if (selectedUserId) {
        results = results.filter(t => t.assignedUsers?.some(u => u._id === selectedUserId));
    }
    return { ...newState, filteredTickets: results };
  }),

  setTickets: (tickets) => set({ 
    tickets, 
    filteredTickets: tickets,
    loading: false 
  }),

  fetchTickets: async (filters: any = {}) => {
    // Don't set loading to true to prevent UI flickering on frequent fetches
    set({ error: null });
    try {
      const res = await getTickets(filters);
      if (res.success) {
        let ticketData: Ticket[] = [];
        if (Array.isArray(res.data)) {
          ticketData = res.data;
        } else if (res.data.columns) {
          ticketData = res.data.columns.flatMap((c: any) => c.tickets || []);
        }
        
        set({ 
          tickets: ticketData, 
          filteredTickets: ticketData,
          loading: false 
        });
      } else {
        set({ loading: false });
      }
    } catch (err: any) {
      set({ error: err.message || 'Failed to fetch tickets', loading: false });
    }
  },

  fetchDeletedTickets: async (projectId) => {
    try {
      const res = await getDeletedTickets(projectId);
      if (res.success) {
        set({ deletedTickets: res.data || [] });
      }
    } catch (err: any) {
      set({ error: err.message || 'Failed to fetch deleted tickets' });
    }
  },

  addTicket: (ticket) => set((state) => {
    const newTickets = [ticket, ...state.tickets];
    return { tickets: newTickets, filteredTickets: newTickets };
  }),

  // Local-only state update (no API call — used after direct service calls in components)
  updateTicketLocal: (ticketId, data) => set((state) => {
    const updated = state.tickets.map(t => t._id === ticketId ? { ...t, ...data } : t);
    return { tickets: updated, filteredTickets: updated };
  }),

  // Local-only delete (removes from state — called after the component calls the API)
  deleteTicketAction: (ticketId) => set((state) => ({
    tickets: state.tickets.filter(t => t._id !== ticketId),
    filteredTickets: state.filteredTickets.filter(t => t._id !== ticketId)
  })),

  restoreTicketLocal: (ticket) => set((state) => {
    const nextTickets = [ticket, ...state.tickets.filter(t => t._id !== ticket._id)];
    return {
      tickets: nextTickets,
      filteredTickets: nextTickets,
      deletedTickets: state.deletedTickets.filter(t => t._id !== ticket._id),
    };
  }),

  removeDeletedTicketLocal: (ticketId) => set((state) => ({
    deletedTickets: state.deletedTickets.filter(t => t._id !== ticketId)
  })),

  applyFilters: (filters) => set((state) => {
    let results = [...state.tickets];
    
    if (filters.query?.trim()) {
      const q = filters.query.toLowerCase();
      results = results.filter(t => t.title.toLowerCase().includes(q) || t.description?.toLowerCase().includes(q));
    }

    if (filters.priority?.length) {
      results = results.filter(t => filters.priority!.includes(t.priority));
    }

    if (filters.assignedToMe && filters.userId) {
      results = results.filter(t => t.assignedUsers?.some(u => u._id === filters.userId));
    }

    if (filters.selectedUserId) {
        results = results.filter(t => t.assignedUsers?.some(u => u._id === filters.selectedUserId));
    }

    return { filteredTickets: results };
  })
}));

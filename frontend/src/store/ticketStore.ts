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
  priorityFilters: Priority[];
  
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
  setPriorityFilters: (priorities: Priority[]) => void;
  applyFilters: () => void;
}

// Helper to filter tickets based on all state criteria
const filterTickets = (tickets: Ticket[], query: string, userId: string | null, priorities: Priority[]) => {
  let results = [...tickets];

  if (query.trim()) {
    const q = query.toLowerCase();
    results = results.filter(t => 
      t.title.toLowerCase().includes(q) || 
      t.description?.toLowerCase().includes(q)
    );
  }

  if (priorities.length > 0) {
    results = results.filter(t => priorities.includes(t.priority));
  }

  if (userId) {
    results = results.filter(t => t.assignedUsers?.some(u => u._id === userId));
  }

  return results;
};

export const useTicketStore = create<TicketState>((set, get) => ({
  tickets: [],
  filteredTickets: [],
  deletedTickets: [],
  loading: false,
  error: null,
  activeView: 'board',
  searchQuery: '',
  selectedUserId: null,
  priorityFilters: [],

  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
  setView: (activeView) => set({ activeView }),
  
  setSearchQuery: (searchQuery) => {
    set({ searchQuery });
    get().applyFilters();
  },

  setSelectedUserId: (selectedUserId) => {
    set({ selectedUserId });
    get().applyFilters();
  },

  setPriorityFilters: (priorityFilters) => {
    set({ priorityFilters });
    get().applyFilters();
  },

  setTickets: (tickets) => {
    const { searchQuery, selectedUserId, priorityFilters } = get();
    set({ 
      tickets, 
      filteredTickets: filterTickets(tickets, searchQuery, selectedUserId, priorityFilters),
      loading: false 
    });
  },

  fetchTickets: async (filters: any = {}) => {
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
        
        const { searchQuery, selectedUserId, priorityFilters } = get();
        set({ 
          tickets: ticketData, 
          filteredTickets: filterTickets(ticketData, searchQuery, selectedUserId, priorityFilters),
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
    return { 
      tickets: newTickets, 
      filteredTickets: filterTickets(newTickets, state.searchQuery, state.selectedUserId, state.priorityFilters)
    };
  }),

  updateTicketLocal: (ticketId, data) => set((state) => {
    const updated = state.tickets.map(t => t._id === ticketId ? { ...t, ...data } : t);
    return { 
      tickets: updated, 
      filteredTickets: filterTickets(updated, state.searchQuery, state.selectedUserId, state.priorityFilters)
    };
  }),

  deleteTicketAction: (ticketId) => set((state) => {
    const updated = state.tickets.filter(t => t._id !== ticketId);
    return {
      tickets: updated,
      filteredTickets: filterTickets(updated, state.searchQuery, state.selectedUserId, state.priorityFilters)
    };
  }),

  restoreTicketLocal: (ticket) => set((state) => {
    const nextTickets = [ticket, ...state.tickets.filter(t => t._id !== ticket._id)];
    return {
      tickets: nextTickets,
      filteredTickets: filterTickets(nextTickets, state.searchQuery, state.selectedUserId, state.priorityFilters),
      deletedTickets: state.deletedTickets.filter(t => t._id !== ticket._id),
    };
  }),

  removeDeletedTicketLocal: (ticketId) => set((state) => ({
    deletedTickets: state.deletedTickets.filter(t => t._id !== ticketId)
  })),

  applyFilters: () => {
    const { tickets, searchQuery, selectedUserId, priorityFilters } = get();
    set({ filteredTickets: filterTickets(tickets, searchQuery, selectedUserId, priorityFilters) });
  }
}));

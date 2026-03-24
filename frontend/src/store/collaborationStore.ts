import { create } from 'zustand';
import axios from 'axios';

interface Comment {
  _id: string;
  userId: {
    firstName: string;
    lastName: string;
    email: string;
  };
  content: string;
  createdAt: string;
}

interface Activity {
  _id: string;
  action: string;
  userId: {
    firstName: string;
    lastName: string;
  };
  createdAt: string;
  metadata?: any;
}

interface CollaborationStore {
  comments: Comment[];
  timeline: Activity[];
  loading: boolean;
  fetchComments: (ticketId: string) => Promise<void>;
  addComment: (ticketId: string, content: string, mentions?: string[]) => Promise<void>;
  fetchTimeline: (ticketId: string) => Promise<void>;
}

export const useCollaborationStore = create<CollaborationStore>((set) => ({
  comments: [],
  timeline: [],
  loading: false,

  fetchComments: async (ticketId) => {
    set({ loading: true });
    try {
      const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/collaboration/tickets/${ticketId}/comments`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      set({ comments: response.data.data });
    } finally {
      set({ loading: false });
    }
  },

  addComment: async (ticketId, content, mentions) => {
    const response = await axios.post(`${import.meta.env.VITE_API_URL}/api/collaboration/comments`, {
      ticketId, content, mentions
    }, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
    set(state => ({ comments: [response.data.data, ...state.comments] }));
  },

  fetchTimeline: async (ticketId) => {
    const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/collaboration/tickets/${ticketId}/timeline`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
    set({ timeline: response.data.data });
  }
}));

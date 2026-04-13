import axios from 'axios';

const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  let token = localStorage.getItem('token');
  let orgId = null;

  // Try to get from persisted store first
  const authStorage = localStorage.getItem('infino-auth-storage');
  if (authStorage) {
    try {
      const parsed = JSON.parse(authStorage);
      const state = parsed?.state;
      if (state?.token) token = state.token;
      if (state?.currentOrg) {
        orgId = typeof state.currentOrg === 'string' ? state.currentOrg : state.currentOrg._id;
      }
    } catch (e) {}
  }

  if (config.headers) {
    if (token) config.headers.Authorization = `Bearer ${token}`;
    if (orgId) config.headers['X-Organization-Id'] = orgId;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

api.interceptors.response.use(
  (response) => {
    return response.data;
  },
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';

    // Only force logout on 401 for NON-auth endpoints
    // This prevents the interceptor from interfering with login/register attempts
    if (status === 401 && !url.includes('/auth/')) {
      // Clear persistence and redirect
      localStorage.removeItem('infino-auth-storage');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      
      // Prevent infinite redirect loops by checking both hash and pathname
      const currentPath = window.location.hash || window.location.pathname;
      if (!currentPath.includes('/login')) {
        window.location.href = '/#/login';
      }
      return Promise.reject(error.response?.data || error);
    }

    // For auth endpoints, just reject with the error message so the form can display it
    return Promise.reject(error.response?.data || error);
  }
);

export default api;

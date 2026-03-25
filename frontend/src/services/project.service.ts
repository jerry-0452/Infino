import api from './api';

export const createProject = (data: { name: string; orgId?: string; description?: string }): Promise<any> => {
  // orgId is sent via X-Organization-Id header automatically by the api interceptor
  return api.post('/projects', { name: data.name, description: data.description || '' });
};

export const getMyProjects = (): Promise<any> => api.get('/projects');
export const getProjectDetails = (id: string): Promise<any> => api.get(`/projects/${id}`);
export const updateProject = (id: string, data: { name?: string; description?: string }): Promise<any> => api.put(`/projects/${id}`, data);
export const deleteProject = (id: string): Promise<any> => api.delete(`/projects/${id}`);
export const getProjectBoards = (projectId: string): Promise<any> => api.get(`/boards/project/${projectId}`);
export const createBoard = (projectId: string, data: { name: string; description?: string; color?: string }): Promise<any> =>
  api.post(`/boards/project/${projectId}`, data);
export const updateBoard = (boardId: string, data: { name?: string; description?: string; color?: string; order?: number }): Promise<any> =>
  api.put(`/boards/${boardId}`, data);
export const deleteBoard = (boardId: string): Promise<any> => api.delete(`/boards/${boardId}`);
export const duplicateBoard = (boardId: string, data?: { targetProjectId?: string; name?: string }): Promise<any> =>
  api.post(`/boards/${boardId}/duplicate`, data || {});

export const createColumn = (projectId: string, data: { name: string; boardId: string; order?: number; color?: string }): Promise<any> =>
  api.post(`/columns/${projectId}`, data);

export const updateColumn = (columnId: string, data: { name?: string; order?: number; color?: string }): Promise<any> =>
  api.put(`/columns/${columnId}`, data);

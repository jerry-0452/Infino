import api from './api';

export const getProjectSprints = (projectId: string): Promise<any> => {
  return api.get(`/sprints/project/${projectId}`);
};

export const getActiveSprintStats = (projectId: string): Promise<any> => {
  return api.get(`/sprints/project/${projectId}/active`);
};

export const createSprint = (data: any): Promise<any> => {
  return api.post('/sprints', data);
};

export const startSprint = (id: string): Promise<any> => {
  return api.patch(`/sprints/${id}/start`);
};

export const completeSprint = (id: string): Promise<any> => {
  return api.patch(`/sprints/${id}/complete`);
};

export const addTicketsToSprint = (id: string, ticketIds: string[]): Promise<any> => {
  return api.patch(`/sprints/${id}/tickets`, { ticketIds });
};

export const getSprintCompletionSummary = (id: string): Promise<any> => {
  return api.get(`/sprints/${id}/summary`);
};

export const completeSprintWithAction = (
  id: string,
  data: { incompleteAction: 'MOVE_TO_BACKLOG' | 'MOVE_TO_NEXT_SPRINT'; nextSprintId?: string | null }
): Promise<any> => {
  return api.patch(`/sprints/${id}/complete`, data);
};

export const updateSprint = (id: string, data: any): Promise<any> => {
  return api.patch(`/sprints/${id}`, data);
};

export const deleteSprint = (id: string): Promise<any> => {
  return api.delete(`/sprints/${id}`);
};

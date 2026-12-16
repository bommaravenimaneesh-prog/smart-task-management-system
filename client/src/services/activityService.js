import api from './api';

export async function getProjectActivity(projectId, params = {}) {
  const { data } = await api.get(`/projects/${projectId}/activity`, { params });
  return data.data;
}

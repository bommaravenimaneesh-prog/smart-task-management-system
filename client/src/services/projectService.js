import api from './api';

export async function listProjects(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== 'all')
  );
  const { data } = await api.get('/projects', { params: cleanParams });
  return data.data;
}

export async function getProjectById(projectId) {
  const { data } = await api.get(`/projects/${projectId}`);
  return data.data;
}

export async function createProject(payload) {
  const { data } = await api.post('/projects', payload);
  return data.data.project;
}

export async function updateProject(projectId, payload) {
  const { data } = await api.patch(`/projects/${projectId}`, payload);
  return data.data.project;
}

export async function deleteProject(projectId) {
  const { data } = await api.delete(`/projects/${projectId}`);
  return data;
}

export async function addProjectMember(projectId, payload) {
  const { data } = await api.post(`/projects/${projectId}/members`, payload);
  return data.data.project;
}

export async function removeProjectMember(projectId, memberId) {
  const { data } = await api.delete(`/projects/${projectId}/members/${memberId}`);
  return data.data.project;
}

export async function updateProjectMemberRole(projectId, memberId, role) {
  const { data } = await api.patch(`/projects/${projectId}/members/${memberId}/role`, { role });
  return data.data.project;
}

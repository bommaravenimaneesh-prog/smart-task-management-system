import api from './api';

export async function listTasks(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== 'all')
  );
  const { data } = await api.get('/tasks', { params: cleanParams });
  return data.data;
}

export async function getTaskById(taskId) {
  const { data } = await api.get(`/tasks/${taskId}`);
  return data.data.task;
}

export async function createTask(payload) {
  const { data } = await api.post('/tasks', payload);
  return data.data.task;
}

export async function updateTask(taskId, payload) {
  const { data } = await api.patch(`/tasks/${taskId}`, payload);
  return data.data.task;
}

export async function updateTaskStatus(taskId, status, position) {
  const body = position !== undefined ? { status, position } : { status };
  const { data } = await api.patch(`/tasks/${taskId}/status`, body);
  return data.data.task;
}

export async function updateTaskPriority(taskId, priority) {
  const { data } = await api.patch(`/tasks/${taskId}/priority`, { priority });
  return data.data.task;
}

export async function assignTask(taskId, assignee) {
  const { data } = await api.patch(`/tasks/${taskId}/assign`, { assignee });
  return data.data.task;
}

export async function updateTaskDeadline(taskId, deadline) {
  const { data } = await api.patch(`/tasks/${taskId}/deadline`, { deadline });
  return data.data.task;
}

export async function deleteTask(taskId) {
  const { data } = await api.delete(`/tasks/${taskId}`);
  return data;
}

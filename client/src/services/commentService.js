import api from './api';

export async function listTaskComments(taskId, params = {}) {
  const { data } = await api.get(`/tasks/${taskId}/comments`, { params });
  return data.data;
}

export async function addTaskComment(taskId, content) {
  const { data } = await api.post(`/tasks/${taskId}/comments`, { content });
  return data.data.comment;
}

export async function updateComment(commentId, content) {
  const { data } = await api.patch(`/comments/${commentId}`, { content });
  return data.data.comment;
}

export async function deleteComment(commentId) {
  const { data } = await api.delete(`/comments/${commentId}`);
  return data;
}

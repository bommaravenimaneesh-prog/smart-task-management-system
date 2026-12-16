import api from './api';

export async function getCurrentUser() {
  const { data } = await api.get('/users/me');
  return data.data.user;
}

export async function updateCurrentUser(payload) {
  const { data } = await api.patch('/users/me', payload);
  return data.data.user;
}

export async function changeCurrentUserPassword(payload) {
  const { data } = await api.patch('/users/me/password', payload);
  return data;
}

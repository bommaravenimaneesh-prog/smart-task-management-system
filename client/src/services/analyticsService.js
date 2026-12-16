import api from './api';

export async function getAnalyticsOverview(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== '' && value !== undefined && value !== 'all'
    )
  );
  const { data } = await api.get('/analytics/overview', { params: cleanParams });
  return data.data;
}

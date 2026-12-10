import { http } from './http';

export async function registerRequest(payload) {
  const res = await http.post('/auth/register', payload);
  return res.data.data;
}

export async function loginRequest(payload) {
  const res = await http.post('/auth/login', payload);
  return res.data.data;
}

export async function fetchMeRequest() {
  const res = await http.get('/auth/me');
  return res.data.data.user;
}

export async function updatePreferencesRequest(preferences) {
  const res = await http.patch('/auth/preferences', preferences);
  return res.data.data.user;
}

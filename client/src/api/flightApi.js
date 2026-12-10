import { http } from './http';

export async function searchFlightsRequest(params) {
  const res = await http.get('/flights/search', { params });
  return res.data.data;
}

export async function searchAirportsRequest(q) {
  const res = await http.get('/flights/airports', { params: { q } });
  return res.data.data.airports;
}

export async function recommendFlightsRequest(payload) {
  const res = await http.post('/ai/recommend', payload);
  return res.data.data;
}

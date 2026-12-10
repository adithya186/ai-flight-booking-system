import { http } from './http';

export async function fetchAdminOverview() {
  const res = await http.get('/admin/overview');
  return res.data.data;
}

export async function fetchAdminBookings(params = {}) {
  const res = await http.get('/admin/bookings', { params });
  return res.data.data;
}

export async function adminCancelBooking(id, reason = '') {
  const res = await http.patch(`/admin/bookings/${id}/cancel`, { reason });
  return res.data.data.booking;
}

export async function fetchAdminUsers(params = {}) {
  const res = await http.get('/admin/users', { params });
  return res.data.data;
}

export async function fetchAdminRecommendations(params = {}) {
  const res = await http.get('/admin/recommendations', { params });
  return res.data.data;
}

export async function fetchAdminAirlines() {
  const res = await http.get('/admin/airlines');
  return res.data.data.airlines;
}

export async function upsertAdminAirline(carrierCode, payload) {
  const res = await http.put(`/admin/airlines/${carrierCode}`, payload);
  return res.data.data.airline;
}

export async function deleteAdminAirlineOverride(carrierCode) {
  const res = await http.delete(`/admin/airlines/${carrierCode}`);
  return res.data.data;
}

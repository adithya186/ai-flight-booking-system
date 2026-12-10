import { http } from './http';

export async function getSeatMapRequest(flightKey, cabinClass = 'ECONOMY') {
  const res = await http.get('/bookings/seats', { params: { flightKey, cabinClass } });
  return res.data.data;
}

export async function createBookingRequest(payload) {
  const res = await http.post('/bookings', payload);
  return res.data.data.booking;
}

export async function listMyBookingsRequest(params = {}) {
  const res = await http.get('/bookings', { params });
  return res.data.data;
}

export async function getBookingByIdRequest(id) {
  const res = await http.get(`/bookings/${id}`);
  return res.data.data.booking;
}

export async function cancelBookingRequest(id, reason = '') {
  const res = await http.patch(`/bookings/${id}/cancel`, { reason });
  return res.data.data.booking;
}

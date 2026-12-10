import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Booking } from '../src/models/Booking.js';
import { SeatReservation } from '../src/models/SeatReservation.js';
import { deriveFlightKey } from '../src/services/seatMapService.js';

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
});

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Booking.deleteMany({}),
    SeatReservation.deleteMany({}),
  ]);
});

const sampleFlight = {
  id: 'MOCK-DEL-SIN-01',
  airlineCode: 'SQ',
  airlineName: 'Singapore Airlines',
  flightNumber: 'SQ 402',
  origin: 'DEL',
  destination: 'SIN',
  departureTime: '2027-07-15T08:30:00.000Z',
  arrivalTime: '2027-07-15T13:40:00.000Z',
  totalDurationMinutes: 310,
  stops: 0,
  layovers: [],
  segments: [],
  price: { total: 340, base: 286, currency: 'USD' },
  baggage: { checkedBagsIncluded: 2, checkedBagWeightKg: 23, cabinBagIncluded: true },
  fareRules: { refundable: true, changeable: true, cancellationPenalty: 0, fareType: 'FLEX' },
  cabinClass: 'ECONOMY',
  dataSource: 'mock',
  isMock: true,
};

async function registerUser(email) {
  const res = await request(app).post('/api/auth/register').send({
    name: 'Booking Tester',
    email,
    password: 'Password123',
  });
  return res.body.data.token;
}

describe('Bookings & Seat Selection API (/api/bookings)', () => {
  const passenger1 = {
    firstName: 'Adithya',
    lastName: 'Ella',
    email: 'adithya@example.com',
    phone: '+919876543210',
    dateOfBirth: '1998-05-12',
    seatNumber: '1A', // Extra legroom ($25)
  };

  const passenger2 = {
    firstName: 'Priya',
    lastName: 'Sharma',
    email: 'priya@example.com',
    phone: '+919876543211',
    dateOfBirth: '1999-08-20',
    seatNumber: '10C', // Standard ($0)
  };

  it('returns seat map and tracks occupied seats after booking', async () => {
    const flightKey = deriveFlightKey(sampleFlight);
    const initialMap = await request(app).get(`/api/bookings/seats?flightKey=${flightKey}&cabinClass=ECONOMY`);
    expect(initialMap.status).toBe(200);
    expect(initialMap.body.data.totalSeats).toBe(108);
    expect(initialMap.body.data.occupiedSeats).toEqual([]);

    const token = await registerUser('traveller1@example.com');
    const bookingRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        flight: sampleFlight,
        passengers: [passenger1, passenger2],
        aiRecommendationMeta: { wasAiRecommended: true, rank: 1, overallScore: 91.5 },
      });

    expect(bookingRes.status).toBe(201);
    const booking = bookingRes.body.data.booking;
    expect(booking.bookingReference).toHaveLength(6);
    expect(booking.status).toBe('CONFIRMED');
    expect(booking.selectedSeats).toEqual(['1A', '10C']);
    // 340 * 2 = 680 + 25 seat fee + 8% tax (54.4) = 759.4
    expect(booking.pricing.seatFeesTotal).toBe(25);
    expect(booking.pricing.totalAmount).toBe(759.4);

    const updatedMap = await request(app).get(`/api/bookings/seats?flightKey=${flightKey}&cabinClass=ECONOMY`);
    expect(updatedMap.body.data.occupiedSeats).toContain('1A');
    expect(updatedMap.body.data.occupiedSeats).toContain('10C');
    expect(updatedMap.body.data.availableSeats).toBe(106);
  });

  it('prevents double-booking of already occupied seats and rolls back partial multi-seat attempts', async () => {
    const token1 = await registerUser('user1@example.com');
    const token2 = await registerUser('user2@example.com');

    await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${token1}`)
      .send({ flight: sampleFlight, passengers: [passenger1] });

    // User 2 tries to book free seat 10B alongside already-taken seat 1A
    const conflictRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${token2}`)
      .send({
        flight: sampleFlight,
        passengers: [{ ...passenger2, seatNumber: '10B' }, { ...passenger1, seatNumber: '1A' }],
      });

    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.error.code).toBe('SEAT_ALREADY_BOOKED');

    // Ensure 10B was rolled back and not orphaned
    const flightKey = deriveFlightKey(sampleFlight);
    const seatMap = await request(app).get(`/api/bookings/seats?flightKey=${flightKey}`);
    expect(seatMap.body.data.occupiedSeats).toEqual(['1A']);
  });

  it('enforces ownership on booking history and single booking details', async () => {
    const token1 = await registerUser('owner@example.com');
    const token2 = await registerUser('other@example.com');

    const created = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${token1}`)
      .send({ flight: sampleFlight, passengers: [passenger2] });

    const bookingId = created.body.data.booking._id;

    const list1 = await request(app).get('/api/bookings').set('Authorization', `Bearer ${token1}`);
    expect(list1.status).toBe(200);
    expect(list1.body.data.bookings).toHaveLength(1);

    const list2 = await request(app).get('/api/bookings').set('Authorization', `Bearer ${token2}`);
    expect(list2.body.data.bookings).toHaveLength(0);

    const forbiddenGet = await request(app)
      .get(`/api/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${token2}`);
    expect(forbiddenGet.status).toBe(403);
  });

  it('cancels a booking, calculates refund, releases seats, and blocks double cancellation', async () => {
    const token = await registerUser('canceller@example.com');
    const created = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({ flight: sampleFlight, passengers: [passenger1] });

    const bookingId = created.body.data.booking._id;
    const totalPaid = created.body.data.booking.pricing.totalAmount;

    const cancelRes = await request(app)
      .patch(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reason: 'Schedule changed' });

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.booking.status).toBe('CANCELLED');
    expect(cancelRes.body.data.booking.cancellation.refundAmount).toBe(totalPaid);

    // Seat 1A should now be available again
    const flightKey = deriveFlightKey(sampleFlight);
    const seatMap = await request(app).get(`/api/bookings/seats?flightKey=${flightKey}`);
    expect(seatMap.body.data.occupiedSeats).toEqual([]);

    // Double cancel blocked
    const secondCancel = await request(app)
      .patch(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(secondCancel.status).toBe(400);
    expect(secondCancel.body.error.code).toBe('ALREADY_CANCELLED');
  });
});

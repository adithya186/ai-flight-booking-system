import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Booking } from '../src/models/Booking.js';
import { SeatReservation } from '../src/models/SeatReservation.js';
import { AirlineReliability } from '../src/models/AirlineReliability.js';
import { RecommendationLog } from '../src/models/RecommendationLog.js';
import { signToken } from '../src/services/authService.js';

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
    AirlineReliability.deleteMany({}),
    RecommendationLog.deleteMany({}),
  ]);
});

async function createUserWithRole(role, email) {
  const passwordHash = await bcrypt.hash('Password123', 10);
  const user = await User.create({
    name: role === 'admin' ? 'Admin User' : 'Normal User',
    email,
    passwordHash,
    role,
  });
  return { user, token: signToken(user) };
}

describe('Admin Dashboard API (/api/admin)', () => {
  it('blocks unauthenticated and non-admin users with 401/403', async () => {
    const noAuth = await request(app).get('/api/admin/overview');
    expect(noAuth.status).toBe(401);

    const { token: userToken } = await createUserWithRole('user', 'regular@example.com');
    const forbidden = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');
  });

  it('returns overview metrics, bookings, users, and allows admin booking cancellation', async () => {
    const { token: adminToken } = await createUserWithRole('admin', 'admin@example.com');
    const { user: normalUser, token: userToken } = await createUserWithRole(
      'user',
      'passenger@example.com'
    );

    const bookingRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        flight: {
          id: 'MOCK-1',
          airlineCode: 'SQ',
          airlineName: 'Singapore Airlines',
          flightNumber: 'SQ 402',
          origin: 'DEL',
          destination: 'SIN',
          departureTime: '2027-08-01T08:30:00.000Z',
          arrivalTime: '2027-08-01T13:40:00.000Z',
          totalDurationMinutes: 310,
          stops: 0,
          price: { total: 340, currency: 'USD' },
          fareRules: { refundable: true, changeable: true, cancellationPenalty: 0 },
          dataSource: 'mock',
          isMock: true,
        },
        passengers: [
          {
            firstName: 'John',
            lastName: 'Doe',
            email: normalUser.email,
            phone: '+919999999999',
            dateOfBirth: '1995-01-01',
            seatNumber: '12A',
          },
        ],
        aiRecommendationMeta: { wasAiRecommended: true, rank: 1, overallScore: 92 },
      });
    const bookingId = bookingRes.body.data.booking._id;

    await RecommendationLog.create({
      userId: normalUser._id,
      origin: 'DEL',
      destination: 'SIN',
      departureDate: '2027-08-01',
      candidateCount: 6,
      topFlightIds: ['MOCK-1', 'MOCK-2'],
      topScores: [92, 85],
      dataSource: 'mock',
      aiUsed: false,
    });

    const overviewRes = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.users.total).toBe(2);
    expect(overviewRes.body.data.bookings.confirmed).toBe(1);
    expect(overviewRes.body.data.bookings.aiAdoptionRate).toBe(100);
    expect(overviewRes.body.data.recommendations.totalSearches).toBe(1);

    const bookingsList = await request(app)
      .get('/api/admin/bookings?status=CONFIRMED')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(bookingsList.status).toBe(200);
    expect(bookingsList.body.data.bookings).toHaveLength(1);
    expect(bookingsList.body.data.bookings[0].userId.email).toBe('passenger@example.com');

    const cancelRes = await request(app)
      .patch(`/api/admin/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Flight rescheduled by carrier' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.booking.status).toBe('CANCELLED');

    const usersRes = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(usersRes.status).toBe(200);
    expect(usersRes.body.data.users).toHaveLength(2);
    expect(usersRes.body.data.users[0].passwordHash).toBeUndefined();

    const logsRes = await request(app)
      .get('/api/admin/recommendations')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.logs).toHaveLength(1);
  });

  it('allows admin to create, list, and delete airline reliability overrides', async () => {
    const { token: adminToken } = await createUserWithRole('admin', 'admin2@example.com');

    const upsertRes = await request(app)
      .put('/api/admin/airlines/SG')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        airlineName: 'SpiceJet Updated',
        onTimePerformance: 88,
        cancellationRate: 0.9,
        customerRating: 4.5,
      });

    expect(upsertRes.status).toBe(200);
    expect(upsertRes.body.data.airline.source).toBe('database');
    expect(upsertRes.body.data.airline.reliabilityScore).toBeGreaterThan(80);

    const listRes = await request(app)
      .get('/api/admin/airlines')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    const sg = listRes.body.data.airlines.find((a) => a.carrierCode === 'SG');
    expect(sg.source).toBe('database');
    expect(sg.onTimePerformance).toBe(88);

    const delRes = await request(app)
      .delete('/api/admin/airlines/SG')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.removed).toBe(true);
  });
});

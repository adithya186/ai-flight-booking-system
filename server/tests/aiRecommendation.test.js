import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import axios from 'axios';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { RecommendationLog } from '../src/models/RecommendationLog.js';
import { computePersonalizedWeights } from '../src/services/scoring/preferenceWeights.js';
import { scoreFlights } from '../src/services/scoring/flightScorer.js';
import { getMockFlights } from '../src/services/flightProvider/mockFlightProvider.js';
import { computeReliabilityScore, DEFAULT_AIRLINE_PROFILES } from '../src/services/flightProvider/airlineDirectory.js';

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

describe('Deterministic 8-Factor Scoring Engine', () => {
  it('normalizes personalized weights to always sum to 1.0', () => {
    const balanced = computePersonalizedWeights({});
    const sumBalanced = Object.values(balanced).reduce((a, b) => a + b, 0);
    expect(sumBalanced).toBeCloseTo(1.0, 4);

    const comfortWeights = computePersonalizedWeights({
      preferDirect: true,
      priceSensitivity: 1,
      comfortPriority: 5,
      baggagePriority: 5,
      flexibilityPriority: 5,
    });
    const sumComfort = Object.values(comfortWeights).reduce((a, b) => a + b, 0);
    expect(sumComfort).toBeCloseTo(1.0, 4);
    expect(comfortWeights.stops).toBeGreaterThan(balanced.stops);
    expect(comfortWeights.price).toBeLessThan(balanced.price);
  });

  it('recommends Top 2 overall flights rather than merely the cheapest low-quality flight', () => {
    const rawFlights = getMockFlights({
      origin: 'DEL',
      destination: 'SIN',
      departureDate: '2027-07-10',
    }).map((f) => {
      const profile = DEFAULT_AIRLINE_PROFILES[f.airlineCode];
      return {
        ...f,
        airlineReliability: {
          ...profile,
          reliabilityScore: computeReliabilityScore(profile),
        },
      };
    });

    const result = scoreFlights(rawFlights);
    expect(result.recommendations).toHaveLength(2);
    expect(result.evaluatedFlights).toHaveLength(rawFlights.length);

    // SG 118 is cheapest ($185) but has 2 stops, 1:15 AM red-eye, 0 bags, non-refundable, 290m layover.
    // Top 2 overall should beat SG 118 under balanced multi-factor scoring.
    const topIds = result.recommendations.map((r) => r.id);
    expect(topIds).not.toContain('MOCK-DEL-SIN-02');
    expect(result.recommendations[0].evaluation.overallScore).toBeGreaterThanOrEqual(
      result.recommendations[1].evaluation.overallScore
    );
    expect(Object.keys(result.recommendations[0].evaluation.factorScores)).toHaveLength(8);
  });

  it('handles single-flight and identical-price edge cases cleanly', () => {
    const [single] = getMockFlights({
      origin: 'DEL',
      destination: 'SIN',
      departureDate: '2027-07-10',
      max: 1,
    });
    single.airlineReliability = { reliabilityScore: 90 };

    const res = scoreFlights([single]);
    expect(res.recommendations).toHaveLength(1);
    expect(res.recommendations[0].evaluation.overallScore).toBeGreaterThan(0);
    expect(res.recommendations[0].evaluation.rank).toBe(1);
  });
});

describe('Agentic AI Recommendation API (/api/ai/recommend)', () => {
  const originalEnv = { ...env };

  beforeEach(async () => {
    await User.deleteMany({});
    await RecommendationLog.deleteMany({});
    vi.restoreAllMocks();
  });

  afterEach(() => {
    env.USE_MOCK_FLIGHTS = originalEnv.USE_MOCK_FLIGHTS;
    env.AMADEUS_CLIENT_ID = originalEnv.AMADEUS_CLIENT_ID;
    env.AMADEUS_CLIENT_SECRET = originalEnv.AMADEUS_CLIENT_SECRET;
    env.GEMINI_API_KEY = originalEnv.GEMINI_API_KEY;
  });

  it('returns Top 2 recommendations with deterministic fallback when GEMINI_API_KEY is absent', async () => {
    env.AMADEUS_CLIENT_ID = '';
    env.AMADEUS_CLIENT_SECRET = '';
    env.USE_MOCK_FLIGHTS = true;
    env.GEMINI_API_KEY = '';

    const res = await request(app).post('/api/ai/recommend').send({
      origin: 'DEL',
      destination: 'SIN',
      departureDate: '2027-07-10',
      prompt: 'I prefer a morning non-stop flight with checked baggage and flexible cancellation',
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.meta.isMock).toBe(true);
    expect(res.body.data.recommendations).toHaveLength(2);
    expect(res.body.data.aiStatus.preferenceParser).toBe('fallback');
    expect(res.body.data.aiStatus.explanationGenerator).toBe('fallback');
    expect(res.body.data.preferencesApplied.preferDirect).toBe(true);
    expect(res.body.data.preferencesApplied.preferredTimeOfDay).toBe('MORNING');
    expect(res.body.data.recommendations[0].explanation.summary).toBeTypeOf('string');
    expect(res.body.data.recommendations[0].explanation.strengths.length).toBeGreaterThan(0);

    const logs = await RecommendationLog.find({});
    expect(logs).toHaveLength(1);
    expect(logs[0].dataSource).toBe('mock');
  });

  it('uses Gemini API for preference parsing and grounded explanations when configured', async () => {
    env.AMADEUS_CLIENT_ID = '';
    env.AMADEUS_CLIENT_SECRET = '';
    env.USE_MOCK_FLIGHTS = true;
    env.GEMINI_API_KEY = 'fake-gemini-key-for-unit-test';

    const axiosPostSpy = vi
      .spyOn(axios, 'post')
      // Call 1: Preference parser
      .mockResolvedValueOnce({
        data: {
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      preferDirect: true,
                      baggagePriority: 5,
                      flexibilityPriority: 5,
                      priceSensitivity: 2,
                      interpretedSummary: 'Prioritizing direct flights with checked bags and flexible cancellation.',
                    }),
                  },
                ],
              },
            },
          ],
        },
      })
      // Call 2: Explanation generator
      .mockResolvedValueOnce({
        data: {
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      recommendations: [
                        {
                          flightId: 'MOCK-DEL-SIN-01',
                          headline: 'Best Overall: Singapore Airlines SQ 402',
                          summary:
                            'Ranked #1 overall thanks to non-stop service, 2 checked bags, full refundability, and 92% on-time reliability.',
                          strengths: ['Non-stop flight', '2 checked bags included', 'Fully refundable'],
                          tradeOffs: ['Higher fare than multi-stop budget carrier'],
                          bestFor: 'Comfort and reliability-focused travellers',
                        },
                        {
                          flightId: 'MOCK-DEL-SIN-03',
                          headline: 'Runner-Up: Vistara UK 945',
                          summary:
                            'Ranked #2 with a lower fare among non-stop flights, daytime departure, and solid reliability.',
                          strengths: ['Non-stop morning departure', '1 checked bag included'],
                          tradeOffs: ['Non-refundable fare'],
                          bestFor: 'Value-conscious travellers wanting direct flights',
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        },
      });

    const res = await request(app).post('/api/ai/recommend').send({
      origin: 'DEL',
      destination: 'SIN',
      departureDate: '2027-07-10',
      prompt: 'Nonstop flight with good luggage and free cancellation, quality over cheapest price',
    });

    expect(res.status).toBe(200);
    expect(axiosPostSpy).toHaveBeenCalledTimes(2);
    expect(res.body.data.aiStatus.preferenceParser).toBe('gemini');
    expect(res.body.data.aiStatus.explanationGenerator).toBe('gemini');
    expect(res.body.data.recommendations[0].explanation.headline).toContain('Singapore Airlines');
  });

  it('applies authenticated user saved preferences automatically', async () => {
    env.AMADEUS_CLIENT_ID = '';
    env.AMADEUS_CLIENT_SECRET = '';
    env.USE_MOCK_FLIGHTS = true;
    env.GEMINI_API_KEY = '';

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Pref User',
      email: 'prefuser@example.com',
      password: 'Password123',
    });
    const token = regRes.body.data.token;

    await request(app)
      .patch('/api/auth/preferences')
      .set('Authorization', `Bearer ${token}`)
      .send({ priceSensitivity: 5, maxStops: 1, baggagePriority: 4 });

    const recRes = await request(app)
      .post('/api/ai/recommend')
      .set('Authorization', `Bearer ${token}`)
      .send({
        origin: 'DEL',
        destination: 'SIN',
        departureDate: '2027-07-10',
      });

    expect(recRes.status).toBe(200);
    expect(recRes.body.data.preferencesApplied.priceSensitivity).toBe(5);
    expect(recRes.body.data.preferencesApplied.maxStops).toBe(1);
    expect(recRes.body.data.preferencesApplied.baggagePriority).toBe(4);
  });
});

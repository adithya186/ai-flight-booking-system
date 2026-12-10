import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import axios from 'axios';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { amadeusClient } from '../src/services/flightProvider/amadeusClient.js';
import {
  parseIsoDuration,
  normalizeAmadeusResponse,
} from '../src/services/flightProvider/flightNormalizer.js';

const sampleAmadeusResponse = {
  data: [
    {
      id: 'AM-OFFER-1',
      numberOfBookableSeats: 6,
      validatingAirlineCodes: ['SQ'],
      pricingOptions: { refundableFare: true },
      itineraries: [
        {
          duration: 'PT7H50M',
          segments: [
            {
              id: '1',
              carrierCode: 'SQ',
              number: '401',
              aircraft: { code: '359' },
              departure: { iataCode: 'DEL', at: '2027-06-15T08:00:00' },
              arrival: { iataCode: 'SIN', at: '2027-06-15T12:30:00' },
              duration: 'PT4H30M',
            },
            {
              id: '2',
              carrierCode: 'SQ',
              number: '632',
              aircraft: { code: '789' },
              departure: { iataCode: 'SIN', at: '2027-06-15T14:00:00' },
              arrival: { iataCode: 'HND', at: '2027-06-15T15:50:00' },
              duration: 'PT1H50M',
            },
          ],
        },
      ],
      price: {
        currency: 'USD',
        total: '620.00',
        base: '540.00',
        grandTotal: '620.00',
      },
      travelerPricings: [
        {
          fareDetailsBySegment: [
            {
              segmentId: '1',
              cabin: 'ECONOMY',
              brandedFare: 'ECOFLEX',
              includedCheckedBags: { quantity: 2 },
            },
            {
              segmentId: '2',
              cabin: 'ECONOMY',
              brandedFare: 'ECOFLEX',
              includedCheckedBags: { quantity: 2 },
            },
          ],
        },
      ],
    },
  ],
  dictionaries: {
    carriers: { SQ: 'Singapore Airlines' },
    aircraft: { 359: 'Airbus A350-900', 789: 'Boeing 787-9' },
  },
};

describe('Flight Normalizer', () => {
  it('parses ISO-8601 durations accurately', () => {
    expect(parseIsoDuration('PT2H45M')).toBe(165);
    expect(parseIsoDuration('P1DT1H5M')).toBe(1505);
    expect(parseIsoDuration('PT50M')).toBe(50);
    expect(parseIsoDuration('')).toBe(0);
  });

  it('normalizes Amadeus flight offers with layovers, baggage, and fare rules', () => {
    const normalized = normalizeAmadeusResponse(sampleAmadeusResponse);
    expect(normalized).toHaveLength(1);
    const flight = normalized[0];

    expect(flight.id).toBe('AM-OFFER-1');
    expect(flight.isMock).toBe(false);
    expect(flight.dataSource).toBe('amadeus');
    expect(flight.airlineCode).toBe('SQ');
    expect(flight.airlineName).toBe('Singapore Airlines');
    expect(flight.totalDurationMinutes).toBe(470);
    expect(flight.stops).toBe(1);
    expect(flight.layovers).toEqual([{ airport: 'SIN', durationMinutes: 90 }]);
    expect(flight.price.total).toBe(620);
    expect(flight.baggage.checkedBagsIncluded).toBe(2);
    expect(flight.fareRules.refundable).toBe(true);
    expect(flight.fareRules.changeable).toBe(true);
  });
});

describe('Flight Search API (/api/flights)', () => {
  const originalEnv = { ...env };

  beforeEach(() => {
    amadeusClient.clearTokenCache();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    env.AMADEUS_CLIENT_ID = originalEnv.AMADEUS_CLIENT_ID;
    env.AMADEUS_CLIENT_SECRET = originalEnv.AMADEUS_CLIENT_SECRET;
    env.USE_MOCK_FLIGHTS = originalEnv.USE_MOCK_FLIGHTS;
  });

  it('rejects invalid query parameters (bad IATA, same origin/dest, past date)', async () => {
    const badIata = await request(app).get('/api/flights/search?origin=DE&destination=BOM&departureDate=2027-06-15');
    expect(badIata.status).toBe(400);
    expect(badIata.body.error.code).toBe('VALIDATION_ERROR');

    const sameAirport = await request(app).get('/api/flights/search?origin=DEL&destination=DEL&departureDate=2027-06-15');
    expect(sameAirport.status).toBe(400);

    const pastDate = await request(app).get('/api/flights/search?origin=DEL&destination=BOM&departureDate=2020-01-01');
    expect(pastDate.status).toBe(400);
  });

  it('returns 503 when Amadeus credentials are missing and USE_MOCK_FLIGHTS is false', async () => {
    env.AMADEUS_CLIENT_ID = '';
    env.AMADEUS_CLIENT_SECRET = '';
    env.USE_MOCK_FLIGHTS = false;

    const res = await request(app).get(
      '/api/flights/search?origin=DEL&destination=BOM&departureDate=2027-06-15'
    );

    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('FLIGHT_PROVIDER_NOT_CONFIGURED');
  });

  it('returns explicitly flagged mock flights only when USE_MOCK_FLIGHTS=true', async () => {
    env.AMADEUS_CLIENT_ID = '';
    env.AMADEUS_CLIENT_SECRET = '';
    env.USE_MOCK_FLIGHTS = true;

    const res = await request(app).get(
      '/api/flights/search?origin=DEL&destination=SIN&departureDate=2027-06-15&adults=1'
    );

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.meta.isMock).toBe(true);
    expect(res.body.data.meta.dataSource).toBe('mock');
    expect(res.body.data.flights.length).toBeGreaterThan(0);
    expect(res.body.data.flights[0].isMock).toBe(true);
    expect(res.body.data.flights[0].airlineReliability.reliabilityScore).toBeTypeOf('number');
  });

  it('authenticates with Amadeus OAuth2, caches token, and returns live offers', async () => {
    env.AMADEUS_CLIENT_ID = 'test-client-id';
    env.AMADEUS_CLIENT_SECRET = 'test-client-secret';
    env.USE_MOCK_FLIGHTS = false;

    const postSpy = vi.spyOn(axios, 'post').mockResolvedValueOnce({
      data: { access_token: 'amadeus-token-123', expires_in: 1799 },
    });

    const getSpy = vi.spyOn(axios, 'get').mockResolvedValue({
      data: sampleAmadeusResponse,
    });

    const res1 = await request(app).get(
      '/api/flights/search?origin=DEL&destination=HND&departureDate=2027-06-15'
    );
    expect(res1.status).toBe(200);
    expect(res1.body.data.meta.isMock).toBe(false);
    expect(res1.body.data.meta.dataSource).toBe('amadeus');
    expect(res1.body.data.flights[0].airlineCode).toBe('SQ');

    // Second search should reuse cached OAuth token
    const res2 = await request(app).get(
      '/api/flights/search?origin=DEL&destination=HND&departureDate=2027-06-16'
    );
    expect(res2.status).toBe(200);
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(getSpy).toHaveBeenCalledTimes(2);
  });

  it('searches airport directory metadata', async () => {
    const res = await request(app).get('/api/flights/airports?q=Singapore');
    expect(res.status).toBe(200);
    expect(res.body.data.airports[0].code).toBe('SIN');
  });
});

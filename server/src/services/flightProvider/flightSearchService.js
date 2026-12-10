import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { AirlineReliability } from '../../models/AirlineReliability.js';
import {
  DEFAULT_AIRLINE_PROFILES,
  FALLBACK_RELIABILITY,
  AIRPORT_DIRECTORY,
  computeReliabilityScore,
} from './airlineDirectory.js';
import { amadeusClient } from './amadeusClient.js';
import { getMockFlights } from './mockFlightProvider.js';

async function loadReliabilityMap(carrierCodes) {
  const uniqueCodes = [...new Set(carrierCodes.filter(Boolean))];
  const map = new Map();

  // Only query MongoDB if connected
  if (mongoose.connection.readyState === 1 && uniqueCodes.length > 0) {
    const dbRecords = await AirlineReliability.find({
      carrierCode: { $in: uniqueCodes },
    }).lean();

    for (const rec of dbRecords) {
      map.set(rec.carrierCode, {
        ...rec,
        reliabilityScore: computeReliabilityScore(rec),
        source: 'database',
      });
    }
  }

  for (const code of uniqueCodes) {
    if (!map.has(code)) {
      const profile = DEFAULT_AIRLINE_PROFILES[code] || FALLBACK_RELIABILITY;
      map.set(code, {
        carrierCode: code,
        airlineName: profile.airlineName || code,
        onTimePerformance: profile.onTimePerformance,
        cancellationRate: profile.cancellationRate,
        customerRating: profile.customerRating,
        reliabilityScore: computeReliabilityScore(profile),
        source: DEFAULT_AIRLINE_PROFILES[code] ? 'default_profile' : 'default_baseline',
      });
    }
  }

  return map;
}

export async function searchFlights(params) {
  const useMock = env.USE_MOCK_FLIGHTS && !amadeusClient.hasCredentials();

  const rawFlights = useMock
    ? getMockFlights(params)
    : await amadeusClient.searchFlights(params);

  const carrierCodes = rawFlights.map((f) => f.airlineCode);
  const reliabilityMap = await loadReliabilityMap(carrierCodes);

  const flights = rawFlights.map((flight) => {
    const rel = reliabilityMap.get(flight.airlineCode) || {
      ...FALLBACK_RELIABILITY,
      reliabilityScore: computeReliabilityScore(FALLBACK_RELIABILITY),
    };
    return {
      ...flight,
      airlineReliability: {
        onTimePerformance: rel.onTimePerformance,
        cancellationRate: rel.cancellationRate,
        customerRating: rel.customerRating,
        reliabilityScore: rel.reliabilityScore,
        source: rel.source,
      },
    };
  });

  return {
    flights,
    meta: {
      dataSource: useMock ? 'mock' : 'amadeus',
      isMock: useMock,
      count: flights.length,
      searchParams: params,
    },
  };
}

export function searchAirports(query = '') {
  const q = query.trim().toLowerCase();
  if (!q) {
    return AIRPORT_DIRECTORY.slice(0, 10);
  }
  return AIRPORT_DIRECTORY.filter(
    (a) =>
      a.code.toLowerCase().includes(q) ||
      a.city.toLowerCase().includes(q) ||
      a.name.toLowerCase().includes(q) ||
      a.country.toLowerCase().includes(q)
  ).slice(0, 10);
}

import {
  DEFAULT_PREFERENCES,
  mergePreferences,
  computePersonalizedWeights,
} from './preferenceWeights.js';

function round1(val) {
  return Math.round(val * 10) / 10;
}

function minMaxLowerBetter(value, min, max) {
  if (max <= min) return 90;
  const ratio = (max - value) / (max - min);
  // Range 20..100 so worst option doesn't collapse artificially to 0 on tight spreads
  return round1(20 + ratio * 80);
}

function scoreStops(stops, preferences) {
  let base;
  if (stops === 0) base = 100;
  else if (stops === 1) base = 62;
  else if (stops === 2) base = 25;
  else base = 10;

  if (preferences.preferDirect && stops > 0) {
    base = Math.max(5, base - 25);
  }
  if (stops > preferences.maxStops) {
    base = Math.max(0, base - 20);
  }
  return round1(base);
}

function getHourFromIso(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return 12;
  const match = isoStr.match(/T(\d{2}):(\d{2})/);
  if (match) {
    return Number(match[1]) + Number(match[2]) / 60;
  }
  const d = new Date(isoStr);
  return Number.isNaN(d.getTime()) ? 12 : d.getUTCHours() + d.getUTCMinutes() / 60;
}

function matchesTimeWindow(hour, windowName) {
  switch (windowName) {
    case 'MORNING':
      return hour >= 6 && hour < 12;
    case 'AFTERNOON':
      return hour >= 12 && hour < 17;
    case 'EVENING':
      return hour >= 17 && hour < 22;
    case 'RED_EYE':
      return hour >= 22 || hour < 6;
    default:
      return true;
  }
}

function scoreTiming(flight, preferences) {
  const depHour = getHourFromIso(flight.departureTime);
  const arrHour = getHourFromIso(flight.arrivalTime);
  const pref = preferences.preferredTimeOfDay || 'ANY';

  if (pref !== 'ANY') {
    if (matchesTimeWindow(depHour, pref)) {
      return 96;
    }
    // Slight partial credit if adjacent daytime vs total mismatch
    const isRedEyeDep = depHour >= 23 || depHour < 5;
    if (pref !== 'RED_EYE' && isRedEyeDep) {
      return 30;
    }
    return 58;
  }

  // Neutral timing quality: comfortable daytime departures & arrivals score highest
  let score = 92;
  if (depHour >= 0 && depHour < 5) score -= 35;
  else if (depHour >= 23 || depHour < 6) score -= 22;

  if (arrHour >= 0 && arrHour < 5) score -= 20;
  return round1(Math.max(25, Math.min(100, score)));
}

function scoreBaggage(baggage = {}) {
  const checked = Number(baggage.checkedBagsIncluded || 0);
  const weightKg = Number(baggage.checkedBagWeightKg || 0);

  let score;
  if (checked >= 2) score = 96;
  else if (checked === 1) score = 76;
  else score = 28; // cabin only

  if (checked >= 1 && weightKg >= 23) {
    score = Math.min(100, score + 4);
  }
  return round1(score);
}

function scoreCancellationFlexibility(fareRules = {}) {
  const { refundable, changeable, cancellationPenalty } = fareRules;
  if (refundable && changeable) return 100;
  if (refundable) return 88;
  if (changeable) {
    if (typeof cancellationPenalty === 'number' && cancellationPenalty <= 40) {
      return 70;
    }
    return 60;
  }
  return 25;
}

function scoreLayoverQuality(layovers = [], stops = 0) {
  if (stops === 0 || layovers.length === 0) {
    return 100;
  }

  const perLayoverScores = layovers.map((lay) => {
    const mins = Number(lay.durationMinutes || 0);
    if (mins < 45) return 28; // tight connection risk
    if (mins < 60) return 55;
    if (mins <= 150) return 90; // comfortable connection sweet spot
    if (mins <= 240) return 68;
    if (mins <= 360) return 45;
    return 20; // excessively long layover
  });

  const avg = perLayoverScores.reduce((a, b) => a + b, 0) / perLayoverScores.length;
  return round1(avg);
}

/**
 * Deterministically evaluates all flights across 8 weighted factors and picks the Top 2 overall.
 */
export function scoreFlights(flights, userPreferences = DEFAULT_PREFERENCES) {
  if (!Array.isArray(flights) || flights.length === 0) {
    return {
      evaluatedFlights: [],
      recommendations: [],
      weightsUsed: computePersonalizedWeights(userPreferences),
      preferencesApplied: mergePreferences(userPreferences),
      poolStats: null,
    };
  }

  const preferences = mergePreferences(userPreferences);
  const weights = computePersonalizedWeights(preferences);

  const prices = flights.map((f) => Number(f.price?.total || 0));
  const durations = flights.map((f) => Number(f.totalDurationMinutes || 0));
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const minDur = Math.min(...durations);
  const maxDur = Math.max(...durations);

  const evaluatedFlights = flights.map((flight) => {
    const factorScores = {
      price: minMaxLowerBetter(Number(flight.price?.total || 0), minPrice, maxPrice),
      duration: minMaxLowerBetter(Number(flight.totalDurationMinutes || 0), minDur, maxDur),
      stops: scoreStops(Number(flight.stops || 0), preferences),
      airlineReliability: round1(Number(flight.airlineReliability?.reliabilityScore ?? 75)),
      timing: scoreTiming(flight, preferences),
      baggage: scoreBaggage(flight.baggage),
      cancellationFlexibility: scoreCancellationFlexibility(flight.fareRules),
      layoverQuality: scoreLayoverQuality(flight.layovers, flight.stops),
    };

    const weightedSum = Object.entries(weights).reduce(
      (acc, [factor, weight]) => acc + (factorScores[factor] ?? 0) * weight,
      0
    );

    const meetsConstraints =
      flight.stops <= preferences.maxStops && (!preferences.preferDirect || flight.stops === 0);

    return {
      ...flight,
      evaluation: {
        overallScore: round1(weightedSum),
        factorScores,
        weightsUsed: weights,
        meetsConstraints,
      },
    };
  });

  // Sort deterministically: constraints met first (if any meet them), then overallScore desc, then tie-breakers
  const anyMeetsConstraints = evaluatedFlights.some((f) => f.evaluation.meetsConstraints);

  evaluatedFlights.sort((a, b) => {
    if (anyMeetsConstraints && a.evaluation.meetsConstraints !== b.evaluation.meetsConstraints) {
      return a.evaluation.meetsConstraints ? -1 : 1;
    }
    if (b.evaluation.overallScore !== a.evaluation.overallScore) {
      return b.evaluation.overallScore - a.evaluation.overallScore;
    }
    if (a.stops !== b.stops) return a.stops - b.stops;
    if (a.totalDurationMinutes !== b.totalDurationMinutes) {
      return a.totalDurationMinutes - b.totalDurationMinutes;
    }
    if (a.price.total !== b.price.total) return a.price.total - b.price.total;
    return String(a.id).localeCompare(String(b.id));
  });

  const rankedFlights = evaluatedFlights.map((flight, index) => ({
    ...flight,
    evaluation: {
      ...flight.evaluation,
      rank: index + 1,
    },
  }));

  const avgDuration = Math.round(durations.reduce((a, b) => a + b, 0) / durations.length);
  const avgPrice = round1(prices.reduce((a, b) => a + b, 0) / prices.length);

  return {
    evaluatedFlights: rankedFlights,
    recommendations: rankedFlights.slice(0, 2),
    weightsUsed: weights,
    preferencesApplied: preferences,
    poolStats: {
      totalEvaluated: rankedFlights.length,
      cheapestPrice: minPrice,
      highestPrice: maxPrice,
      averagePrice: avgPrice,
      fastestDurationMinutes: minDur,
      averageDurationMinutes: avgDuration,
    },
  };
}

export const DEFAULT_PREFERENCES = {
  cabinClass: 'ECONOMY',
  preferDirect: false,
  maxStops: 2,
  preferredTimeOfDay: 'ANY',
  priceSensitivity: 3, // 1 (price less important) .. 5 (very price sensitive)
  comfortPriority: 3, // 1 .. 5 (duration, stops, layover, reliability)
  baggagePriority: 3, // 1 .. 5
  flexibilityPriority: 3, // 1 .. 5
};

export const BASE_WEIGHTS = {
  price: 0.24,
  duration: 0.16,
  stops: 0.14,
  airlineReliability: 0.13,
  timing: 0.1,
  baggage: 0.08,
  cancellationFlexibility: 0.08,
  layoverQuality: 0.07,
};

function clampInt(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function mergePreferences(...sources) {
  const merged = { ...DEFAULT_PREFERENCES };
  for (const src of sources) {
    if (!src || typeof src !== 'object') continue;
    if (src.cabinClass) merged.cabinClass = src.cabinClass;
    if (typeof src.preferDirect === 'boolean') merged.preferDirect = src.preferDirect;
    if (src.maxStops !== undefined && src.maxStops !== null) {
      merged.maxStops = clampInt(src.maxStops, 0, 3, merged.maxStops);
    }
    if (src.preferredTimeOfDay) merged.preferredTimeOfDay = src.preferredTimeOfDay;
    if (src.priceSensitivity !== undefined) {
      merged.priceSensitivity = clampInt(src.priceSensitivity, 1, 5, merged.priceSensitivity);
    }
    if (src.comfortPriority !== undefined) {
      merged.comfortPriority = clampInt(src.comfortPriority, 1, 5, merged.comfortPriority);
    }
    if (src.baggagePriority !== undefined) {
      merged.baggagePriority = clampInt(src.baggagePriority, 1, 5, merged.baggagePriority);
    }
    if (src.flexibilityPriority !== undefined) {
      merged.flexibilityPriority = clampInt(
        src.flexibilityPriority,
        1,
        5,
        merged.flexibilityPriority
      );
    }
  }
  return merged;
}

/**
 * Computes normalized 8-factor weights (sum === 1.0) from user preferences.
 */
export function computePersonalizedWeights(preferences = DEFAULT_PREFERENCES) {
  const p = mergePreferences(preferences);

  // Scale factor around 3 (neutral = 1.0x): 1 -> 0.5x, 3 -> 1.0x, 5 -> 1.6x
  const scale = (level) => 0.25 + level * 0.25 + (level === 5 ? 0.1 : 0);

  const raw = {
    price: BASE_WEIGHTS.price * scale(p.priceSensitivity),
    duration: BASE_WEIGHTS.duration * scale(p.comfortPriority),
    stops: BASE_WEIGHTS.stops * scale(p.comfortPriority) * (p.preferDirect ? 1.45 : 1),
    airlineReliability: BASE_WEIGHTS.airlineReliability * scale(p.comfortPriority),
    timing: BASE_WEIGHTS.timing * (p.preferredTimeOfDay !== 'ANY' ? 1.45 : 1),
    baggage: BASE_WEIGHTS.baggage * scale(p.baggagePriority),
    cancellationFlexibility: BASE_WEIGHTS.cancellationFlexibility * scale(p.flexibilityPriority),
    layoverQuality: BASE_WEIGHTS.layoverQuality * scale(p.comfortPriority),
  };

  const total = Object.values(raw).reduce((sum, v) => sum + v, 0);
  const normalized = {};
  for (const [key, val] of Object.entries(raw)) {
    normalized[key] = Math.round((val / total) * 10000) / 10000;
  }

  // Ensure exact sum = 1.0 by adjusting largest key by tiny rounding delta
  const sumNorm = Object.values(normalized).reduce((sum, v) => sum + v, 0);
  const delta = Math.round((1 - sumNorm) * 10000) / 10000;
  if (delta !== 0) {
    normalized.price = Math.round((normalized.price + delta) * 10000) / 10000;
  }

  return normalized;
}

/**
 * Deterministic keyword fallback when Gemini is unavailable or not configured.
 */
export function keywordPreferenceFallback(promptText = '') {
  const text = promptText.toLowerCase();
  const extracted = {};
  const notes = [];

  if (/\b(non[- ]?stop|direct)\b/.test(text)) {
    extracted.preferDirect = true;
    extracted.maxStops = 0;
    notes.push('direct flights');
  } else if (/\b(1 stop|one stop|max 1)\b/.test(text)) {
    extracted.maxStops = 1;
    notes.push('at most 1 stop');
  }

  if (/\bmorning\b|\bearly\b/.test(text)) {
    extracted.preferredTimeOfDay = 'MORNING';
    notes.push('morning departures');
  } else if (/\bafternoon\b/.test(text)) {
    extracted.preferredTimeOfDay = 'AFTERNOON';
    notes.push('afternoon departures');
  } else if (/\bevening\b/.test(text)) {
    extracted.preferredTimeOfDay = 'EVENING';
    notes.push('evening departures');
  } else if (/\b(no red[- ]?eye|avoid night|daytime)\b/.test(text)) {
    extracted.preferredTimeOfDay = 'MORNING';
    notes.push('daytime travel (avoiding red-eye)');
  } else if (/\bred[- ]?eye|overnight|late night\b/.test(text)) {
    extracted.preferredTimeOfDay = 'RED_EYE';
    notes.push('overnight/red-eye timing');
  }

  if (/\b(cheap|cheapest|budget|low price|affordable|save money)\b/.test(text)) {
    extracted.priceSensitivity = 5;
    notes.push('high price sensitivity');
  } else if (/\b(don'?t mind paying|worth paying|not cheapest|quality over price|premium|comfort)\b/.test(text)) {
    extracted.priceSensitivity = 2;
    extracted.comfortPriority = 5;
    notes.push('comfort & quality over lowest fare');
  }

  if (/\b(baggage|luggage|checked bag|bags)\b/.test(text)) {
    extracted.baggagePriority = 5;
    notes.push('checked baggage allowance');
  }

  if (/\b(flexible|refund|refundable|free cancel|cancellation)\b/.test(text)) {
    extracted.flexibilityPriority = 5;
    notes.push('cancellation & change flexibility');
  }

  if (/\bbusiness class\b/.test(text)) {
    extracted.cabinClass = 'BUSINESS';
    notes.push('business cabin');
  } else if (/\bpremium economy\b/.test(text)) {
    extracted.cabinClass = 'PREMIUM_ECONOMY';
    notes.push('premium economy cabin');
  }

  return {
    preferences: extracted,
    interpretedSummary: notes.length
      ? `Prioritizing ${notes.join(', ')}.`
      : 'Using balanced multi-factor preferences.',
  };
}

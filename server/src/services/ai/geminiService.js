import axios from 'axios';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { keywordPreferenceFallback } from '../scoring/preferenceWeights.js';

const geminiPreferenceSchema = z.object({
  cabinClass: z.enum(['ECONOMY', 'PREMIUM_ECONOMY', 'BUSINESS', 'FIRST']).optional(),
  preferDirect: z.boolean().optional(),
  maxStops: z.number().int().min(0).max(3).optional(),
  preferredTimeOfDay: z.enum(['ANY', 'MORNING', 'AFTERNOON', 'EVENING', 'RED_EYE']).optional(),
  priceSensitivity: z.number().int().min(1).max(5).optional(),
  comfortPriority: z.number().int().min(1).max(5).optional(),
  baggagePriority: z.number().int().min(1).max(5).optional(),
  flexibilityPriority: z.number().int().min(1).max(5).optional(),
  interpretedSummary: z.string().min(1).max(240),
});

const geminiExplanationsSchema = z.object({
  recommendations: z
    .array(
      z.object({
        flightId: z.string(),
        headline: z.string().min(3).max(120),
        summary: z.string().min(10).max(500),
        strengths: z.array(z.string()).min(1).max(4),
        tradeOffs: z.array(z.string()).max(3),
        bestFor: z.string().min(3).max(120),
      })
    )
    .min(1),
});

function getGeminiEndpoint() {
  const model = env.GEMINI_MODEL || 'gemini-2.5-flash';
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
}

async function callGeminiJson(promptText) {
  if (!env.GEMINI_API_KEY) {
    return null;
  }

  const response = await axios.post(
    getGeminiEndpoint(),
    {
      contents: [{ role: 'user', parts: [{ text: promptText }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    },
    {
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': env.GEMINI_API_KEY,
      },
      timeout: 12000,
    }
  );

  const rawText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Empty response from Gemini API');
  }
  return JSON.parse(rawText);
}

/**
 * Uses Gemini to translate a natural-language user preference prompt into structured scoring controls.
 * Falls back cleanly to deterministic keyword extraction if Gemini is unconfigured or fails.
 */
export async function parseUserPreferencesWithAI(promptText) {
  if (!promptText || !promptText.trim()) {
    return {
      preferences: {},
      interpretedSummary: 'Using your saved travel preferences and balanced multi-factor scoring.',
      source: 'none',
    };
  }

  if (!env.GEMINI_API_KEY) {
    return {
      ...keywordPreferenceFallback(promptText),
      source: 'fallback',
    };
  }

  const systemPrompt = `You are a flight booking preference extractor.
Convert the user's natural-language request into JSON matching this exact schema:
{
  "cabinClass": "ECONOMY" | "PREMIUM_ECONOMY" | "BUSINESS" | "FIRST" (optional),
  "preferDirect": boolean (optional),
  "maxStops": integer 0..3 (optional),
  "preferredTimeOfDay": "ANY" | "MORNING" | "AFTERNOON" | "EVENING" | "RED_EYE" (optional),
  "priceSensitivity": integer 1..5 (optional, 5 = cheapest matters most, 1 = price least important),
  "comfortPriority": integer 1..5 (optional, 5 = speed/directness/reliability matter most),
  "baggagePriority": integer 1..5 (optional, 5 = checked bags matter most),
  "flexibilityPriority": integer 1..5 (optional, 5 = refundable/changeable matters most),
  "interpretedSummary": short 1-sentence summary of what the user wants
}
Only include preference fields clearly implied by the request. Always include interpretedSummary.
User request: ${JSON.stringify(promptText.trim())}`;

  try {
    const json = await callGeminiJson(systemPrompt);
    const parsed = geminiPreferenceSchema.parse(json);
    const { interpretedSummary, ...preferences } = parsed;
    return {
      preferences,
      interpretedSummary,
      source: 'gemini',
    };
  } catch {
    return {
      ...keywordPreferenceFallback(promptText),
      source: 'fallback',
    };
  }
}

function formatDuration(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m}m`;
}

function buildDeterministicExplanation(flight, rankIndex, poolStats) {
  const { factorScores, overallScore } = flight.evaluation;
  const strengths = [];

  if (flight.stops === 0) {
    strengths.push('Non-stop itinerary eliminates layover delays and connection stress');
  } else if (factorScores.layoverQuality >= 80) {
    strengths.push(`Comfortable layover duration (${flight.layovers[0]?.durationMinutes}m)`);
  }

  if (factorScores.airlineReliability >= 84) {
    strengths.push(
      `Strong airline reliability (${flight.airlineReliability.onTimePerformance}% on-time, ${flight.airlineReliability.customerRating}/5 rating)`
    );
  }
  if (flight.baggage.checkedBagsIncluded > 0) {
    strengths.push(`Includes ${flight.baggage.checkedBagsIncluded} checked bag(s) in the fare`);
  }
  if (flight.fareRules.refundable || flight.fareRules.changeable) {
    strengths.push(
      flight.fareRules.refundable
        ? 'Refundable and flexible fare rules'
        : 'Changeable fare with lower modification risk'
    );
  }
  if (factorScores.duration >= 80) {
    strengths.push(`Fast total journey time (${formatDuration(flight.totalDurationMinutes)})`);
  }
  if (strengths.length === 0) {
    strengths.push(`Balanced overall value with weighted score ${overallScore}/100`);
  }

  const tradeOffs = [];
  if (poolStats && flight.price.total > poolStats.cheapestPrice) {
    const diff = Math.round(flight.price.total - poolStats.cheapestPrice);
    tradeOffs.push(
      `$${diff} more than the cheapest option ($${poolStats.cheapestPrice}), offset by stronger overall quality`
    );
  }
  if (flight.stops > 0) {
    tradeOffs.push(`${flight.stops} stop(s) included`);
  }
  if (!flight.fareRules.refundable) {
    tradeOffs.push('Ticket is non-refundable');
  }

  const label = rankIndex === 0 ? 'Top Overall Pick' : 'Strong Runner-Up';
  const summary = `${flight.airlineName} (${flight.flightNumber}) ranked #${rankIndex + 1} with an overall score of ${overallScore}/100, offering ${flight.stops === 0 ? 'non-stop convenience' : `${flight.stops}-stop routing`} in ${formatDuration(flight.totalDurationMinutes)} at $${flight.price.total}.`;

  return {
    flightId: flight.id,
    headline: `${label}: ${flight.airlineName} ${flight.flightNumber} (${overallScore}/100)`,
    summary,
    strengths: strengths.slice(0, 4),
    tradeOffs: tradeOffs.slice(0, 2),
    bestFor:
      rankIndex === 0
        ? 'Travellers seeking the best overall balance of comfort, reliability, and value'
        : 'Travellers looking for a strong alternative with competitive trade-offs',
  };
}

/**
 * Generates grounded explanations for the Top 2 deterministically ranked flights via Gemini.
 * Never alters ranking or scores; falls back cleanly to deterministic explanations if Gemini fails.
 */
export async function generateRecommendationExplanations({
  topFlights,
  poolStats,
  preferencesApplied,
  interpretedSummary,
}) {
  if (!topFlights || topFlights.length === 0) {
    return { explanationsByFlightId: {}, source: 'none' };
  }

  const fallbackMap = {};
  topFlights.forEach((flight, idx) => {
    fallbackMap[flight.id] = buildDeterministicExplanation(flight, idx, poolStats);
  });

  if (!env.GEMINI_API_KEY) {
    return { explanationsByFlightId: fallbackMap, source: 'fallback' };
  }

  const flightFacts = topFlights.map((f) => ({
    flightId: f.id,
    rank: f.evaluation.rank,
    airlineName: f.airlineName,
    flightNumber: f.flightNumber,
    price: f.price,
    totalDurationMinutes: f.totalDurationMinutes,
    stops: f.stops,
    layovers: f.layovers,
    departureTime: f.departureTime,
    arrivalTime: f.arrivalTime,
    baggage: f.baggage,
    fareRules: f.fareRules,
    airlineReliability: f.airlineReliability,
    overallScore: f.evaluation.overallScore,
    factorScores: f.evaluation.factorScores,
  }));

  const prompt = `You are an expert AI flight advisor explaining why the Top 2 flights were selected by our deterministic weighted scoring engine.
RULES:
- Use ONLY the exact numbers, prices, durations, baggage, fare rules, and scores provided in the JSON below.
- Do NOT invent any flight details or change rankings.
- If a recommended flight is not the cheapest flight in poolStats, clearly explain why its higher overall score justifies the trade-off.
- Return valid JSON matching:
{
  "recommendations": [
    {
      "flightId": "exact id",
      "headline": "concise punchy title under 90 chars",
      "summary": "2-3 clear sentences explaining why this flight ranked #1 or #2 for the user",
      "strengths": ["2 to 4 concise bullet points grounded in data"],
      "tradeOffs": ["0 to 2 honest trade-offs"],
      "bestFor": "short phrase describing who this pick fits best"
    }
  ]
}

Context:
- User preference summary: ${JSON.stringify(interpretedSummary)}
- Applied preferences: ${JSON.stringify(preferencesApplied)}
- Pool stats across ${poolStats?.totalEvaluated || topFlights.length} flights: ${JSON.stringify(poolStats)}
- Top flights to explain: ${JSON.stringify(flightFacts)}`;

  try {
    const json = await callGeminiJson(prompt);
    const parsed = geminiExplanationsSchema.parse(json);

    const merged = { ...fallbackMap };
    for (const item of parsed.recommendations) {
      if (merged[item.flightId]) {
        merged[item.flightId] = item;
      }
    }

    return { explanationsByFlightId: merged, source: 'gemini' };
  } catch {
    return { explanationsByFlightId: fallbackMap, source: 'fallback' };
  }
}

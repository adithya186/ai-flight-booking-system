import mongoose from 'mongoose';
import { searchFlights } from '../flightProvider/flightSearchService.js';
import { mergePreferences } from '../scoring/preferenceWeights.js';
import { scoreFlights } from '../scoring/flightScorer.js';
import {
  parseUserPreferencesWithAI,
  generateRecommendationExplanations,
} from './geminiService.js';
import { RecommendationLog } from '../../models/RecommendationLog.js';

/**
 * Agentic flight recommendation workflow:
 * 1. Understand natural-language & profile preferences (Gemini + fallback)
 * 2. Fetch available flights via flight search API
 * 3. Deterministically evaluate all flights across 8 weighted factors
 * 4. Select Top 2 overall flights and generate grounded explanations
 */
export async function recommendFlights({
  origin,
  destination,
  departureDate,
  adults = 1,
  cabinClass,
  nonStop,
  max = 20,
  currencyCode = 'USD',
  prompt = '',
  preferences: explicitPreferences = {},
  user = null,
}) {
  const userSavedPrefs = user?.preferences?.toObject
    ? user.preferences.toObject()
    : user?.preferences || {};

  // Step 1: Parse natural-language preferences
  const aiPrefResult = await parseUserPreferencesWithAI(prompt);

  const effectivePreferences = mergePreferences(
    userSavedPrefs,
    aiPrefResult.preferences,
    explicitPreferences,
    cabinClass ? { cabinClass } : null
  );

  // Step 2: Fetch flights from provider (Amadeus or explicit dev mock)
  const searchResult = await searchFlights({
    origin,
    destination,
    departureDate,
    adults,
    cabinClass: cabinClass || effectivePreferences.cabinClass,
    nonStop,
    max,
    currencyCode,
  });

  // Step 3: Deterministically score and rank all offers
  const scored = scoreFlights(searchResult.flights, effectivePreferences);

  // Step 4: Generate explanations for Top 2 picks
  const explanationResult = await generateRecommendationExplanations({
    topFlights: scored.recommendations,
    poolStats: scored.poolStats,
    preferencesApplied: scored.preferencesApplied,
    interpretedSummary: aiPrefResult.interpretedSummary,
  });

  const recommendations = scored.recommendations.map((flight) => ({
    ...flight,
    explanation: explanationResult.explanationsByFlightId[flight.id] || null,
  }));

  // Step 5: Persist analytics log if DB is connected (non-fatal)
  if (mongoose.connection.readyState === 1) {
    RecommendationLog.create({
      userId: user?._id || null,
      origin,
      destination,
      departureDate,
      prompt: prompt || '',
      candidateCount: scored.evaluatedFlights.length,
      topFlightIds: recommendations.map((r) => r.id),
      topScores: recommendations.map((r) => r.evaluation.overallScore),
      dataSource: searchResult.meta.dataSource,
      aiUsed:
        aiPrefResult.source === 'gemini' || explanationResult.source === 'gemini',
    }).catch(() => {});
  }

  return {
    meta: searchResult.meta,
    interpretedSummary: aiPrefResult.interpretedSummary,
    preferencesApplied: scored.preferencesApplied,
    weightsUsed: scored.weightsUsed,
    poolStats: scored.poolStats,
    aiStatus: {
      preferenceParser: aiPrefResult.source,
      explanationGenerator: explanationResult.source,
    },
    recommendations,
    evaluatedFlights: scored.evaluatedFlights,
  };
}

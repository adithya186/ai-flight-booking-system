// Reference metadata for airline names, baseline reliability (overridable by Admin in MongoDB),
// and airport codes for autocomplete.

export const DEFAULT_AIRLINE_PROFILES = {
  AI: { airlineName: 'Air India', onTimePerformance: 76, cancellationRate: 2.4, customerRating: 3.8 },
  '6E': { airlineName: 'IndiGo', onTimePerformance: 85, cancellationRate: 1.3, customerRating: 4.1 },
  UK: { airlineName: 'Vistara', onTimePerformance: 87, cancellationRate: 1.1, customerRating: 4.4 },
  SG: { airlineName: 'SpiceJet', onTimePerformance: 71, cancellationRate: 3.5, customerRating: 3.4 },
  SQ: { airlineName: 'Singapore Airlines', onTimePerformance: 92, cancellationRate: 0.6, customerRating: 4.8 },
  EK: { airlineName: 'Emirates', onTimePerformance: 89, cancellationRate: 0.8, customerRating: 4.7 },
  QR: { airlineName: 'Qatar Airways', onTimePerformance: 90, cancellationRate: 0.7, customerRating: 4.7 },
  LH: { airlineName: 'Lufthansa', onTimePerformance: 83, cancellationRate: 1.5, customerRating: 4.2 },
  BA: { airlineName: 'British Airways', onTimePerformance: 81, cancellationRate: 1.8, customerRating: 4.1 },
  AF: { airlineName: 'Air France', onTimePerformance: 82, cancellationRate: 1.6, customerRating: 4.1 },
  DL: { airlineName: 'Delta Air Lines', onTimePerformance: 86, cancellationRate: 1.1, customerRating: 4.3 },
  UA: { airlineName: 'United Airlines', onTimePerformance: 82, cancellationRate: 1.7, customerRating: 4.0 },
  AA: { airlineName: 'American Airlines', onTimePerformance: 80, cancellationRate: 1.9, customerRating: 3.9 },
  NH: { airlineName: 'ANA', onTimePerformance: 93, cancellationRate: 0.5, customerRating: 4.8 },
  EY: { airlineName: 'Etihad Airways', onTimePerformance: 88, cancellationRate: 0.9, customerRating: 4.5 },
};

export const FALLBACK_RELIABILITY = {
  onTimePerformance: 78,
  cancellationRate: 2.0,
  customerRating: 3.8,
  source: 'default_baseline',
};

export const AIRPORT_DIRECTORY = [
  { code: 'DEL', city: 'New Delhi', name: 'Indira Gandhi International Airport', country: 'India' },
  { code: 'BOM', city: 'Mumbai', name: 'Chhatrapati Shivaji Maharaj International Airport', country: 'India' },
  { code: 'BLR', city: 'Bengaluru', name: 'Kempegowda International Airport', country: 'India' },
  { code: 'HYD', city: 'Hyderabad', name: 'Rajiv Gandhi International Airport', country: 'India' },
  { code: 'MAA', city: 'Chennai', name: 'Chennai International Airport', country: 'India' },
  { code: 'CCU', city: 'Kolkata', name: 'Netaji Subhas Chandra Bose International Airport', country: 'India' },
  { code: 'DXB', city: 'Dubai', name: 'Dubai International Airport', country: 'UAE' },
  { code: 'SIN', city: 'Singapore', name: 'Singapore Changi Airport', country: 'Singapore' },
  { code: 'LHR', city: 'London', name: 'London Heathrow Airport', country: 'UK' },
  { code: 'FRA', city: 'Frankfurt', name: 'Frankfurt Airport', country: 'Germany' },
  { code: 'CDG', city: 'Paris', name: 'Charles de Gaulle Airport', country: 'France' },
  { code: 'JFK', city: 'New York', name: 'John F. Kennedy International Airport', country: 'USA' },
  { code: 'SFO', city: 'San Francisco', name: 'San Francisco International Airport', country: 'USA' },
  { code: 'ORD', city: 'Chicago', name: "O'Hare International Airport", country: 'USA' },
  { code: 'HND', city: 'Tokyo', name: 'Haneda Airport', country: 'Japan' },
  { code: 'DOH', city: 'Doha', name: 'Hamad International Airport', country: 'Qatar' },
];

export function computeReliabilityScore(profile) {
  const otp = Number(profile.onTimePerformance ?? FALLBACK_RELIABILITY.onTimePerformance);
  const cancelPenalty = Number(profile.cancellationRate ?? FALLBACK_RELIABILITY.cancellationRate) * 4;
  const ratingScore = ((Number(profile.customerRating ?? FALLBACK_RELIABILITY.customerRating) - 1) / 4) * 100;
  const raw = 0.6 * otp + 0.4 * ratingScore - cancelPenalty;
  return Math.round(Math.max(0, Math.min(100, raw)) * 10) / 10;
}

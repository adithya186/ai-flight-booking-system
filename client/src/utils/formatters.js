export function formatDuration(minutes = 0) {
  const mins = Math.max(0, Math.round(Number(minutes)));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m`;
}

export function formatCurrency(amount = 0, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency || 'USD',
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

export function formatTime(isoStr) {
  if (!isoStr) return '--:--';
  const match = String(isoStr).match(/T(\d{2}):(\d{2})/);
  if (match) return `${match[1]}:${match[2]}`;
  const d = new Date(isoStr);
  return Number.isNaN(d.getTime()) ? '--:--' : d.toISOString().slice(11, 16);
}

export function formatDate(isoStr) {
  if (!isoStr) return '';
  return String(isoStr).slice(0, 10);
}

export function deriveFlightKey(flight) {
  if (!flight) return '';
  const flightNum = String(flight.flightNumber || 'FL000')
    .replace(/\s+/g, '')
    .toUpperCase();
  const datePart = String(flight.departureTime || '').slice(0, 10);
  return `${flight.airlineCode}_${flightNum}_${flight.origin}_${flight.destination}_${datePart}`.toUpperCase();
}

export function getDefaultSearchDate() {
  const dt = new Date();
  dt.setDate(dt.getDate() + 14);
  return dt.toISOString().slice(0, 10);
}

export const FACTOR_LABELS = {
  price: 'Ticket Price',
  duration: 'Journey Duration',
  stops: 'Stops',
  airlineReliability: 'Airline Reliability',
  timing: 'Schedule Timing',
  baggage: 'Baggage Allowance',
  cancellationFlexibility: 'Cancel Flexibility',
  layoverQuality: 'Layover Quality',
};

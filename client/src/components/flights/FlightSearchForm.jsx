import { useState, useEffect } from 'react';
import { Search, Sparkles } from 'lucide-react';
import { searchAirportsRequest } from '../../api/flightApi';
import { getDefaultSearchDate } from '../../utils/formatters';

const QUICK_PROMPTS = [
  'Morning non-stop flight with checked baggage',
  'Best balance of reliability, comfort, and reasonable fare',
  'Flexible refundable ticket, avoid red-eye flights',
  'Lowest total price with at most 1 stop',
];

export function FlightSearchForm({ onSearch, loading, initialValues }) {
  const [origin, setOrigin] = useState(initialValues?.origin || 'DEL');
  const [destination, setDestination] = useState(initialValues?.destination || 'SIN');
  const [departureDate, setDepartureDate] = useState(
    initialValues?.departureDate || getDefaultSearchDate()
  );
  const [adults, setAdults] = useState(initialValues?.adults || 1);
  const [cabinClass, setCabinClass] = useState(initialValues?.cabinClass || 'ECONOMY');
  const [nonStop, setNonStop] = useState(Boolean(initialValues?.nonStop));
  const [prompt, setPrompt] = useState(initialValues?.prompt || '');
  const [airports, setAirports] = useState([]);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    searchAirportsRequest('')
      .then(setAirports)
      .catch(() => {});
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    const o = origin.trim().toUpperCase();
    const d = destination.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(o) || !/^[A-Z]{3}$/.test(d)) {
      setFormError('Origin and destination must be valid 3-letter IATA codes (e.g. DEL, SIN).');
      return;
    }
    if (o === d) {
      setFormError('Origin and destination airports must be different.');
      return;
    }
    setFormError('');
    onSearch({
      origin: o,
      destination: d,
      departureDate,
      adults: Number(adults),
      cabinClass,
      nonStop,
      prompt: prompt.trim(),
    });
  };

  return (
    <form className="card" onSubmit={handleSubmit}>
      <datalist id="iata-airports">
        {airports.map((a) => (
          <option key={a.code} value={a.code}>
            {a.city} — {a.name} ({a.country})
          </option>
        ))}
      </datalist>

      <div className="form-grid">
        <div className="field">
          <label htmlFor="origin-input">From (IATA)</label>
          <input
            id="origin-input"
            list="iata-airports"
            className="input"
            maxLength={3}
            value={origin}
            onChange={(e) => setOrigin(e.target.value.toUpperCase())}
            placeholder="DEL"
            required
          />
        </div>

        <div className="field">
          <label htmlFor="dest-input">To (IATA)</label>
          <input
            id="dest-input"
            list="iata-airports"
            className="input"
            maxLength={3}
            value={destination}
            onChange={(e) => setDestination(e.target.value.toUpperCase())}
            placeholder="SIN"
            required
          />
        </div>

        <div className="field">
          <label htmlFor="date-input">Departure Date</label>
          <input
            id="date-input"
            type="date"
            className="input"
            min={new Date().toISOString().slice(0, 10)}
            value={departureDate}
            onChange={(e) => setDepartureDate(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="adults-input">Passengers</label>
          <select
            id="adults-input"
            className="select"
            value={adults}
            onChange={(e) => setAdults(Number(e.target.value))}
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? 'Adult' : 'Adults'}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="cabin-input">Cabin Class</label>
          <select
            id="cabin-input"
            className="select"
            value={cabinClass}
            onChange={(e) => setCabinClass(e.target.value)}
          >
            <option value="ECONOMY">Economy</option>
            <option value="PREMIUM_ECONOMY">Premium Economy</option>
            <option value="BUSINESS">Business</option>
            <option value="FIRST">First Class</option>
          </select>
        </div>
      </div>

      <div style={{ marginTop: 14 }}>
        <div className="field">
          <label htmlFor="ai-prompt-input" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={14} color="var(--primary)" />
            AI Travel Preferences (Optional — Gemini translates this into ranking weights)
          </label>
          <input
            id="ai-prompt-input"
            className="input"
            maxLength={400}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. Prefer morning non-stop with checked bags and flexible cancellation; don't mind paying a little extra"
          />
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ fontWeight: 500, fontSize: '0.78rem' }}
              onClick={() => setPrompt(q)}
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {formError && (
        <div className="alert alert-error" style={{ marginTop: 12, marginBottom: 0 }}>
          {formError}
        </div>
      )}

      <div
        style={{
          marginTop: 16,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.9rem', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={nonStop}
            onChange={(e) => setNonStop(e.target.checked)}
          />
          Non-stop flights only
        </label>

        <button type="submit" className="btn btn-primary" disabled={loading}>
          <Search size={16} />
          {loading ? 'Analyzing Flights & AI Picks...' : 'Search & Rank Top 2 Flights'}
        </button>
      </div>
    </form>
  );
}

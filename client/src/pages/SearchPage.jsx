import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { recommendFlightsRequest } from '../api/flightApi';
import { extractErrorMessage } from '../api/http';
import { useBookingFlow } from '../context/BookingFlowContext';
import { FlightSearchForm } from '../components/flights/FlightSearchForm';
import { FlightCard } from '../components/flights/FlightCard';
import { AiRecommendationPanel } from '../components/ai/AiRecommendationPanel';
import { MockDataBanner } from '../components/common/MockDataBanner';
import { ErrorAlert } from '../components/common/ErrorAlert';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export function SearchPage() {
  const navigate = useNavigate();
  const { startFlightSelection } = useBookingFlow();

  const [result, setResult] = useState(null);
  const [lastQuery, setLastQuery] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sortBy, setSortBy] = useState('score');

  const handleSearch = async (params) => {
    setLoading(true);
    setError('');
    setLastQuery(params);
    try {
      const data = await recommendFlightsRequest(params);
      setResult(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to search flights right now.'));
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectFlight = (flight, recommendationRank = null) => {
    startFlightSelection(flight, recommendationRank, lastQuery?.adults || 1);
    navigate('/flight-details');
  };

  const sortedFlights = useMemo(() => {
    const list = [...(result?.evaluatedFlights || [])];
    if (sortBy === 'price') {
      return list.sort((a, b) => a.price.total - b.price.total);
    }
    if (sortBy === 'duration') {
      return list.sort((a, b) => a.totalDurationMinutes - b.totalDurationMinutes);
    }
    return list;
  }, [result, sortBy]);

  return (
    <div>
      <section className="hero">
        <div className="container">
          <h1>Find Smarter Flights — Ranked by Multi-Factor AI</h1>
          <p>
            Search live flights and let our deterministic 8-factor scoring engine + Agentic AI
            highlight the Top 2 overall journeys tailored to your priorities, not just the cheapest
            compromise.
          </p>
        </div>
      </section>

      <div className="container" style={{ paddingBottom: 48 }}>
        <div style={{ marginTop: -44, marginBottom: 24 }}>
          <FlightSearchForm onSearch={handleSearch} loading={loading} initialValues={lastQuery} />
        </div>

        <ErrorAlert message={error} />

        {loading && <LoadingSpinner label="Fetching flights, computing 8-factor scores, and generating AI explanations..." />}

        {!loading && result && (
          <>
            <MockDataBanner meta={result.meta} />

            <AiRecommendationPanel data={result} onSelectFlight={handleSelectFlight} />

            <section>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                  marginBottom: 14,
                }}
              >
                <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
                  All Evaluated Flights ({sortedFlights.length})
                </h2>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <label htmlFor="sort-flights" style={{ fontSize: '0.86rem', color: 'var(--muted)' }}>
                    Sort by:
                  </label>
                  <select
                    id="sort-flights"
                    className="select"
                    style={{ width: 'auto', padding: '6px 12px' }}
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                  >
                    <option value="score">Overall AI Score (Highest)</option>
                    <option value="price">Price (Lowest)</option>
                    <option value="duration">Duration (Fastest)</option>
                  </select>
                </div>
              </div>

              {sortedFlights.length === 0 ? (
                <div className="card">No flights matched this search query.</div>
              ) : (
                sortedFlights.map((flight) => {
                  const topIdx = result.recommendations.findIndex((r) => r.id === flight.id);
                  const rankBadge = topIdx >= 0 ? `AI Pick #${topIdx + 1}` : null;
                  return (
                    <FlightCard
                      key={flight.id}
                      flight={flight}
                      rankBadge={rankBadge}
                      onSelect={handleSelectFlight}
                    />
                  );
                })
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}

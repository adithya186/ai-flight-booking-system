import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Plane } from 'lucide-react';
import { useBookingFlow } from '../context/BookingFlowContext';
import { useAuth } from '../context/AuthContext';
import { getSeatMapRequest } from '../api/bookingApi';
import { extractErrorMessage } from '../api/http';
import { deriveFlightKey, formatCurrency, formatDate, formatDuration, formatTime } from '../utils/formatters';
import { SeatMap } from '../components/booking/SeatMap';
import { ScoreBreakdown } from '../components/ai/ScoreBreakdown';
import { ErrorAlert } from '../components/common/ErrorAlert';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export function FlightDetailsPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const {
    selectedFlight,
    passengerCount,
    setPassengerCount,
    selectedSeats,
    setSelectedSeats,
    seatMapData,
    setSeatMapData,
  } = useBookingFlow();

  const [loadingMap, setLoadingMap] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!selectedFlight) return;
    const flightKey = deriveFlightKey(selectedFlight);
    setLoadingMap(true);
    setError('');
    getSeatMapRequest(flightKey, selectedFlight.cabinClass || 'ECONOMY')
      .then(setSeatMapData)
      .catch((err) => setError(extractErrorMessage(err, 'Failed to load seat map')))
      .finally(() => setLoadingMap(false));
  }, [selectedFlight, setSeatMapData]);

  if (!selectedFlight) {
    return (
      <div className="container" style={{ paddingTop: 40 }}>
        <div className="card">
          <h2>No Flight Selected</h2>
          <p style={{ color: 'var(--muted)' }}>Please search and choose a flight first.</p>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/')}>
            Back to Flight Search
          </button>
        </div>
      </div>
    );
  }

  const handleToggleSeat = (seat) => {
    setSelectedSeats((prev) => {
      if (prev.includes(seat.seatNumber)) {
        return prev.filter((s) => s !== seat.seatNumber);
      }
      if (prev.length >= passengerCount) {
        return [...prev.slice(1), seat.seatNumber];
      }
      return [...prev, seat.seatNumber];
    });
  };

  const seatFeeMap = new Map();
  seatMapData?.rows?.forEach((r) => r.seats.forEach((s) => seatFeeMap.set(s.seatNumber, s.fee)));
  const seatFeesTotal = selectedSeats.reduce((sum, s) => sum + (seatFeeMap.get(s) || 0), 0);
  const baseTotal = (selectedFlight.price?.total || 0) * passengerCount;
  const taxes = Math.round(baseTotal * 0.08 * 100) / 100;
  const grandTotal = Math.round((baseTotal + seatFeesTotal + taxes) * 100) / 100;

  const handleProceed = () => {
    if (selectedSeats.length !== passengerCount) {
      setError(`Please select ${passengerCount} seat(s) before continuing.`);
      return;
    }
    if (!isAuthenticated) {
      navigate('/login', { state: { from: '/checkout' } });
      return;
    }
    navigate('/checkout');
  };

  return (
    <div className="container" style={{ paddingTop: 28, paddingBottom: 48 }}>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/')}>
        <ArrowLeft size={15} /> Back to Search
      </button>

      <div style={{ display: 'grid', gap: 20, gridTemplateColumns: 'minmax(0, 1.5fr) minmax(280px, 0.9fr)', marginTop: 16 }}>
        <div style={{ display: 'grid', gap: 20 }}>
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h1 style={{ margin: 0, fontSize: '1.35rem' }}>
                  {selectedFlight.origin} → {selectedFlight.destination} ({selectedFlight.airlineName})
                </h1>
                <div style={{ color: 'var(--muted)', fontSize: '0.9rem', marginTop: 4 }}>
                  {selectedFlight.flightNumber} • {formatDate(selectedFlight.departureTime)} •{' '}
                  {formatDuration(selectedFlight.totalDurationMinutes)}
                </div>
              </div>
              {selectedFlight.isMock && <span className="badge badge-amber">Dev Mock Flight</span>}
            </div>

            <div style={{ marginTop: 16, display: 'grid', gap: 10 }}>
              {(selectedFlight.segments?.length ? selectedFlight.segments : [selectedFlight]).map((seg, i) => (
                <div
                  key={seg.id || i}
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Plane size={14} color="var(--primary)" />
                      {seg.origin} ({formatTime(seg.departureTime)}) → {seg.destination} ({formatTime(seg.arrivalTime)})
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                      {seg.flightNumber || selectedFlight.flightNumber} • {seg.aircraft || 'Commercial Aircraft'} •{' '}
                      {seg.cabin || selectedFlight.cabinClass}
                    </div>
                  </div>
                  <span className="badge badge-slate">
                    {formatDuration(seg.durationMinutes || selectedFlight.totalDurationMinutes)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
              <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Interactive Seat Selection</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <label htmlFor="pax-count" style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
                  Passengers:
                </label>
                <select
                  id="pax-count"
                  className="select"
                  style={{ width: 'auto', padding: '6px 10px' }}
                  value={passengerCount}
                  onChange={(e) => {
                    setPassengerCount(Number(e.target.value));
                    setSelectedSeats([]);
                  }}
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <ErrorAlert message={error} />

            {loadingMap ? (
              <LoadingSpinner label="Loading cabin seat map..." />
            ) : (
              <SeatMap
                seatMap={seatMapData}
                selectedSeats={selectedSeats}
                maxSeats={passengerCount}
                onToggleSeat={handleToggleSeat}
              />
            )}
          </div>
        </div>

        <div style={{ display: 'grid', gap: 20, alignContent: 'start' }}>
          <div className="card">
            <h2 style={{ margin: '0 0 12px', fontSize: '1.1rem' }}>Fare Summary</h2>
            <div style={{ display: 'grid', gap: 8, fontSize: '0.92rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Base Fare ({passengerCount} × {formatCurrency(selectedFlight.price?.total, selectedFlight.price?.currency)})</span>
                <strong>{formatCurrency(baseTotal, selectedFlight.price?.currency)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Selected Seats ({selectedSeats.join(', ') || 'None'})</span>
                <strong>{formatCurrency(seatFeesTotal, selectedFlight.price?.currency)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Taxes & Airport Fees (8%)</span>
                <strong>{formatCurrency(taxes, selectedFlight.price?.currency)}</strong>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  paddingTop: 10,
                  borderTop: '1px solid var(--border)',
                  fontSize: '1.08rem',
                }}
              >
                <strong>Total</strong>
                <strong>{formatCurrency(grandTotal, selectedFlight.price?.currency)}</strong>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: 16 }}
              onClick={handleProceed}
              disabled={selectedSeats.length !== passengerCount}
            >
              {isAuthenticated ? 'Continue to Passenger Details' : 'Sign In to Complete Booking'}
              <ArrowRight size={16} />
            </button>
          </div>

          {selectedFlight.evaluation?.factorScores && (
            <div className="card">
              <h3 style={{ margin: '0 0 10px', fontSize: '1rem' }}>
                AI Score Breakdown ({selectedFlight.evaluation.overallScore}/100)
              </h3>
              <ScoreBreakdown
                factorScores={selectedFlight.evaluation.factorScores}
                weightsUsed={selectedFlight.evaluation.weightsUsed}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

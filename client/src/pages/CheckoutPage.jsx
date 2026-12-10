import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle } from 'lucide-react';
import { useBookingFlow } from '../context/BookingFlowContext';
import { useAuth } from '../context/AuthContext';
import { createBookingRequest } from '../api/bookingApi';
import { extractErrorMessage } from '../api/http';
import { formatCurrency } from '../utils/formatters';
import { ErrorAlert } from '../components/common/ErrorAlert';

export function CheckoutPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    selectedFlight,
    aiMeta,
    selectedSeats,
    seatMapData,
    setLastConfirmedBooking,
    resetBookingFlow,
  } = useBookingFlow();

  const [passengers, setPassengers] = useState(() =>
    (selectedSeats || []).map((seat, idx) => ({
      firstName: idx === 0 && user?.name ? user.name.split(' ')[0] : '',
      lastName: idx === 0 && user?.name ? user.name.split(' ').slice(1).join(' ') || '' : '',
      email: idx === 0 ? user?.email || '' : '',
      phone: '',
      dateOfBirth: '',
      passportNumber: '',
      seatNumber: seat,
    }))
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!selectedFlight || !selectedSeats?.length) {
    return (
      <div className="container" style={{ paddingTop: 40 }}>
        <div className="card">
          <h2>Incomplete Selection</h2>
          <p style={{ color: 'var(--muted)' }}>Select a flight and seats before checkout.</p>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/')}>
            Search Flights
          </button>
        </div>
      </div>
    );
  }

  const updatePassenger = (idx, field, value) => {
    setPassengers((prev) => prev.map((p, i) => (i === idx ? { ...p, [field]: value } : p)));
  };

  const seatFeeMap = new Map();
  seatMapData?.rows?.forEach((r) => r.seats.forEach((s) => seatFeeMap.set(s.seatNumber, s.fee)));
  const seatFeesTotal = selectedSeats.reduce((sum, s) => sum + (seatFeeMap.get(s) || 0), 0);
  const baseTotal = (selectedFlight.price?.total || 0) * selectedSeats.length;
  const taxes = Math.round(baseTotal * 0.08 * 100) / 100;
  const totalAmount = Math.round((baseTotal + seatFeesTotal + taxes) * 100) / 100;

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const booking = await createBookingRequest({
        flight: selectedFlight,
        passengers,
        aiRecommendationMeta: aiMeta,
      });
      setLastConfirmedBooking(booking);
      resetBookingFlow();
      navigate(`/booking-confirmation/${booking._id}`, { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to confirm booking'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 880, paddingTop: 28, paddingBottom: 48 }}>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/flight-details')}>
        <ArrowLeft size={15} /> Back to Seat Map
      </button>

      <h1 style={{ margin: '14px 0 6px', fontSize: '1.45rem' }}>Passenger Details & Checkout</h1>
      <p style={{ margin: '0 0 18px', color: 'var(--muted)' }}>
        {selectedFlight.airlineName} {selectedFlight.flightNumber} • {selectedFlight.origin} →{' '}
        {selectedFlight.destination} • Seats: <strong>{selectedSeats.join(', ')}</strong>
      </p>

      <ErrorAlert message={error} />

      <form onSubmit={handleConfirmBooking} style={{ display: 'grid', gap: 18 }}>
        {passengers.map((pax, idx) => (
          <div key={pax.seatNumber} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Passenger {idx + 1}</h2>
              <span className="badge badge-blue">Seat {pax.seatNumber}</span>
            </div>

            <div className="form-grid">
              <div className="field">
                <label>First Name</label>
                <input
                  className="input"
                  value={pax.firstName}
                  onChange={(e) => updatePassenger(idx, 'firstName', e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label>Last Name</label>
                <input
                  className="input"
                  value={pax.lastName}
                  onChange={(e) => updatePassenger(idx, 'lastName', e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label>Email</label>
                <input
                  type="email"
                  className="input"
                  value={pax.email}
                  onChange={(e) => updatePassenger(idx, 'email', e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label>Phone</label>
                <input
                  className="input"
                  minLength={6}
                  value={pax.phone}
                  onChange={(e) => updatePassenger(idx, 'phone', e.target.value)}
                  placeholder="+1 555 0192"
                  required
                />
              </div>
              <div className="field">
                <label>Date of Birth</label>
                <input
                  type="date"
                  className="input"
                  max={new Date().toISOString().slice(0, 10)}
                  value={pax.dateOfBirth}
                  onChange={(e) => updatePassenger(idx, 'dateOfBirth', e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label>Passport Number (Optional)</label>
                <input
                  className="input"
                  value={pax.passportNumber}
                  onChange={(e) => updatePassenger(idx, 'passportNumber', e.target.value)}
                />
              </div>
            </div>
          </div>
        ))}

        <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ fontSize: '0.86rem', color: 'var(--muted)' }}>
              Total Payable (incl. seat fees & 8% taxes)
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>
              {formatCurrency(totalAmount, selectedFlight.price?.currency)}
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <CheckCircle size={17} />
            {submitting ? 'Confirming Ticket...' : 'Confirm & Issue Ticket'}
          </button>
        </div>
      </form>
    </div>
  );
}

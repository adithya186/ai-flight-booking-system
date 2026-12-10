import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Ticket, Plane } from 'lucide-react';
import { getBookingByIdRequest } from '../api/bookingApi';
import { useBookingFlow } from '../context/BookingFlowContext';
import { extractErrorMessage } from '../api/http';
import { formatCurrency, formatDate, formatDuration, formatTime } from '../utils/formatters';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { ErrorAlert } from '../components/common/ErrorAlert';

export function BookingConfirmationPage() {
  const { id } = useParams();
  const { lastConfirmedBooking } = useBookingFlow();
  const [booking, setBooking] = useState(
    lastConfirmedBooking?._id === id ? lastConfirmedBooking : null
  );
  const [loading, setLoading] = useState(!booking);
  const [error, setError] = useState('');

  useEffect(() => {
    if (booking) return;
    getBookingByIdRequest(id)
      .then(setBooking)
      .catch((err) => setError(extractErrorMessage(err, 'Could not load booking details')))
      .finally(() => setLoading(false));
  }, [id, booking]);

  if (loading) return <LoadingSpinner label="Loading booking confirmation..." />;
  if (error) {
    return (
      <div className="container" style={{ paddingTop: 32 }}>
        <ErrorAlert message={error} />
      </div>
    );
  }
  if (!booking) return null;

  const f = booking.flightSnapshot;

  return (
    <div className="container" style={{ maxWidth: 760, paddingTop: 36, paddingBottom: 48 }}>
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <CheckCircle2 size={32} color="var(--success)" />
          <div>
            <h1 style={{ margin: 0, fontSize: '1.45rem' }}>Booking Confirmed</h1>
            <div style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
              PNR Reference: <strong style={{ color: 'var(--navy)' }}>{booking.bookingReference}</strong>
            </div>
          </div>
          <span
            className={`badge ${booking.status === 'CONFIRMED' ? 'badge-green' : 'badge-red'}`}
            style={{ marginLeft: 'auto' }}
          >
            {booking.status}
          </span>
        </div>

        <div
          style={{
            padding: 14,
            borderRadius: 10,
            background: 'var(--surface-alt)',
            border: '1px solid var(--border)',
            marginBottom: 16,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Plane size={15} color="var(--primary)" />
              {f.airlineName} ({f.flightNumber})
            </strong>
            <span>{formatDate(f.departureTime)}</span>
          </div>
          <div style={{ marginTop: 6, fontSize: '0.95rem' }}>
            <strong>{f.origin}</strong> {formatTime(f.departureTime)} → <strong>{f.destination}</strong>{' '}
            {formatTime(f.arrivalTime)} ({formatDuration(f.totalDurationMinutes)})
          </div>
        </div>

        <h2 style={{ fontSize: '1.05rem', marginBottom: 10 }}>Passengers & Boarding Seats</h2>
        <div className="table-wrap" style={{ marginBottom: 18 }}>
          <table>
            <thead>
              <tr>
                <th>Passenger</th>
                <th>Email</th>
                <th>Seat</th>
                <th>Seat Fee</th>
              </tr>
            </thead>
            <tbody>
              {booking.passengers.map((p, idx) => (
                <tr key={idx}>
                  <td>{p.firstName} {p.lastName}</td>
                  <td>{p.email}</td>
                  <td><span className="badge badge-blue">{p.seatNumber}</span></td>
                  <td>{formatCurrency(p.seatFee, booking.pricing.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <span style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>Total Paid: </span>
            <strong style={{ fontSize: '1.2rem' }}>
              {formatCurrency(booking.pricing.totalAmount, booking.pricing.currency)}
            </strong>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <Link to="/bookings" className="btn btn-primary">
              <Ticket size={15} /> View Booking History
            </Link>
            <Link to="/" className="btn btn-secondary">
              Book Another Flight
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

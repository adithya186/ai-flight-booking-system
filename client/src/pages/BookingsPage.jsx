import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Ticket, XCircle } from 'lucide-react';
import { listMyBookingsRequest, cancelBookingRequest } from '../api/bookingApi';
import { extractErrorMessage } from '../api/http';
import { formatCurrency, formatDate, formatTime } from '../utils/formatters';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { ErrorAlert } from '../components/common/ErrorAlert';

export function BookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancellingId, setCancellingId] = useState(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listMyBookingsRequest(statusFilter ? { status: statusFilter } : {});
      setBookings(data.bookings);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load booking history'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleCancel = async (booking) => {
    const confirmed = window.confirm(
      `Cancel booking ${booking.bookingReference} (${booking.flightSnapshot.origin} -> ${booking.flightSnapshot.destination})? Reserved seats will be released.`
    );
    if (!confirmed) return;

    setCancellingId(booking._id);
    setError('');
    try {
      await cancelBookingRequest(booking._id, 'Cancelled by user from Booking History');
      await loadBookings();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to cancel ticket'));
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="container" style={{ paddingTop: 28, paddingBottom: 48 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Ticket size={22} color="var(--primary)" /> Booking History
          </h1>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: '0.9rem' }}>
            View confirmed itineraries, boarding seats, or cancel eligible tickets.
          </p>
        </div>

        <select
          className="select"
          style={{ width: 'auto' }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      <ErrorAlert message={error} />

      {loading ? (
        <LoadingSpinner label="Loading your bookings..." />
      ) : bookings.length === 0 ? (
        <div className="card">
          <p style={{ margin: '0 0 12px', color: 'var(--muted)' }}>No bookings found.</p>
          <Link to="/" className="btn btn-primary">
            Search Flights
          </Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          {bookings.map((b) => {
            const f = b.flightSnapshot;
            return (
              <div key={b._id} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong>PNR: {b.bookingReference}</strong>
                      <span className={`badge ${b.status === 'CONFIRMED' ? 'badge-green' : 'badge-red'}`}>
                        {b.status}
                      </span>
                      {b.aiRecommendationMeta?.wasAiRecommended && (
                        <span className="badge badge-blue">
                          AI Pick #{b.aiRecommendationMeta.rank} ({b.aiRecommendationMeta.overallScore}/100)
                        </span>
                      )}
                      {f.isMock && <span className="badge badge-amber">Dev Mock</span>}
                    </div>
                    <div style={{ marginTop: 6, fontSize: '1.05rem', fontWeight: 700 }}>
                      {f.origin} ({formatTime(f.departureTime)}) → {f.destination} ({formatTime(f.arrivalTime)})
                    </div>
                    <div style={{ fontSize: '0.86rem', color: 'var(--muted)', marginTop: 2 }}>
                      {f.airlineName} {f.flightNumber} • {formatDate(f.departureTime)} • Seats:{' '}
                      <strong>{b.selectedSeats.join(', ')}</strong>
                    </div>
                    {b.status === 'CANCELLED' && b.cancellation && (
                      <div style={{ fontSize: '0.84rem', color: 'var(--danger)', marginTop: 6 }}>
                        Cancelled • Refund: {formatCurrency(b.cancellation.refundAmount, b.pricing.currency)}
                      </div>
                    )}
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '1.2rem', fontWeight: 800 }}>
                      {formatCurrency(b.pricing.totalAmount, b.pricing.currency)}
                    </div>
                    <div style={{ display: 'flex', gap: 8, marginTop: 10, justifyContent: 'flex-end' }}>
                      <Link to={`/booking-confirmation/${b._id}`} className="btn btn-secondary btn-sm">
                        View Receipt
                      </Link>
                      {b.status === 'CONFIRMED' && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          disabled={cancellingId === b._id}
                          onClick={() => handleCancel(b)}
                        >
                          <XCircle size={14} />
                          {cancellingId === b._id ? 'Cancelling...' : 'Cancel Ticket'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

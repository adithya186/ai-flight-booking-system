import { useEffect, useState, useCallback } from 'react';
import { ShieldCheck } from 'lucide-react';
import {
  fetchAdminOverview,
  fetchAdminBookings,
  adminCancelBooking,
  fetchAdminUsers,
  fetchAdminRecommendations,
  fetchAdminAirlines,
  upsertAdminAirline,
  deleteAdminAirlineOverride,
} from '../api/adminApi';
import { extractErrorMessage } from '../api/http';
import { formatCurrency, formatDate } from '../utils/formatters';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { ErrorAlert } from '../components/common/ErrorAlert';

export function AdminDashboardPage() {
  const [tab, setTab] = useState('bookings');
  const [overview, setOverview] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [airlines, setAirlines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingAirline, setEditingAirline] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ov, bk, us, lg, al] = await Promise.all([
        fetchAdminOverview(),
        fetchAdminBookings({ limit: 50 }),
        fetchAdminUsers({ limit: 50 }),
        fetchAdminRecommendations({ limit: 30 }),
        fetchAdminAirlines(),
      ]);
      setOverview(ov);
      setBookings(bk.bookings);
      setUsers(us.users);
      setLogs(lg.logs);
      setAirlines(al);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load admin dashboard'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCancelBooking = async (booking) => {
    if (!window.confirm(`Admin override: cancel booking ${booking.bookingReference}?`)) return;
    try {
      await adminCancelBooking(booking._id, 'Cancelled by administrator');
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleSaveAirline = async (e) => {
    e.preventDefault();
    if (!editingAirline) return;
    try {
      await upsertAdminAirline(editingAirline.carrierCode, {
        airlineName: editingAirline.airlineName,
        onTimePerformance: Number(editingAirline.onTimePerformance),
        cancellationRate: Number(editingAirline.cancellationRate),
        customerRating: Number(editingAirline.customerRating),
      });
      setEditingAirline(null);
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleRevertAirline = async (code) => {
    try {
      await deleteAdminAirlineOverride(code);
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Loading admin metrics..." />;

  return (
    <div className="container" style={{ paddingTop: 28, paddingBottom: 48 }}>
      <h1 style={{ margin: '0 0 18px', fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: 8 }}>
        <ShieldCheck size={22} color="var(--primary)" /> Admin Dashboard
      </h1>

      <ErrorAlert message={error} />

      {overview && (
        <div className="kpi-grid">
          <div className="card">
            <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>Total Revenue</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>
              {formatCurrency(overview.bookings.totalRevenue)}
            </div>
          </div>
          <div className="card">
            <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>Bookings (Confirmed / Cancelled)</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>
              {overview.bookings.confirmed} / {overview.bookings.cancelled}
            </div>
          </div>
          <div className="card">
            <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>AI Pick Adoption Rate</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{overview.bookings.aiAdoptionRate}%</div>
          </div>
          <div className="card">
            <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>AI Searches / Users</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>
              {overview.recommendations.totalSearches} / {overview.users.total}
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        {[
          ['bookings', `Bookings (${bookings.length})`],
          ['airlines', `Airline Reliability (${airlines.length})`],
          ['logs', `AI Logs (${logs.length})`],
          ['users', `Users (${users.length})`],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`btn btn-sm ${tab === key ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'bookings' && (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>PNR</th>
                <th>Passenger Account</th>
                <th>Route</th>
                <th>Seats</th>
                <th>Total</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => (
                <tr key={b._id}>
                  <td><strong>{b.bookingReference}</strong></td>
                  <td>{b.userId?.email || '—'}</td>
                  <td>{b.flightSnapshot.origin} → {b.flightSnapshot.destination} ({formatDate(b.flightSnapshot.departureTime)})</td>
                  <td>{b.selectedSeats.join(', ')}</td>
                  <td>{formatCurrency(b.pricing.totalAmount, b.pricing.currency)}</td>
                  <td>
                    <span className={`badge ${b.status === 'CONFIRMED' ? 'badge-green' : 'badge-red'}`}>
                      {b.status}
                    </span>
                  </td>
                  <td>
                    {b.status === 'CONFIRMED' && (
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => handleCancelBooking(b)}>
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'airlines' && (
        <div style={{ display: 'grid', gap: 16 }}>
          {editingAirline && (
            <form className="card" onSubmit={handleSaveAirline}>
              <h3 style={{ marginTop: 0 }}>Edit Carrier Reliability: {editingAirline.carrierCode}</h3>
              <div className="form-grid">
                <div className="field">
                  <label>Airline Name</label>
                  <input
                    className="input"
                    value={editingAirline.airlineName}
                    onChange={(e) => setEditingAirline({ ...editingAirline, airlineName: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>On-Time Performance (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    className="input"
                    value={editingAirline.onTimePerformance}
                    onChange={(e) => setEditingAirline({ ...editingAirline, onTimePerformance: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>Cancellation Rate (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    className="input"
                    value={editingAirline.cancellationRate}
                    onChange={(e) => setEditingAirline({ ...editingAirline, cancellationRate: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>Customer Rating (1-5)</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    step="0.1"
                    className="input"
                    value={editingAirline.customerRating}
                    onChange={(e) => setEditingAirline({ ...editingAirline, customerRating: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                <button type="submit" className="btn btn-primary btn-sm">Save Override</button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingAirline(null)}>
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Airline</th>
                  <th>On-Time</th>
                  <th>Cancel Rate</th>
                  <th>Rating</th>
                  <th>Score</th>
                  <th>Source</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {airlines.map((a) => (
                  <tr key={a.carrierCode}>
                    <td><strong>{a.carrierCode}</strong></td>
                    <td>{a.airlineName}</td>
                    <td>{a.onTimePerformance}%</td>
                    <td>{a.cancellationRate}%</td>
                    <td>{a.customerRating}/5</td>
                    <td><strong>{a.reliabilityScore}</strong></td>
                    <td><span className="badge badge-slate">{a.source}</span></td>
                    <td style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setEditingAirline({ ...a })}
                      >
                        Edit
                      </button>
                      {a.source === 'database' && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleRevertAirline(a.carrierCode)}
                        >
                          Revert
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'logs' && (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Route</th>
                <th>Date</th>
                <th>Prompt</th>
                <th>Top Scores</th>
                <th>Source</th>
                <th>Agentic</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l._id}>
                  <td><strong>{l.origin} → {l.destination}</strong></td>
                  <td>{l.departureDate}</td>
                  <td>{l.prompt || '—'}</td>
                  <td>{l.topScores?.join(', ') || '—'}</td>
                  <td><span className="badge badge-slate">{l.dataSource}</span></td>
                  <td>{l.aiUsed ? 'Yes' : 'Fallback'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'users' && (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td><span className="badge badge-blue">{u.role}</span></td>
                  <td>{formatDate(u.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

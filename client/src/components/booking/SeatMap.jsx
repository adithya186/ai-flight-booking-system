export function SeatMap({ seatMap, selectedSeats, maxSeats, onToggleSeat }) {
  if (!seatMap) return null;

  return (
    <div>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 12, fontSize: '0.82rem' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span className="seat-btn" style={{ width: 20, height: 20, display: 'inline-block' }} /> Standard ($0)
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span className="seat-btn preferred" style={{ width: 20, height: 20, display: 'inline-block' }} /> Preferred ($12)
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span className="seat-btn extra" style={{ width: 20, height: 20, display: 'inline-block' }} /> Extra Legroom ($25)
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span className="seat-btn selected" style={{ width: 20, height: 20, display: 'inline-block' }} /> Selected
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span className="seat-btn occupied" style={{ width: 20, height: 20, display: 'inline-block' }} /> Occupied
        </span>
      </div>

      <div className="seat-grid-wrapper">
        <div style={{ textAlign: 'center', fontSize: '0.78rem', fontWeight: 700, color: 'var(--muted)', marginBottom: 12 }}>
          FRONT OF AIRCRAFT ({seatMap.cabinClass}) — Select {maxSeats} seat(s)
        </div>

        {seatMap.rows.map((row) => (
          <div key={row.rowNumber} className="seat-row">
            <span className="seat-row-num">{row.rowNumber}</span>
            {row.seats.map((seat, idx) => {
              const isSelected = selectedSeats.includes(seat.seatNumber);
              const tierClass =
                seat.tier === 'EXTRA_LEGROOM'
                  ? 'extra'
                  : seat.tier === 'PREFERRED'
                    ? 'preferred'
                    : '';

              const classes = [
                'seat-btn',
                !seat.isAvailable ? 'occupied' : isSelected ? 'selected' : tierClass,
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <span key={seat.seatNumber} style={{ display: 'inline-flex', alignItems: 'center' }}>
                  <button
                    type="button"
                    disabled={!seat.isAvailable}
                    className={classes}
                    title={`${seat.seatNumber} • ${seat.position} • ${seat.tier} ($${seat.fee})`}
                    onClick={() => onToggleSeat(seat)}
                  >
                    {seat.seatNumber}
                  </button>
                  {idx === seatMap.aisleAfterIndex && <span className="seat-aisle" />}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

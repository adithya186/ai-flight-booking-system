import { useState } from 'react';
import { Clock, Luggage, ShieldCheck, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { formatCurrency, formatDuration, formatTime } from '../../utils/formatters';
import { ScoreBreakdown } from '../ai/ScoreBreakdown';

export function FlightCard({ flight, onSelect, rankBadge = null }) {
  const [showBreakdown, setShowBreakdown] = useState(false);
  const overallScore = flight.evaluation?.overallScore;

  return (
    <div className="card" style={{ marginBottom: 14 }}>
      <div className="flight-row">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: '1.05rem' }}>{flight.airlineName}</strong>
            <span className="badge badge-slate">{flight.flightNumber}</span>
            {rankBadge && <span className="badge badge-blue">{rankBadge}</span>}
            {flight.isMock && <span className="badge badge-amber">Dev Mock</span>}
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--muted)', marginTop: 4 }}>
            Reliability: <strong>{flight.airlineReliability?.reliabilityScore ?? '--'}/100</strong> •{' '}
            {flight.airlineReliability?.onTimePerformance ?? '--'}% on-time
          </div>
        </div>

        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div>
              <div style={{ fontSize: '1.15rem', fontWeight: 700 }}>{formatTime(flight.departureTime)}</div>
              <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{flight.origin}</div>
            </div>
            <div style={{ flex: 1, textAlign: 'center', fontSize: '0.8rem', color: 'var(--muted)' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Clock size={13} /> {formatDuration(flight.totalDurationMinutes)}
              </div>
              <div style={{ borderTop: '1px dashed var(--border)', margin: '4px 0' }} />
              <div>
                {flight.stops === 0
                  ? 'Non-stop'
                  : `${flight.stops} stop (${flight.layovers
                      ?.map((l) => `${l.airport} ${formatDuration(l.durationMinutes)}`)
                      .join(', ')})`}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '1.15rem', fontWeight: 700 }}>{formatTime(flight.arrivalTime)}</div>
              <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{flight.destination}</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
            <span className="badge badge-slate">
              <Luggage size={12} />{' '}
              {flight.baggage?.checkedBagsIncluded > 0
                ? `${flight.baggage.checkedBagsIncluded} checked bag(s)`
                : 'Cabin bag only'}
            </span>
            <span className={`badge ${flight.fareRules?.refundable ? 'badge-green' : 'badge-slate'}`}>
              <ShieldCheck size={12} />{' '}
              {flight.fareRules?.refundable
                ? 'Refundable'
                : flight.fareRules?.changeable
                  ? 'Changeable'
                  : 'Non-refundable'}
            </span>
          </div>
        </div>

        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--navy)' }}>
            {formatCurrency(flight.price?.total, flight.price?.currency)}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>per passenger</div>
          {overallScore !== undefined && (
            <div style={{ marginTop: 6 }}>
              <span className="badge badge-blue">Score: {overallScore}/100</span>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button type="button" className="btn btn-primary" onClick={() => onSelect(flight, rankBadge ? Number(rankBadge.replace(/\D/g, '')) : null)}>
            Select Seats <ArrowRight size={15} />
          </button>
          {flight.evaluation?.factorScores && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowBreakdown((v) => !v)}
            >
              {showBreakdown ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              Score Details
            </button>
          )}
        </div>
      </div>

      {showBreakdown && flight.evaluation?.factorScores && (
        <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
          <ScoreBreakdown
            factorScores={flight.evaluation.factorScores}
            weightsUsed={flight.evaluation.weightsUsed}
          />
        </div>
      )}
    </div>
  );
}

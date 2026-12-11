import { Sparkles, CheckCircle2, Info, Award } from 'lucide-react';
import { formatCurrency, formatDuration, formatTime } from '../../utils/formatters';
import { ScoreBreakdown } from './ScoreBreakdown';

export function AiRecommendationPanel({ data, onSelectFlight }) {
  if (!data?.recommendations?.length) return null;

  const { recommendations, interpretedSummary, poolStats, aiStatus } = data;

  return (
    <section style={{ marginBottom: 28 }}>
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
        <div>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.25rem' }}>
            <Sparkles size={20} color="var(--primary)" />
            AI Top 2 Overall Recommendations
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.9rem', color: 'var(--muted)' }}>
            {interpretedSummary} Evaluated <strong>{poolStats?.totalEvaluated}</strong> flights
            across 8 weighted criteria (cheapest fare was{' '}
            {formatCurrency(poolStats?.cheapestPrice, recommendations[0]?.price?.currency)}).
          </p>
        </div>
        <span className="badge badge-slate">
          Explanations:{' '}
          {aiStatus?.explanationGenerator === 'gemini' ? 'Agentic AI' : 'Deterministic Engine'}
        </span>
      </div>

      <div className="ai-grid">
        {recommendations.map((flight, idx) => {
          const exp = flight.explanation;
          const rank = idx + 1;

          return (
            <article key={flight.id} className={`card ai-pick-card rank-${rank}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div>
                  <span className={`badge ${rank === 1 ? 'badge-blue' : 'badge-green'}`}>
                    <Award size={13} /> #{rank} Overall Match
                  </span>
                  <h3 style={{ margin: '8px 0 4px', fontSize: '1.08rem' }}>
                    {exp?.headline || `${flight.airlineName} ${flight.flightNumber}`}
                  </h3>
                  <div style={{ fontSize: '0.86rem', color: 'var(--muted)' }}>
                    {flight.origin} {formatTime(flight.departureTime)} → {flight.destination}{' '}
                    {formatTime(flight.arrivalTime)} • {formatDuration(flight.totalDurationMinutes)} •{' '}
                    {flight.stops === 0 ? 'Non-stop' : `${flight.stops} stop(s)`}
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div className="score-pill">{flight.evaluation?.overallScore}/100</div>
                  <div style={{ fontSize: '1.2rem', fontWeight: 800, marginTop: 6 }}>
                    {formatCurrency(flight.price?.total, flight.price?.currency)}
                  </div>
                </div>
              </div>

              {exp && (
                <div style={{ marginTop: 14 }}>
                  <p style={{ margin: '0 0 10px', fontSize: '0.92rem' }}>{exp.summary}</p>

                  <div style={{ display: 'grid', gap: 6, marginBottom: 10 }}>
                    {exp.strengths?.map((item) => (
                      <div
                        key={item}
                        style={{ display: 'flex', alignItems: 'flex-start', gap: 7, fontSize: '0.85rem', color: '#065f46' }}
                      >
                        <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                        <span>{item}</span>
                      </div>
                    ))}
                    {exp.tradeOffs?.map((item) => (
                      <div
                        key={item}
                        style={{ display: 'flex', alignItems: 'flex-start', gap: 7, fontSize: '0.84rem', color: 'var(--muted)' }}
                      >
                        <Info size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                        <span>Trade-off: {item}</span>
                      </div>
                    ))}
                  </div>

                  <div style={{ fontSize: '0.82rem', color: 'var(--muted)', marginBottom: 12 }}>
                    <strong>Best for:</strong> {exp.bestFor}
                  </div>
                </div>
              )}

              <div style={{ paddingTop: 10, borderTop: '1px solid var(--border)', marginBottom: 14 }}>
                <ScoreBreakdown
                  factorScores={flight.evaluation?.factorScores}
                  weightsUsed={flight.evaluation?.weightsUsed}
                />
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%' }}
                onClick={() => onSelectFlight(flight, rank)}
              >
                Book #{rank} AI Pick & Select Seats
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}

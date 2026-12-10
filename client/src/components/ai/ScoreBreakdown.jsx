import { FACTOR_LABELS } from '../../utils/formatters';

export function ScoreBreakdown({ factorScores, weightsUsed }) {
  if (!factorScores) return null;

  return (
    <div>
      {Object.entries(factorScores).map(([key, score]) => {
        const weightPct = weightsUsed?.[key] ? `${Math.round(weightsUsed[key] * 100)}%` : null;
        return (
          <div key={key} className="factor-bar-row">
            <span style={{ color: 'var(--muted)', fontWeight: 500 }}>
              {FACTOR_LABELS[key] || key}
              {weightPct ? ` (${weightPct})` : ''}
            </span>
            <div className="factor-bar-track">
              <div className="factor-bar-fill" style={{ width: `${Math.min(100, Math.max(0, score))}%` }} />
            </div>
            <strong style={{ textAlign: 'right' }}>{Math.round(score)}</strong>
          </div>
        );
      })}
    </div>
  );
}

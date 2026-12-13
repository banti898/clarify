import './components.css';

function getScoreColor(score) {
  if (score === null || score === undefined || Number.isNaN(score)) {
    return '#a5bdb3';
  }
  if (score >= 80) return '#00c82b';
  if (score >= 55) return '#558269';
  if (score >= 35) return '#d97706';
  return '#dc2626';
}

export default function ScoreRing({ score, size = 120, strokeWidth = 9, label = 'Score' }) {
  const hasScore = typeof score === 'number' && !Number.isNaN(score);
  const clamped = hasScore ? Math.max(0, Math.min(100, Math.round(score))) : 0;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = hasScore ? circumference - (clamped / 100) * circumference : circumference;
  const color = getScoreColor(hasScore ? clamped : null);

  return (
    <div className="score-ring-wrapper" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="score-ring-svg" aria-label={`${label}: ${hasScore ? clamped : 'N/A'}`}>
        <circle
          className="score-ring-track"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
        />
        <circle
          className="score-ring-progress"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          stroke={color}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="score-ring-label">
        <span className="score-ring-value" style={{ fontSize: size * 0.25 }}>
          {hasScore ? clamped : '—'}
        </span>
        {label && <span className="score-ring-sub">{label}</span>}
      </div>
    </div>
  );
}

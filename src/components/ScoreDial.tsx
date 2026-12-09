import type { RiskLevel } from '../core/types'

const LEVEL_TEXT: Record<RiskLevel, string> = {
  low: 'Low risk',
  moderate: 'Moderate risk',
  elevated: 'Elevated risk',
  high: 'High risk',
}

interface ScoreDialProps {
  score: number
  level: RiskLevel
}

/** Radar-style gauge. The sweep arm rotates to the score; color follows the level. */
export function ScoreDial({ score, level }: ScoreDialProps) {
  const radius = 84
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - score / 100)
  const angle = -90 + (score / 100) * 360

  return (
    <figure className={`dial dial--${level}`} aria-label={`Risk score ${score} of 100, ${LEVEL_TEXT[level]}`}>
      <svg viewBox="0 0 220 220" role="img" aria-hidden="true">
        <circle cx="110" cy="110" r={radius} className="dial__track" />
        <circle
          cx="110"
          cy="110"
          r={radius}
          className="dial__value"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 110 110)"
        />
        {[40, 70].map((r) => (
          <circle key={r} cx="110" cy="110" r={r} className="dial__ring" />
        ))}
        <line x1="110" y1="110" x2="110" y2="22" className="dial__arm" transform={`rotate(${angle + 90} 110 110)`} />
        <circle cx="110" cy="110" r="4" className="dial__hub" />
      </svg>
      <figcaption>
        <span className="dial__score">{score}</span>
        <span className="dial__level">{LEVEL_TEXT[level]}</span>
      </figcaption>
    </figure>
  )
}

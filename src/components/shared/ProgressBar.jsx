import { clamp } from '../../lib/format.js'

export default function ProgressBar({ value, label, tone = 'default', className = '' }) {
  const percent = clamp(Math.round(Number(value) || 0), 0, 100)
  return (
    <span
      className={`progress progress-${tone} ${className}`.trim()}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <span className="progress-fill" style={{ width: `${percent}%` }} />
    </span>
  )
}

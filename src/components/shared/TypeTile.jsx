import { getType } from '../../lib/debts.js'
import Icon from './Icon.jsx'

export default function TypeTile({ type, size = 'md' }) {
  const info = getType(type)
  return (
    <span
      className={`type-tile type-${info.id} type-tile-${size}`}
      aria-hidden="true"
      title={info.label}
    >
      <Icon name={info.icon} size={size === 'sm' ? 15 : 20} />
    </span>
  )
}

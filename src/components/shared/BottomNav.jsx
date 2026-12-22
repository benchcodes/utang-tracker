import Icon from './Icon.jsx'

const TABS = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'debts', label: 'Utang', icon: 'wallet' },
  { id: 'receivables', label: 'Sa Akin', icon: 'coins' },
  { id: 'plan', label: 'Plan', icon: 'flag' },
]

export default function BottomNav({ tab, onChange }) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {TABS.map((item) => (
        <button
          key={item.id}
          type="button"
          className="nav-item"
          aria-current={tab === item.id ? 'page' : undefined}
          onClick={() => onChange(item.id)}
        >
          <Icon name={item.icon} size={22} />
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  )
}

function initialsFor(name) {
  const words = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word))
  if (words.length === 0) return '?'
  if (words.length === 1) return Array.from(words[0]).slice(0, 2).join('').toUpperCase()
  return words
    .slice(0, 2)
    .map((word) => Array.from(word).find((char) => /[\p{L}\p{N}]/u.test(char)) ?? '')
    .join('')
    .toUpperCase()
}

export default function ReceivableAvatar({ name, className = '' }) {
  return (
    <span className={`recv-avatar ${className}`.trim()} aria-hidden="true">
      {initialsFor(name)}
    </span>
  )
}

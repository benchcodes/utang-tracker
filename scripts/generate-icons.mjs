import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const publicDir = fileURLToPath(new URL('../public/', import.meta.url))
const iconsDir = `${publicDir}icons/`

function appIcon({ maskable = false } = {}) {
  const inner = `
    <circle cx="430" cy="80" r="140" fill="#1C4B3A" />
    <circle cx="48" cy="470" r="120" fill="#0D2C21" />
    <g transform="rotate(-5 256 256)">
      <rect x="122" y="92" width="268" height="328" rx="50" fill="#F8F2E5" />
      <rect x="150" y="122" width="54" height="12" rx="6" fill="#12372A" opacity=".2" />
      <rect x="214" y="122" width="88" height="12" rx="6" fill="#12372A" opacity=".12" />
      <text
        x="246"
        y="318"
        text-anchor="middle"
        font-family="Arial Black, Arial, Helvetica, sans-serif"
        font-weight="900"
        font-size="178"
        fill="#12372A"
      >₱</text>
      <circle cx="360" cy="356" r="50" fill="#DDF06A" stroke="#F8F2E5" stroke-width="10" />
      <path
        d="M337 357l15 15 29-31"
        fill="none"
        stroke="#12372A"
        stroke-width="13"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </g>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#12372A" />
  ${maskable ? `<g transform="translate(46 46) scale(.82)">${inner}</g>` : inner}
</svg>`
}

await mkdir(iconsDir, { recursive: true })

const targets = [
  ['icon-192.png', 192, appIcon()],
  ['icon-512.png', 512, appIcon()],
  ['icon-maskable-512.png', 512, appIcon({ maskable: true })],
  ['apple-touch-icon.png', 180, appIcon()],
]

for (const [name, size, svg] of targets) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(`${iconsDir}${name}`)
}

await writeFile(`${publicDir}favicon.svg`, appIcon(), 'utf8')
console.log('Generated app icons in public/icons and public/favicon.svg')

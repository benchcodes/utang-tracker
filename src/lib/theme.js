export const THEME_KEY = 'color-scheme'
export const THEME_CHOICES = ['system', 'light', 'dark']
export const THEME_COLORS = { light: '#12372a', dark: '#0e1713' }

export function normalizeTheme(value) {
  return value === 'light' || value === 'dark' ? value : 'system'
}

export function loadTheme(storage = globalThis.localStorage) {
  try {
    return normalizeTheme(storage?.getItem(THEME_KEY))
  } catch {
    return 'system'
  }
}

/**
 * Persists the user's override. "system" removes the stored value so the app
 * follows the device again. Storage failures are ignored; the theme still
 * applies for the current session.
 */
export function saveTheme(theme, storage = globalThis.localStorage) {
  const value = normalizeTheme(theme)
  try {
    if (value === 'system') storage?.removeItem(THEME_KEY)
    else storage?.setItem(THEME_KEY, value)
    return true
  } catch {
    return false
  }
}

export function themeMetaContent(theme) {
  const value = normalizeTheme(theme)
  return value === 'system' ? 'light dark' : value
}

export function resolveTheme(theme, systemPrefersDark = false) {
  const value = normalizeTheme(theme)
  return value === 'system' ? (systemPrefersDark ? 'dark' : 'light') : value
}

/**
 * Keeps <meta name="color-scheme"> (which CSS maps back to :root's
 * color-scheme) and <meta name="theme-color"> in sync with the preference.
 */
export function applyThemeToDocument(
  theme,
  { systemPrefersDark = false, doc = globalThis.document } = {},
) {
  const value = normalizeTheme(theme)
  const meta = doc?.querySelector?.('meta[name="color-scheme"]')
  if (meta) meta.content = themeMetaContent(value)
  const themeColor = doc?.querySelector?.('meta[name="theme-color"]')
  if (themeColor) {
    themeColor.content = THEME_COLORS[resolveTheme(value, systemPrefersDark)]
  }
  return resolveTheme(value, systemPrefersDark)
}

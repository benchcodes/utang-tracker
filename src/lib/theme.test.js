import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyThemeToDocument,
  loadTheme,
  normalizeTheme,
  resolveTheme,
  saveTheme,
  THEME_KEY,
  themeMetaContent,
} from './theme.js'

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
    dump: () => Object.fromEntries(data),
  }
}

function fakeDocument() {
  const metas = {
    'meta[name="color-scheme"]': { content: 'light dark' },
    'meta[name="theme-color"]': { content: '#12372a' },
  }
  return { querySelector: (selector) => metas[selector] ?? null, metas }
}

test('theme preference loads, saves, and clears the color-scheme key', () => {
  const storage = memoryStorage()
  assert.equal(loadTheme(storage), 'system')
  assert.equal(saveTheme('dark', storage), true)
  assert.deepEqual(storage.dump(), { [THEME_KEY]: 'dark' })
  assert.equal(loadTheme(storage), 'dark')
  assert.equal(saveTheme('light', storage), true)
  assert.equal(loadTheme(storage), 'light')
  assert.equal(saveTheme('system', storage), true)
  assert.deepEqual(storage.dump(), {})
  assert.equal(loadTheme(storage), 'system')
})

test('theme storage failures fall back safely', () => {
  const broken = {
    getItem() {
      throw new Error('blocked')
    },
    setItem() {
      throw new Error('blocked')
    },
    removeItem() {
      throw new Error('blocked')
    },
  }
  assert.equal(loadTheme(broken), 'system')
  assert.equal(saveTheme('dark', broken), false)
  assert.equal(normalizeTheme('sepia'), 'system')
})

test('theme resolution maps system to the OS preference and pins overrides', () => {
  assert.equal(themeMetaContent('system'), 'light dark')
  assert.equal(themeMetaContent('dark'), 'dark')
  assert.equal(resolveTheme('system', true), 'dark')
  assert.equal(resolveTheme('system', false), 'light')
  assert.equal(resolveTheme('light', true), 'light')
  assert.equal(resolveTheme('dark', false), 'dark')
})

test('applying the theme updates both document metas', () => {
  const doc = fakeDocument()
  assert.equal(applyThemeToDocument('dark', { doc }), 'dark')
  assert.equal(doc.metas['meta[name="color-scheme"]'].content, 'dark')
  assert.equal(doc.metas['meta[name="theme-color"]'].content, '#0e1713')

  applyThemeToDocument('system', { systemPrefersDark: false, doc })
  assert.equal(doc.metas['meta[name="color-scheme"]'].content, 'light dark')
  assert.equal(doc.metas['meta[name="theme-color"]'].content, '#12372a')

  applyThemeToDocument('light', { systemPrefersDark: true, doc })
  assert.equal(doc.metas['meta[name="color-scheme"]'].content, 'light')
  assert.equal(doc.metas['meta[name="theme-color"]'].content, '#12372a')
})

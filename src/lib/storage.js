import { normalizeDebts } from './debts.js'

export const STORAGE_KEY = 'utang-tracker:v1'

export function createDefaultState() {
  return { debts: [], settings: { hideAmounts: false } }
}

export function normalizeState(raw) {
  const fallback = createDefaultState()
  if (!raw || typeof raw !== 'object') return fallback
  return {
    debts: normalizeDebts(raw.debts),
    settings: {
      hideAmounts: Boolean(raw.settings?.hideAmounts),
    },
  }
}

export function loadState(storage = globalThis.localStorage) {
  try {
    const text = storage?.getItem(STORAGE_KEY)
    if (!text) return createDefaultState()
    return normalizeState(JSON.parse(text))
  } catch {
    return createDefaultState()
  }
}

export function saveState(state, storage = globalThis.localStorage) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

export function createBackup(state) {
  return JSON.stringify(
    {
      app: 'utang-tracker',
      version: 1,
      exportedAt: new Date().toISOString(),
      debts: state.debts,
      settings: state.settings,
    },
    null,
    2,
  )
}

/**
 * Accepts a backup created by this app (or a plain array of debts) and returns
 * normalized state. Throws a helpful error when the file is not a backup.
 */
export function parseBackup(text) {
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('Hindi mabasa ang file. Siguraduhing JSON backup ito.')
  }

  const rawDebts = Array.isArray(parsed) ? parsed : parsed?.debts
  if (!Array.isArray(rawDebts)) {
    throw new Error('Hindi ito backup ng Utang Tracker. Hanapin ang JSON file na na-export dito.')
  }

  const debts = normalizeDebts(rawDebts)
  if (rawDebts.length > 0 && debts.length === 0) {
    throw new Error('Walang valid na utang sa backup file na ito.')
  }

  return {
    debts,
    settings: {
      hideAmounts: Boolean(parsed?.settings?.hideAmounts),
    },
    skipped: rawDebts.length - debts.length,
  }
}

import { normalizeDebts } from './debts.js'
import { normalizeReceivables } from './receivables.js'

export const STORAGE_KEY = 'utang-tracker:v1'

export function createDefaultState() {
  return { debts: [], receivables: [], settings: { hideAmounts: false } }
}

export function normalizeState(raw) {
  const fallback = createDefaultState()
  if (!raw || typeof raw !== 'object') return fallback
  return {
    debts: normalizeDebts(raw.debts),
    receivables: normalizeReceivables(raw.receivables),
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
      version: 2,
      exportedAt: new Date().toISOString(),
      debts: state.debts,
      receivables: state.receivables ?? [],
      settings: state.settings,
    },
    null,
    2,
  )
}

/**
 * Accepts a backup created by this app (including v1 backups without
 * receivables), a plain array of debts, or an object with receivables only.
 * Returns normalized state. Throws a helpful error when the file is not a
 * backup.
 */
export function parseBackup(text) {
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('Hindi mabasa ang file. Siguraduhing JSON backup ito.')
  }

  let rawDebts
  let rawReceivables
  if (Array.isArray(parsed)) {
    rawDebts = parsed
    rawReceivables = []
  } else {
    const hasDebts = Array.isArray(parsed?.debts)
    const hasReceivables = Array.isArray(parsed?.receivables)
    if (!hasDebts && !hasReceivables) {
      throw new Error('Hindi ito backup ng Utang Tracker. Hanapin ang JSON file na na-export dito.')
    }
    rawDebts = hasDebts ? parsed.debts : []
    rawReceivables = hasReceivables ? parsed.receivables : []
  }

  const debts = normalizeDebts(rawDebts)
  const receivables = normalizeReceivables(rawReceivables)
  if (rawDebts.length + rawReceivables.length > 0 && debts.length + receivables.length === 0) {
    throw new Error('Walang valid na utang o may utang sa akin sa backup file na ito.')
  }

  return {
    debts,
    receivables,
    settings: {
      hideAmounts: Boolean(parsed?.settings?.hideAmounts),
    },
    skipped: rawDebts.length - debts.length + (rawReceivables.length - receivables.length),
  }
}

import { DEFAULT_EXCHANGE_RATES, SCHEMA_VERSION, isValidState, upgradeState } from './model.js?v=20261208.12';

// A missing cache is never evidence that a user owns the demo ledger.
export function blankLedger() {
  return upgradeState({ version: 1, schemaVersion: SCHEMA_VERSION, accounts: [], logs: [], benefits: [], possessions: [], commitments: [], hobbies: [], memberships: [], socialSecurity: [], monthlyBudgets: [], payrollStatements: [], exchangeRates: { ...DEFAULT_EXCHANGE_RATES } });
}

export function readCachedLedger(storage, key) {
  try {
    const value = JSON.parse(storage.getItem(key) || 'null');
    return isValidState(value) ? upgradeState(value) : null;
  } catch (_) { return null; }
}

// Capture the owner key and the state at scheduling time. A delayed write must
// not resolve a different account's key after a sign-in or sign-out.
export class LocalLedgerCache {
  #pending = null;
  #timer = null;
  constructor(storage, { delay = 300, setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = id => clearTimeout(id), onError = () => {} } = {}) {
    Object.assign(this, { storage, delay, setTimer, clearTimer, onError });
  }
  save(key, state, immediate = false) {
    if (this.#pending && this.#pending.key !== key) this.flush();
    if (this.#timer !== null) this.clearTimer(this.#timer);
    this.#pending = { key, state };
    this.#timer = null;
    if (immediate) this.flush();
    else this.#timer = this.setTimer(() => this.flush(), this.delay);
  }
  flush() {
    if (this.#timer !== null) this.clearTimer(this.#timer);
    this.#timer = null;
    const pending = this.#pending;
    this.#pending = null;
    if (!pending) return;
    try { this.storage.setItem(pending.key, JSON.stringify(pending.state)); }
    catch (error) { this.onError(error); }
  }
  cancel() {
    if (this.#timer !== null) this.clearTimer(this.#timer);
    this.#timer = null;
    this.#pending = null;
  }
}

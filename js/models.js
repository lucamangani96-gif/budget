// Formattazione, date e calcoli (importi sempre in centesimi interi).
import { state, getCategory } from './store.js';

const eur = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });
export const money = (cents) => eur.format((cents || 0) / 100);
export const signedMoney = (cents) => (cents > 0 ? '+' : '') + money(cents);

/** "12,50" / "12.50" / "1.234,56" → 1250 / 1250 / 123456. Restituisce NaN se non valido. */
export function parseAmount(str) {
  if (typeof str === 'number') return Math.round(str * 100);
  let s = String(str || '').trim().replace(/[€\s]/g, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
  if (!/^-?\d*\.?\d*$/.test(s)) return NaN;
  const n = parseFloat(s);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}

/** 1250 → "12,50" (per precompilare i campi). */
export const centsToInput = (cents) => (cents / 100).toFixed(2).replace('.', ',');

// ----- Date (stringhe locali "AAAA-MM-GG") -----
const pad = (n) => String(n).padStart(2, '0');
export const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toISODate(new Date());
export const monthKey = (iso) => iso.slice(0, 7);
export const currentMonth = () => monthKey(today());
export const parseISO = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
export const daysInMonth = (y, m) => new Date(y, m, 0).getDate(); // m = 1..12

export function shiftMonth(ym, delta) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function monthLabel(ym, short = false) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('it-IT', short ? { month: 'short' } : { month: 'long', year: 'numeric' });
}

export function dayLabel(iso) {
  const t = today();
  const y = toISODate(new Date(Date.now() - 864e5));
  if (iso === t) return 'Oggi';
  if (iso === y) return 'Ieri';
  return parseISO(iso).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
}

export const shortDate = (iso) => parseISO(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });

// ----- Calcoli -----
export function accountBalance(accountId) {
  const acc = state.accounts.find((a) => a.id === accountId);
  let bal = acc ? acc.initialBalance || 0 : 0;
  for (const t of state.transactions) {
    if (t.type === 'income' && t.accountId === accountId) bal += t.amount;
    else if (t.type === 'expense' && t.accountId === accountId) bal -= t.amount;
    else if (t.type === 'transfer') {
      if (t.accountId === accountId) bal -= t.amount;
      if (t.toAccountId === accountId) bal += t.amount;
    }
  }
  return bal;
}

export const totalBalance = () =>
  state.accounts.filter((a) => !a.archived).reduce((s, a) => s + accountBalance(a.id), 0);

export const txInMonth = (ym) => state.transactions.filter((t) => t.date.startsWith(ym));

export function monthTotals(ym) {
  let income = 0, expense = 0;
  for (const t of txInMonth(ym)) {
    if (t.type === 'income') income += t.amount;
    else if (t.type === 'expense') expense += t.amount;
  }
  return { income, expense, net: income - expense };
}

/** Totali per categoria nel mese: [{category, total}] ordinati per importo decrescente. */
export function byCategory(ym, type = 'expense') {
  const map = new Map();
  for (const t of txInMonth(ym)) {
    if (t.type !== type) continue;
    map.set(t.categoryId, (map.get(t.categoryId) || 0) + t.amount);
  }
  return [...map.entries()]
    .map(([id, total]) => ({
      category: getCategory(id) || { id, name: 'Senza categoria', icon: '❔', color: '#8E8E93' },
      total,
    }))
    .sort((a, b) => b.total - a.total);
}

export function spentInCategory(ym, categoryId) {
  let s = 0;
  for (const t of txInMonth(ym)) if (t.type === 'expense' && t.categoryId === categoryId) s += t.amount;
  return s;
}

/** Stato dei budget del mese: [{budget, category, spent, limit, pct, level}] */
export function budgetStatus(ym) {
  return state.budgets
    .map((b) => {
      const category = getCategory(b.categoryId);
      if (!category || category.archived) return null;
      const spent = spentInCategory(ym, b.categoryId);
      const pct = b.monthlyLimit > 0 ? spent / b.monthlyLimit : 0;
      return { budget: b, category, spent, limit: b.monthlyLimit, pct, level: levelOf(pct) };
    })
    .filter(Boolean)
    .sort((a, b) => b.pct - a.pct);
}

export const levelOf = (pct) => (pct >= 1 ? 'over' : pct >= 0.8 ? 'warn' : 'ok');

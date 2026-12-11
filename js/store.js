// Stato in memoria sincronizzato con IndexedDB.
import * as db from './db.js';
import { DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES } from './seed.js';

export const SCHEMA_VERSION = 1;
export const DATA_STORES = ['accounts', 'categories', 'transactions', 'budgets', 'recurring'];

export const state = {
  accounts: [], categories: [], transactions: [], budgets: [], recurring: [],
  settings: {},
};

export async function load() {
  const results = await Promise.all(DATA_STORES.map((s) => db.getAll(s)));
  DATA_STORES.forEach((s, i) => { state[s] = results[i]; });
  const settings = await db.getAll('settings');
  state.settings = Object.fromEntries(settings.map((r) => [r.key, r.value]));
  sortAll();
}

function sortAll() {
  state.accounts.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  state.categories.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  state.transactions.sort(compareTx);
}

// Più recenti prima; a parità di data, l'ultimo inserito prima.
export function compareTx(a, b) {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return (b.createdAt || 0) - (a.createdAt || 0);
}

export async function init() {
  await load();
  if (!state.settings.seeded) {
    const now = Date.now();
    await db.writeAtomic({
      accounts: { put: DEFAULT_ACCOUNTS.map((a, i) => ({ id: db.uid(), initialBalance: 0, archived: false, order: i, ...a })) },
      categories: { put: DEFAULT_CATEGORIES.map((c, i) => ({ id: db.uid(), archived: false, order: i, ...c })) },
      settings: {
        put: [
          { key: 'seeded', value: true },
          { key: 'schemaVersion', value: SCHEMA_VERSION },
          { key: 'createdAt', value: now },
        ],
      },
    });
    await load();
  }
}

export const findById = (list, id) => list.find((x) => x.id === id);
export const getAccount = (id) => findById(state.accounts, id);
export const getCategory = (id) => findById(state.categories, id);

export async function save(store, obj) {
  if (!obj.id) obj.id = db.uid();
  if (store === 'transactions' && !obj.createdAt) obj.createdAt = Date.now();
  await db.put(store, obj);
  const list = state[store];
  const i = list.findIndex((x) => x.id === obj.id);
  if (i >= 0) list[i] = obj; else list.push(obj);
  sortAll();
  return obj;
}

export async function remove(store, id) {
  await db.del(store, id);
  state[store] = state[store].filter((x) => x.id !== id);
}

/**
 * Elimina una categoria. Se targetId è indicato, movimenti, ricorrenze e budget
 * vengono spostati su quella categoria; altrimenti il budget viene eliminato.
 * Tutto in un'unica transazione.
 */
export async function deleteCategory(id, targetId = null) {
  const txs = state.transactions.filter((t) => t.categoryId === id).map((t) => ({ ...t, categoryId: targetId }));
  const recs = state.recurring.filter((r) => r.template?.categoryId === id)
    .map((r) => ({ ...r, template: { ...r.template, categoryId: targetId } }));
  const budgetsDel = [];
  const budgetsPut = [];
  const own = state.budgets.find((b) => b.categoryId === id);
  if (own) {
    const targetHas = targetId && state.budgets.some((b) => b.categoryId === targetId);
    if (targetId && !targetHas) budgetsPut.push({ ...own, categoryId: targetId });
    else budgetsDel.push(own.id);
  }
  await db.writeAtomic({
    categories: { del: [id] },
    transactions: { put: txs },
    recurring: { put: recs },
    budgets: { put: budgetsPut, del: budgetsDel },
  });
  await load();
}

export async function setSetting(key, value) {
  await db.put('settings', { key, value });
  state.settings[key] = value;
}

/** Sostituisce o unisce i dati provenienti da un backup, in un'unica transazione. */
export async function importData(data, mode) {
  const ops = {};
  for (const s of DATA_STORES) {
    ops[s] = { clear: mode === 'replace', put: Array.isArray(data[s]) ? data[s] : [] };
  }
  const settingsPut = [];
  if (mode === 'replace' && Array.isArray(data.settings)) {
    for (const r of data.settings) if (r && typeof r.key === 'string') settingsPut.push(r);
  }
  settingsPut.push({ key: 'seeded', value: true }, { key: 'onboarded', value: true });
  ops.settings = { clear: mode === 'replace', put: settingsPut };
  await db.writeAtomic(ops);
  await load();
}

export async function wipeAll() {
  const ops = {};
  for (const s of db.STORES) ops[s] = { clear: true };
  await db.writeAtomic(ops);
  await init();
}

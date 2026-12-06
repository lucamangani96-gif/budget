// Movimenti ricorrenti: genera quelli scaduti fino a oggi.
import { state, load } from './store.js';
import { writeAtomic, uid } from './db.js';
import { today, parseISO, toISODate, daysInMonth } from './models.js';

export const FREQUENCIES = {
  weekly: 'Ogni settimana',
  monthly: 'Ogni mese',
  yearly: 'Ogni anno',
};

/** Data successiva, mantenendo il giorno originale (31 → ultimo giorno del mese). */
export function nextOccurrence(iso, frequency, anchorISO) {
  const d = parseISO(iso);
  if (frequency === 'weekly') {
    d.setDate(d.getDate() + 7);
    return toISODate(d);
  }
  const anchorDay = Number((anchorISO || iso).slice(8, 10));
  let y = d.getFullYear();
  let m = d.getMonth() + 1; // 1..12
  if (frequency === 'yearly') y += 1;
  else { m += 1; if (m > 12) { m = 1; y += 1; } }
  const day = Math.min(anchorDay, daysInMonth(y, m));
  return toISODate(new Date(y, m - 1, day));
}

/** Crea i movimenti dovuti. Restituisce quanti ne ha creati. */
export async function runRecurring() {
  const t = today();
  const newTx = [];
  const updated = [];
  for (const r of state.recurring) {
    if (!r.active) continue;
    let next = r.nextDate;
    let guard = 0;
    while (next <= t && (!r.endDate || next <= r.endDate) && guard++ < 1000) {
      newTx.push({
        ...r.template,
        id: uid(),
        date: next,
        recurringId: r.id,
        createdAt: Date.now() + newTx.length,
      });
      next = nextOccurrence(next, r.frequency, r.startDate);
    }
    if (next !== r.nextDate) updated.push({ ...r, nextDate: next });
  }
  if (!newTx.length) return 0;
  await writeAtomic({ transactions: { put: newTx }, recurring: { put: updated } });
  await load();
  return newTx.length;
}
